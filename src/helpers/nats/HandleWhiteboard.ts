import { DataChannelMessage, DataMsgBodyType } from 'plugnmeet-protocol-js';

import { store } from '../../store';
import { getWhiteboardController } from '../../components/whiteboard/collab';
import { participantsSelector } from '../../store/slices/participantSlice';
import { isInternalParticipant } from '../aiAgentSession';
import { isAIAgentUserId } from '../../components/insights-ai/ai-agent/constants';
import {
  setWhiteboardCurrentPage,
  updateCurrentOfficeFilePages,
  updateCurrentWhiteboardOfficeFileId,
  updateMouseAppStateChanges,
} from '../../store/slices/whiteboard';

export default class HandleWhiteboard {
  public handleWhiteboardMsg = async (payload: DataChannelMessage) => {
    switch (payload.type) {
      case DataMsgBodyType.SCENE_UPDATE:
      case DataMsgBodyType.WHITEBOARD_SYNC_REQUEST:
      case DataMsgBodyType.WHITEBOARD_SYNC_RESPONSE:
      case DataMsgBodyType.POINTER_UPDATE:
        if (payload.binMessage && payload.binMessage.length > 0) {
          getWhiteboardController().handleMessage(
            payload.type,
            payload.binMessage,
            payload.fromUserId,
            payload.id,
            payload.message,
          );
        }
        break;
      case DataMsgBodyType.PAGE_CHANGE:
        if (this.shouldApplyPageOrFileChange(payload.fromUserId)) {
          store.dispatch(setWhiteboardCurrentPage(Number(payload.message)));
        }
        break;
      case DataMsgBodyType.FILE_CHANGE:
        if (this.shouldApplyPageOrFileChange(payload.fromUserId)) {
          const { fileId, page } = JSON.parse(payload.message) as {
            fileId: string;
            page: number;
          };
          store.dispatch(updateCurrentWhiteboardOfficeFileId({ fileId, page }));
        }
        break;
      case DataMsgBodyType.UPDATE_CURRENT_OFFICE_FILE_PAGES:
        if (!this.isCurrentUserPresenter()) {
          store.dispatch(updateCurrentOfficeFilePages(payload.message));
        }
        break;
      case DataMsgBodyType.WHITEBOARD_APP_STATE_CHANGE:
        if (!this.isCurrentUserPresenter()) {
          store.dispatch(updateMouseAppStateChanges(JSON.parse(payload.message)));
        }
        break;
    }
  };

  /** Page/file changes come from the presenter, or from the agent's tool runner while the AI agent presents. */
  private shouldApplyPageOrFileChange(fromUserId?: string) {
    if (this.isCurrentUserPresenter() || !fromUserId) {
      return false;
    }
    const participants = participantsSelector.selectAll(store.getState());
    const isPresenter = (match: (userId: string) => boolean) =>
      participants.some((p) => match(p.userId) && p.metadata?.isPresenter);
    if (isPresenter((userId) => userId === fromUserId)) {
      return true;
    }
    return !isInternalParticipant(fromUserId) && isPresenter(isAIAgentUserId);
  }

  private isCurrentUserPresenter() {
    return store.getState().session.currentUser?.metadata?.isPresenter;
  }
}
