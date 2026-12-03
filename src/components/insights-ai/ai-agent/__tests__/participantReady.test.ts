import { describe, expect, it, vi } from 'vitest';
import { AIAgentRuntimeState } from 'plugnmeet-protocol-js';

import type { IRoomMetadata } from '../../../../store/slices/interfaces/session';
import type { IAIAgentState } from '../../../../store/slices/interfaces/aiAgent';

// The status model pulls in the i18n instance, which needs a browser window.
vi.mock('../../../../helpers/i18n', () => ({ default: { t: (key: string) => key } }));

import { IParticipantReadyGate, shouldNotifyParticipantReady } from '../participantReady';

/*
 * The greeting must open only once per live session, and only for a participant
 * who has actually settled their mic and can hear the agent.
 */

const sessionRoom = (isAllow = true): IRoomMetadata =>
  ({
    isBreakoutRoom: true,
    roomFeatures: { insightsFeatures: { aiAgentFeatures: { isAllow } } },
  }) as unknown as IRoomMetadata;

const agent = (overrides: Partial<IAIAgentState> = {}): IAIAgentState => ({
  sessionId: 's1',
  agentUserId: 'pnm_agent-ai_agent-1',
  agentName: 'Tutor',
  state: AIAgentRuntimeState.AI_AGENT_RUNTIME_STATE_LISTENING,
  isSpeaking: false,
  toolInProgress: '',
  startedAt: 0,
  reason: '',
  traceId: '',
  ...overrides,
});

const gate = (overrides: Partial<IParticipantReadyGate> = {}): IParticipantReadyGate => ({
  agent: agent(),
  notifiedSessionId: '',
  roomMetadata: sessionRoom(),
  isObserver: false,
  isRecorder: false,
  isMicSetupReady: true,
  showMicrophoneModal: false,
  canPlaybackAudio: true,
  ...overrides,
});

describe('shouldNotifyParticipantReady', () => {
  it('fires once for a ready participant in a live AI agent session room', () => {
    expect(shouldNotifyParticipantReady(gate())).toBe(true);
  });

  it('stays quiet when no agent is live, or it already has a session id', () => {
    expect(shouldNotifyParticipantReady(gate({ agent: null }))).toBe(false);
    expect(shouldNotifyParticipantReady(gate({ agent: agent({ sessionId: '' }) }))).toBe(false);
  });

  it('never repeats for the session it already notified', () => {
    expect(shouldNotifyParticipantReady(gate({ notifiedSessionId: 's1' }))).toBe(false);
    expect(shouldNotifyParticipantReady(gate({ notifiedSessionId: 's0' }))).toBe(true);
  });

  it('waits until the agent finished connecting', () => {
    expect(
      shouldNotifyParticipantReady(
        gate({ agent: agent({ state: AIAgentRuntimeState.AI_AGENT_RUNTIME_STATE_CONNECTING }) }),
      ),
    ).toBe(false);
    expect(
      shouldNotifyParticipantReady(
        gate({ agent: agent({ state: AIAgentRuntimeState.AI_AGENT_RUNTIME_STATE_LISTENING }) }),
      ),
    ).toBe(true);
  });

  it('ignores a stopped agent, or a room that is not an AI session room', () => {
    expect(
      shouldNotifyParticipantReady(
        gate({ agent: agent({ state: AIAgentRuntimeState.AI_AGENT_RUNTIME_STATE_STOPPED }) }),
      ),
    ).toBe(false);
    expect(shouldNotifyParticipantReady(gate({ roomMetadata: undefined }))).toBe(false);
    expect(shouldNotifyParticipantReady(gate({ roomMetadata: sessionRoom(false) }))).toBe(false);
  });

  it('skips observers and recorders', () => {
    expect(shouldNotifyParticipantReady(gate({ isObserver: true }))).toBe(false);
    expect(shouldNotifyParticipantReady(gate({ isRecorder: true }))).toBe(false);
  });

  it('waits for the mic setup to settle and the picker to close', () => {
    expect(shouldNotifyParticipantReady(gate({ isMicSetupReady: false }))).toBe(false);
    expect(shouldNotifyParticipantReady(gate({ showMicrophoneModal: true }))).toBe(false);
  });

  it('waits until room audio can be played', () => {
    expect(shouldNotifyParticipantReady(gate({ canPlaybackAudio: false }))).toBe(false);
  });
});
