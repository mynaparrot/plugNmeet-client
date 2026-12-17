import { AIAgentSessionMode } from 'plugnmeet-protocol-js';

import type { RootState } from '../store';
import type { IRoomMetadata } from '../store/slices/interfaces/session';
import { participantsSelector } from '../store/slices/participantSlice';

/** Prefixes of the synthetic participants b-server creates for agents. */
export const AGENT_USER_ID_PREFIX = 'pnm_agent-';
export const TTS_AGENT_USER_ID_PREFIX = 'pnm_tts_agent-';
/** Underscore form used by older builds and test fixtures. */
const LEGACY_AGENT_USER_ID_PREFIX = 'pnm_agent_';

const INTERNAL_USER_ID_PREFIXES = [
  AGENT_USER_ID_PREFIX,
  TTS_AGENT_USER_ID_PREFIX,
  LEGACY_AGENT_USER_ID_PREFIX,
];

export const isUserRecorder = (userId: string) => {
  return userId === 'RECORDER_BOT' || userId === 'RTMP_BOT';
};

/** Mirrors b-server's `config.IsUserIdInternal` (bots and AI agent participants). */
export const isInternalParticipant = (userId?: string): boolean =>
  !!userId &&
  (isUserRecorder(userId) || INTERNAL_USER_ID_PREFIXES.some((p) => userId.startsWith(p)));

/** The subset of the AI agent features these helpers read. */
interface IAIAgentSessionFeatures {
  isAllow?: boolean;
  sessionMode?: AIAgentSessionMode;
  autoSessionConfig?: {
    allowedParticipantIds?: string[];
    maxConcurrentSessions?: number;
    autoStartAgent?: boolean;
  };
}

const aiAgentOf = (metadata?: IRoomMetadata): IAIAgentSessionFeatures | undefined =>
  metadata?.roomFeatures?.insightsFeatures?.aiAgentFeatures;

/** Participants allowed a 1-on-1 session in controlled-users mode. */
export const getAIAgentAllowedParticipantIds = (metadata?: IRoomMetadata): string[] => {
  const aiAgent = aiAgentOf(metadata);
  if (aiAgent?.sessionMode === AIAgentSessionMode.AI_AGENT_SESSION_MODE_CONTROLLED_USERS) {
    return aiAgent.autoSessionConfig?.allowedParticipantIds ?? [];
  }
  return [];
};

/** How many per-user sessions may run at once in open-per-user mode. */
export const getAIAgentMaxConcurrentSessions = (metadata?: IRoomMetadata): number => {
  const aiAgent = aiAgentOf(metadata);
  if (aiAgent?.sessionMode === AIAgentSessionMode.AI_AGENT_SESSION_MODE_OPEN_PER_USER) {
    return aiAgent.autoSessionConfig?.maxConcurrentSessions ?? 0;
  }
  return 0;
};

/** Whether the server starts the agent by itself (defaults to on). */
export const isAIAgentAutoStart = (metadata?: IRoomMetadata): boolean => {
  const aiAgent = aiAgentOf(metadata);
  if (
    aiAgent?.sessionMode === AIAgentSessionMode.AI_AGENT_SESSION_MODE_CONTROLLED_USERS ||
    aiAgent?.sessionMode === AIAgentSessionMode.AI_AGENT_SESSION_MODE_OPEN_PER_USER
  ) {
    return aiAgent.autoSessionConfig?.autoStartAgent !== false;
  }
  return false;
};

/**
 * A room where each participant gets their own AI session: everyone in
 * open-per-user mode, or a controlled room with at least one allowed user. The
 * 1-on-1 session rooms themselves route nobody, so they are never such a room.
 */
export const isAutoPerUserAISessionRoom = (metadata?: IRoomMetadata): boolean => {
  const aiAgent = aiAgentOf(metadata);
  if (!aiAgent?.isAllow || metadata?.isBreakoutRoom) {
    return false;
  }
  if (aiAgent.sessionMode === AIAgentSessionMode.AI_AGENT_SESSION_MODE_OPEN_PER_USER) {
    return true;
  }
  return (
    aiAgent.sessionMode === AIAgentSessionMode.AI_AGENT_SESSION_MODE_CONTROLLED_USERS &&
    (aiAgent.autoSessionConfig?.allowedParticipantIds?.length ?? 0) > 0
  );
};

