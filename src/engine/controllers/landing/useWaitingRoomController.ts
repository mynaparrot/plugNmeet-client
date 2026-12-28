import { useTranslation } from 'react-i18next';

import { useAppSelector } from '../../../store';
import { isAutoPerUserAISessionRoom } from '../../../helpers/aiAgentSession';

export interface WaitingRoomController {
  message: string;
  queuePosition: number;
  isAiSessionQueue: boolean;
}

export const useWaitingRoomController = (): WaitingRoomController => {
  const { t } = useTranslation();
  const waitingRoomMessage = useAppSelector(
    (state) =>
      state.session.currentRoom.metadata?.roomFeatures?.waitingRoomFeatures?.waitingRoomMsg,
  );
  const isAiSessionQueue = useAppSelector((state) =>
    isAutoPerUserAISessionRoom(state.session.currentRoom.metadata),
  );
  const queuePosition = useAppSelector((state) =>
    Number(state.session.currentUser?.metadata?.waitingQueueInfo?.position ?? 0),
  );

  return {
    message:
      waitingRoomMessage ||
      t(
        isAiSessionQueue
          ? 'ai-agent.notifications.waiting-for-session-slot'
          : 'notifications.waiting-for-approval',
      ),
    queuePosition,
    isAiSessionQueue,
  };
};
