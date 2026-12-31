import { describe, expect, it, vi } from 'vitest';
import { AIAgentRuntimeState, AIAgentSessionMode } from 'plugnmeet-protocol-js';

vi.mock('../../store', () => ({
  store: { getState: () => ({}), dispatch: () => undefined },
}));
vi.mock('../../store/services/breakoutRoomApi', () => ({
  breakoutRoomApi: { endpoints: { backToMain: { initiate: () => () => ({}) } } },
}));
vi.mock('../../store/slices/roomSettingsSlice', () => ({
  addUserNotification: () => ({ type: 'test/addUserNotification' }),
}));
vi.mock('../../store/slices/breakoutRoomSlice', () => ({
  setReturningToMainRoom: () => ({ type: 'test/setReturningToRoom' }),
}));
vi.mock('../../helpers/i18n', () => ({ default: { t: (key: string) => key } }));

import type { RootState } from '../../store';
import { selectBlockState, type BlockId } from '../blockState';

const defaultFeatures = {
  allowWebcams: true,
  adminOnlyWebcams: false,
  allowScreenShare: true,
  allowReactions: true,
  allowRaiseHand: true,
  chatFeatures: { isAllow: true },
  sharedNotePadFeatures: { isAllow: true, isActive: true, visible: false },
  whiteboardFeatures: { isAllow: true, visible: false },
  externalMediaPlayerFeatures: { isAllow: true, isActive: false },
  displayExternalLinkFeatures: { isAllow: true, isActive: false },
  pollsFeatures: { isAllow: true, isActive: true },
  breakoutRoomFeatures: { isAllow: true, isActive: false },
  recordingFeatures: { isAllow: true },
  insightsFeatures: {
    isAllow: true,
    transcriptionFeatures: { isAllow: true, isEnabled: true },
    aiFeatures: { isAllow: true, aiTextChatFeatures: { isAllow: true, isEnabled: true } },
  },
};

interface StateOverrides {
  admin?: boolean;
  presenter?: boolean;
  recorder?: boolean;
  features?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  bottomIcons?: Record<string, unknown>;
  locks?: Record<string, boolean>;
  defaultLocks?: Record<string, boolean>;
  screenSharing?: boolean;
  videoSubscribers?: number;
  recording?: boolean;
  agent?: Record<string, unknown> | null;
  speakers?: Array<{ userId: string; isSpeaking: boolean }>;
}

const makeState = ({
  admin = false,
  presenter = true,
  recorder = false,
  features = {},
  metadata = {},
  bottomIcons = {},
  locks,
  defaultLocks,
  screenSharing = false,
  videoSubscribers = 0,
  recording = false,
  agent = null,
  speakers = [],
}: StateOverrides = {}) => {
  const roomFeatures = { ...defaultFeatures, ...features };
  const speakerEntities = Object.fromEntries(
    speakers.map((s) => [s.userId, { ...s, name: s.userId, audioLevel: 1, lastSpokeAt: 0 }]),
  );
  return {
    session: {
      currentUser: {
        userId: 'me',
        name: 'Me',
        isRecorder: recorder,
        metadata: { isAdmin: admin, isPresenter: presenter, lockSettings: locks },
      },
      currentRoom: {
        sid: 'sid-1',
        roomId: 'room-1',
        metadata: {
          isBreakoutRoom: false,
          roomFeatures,
          defaultLockSettings: defaultLocks,
          ...metadata,
        },
      },
      screenSharing: { isActive: screenSharing, sharedBy: '' },
      totalVideoSubscribers: videoSubscribers,
      isActiveRecording: recording,
    },
    bottomIconsActivity: {
      activeSidePanel: 'PARTICIPANTS',
      isActiveMicrophone: false,
      isActiveWebcam: false,
      isActiveScreenshare: false,
      isActiveSharedNotePad: false,
      isActiveWhiteboard: false,
      isActiveInsightsAiTextChat: false,
      isActiveRaisehand: false,
      showSpeechSettingOptionsModal: false,
      isSharedNotepadDocked: false,
      ...bottomIcons,
    },
    participants: {
      ids: ['me'],
      entities: {
        me: { userId: 'me', name: 'Me', metadata: { isAdmin: admin, isPresenter: presenter } },
      },
    },
    activeSpeakers: {
      ids: speakers.map((s) => s.userId),
      entities: speakerEntities,
    },
    aiAgent: { agent, isLocalAudioMuted: false },
  } as unknown as RootState;
};

const agentState = (state: AIAgentRuntimeState) => ({
  sessionId: 'agent-1',
  agentUserId: 'pnm_agent-1',
  agentName: 'Tutor',
  state,
  isSpeaking: false,
  toolInProgress: '',
  startedAt: 0,
  reason: '',
  traceId: '',
});