/**
 * A room where the AI agent runs its own 1-on-1 session: a breakout room that
 * allows the agent. A parent room is always a lobby of its participants, because
 * the agent only ever runs inside their own 1-on-1 room.
 *
 * Kept out of insights-ai so the whiteboard and notepad can read it without
 * depending on the insights AI UI.
 */
export const isAIAgentSessionRoom = (metadata?: IRoomMetadata): boolean =>
  !!metadata?.isBreakoutRoom && !!aiAgentOf(metadata)?.isAllow;

/**
 * Anyone in a 1-on-1 session room who is not one of its allowed participants is
 * only observing (an admin dropping in, for example), so their mic stays locked.
 */
export const isAIAgentSessionObserver = (metadata?: IRoomMetadata, userId?: string): boolean => {
  if (!isAIAgentSessionRoom(metadata) || !userId) {
    return false;
  }
  const allowed = getAIAgentAllowedParticipantIds(metadata);
  return allowed.length > 0 && !allowed.includes(userId);
};

/**
 * The agent is the presenter of its own 1-on-1 session room, so its human
 * participant stands in for it when exporting the workspace. In controlled-users
 * mode that is the named roster member only; an open-per-user session room has no
 * roster, so any human there owns a session. Observers of a controlled room and
 * internal participants never qualify.
 */
export const isAIAgentSessionExportParticipant = (
  metadata?: IRoomMetadata,
  userId?: string,
): boolean => {
  if (!isAIAgentSessionRoom(metadata) || !userId || isInternalParticipant(userId)) {
    return false;
  }
  if (aiAgentOf(metadata)?.sessionMode === AIAgentSessionMode.AI_AGENT_SESSION_MODE_OPEN_PER_USER) {
    return true;
  }
  const allowed = getAIAgentAllowedParticipantIds(metadata);
  return allowed.length > 0 && allowed.includes(userId);
};

/**
 * The whiteboard and shared notepad turn into pure automation while an AI agent
 * is around, in its own session room or in a per-user session of a normal room.
 */
export const isWorkspaceControlledByAIAgent = (state: RootState): boolean =>
  isAIAgentSessionRoom(state.session.currentRoom?.metadata) || state.aiAgent?.agent != null;

/** The lock setting a workspace surface reads from the room and user metadata. */
export type WorkspaceLockKey = 'lockWhiteboard' | 'lockSharedNotepad';

/**
 * Whether Redux confirms a workspace surface lock: the room default lock and the
 * lock of every relevant online human participant. The lock settings decide,
 * never the presenter role, and internal participants (bots, the agent itself)
 * are never writing humans.
 */
export const isWorkspaceLockConfirmed = (state: RootState, key: WorkspaceLockKey): boolean => {
  const roomLock = state.session.currentRoom.metadata?.defaultLockSettings?.[key];
  if (roomLock !== true) {
    return false;
  }
  // The delegate's own client must be locked too, whether or not this user is
  // part of the participants slice.
  if ((state.session.currentUser?.metadata?.lockSettings?.[key] ?? roomLock) !== true) {
    return false;
  }
  return participantsSelector.selectAll(state).every((participant) => {
    if (
      !participant.isOnline ||
      participant.metadata?.waitForApproval ||
      isInternalParticipant(participant.userId)
    ) {
      return true;
    }
    return participant.metadata?.lockSettings?.[key] ?? roomLock;
  });
};

/** The AI-controlled workspace with the whiteboard unavailable. */
export const isCentralNotepadWorkspace = (state: RootState): boolean =>
  isWorkspaceControlledByAIAgent(state) &&
  state.session.currentRoom?.metadata?.roomFeatures?.whiteboardFeatures?.isAllow === false;

