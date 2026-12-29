import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import {
  ChangeVisibilityResSchema,
  CommonResponseSchema,
  ExternalDisplayLinkReqSchema,
  ExternalDisplayLinkTask,
  ExternalMediaPlayerReqSchema,
  ExternalMediaPlayerTask,
} from 'plugnmeet-protocol-js';

import sendAPIRequest from '../../helpers/api/plugNmeetAPI';
import { store } from '../../store';

export interface StageActionResult {
  status: boolean;
  msg: string;
}

const sendStageApiRequest = async (path: string, body: Uint8Array): Promise<StageActionResult> => {
  const r = await sendAPIRequest(path, body, false, 'application/protobuf', 'arraybuffer');
  const res = fromBinary(CommonResponseSchema, new Uint8Array(r));
  return { status: res.status, msg: res.msg };
};

const sendChangeVisibility = async (patch: {
  visibleWhiteBoard?: boolean;
  visibleNotepad?: boolean;
}): Promise<StageActionResult> => {
  const currentRoom = store.getState().session.currentRoom;
  const body = create(ChangeVisibilityResSchema, {
    roomId: currentRoom.roomId,
    ...patch,
  });
  return sendStageApiRequest('changeVisibility', toBinary(ChangeVisibilityResSchema, body));
};

export const sendWhiteboardVisibility = (value: boolean): Promise<StageActionResult> =>
  sendChangeVisibility({ visibleWhiteBoard: value });

export const sendSharedNotepadVisibility = (value: boolean): Promise<StageActionResult> =>
  sendChangeVisibility({ visibleNotepad: value });

export const sendExternalMediaPlayerStart = async (url: string): Promise<StageActionResult> => {
  const body = create(ExternalMediaPlayerReqSchema, {
    task: ExternalMediaPlayerTask.START_PLAYBACK,
    url,
  });
  return sendStageApiRequest('externalMediaPlayer', toBinary(ExternalMediaPlayerReqSchema, body));
};

export const sendDisplayExternalLinkStart = async (url: string): Promise<StageActionResult> => {
  const body = create(ExternalDisplayLinkReqSchema, {
    task: ExternalDisplayLinkTask.START_EXTERNAL_LINK,
    url,
  });
  return sendStageApiRequest('externalDisplayLink', toBinary(ExternalDisplayLinkReqSchema, body));
};