describe('selectBlockState', () => {
  it('returns unavailable for an unknown block id', () => {
    expect(selectBlockState(makeState(), 'unknown' as BlockId)).toEqual({
      allowed: false,
      active: false,
    });
  });

  it('reads stage availability and active state separately', () => {
    const state = makeState({
      videoSubscribers: 2,
      screenSharing: true,
      bottomIcons: { isActiveWhiteboard: true, isActiveSharedNotePad: true },
      features: {
        externalMediaPlayerFeatures: { isAllow: true, isActive: true },
        displayExternalLinkFeatures: { isAllow: true, isActive: true },
      },
    });
    expect(selectBlockState(state, 'webcams')).toEqual({ allowed: true, active: true });
    expect(selectBlockState(state, 'screenShare')).toEqual({ allowed: true, active: true });
    expect(selectBlockState(state, 'whiteboard')).toEqual({ allowed: true, active: true });
    expect(selectBlockState(state, 'sharedNotepad')).toEqual({ allowed: true, active: true });
    expect(selectBlockState(state, 'externalMediaPlayer')).toEqual({
      allowed: true,
      active: true,
    });
    expect(selectBlockState(state, 'externalLink')).toEqual({ allowed: true, active: true });
    expect(selectBlockState(state, 'transcription')).toEqual({ allowed: true, active: true });
  });

  it('keeps active state visible when a stage feature is not allowed', () => {
    const state = makeState({
      bottomIcons: { isActiveWhiteboard: true, isActiveSharedNotePad: true },
      features: {
        whiteboardFeatures: { isAllow: false },
        sharedNotePadFeatures: { isAllow: false, isActive: true, visible: false },
      },
    });
    expect(selectBlockState(state, 'whiteboard')).toEqual({ allowed: false, active: true });
    expect(selectBlockState(state, 'sharedNotepad')).toEqual({ allowed: false, active: true });
  });

  it('reads panel availability and open state', () => {
    const state = makeState({ bottomIcons: { activeSidePanel: 'CHAT' } });
    expect(selectBlockState(state, 'chat')).toEqual({ allowed: true, active: true });
    expect(selectBlockState(state, 'participants')).toEqual({ allowed: true, active: false });
    expect(selectBlockState(state, 'polls')).toEqual({ allowed: true, active: false });
    expect(selectBlockState(state, 'breakoutRooms')).toEqual({ allowed: false, active: false });
  });

  it('uses the panel and control gates without masking active state', () => {
    const hiddenChat = makeState({
      bottomIcons: { activeSidePanel: 'CHAT' },
      features: { chatFeatures: { isAllow: false } },
    });
    expect(selectBlockState(hiddenChat, 'chat')).toEqual({ allowed: false, active: true });
    expect(selectBlockState(hiddenChat, 'chatToggle')).toEqual({ allowed: false, active: true });

    const activePolls = makeState({
      bottomIcons: { activeSidePanel: 'POLLS' },
      features: { pollsFeatures: { isAllow: true, isActive: true } },
    });
    expect(selectBlockState(activePolls, 'polls')).toEqual({ allowed: true, active: true });
    expect(selectBlockState(activePolls, 'pollsControl')).toEqual({ allowed: true, active: true });
  });

  it('gates breakout rooms by room state and breakout-room context', () => {
    const running = makeState({
      bottomIcons: { activeSidePanel: 'BREAKOUT_ROOMS' },
      features: { breakoutRoomFeatures: { isActive: true, isAllow: true } },
    });
    expect(selectBlockState(running, 'breakoutRooms')).toEqual({ allowed: true, active: true });
    expect(selectBlockState(running, 'breakoutControl')).toEqual({ allowed: true, active: true });

    const breakoutRoom = makeState({
      metadata: { isBreakoutRoom: true },
      features: { breakoutRoomFeatures: { isActive: true, isAllow: true } },
    });
    expect(selectBlockState(breakoutRoom, 'breakoutRooms').allowed).toBe(false);
  });

  it('gates media controls by feature, role and locks', () => {
    const base = makeState({
      bottomIcons: {
        isActiveMicrophone: true,
        isActiveWebcam: true,
        isActiveScreenshare: true,
      },
    });
    expect(selectBlockState(base, 'microphone')).toEqual({
      allowed: true,
      active: true,
      isLocked: false,
    });
    expect(selectBlockState(base, 'webcam')).toEqual({
      allowed: true,
      active: true,
      isLocked: false,
    });
    expect(selectBlockState(base, 'screenShareControl')).toEqual({
      allowed: true,
      active: true,
      isLocked: false,
    });

    const locked = makeState({
      locks: {
        lockMicrophone: true,
        lockWebcam: true,
        lockScreenSharing: true,
        lockWhiteboard: true,
      },
      bottomIcons: { isActiveWebcam: false, isActiveScreenshare: false },
    });
    expect(selectBlockState(locked, 'microphone')).toEqual({
      allowed: true,
      active: false,
      isLocked: true,
    });
    expect(selectBlockState(locked, 'webcam')).toEqual({
      allowed: true,
      active: false,
      isLocked: true,
    });
    expect(selectBlockState(locked, 'screenShareControl')).toEqual({
      allowed: true,
      active: false,
      isLocked: true,
    });
    expect(selectBlockState(locked, 'whiteboardControl')).toEqual({
      allowed: true,
      active: false,
      isLocked: false,
    });
  });

  it('keeps stage viewing allowed when media publishing is disabled', () => {
    const noMedia = makeState({
      features: {
        allowWebcams: false,
        allowScreenShare: false,
        adminOnlyWebcams: true,
      },
    });
    expect(selectBlockState(noMedia, 'webcams')).toEqual({ allowed: true, active: false });
    expect(selectBlockState(noMedia, 'screenShare')).toEqual({ allowed: true, active: false });
    expect(selectBlockState(noMedia, 'webcam')).toEqual({
      allowed: false,
      active: false,
      isLocked: false,
    });
    expect(selectBlockState(noMedia, 'screenShareControl')).toEqual({
      allowed: false,
      active: false,
      isLocked: false,
    });
  });

  it('only exposes isLocked for controls with meaningful lock semantics', () => {
    const state = makeState();
    const lockedIds = [
      'microphone',
      'webcam',
      'screenShareControl',
      'whiteboardControl',
      'notepadControl',
    ] as const;
    for (const id of lockedIds) {
      expect('isLocked' in selectBlockState(state, id)).toBe(true);
    }
    expect('isLocked' in selectBlockState(state, 'webcams')).toBe(false);
    expect('isLocked' in selectBlockState(state, 'screenShare')).toBe(false);
    expect('isLocked' in selectBlockState(state, 'chat')).toBe(false);
  });

  it('resolves user lock before default lock and lets admins bypass media locks', () => {
    const defaultLocked = makeState({
      defaultLocks: {
        lockMicrophone: true,
        lockWebcam: true,
        lockScreenSharing: true,
      },
    });
    expect(selectBlockState(defaultLocked, 'microphone').isLocked).toBe(true);
    expect(selectBlockState(defaultLocked, 'webcam').isLocked).toBe(true);
    expect(selectBlockState(defaultLocked, 'screenShareControl').isLocked).toBe(true);

    const userUnlocked = makeState({
      defaultLocks: {
        lockMicrophone: true,
        lockWebcam: true,
        lockScreenSharing: true,
      },
      locks: {
        lockMicrophone: false,
        lockWebcam: false,
        lockScreenSharing: false,
      },
    });
    expect(selectBlockState(userUnlocked, 'microphone').isLocked).toBe(false);
    expect(selectBlockState(userUnlocked, 'webcam').isLocked).toBe(false);
    expect(selectBlockState(userUnlocked, 'screenShareControl').isLocked).toBe(false);

    const admin = makeState({
      admin: true,
      defaultLocks: {
        lockMicrophone: true,
        lockWebcam: true,
        lockScreenSharing: true,
      },
      locks: {
        lockMicrophone: true,
        lockWebcam: true,
        lockScreenSharing: true,
      },
    });
    expect(selectBlockState(admin, 'microphone').isLocked).toBe(false);
    expect(selectBlockState(admin, 'webcam').isLocked).toBe(false);
    expect(selectBlockState(admin, 'screenShareControl').isLocked).toBe(false);
  });

  it('locks the microphone for an AI session observer, including an admin', () => {
    const observer = makeState({
      admin: true,
      metadata: { isBreakoutRoom: true },
      features: {
        insightsFeatures: {
          isAllow: true,
          aiAgentFeatures: {
            isAllow: true,
            sessionMode: AIAgentSessionMode.AI_AGENT_SESSION_MODE_CONTROLLED_USERS,
            autoSessionConfig: { allowedParticipantIds: ['other'] },
          },
        },
      },
    });
    expect(selectBlockState(observer, 'microphone')).toEqual({
      allowed: true,
      active: false,
      isLocked: true,
    });
    expect(selectBlockState(observer, 'webcam')).toEqual({
      allowed: true,
      active: false,
      isLocked: false,
    });
  });

  it('derives whiteboard and notepad control locks from presenter control, not editing locks', () => {
    const editingLocked = makeState({
      locks: { lockWhiteboard: true, lockSharedNotepad: true },
      defaultLocks: { lockWhiteboard: true, lockSharedNotepad: true },
      features: {
        whiteboardFeatures: { isAllow: true, visible: true },
        sharedNotePadFeatures: { isAllow: true, isActive: true, visible: true },
      },
    });
    expect(selectBlockState(editingLocked, 'whiteboardControl').isLocked).toBe(false);
    expect(selectBlockState(editingLocked, 'notepadControl').isLocked).toBe(false);

    const presenterBoard = makeState({
      features: { whiteboardFeatures: { isAllow: true, visible: true } },
      bottomIcons: { isActiveWhiteboard: true },
    });
    expect(selectBlockState(presenterBoard, 'whiteboardControl')).toEqual({
      allowed: true,
      active: true,
      isLocked: false,
    });

    const participantBoard = makeState({
      presenter: false,
      features: { whiteboardFeatures: { isAllow: true, visible: true } },
      bottomIcons: { isActiveWhiteboard: true },
    });
    expect(selectBlockState(participantBoard, 'whiteboardControl')).toEqual({
      allowed: true,
      active: true,
      isLocked: false,
    });

    const agentControlledBoard = makeState({
      presenter: false,
      agent: agentState(AIAgentRuntimeState.AI_AGENT_RUNTIME_STATE_LISTENING),
      features: { whiteboardFeatures: { isAllow: true, visible: true } },
      bottomIcons: { isActiveWhiteboard: true },
    });
    expect(selectBlockState(agentControlledBoard, 'whiteboardControl')).toEqual({
      allowed: true,
      active: true,
      isLocked: true,
    });

    const floatingPresenterPad = makeState({
      presenter: false,
      features: { sharedNotePadFeatures: { isAllow: true, isActive: true, visible: true } },
      bottomIcons: { isActiveSharedNotePad: true },
    });
    expect(selectBlockState(floatingPresenterPad, 'notepadControl').isLocked).toBe(true);

    const dockedPresenterPad = makeState({
      presenter: false,
      features: { sharedNotePadFeatures: { isAllow: true, isActive: true, visible: true } },
      bottomIcons: { isActiveSharedNotePad: true, isSharedNotepadDocked: true },
    });
    expect(selectBlockState(dockedPresenterPad, 'notepadControl').isLocked).toBe(false);
  });

  it('restricts admin-only webcams to admins and requires admin recording', () => {
    const participant = makeState({ features: { adminOnlyWebcams: true } });
    expect(selectBlockState(participant, 'webcam').allowed).toBe(false);
    expect(selectBlockState(participant, 'recording')).toEqual({
      allowed: false,
      active: false,
    });

    const admin = makeState({
      admin: true,
      recording: true,
      features: { adminOnlyWebcams: true },
    });
    expect(selectBlockState(admin, 'webcam').allowed).toBe(true);
    expect(selectBlockState(admin, 'recording')).toEqual({ allowed: true, active: true });
  });

  it('keeps reactions available through the raise-hand fallback', () => {
    const reactionsLocked = makeState({
      locks: { lockReactions: true },
      bottomIcons: { isActiveRaisehand: true },
    });
    expect(selectBlockState(reactionsLocked, 'reactions')).toEqual({
      allowed: true,
      active: true,
    });

    const bothUnavailable = makeState({
      locks: { lockReactions: true },
      features: { allowRaiseHand: false },
    });
    expect(selectBlockState(bothUnavailable, 'reactions')).toEqual({
      allowed: false,
      active: false,
    });
  });

  it('hides interactive controls for the recorder but keeps stage content', () => {
    const recorder = makeState({
      recorder: true,
      admin: true,
      bottomIcons: { isActiveWhiteboard: true },
    });
    expect(selectBlockState(recorder, 'microphone')).toEqual({
      allowed: false,
      active: false,
      isLocked: false,
    });
    expect(selectBlockState(recorder, 'webcam')).toEqual({
      allowed: false,
      active: false,
      isLocked: false,
    });
    expect(selectBlockState(recorder, 'recording').allowed).toBe(false);
    expect(selectBlockState(recorder, 'chatToggle').allowed).toBe(false);
    expect(selectBlockState(recorder, 'whiteboardControl').allowed).toBe(false);
    expect(selectBlockState(recorder, 'whiteboard')).toEqual({ allowed: true, active: true });

    expect(selectBlockState(recorder, 'notepadControl').allowed).toBe(false);
    const visibleNotepad = makeState({
      recorder: true,
      features: { sharedNotePadFeatures: { isAllow: true, isActive: true, visible: true } },
    });
    expect(selectBlockState(visibleNotepad, 'notepadControl').allowed).toBe(true);

    expect(selectBlockState(recorder, 'moreMenu')).toEqual({ allowed: false, active: false });
    expect(selectBlockState(recorder, 'leave')).toEqual({ allowed: false, active: false });
    const participant = makeState({ presenter: false });
    expect(selectBlockState(participant, 'moreMenu')).toEqual({ allowed: true, active: false });
    expect(selectBlockState(participant, 'leave')).toEqual({ allowed: true, active: false });
  });

  it('reads modal-backed controls from existing state flags', () => {
    const state = makeState({
      bottomIcons: {
        showSpeechSettingOptionsModal: true,
        isActiveInsightsAiTextChat: true,
      },
    });
    expect(selectBlockState(state, 'translation')).toEqual({ allowed: true, active: true });
    expect(selectBlockState(state, 'insightsAiChatControl')).toEqual({
      allowed: true,
      active: true,
    });
  });

  it('preserves visible controls and notepad placement in an AI workspace', () => {
    const agent = agentState(AIAgentRuntimeState.AI_AGENT_RUNTIME_STATE_LISTENING);
    const aiWorkspace = makeState({
      agent,
      bottomIcons: {
        isActiveWhiteboard: true,
        isActiveSharedNotePad: true,
        activeSidePanel: 'PARTICIPANTS',
      },
      features: {
        whiteboardFeatures: { isAllow: true, visible: true },
        sharedNotePadFeatures: { isAllow: true, isActive: true, visible: true },
      },
    });
    expect(selectBlockState(aiWorkspace, 'whiteboardControl')).toEqual({
      allowed: true,
      active: true,
      isLocked: true,
    });
    expect(selectBlockState(aiWorkspace, 'notepadControl')).toEqual({
      allowed: true,
      active: false,
      isLocked: false,
    });

    const central = makeState({
      agent,
      bottomIcons: { isActiveSharedNotePad: true },
      features: {
        whiteboardFeatures: { isAllow: false, visible: false },
        sharedNotePadFeatures: { isAllow: true, isActive: true, visible: true },
      },
    });
    expect(selectBlockState(central, 'notepadControl')).toEqual({
      allowed: true,
      active: true,
      isLocked: false,
    });
  });

  it('reads AI agent chat availability and observer restrictions', () => {
    const chatFeatures = {
      insightsFeatures: {
        isAllow: true,
        transcriptionFeatures: { isAllow: true, isEnabled: false },
        aiFeatures: { isAllow: true, aiTextChatFeatures: { isAllow: true } },
        aiAgentFeatures: { isAllow: true, allowChatMessage: true },
      },
    };
    const aiSession = makeState({
      agent: agentState(AIAgentRuntimeState.AI_AGENT_RUNTIME_STATE_LISTENING),
      bottomIcons: { isActiveInsightsAiTextChat: true },
      metadata: { isBreakoutRoom: true },
      features: chatFeatures,
    });
    expect(selectBlockState(aiSession, 'insightsAiChat')).toEqual({
      allowed: true,
      active: true,
    });

    const observerSession = makeState({
      agent: agentState(AIAgentRuntimeState.AI_AGENT_RUNTIME_STATE_LISTENING),
      metadata: { isBreakoutRoom: true },
      features: {
        insightsFeatures: {
          isAllow: true,
          aiFeatures: { isAllow: true, aiTextChatFeatures: { isAllow: true } },
          aiAgentFeatures: {
            isAllow: true,
            allowChatMessage: true,
            sessionMode: AIAgentSessionMode.AI_AGENT_SESSION_MODE_CONTROLLED_USERS,
            autoSessionConfig: { allowedParticipantIds: ['other'] },
          },
        },
      },
    });
    expect(selectBlockState(observerSession, 'insightsAiChat').allowed).toBe(false);
  });

  it('reports active speakers while someone is speaking or the agent is busy', () => {
    const speaking = makeState({ speakers: [{ userId: 'u1', isSpeaking: true }] });
    expect(selectBlockState(speaking, 'activeSpeakers')).toEqual({
      allowed: true,
      active: true,
    });

    const agentBusy = makeState({
      agent: agentState(AIAgentRuntimeState.AI_AGENT_RUNTIME_STATE_THINKING),
    });
    expect(selectBlockState(agentBusy, 'activeSpeakers')).toEqual({
      allowed: true,
      active: true,
    });
  });
});