export type SharedNotepadPlacement = 'central' | 'side' | 'floating';

/**
 * Derived from the existing dock flag: the notepad-only AI workspace defaults
 * to central, a whiteboard-enabled AI workspace stays docked, and non-AI rooms
 * keep their floating/docked toggle.
 */
export const getSharedNotepadPlacement = (state: RootState): SharedNotepadPlacement => {
  const isDocked = !!state.bottomIconsActivity?.isSharedNotepadDocked;
  if (!isWorkspaceControlledByAIAgent(state)) {
    return isDocked ? 'side' : 'floating';
  }
  return isCentralNotepadWorkspace(state) && !isDocked ? 'central' : 'side';
};

export interface ICentralNotepadVisibility {
  placement: SharedNotepadPlacement;
  isActiveSharedNotePad: boolean;
  hasScreenShareSubscribers: boolean;
  isActiveWhiteboard: boolean;
  isActiveExternalMediaPlayer?: boolean;
  isActiveDisplayExternalLink?: boolean;
}

/** A central pad only takes over the main view when no higher-priority content is active. */
export const isCentralNotepadVisible = ({
  placement,
  isActiveSharedNotePad,
  hasScreenShareSubscribers,
  isActiveWhiteboard,
  isActiveExternalMediaPlayer,
  isActiveDisplayExternalLink,
}: ICentralNotepadVisibility): boolean =>
  placement === 'central' &&
  isActiveSharedNotePad &&
  !hasScreenShareSubscribers &&
  !isActiveWhiteboard &&
  !isActiveExternalMediaPlayer &&
  !isActiveDisplayExternalLink;

export type SharedNotepadToggleAction =
  | 'toggle-local'
  | 'activate-local'
  | 'open-side-panel'
  | 'warn-in-progress';

export interface ISharedNotepadToggleState {
  isAiWorkspaceControlled: boolean;
  placement: SharedNotepadPlacement;
  isActiveSharedNotePad: boolean;
  activeSidePanel?: string | null;
  isPresenterPadInProgress: boolean;
}

/** Resolves what a footer or mobile-menu shared-notepad click should do. */
export const resolveSharedNotepadToggle = ({
  isAiWorkspaceControlled,
  placement,
  isActiveSharedNotePad,
  activeSidePanel,
  isPresenterPadInProgress,
}: ISharedNotepadToggleState): SharedNotepadToggleAction => {
  // The agent owns room-wide visibility: an AI workspace only moves the local
  // surface, with the central pad toggling locally.
  if (isAiWorkspaceControlled) {
    if (placement === 'central') {
      return 'toggle-local';
    }
    return isActiveSharedNotePad ? 'open-side-panel' : 'activate-local';
  }
  // Docked, the pad shares the panel slot: reopen it before hiding the pad.
  if (placement === 'side' && isActiveSharedNotePad) {
    if (activeSidePanel !== 'SHARED_NOTEPAD' || isPresenterPadInProgress) {
      return 'open-side-panel';
    }
  }
  if (isPresenterPadInProgress) {
    return 'warn-in-progress';
  }
  return 'toggle-local';
};

export interface ISharedNotepadCloseState {
  placement: SharedNotepadPlacement;
  isAiWorkspaceControlled: boolean;
  isPresenter: boolean;
  isNotepadVisibleByPresenter: boolean;
}

/** Resolves whether the in-notepad close button closes the side panel or hides the pad. */
export const resolveSharedNotepadClose = ({
  placement,
  isAiWorkspaceControlled,
  isPresenter,
  isNotepadVisibleByPresenter,
}: ISharedNotepadCloseState): 'hide-pad' | 'close-side-panel' => {
  // The central pad is always locally closable, even while an agent owns the room.
  if (placement === 'central') {
    return 'hide-pad';
  }
  if (
    isAiWorkspaceControlled ||
    (placement === 'side' && !isPresenter && isNotepadVisibleByPresenter)
  ) {
    return 'close-side-panel';
  }
  return 'hide-pad';
};
