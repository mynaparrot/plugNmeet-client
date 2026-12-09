import { describe, expect, it } from 'vitest';
import { AIAgentSessionMode } from 'plugnmeet-protocol-js';

import type { IRoomMetadata } from '../../store/slices/interfaces/session';
import { isAIAgentSessionExportParticipant } from '../aiAgentSession';

/*
 * The agent is the presenter of its 1-on-1 AI agent session room, so its human
 * participant stands in for it when exporting the agent's whiteboard. In
 * controlled-users mode that is the named participant only, while an
 * open-per-user session room has no roster for anyone to observe.
 */

const metadata = (aiAgentFeatures: unknown, extra: Record<string, unknown> = {}): IRoomMetadata =>
  ({
    roomFeatures: { insightsFeatures: { aiAgentFeatures } },
    ...extra,
  }) as unknown as IRoomMetadata;

const sessionRoom = (allowedParticipantIds: string[], extra: Record<string, unknown> = {}) =>
  metadata(
    {
      isAllow: true,
      sessionMode: AIAgentSessionMode.AI_AGENT_SESSION_MODE_CONTROLLED_USERS,
      autoSessionConfig: { allowedParticipantIds },
    },
    { isBreakoutRoom: true, ...extra },
  );

const openPerUserSessionRoom = () =>
  metadata(
    {
      isAllow: true,
      sessionMode: AIAgentSessionMode.AI_AGENT_SESSION_MODE_OPEN_PER_USER,
      autoSessionConfig: {},
    },
    { isBreakoutRoom: true },
  );

describe('isAIAgentSessionExportParticipant', () => {
  it('allows the named participant of a 1-on-1 session room', () => {
    expect(isAIAgentSessionExportParticipant(sessionRoom(['learner-1']), 'learner-1')).toBe(true);
  });

  it('rejects an observing admin or other observer', () => {
    expect(isAIAgentSessionExportParticipant(sessionRoom(['learner-1']), 'admin-1')).toBe(false);
  });

  it('rejects an empty controlled roster', () => {
    expect(isAIAgentSessionExportParticipant(sessionRoom([]), 'learner-1')).toBe(false);
  });

  it('allows the human participant of an open-per-user session room without a roster', () => {
    expect(isAIAgentSessionExportParticipant(openPerUserSessionRoom(), 'learner-1')).toBe(true);
  });

  it('rejects internal agent and bot identities', () => {
    expect(
      isAIAgentSessionExportParticipant(
        sessionRoom(['pnm_agent-ai_agent-1']),
        'pnm_agent-ai_agent-1',
      ),
    ).toBe(false);
    expect(isAIAgentSessionExportParticipant(sessionRoom(['RECORDER_BOT']), 'RECORDER_BOT')).toBe(
      false,
    );
    expect(
      isAIAgentSessionExportParticipant(openPerUserSessionRoom(), 'pnm_agent-ai_agent-1'),
    ).toBe(false);
    expect(isAIAgentSessionExportParticipant(openPerUserSessionRoom(), 'RECORDER_BOT')).toBe(false);
  });

  it('rejects a normal room, a per-user parent room and a disabled agent', () => {
    const normalRoom = metadata({
      isAllow: true,
      sessionMode: AIAgentSessionMode.AI_AGENT_SESSION_MODE_CONTROLLED_USERS,
      autoSessionConfig: { allowedParticipantIds: ['learner-1'] },
    });
    expect(isAIAgentSessionExportParticipant(normalRoom, 'learner-1')).toBe(false);

    const parentRoom = metadata({
      isAllow: true,
      sessionMode: AIAgentSessionMode.AI_AGENT_SESSION_MODE_OPEN_PER_USER,
      autoSessionConfig: { allowedParticipantIds: ['learner-1'] },
    });
    expect(isAIAgentSessionExportParticipant(parentRoom, 'learner-1')).toBe(false);

    const disabled = sessionRoom(['learner-1'], {});
    disabled.roomFeatures!.insightsFeatures!.aiAgentFeatures!.isAllow = false;
    expect(isAIAgentSessionExportParticipant(disabled, 'learner-1')).toBe(false);
  });

  it('rejects a missing user or metadata', () => {
    expect(isAIAgentSessionExportParticipant(sessionRoom(['learner-1']), undefined)).toBe(false);
    expect(isAIAgentSessionExportParticipant(undefined, 'learner-1')).toBe(false);
  });
});
