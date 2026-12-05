import { AIAgentRuntimeState } from 'plugnmeet-protocol-js';

import { isAIAgentSessionRoom } from '../../../helpers/aiAgentSession';
import type { IAIAgentState } from '../../../store/slices/interfaces/aiAgent';
import type { IRoomMetadata } from '../../../store/slices/interfaces/session';
import { isAIAgentRunning } from './ui/statusModel';

export interface IParticipantReadyGate {
  agent: IAIAgentState | null;
  notifiedSessionId: string;
  roomMetadata?: IRoomMetadata;
  isObserver: boolean;
  isRecorder: boolean;
  isMicSetupReady: boolean;
  showMicrophoneModal: boolean;
  canPlaybackAudio: boolean;
}

/**
 * The agent greets once per live session, and only after the participant's own
 * mic question is settled and room audio can actually play.
 */
export const shouldNotifyParticipantReady = (gate: IParticipantReadyGate): boolean => {
  const sessionId = gate.agent?.sessionId;
  return (
    !!sessionId &&
    gate.notifiedSessionId !== sessionId &&
    isAIAgentRunning(gate.agent) &&
    // A connecting agent is still preparing its knowledge, so it cannot greet yet.
    gate.agent?.state !== AIAgentRuntimeState.AI_AGENT_RUNTIME_STATE_CONNECTING &&
    isAIAgentSessionRoom(gate.roomMetadata) &&
    !gate.isObserver &&
    !gate.isRecorder &&
    gate.isMicSetupReady &&
    !gate.showMicrophoneModal &&
    gate.canPlaybackAudio
  );
};
