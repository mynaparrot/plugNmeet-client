import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import {
  NotepadExportFormat,
  NotepadExportReqSchema,
  UploadedFileResSchema,
} from 'plugnmeet-protocol-js';

import sendAPIRequest from '../../../helpers/api/plugNmeetAPI';
import { getPnmApiError, UNKNOWN_ERROR_MSG_KEY } from '../../../helpers/api/apiError';
import { getConfigValue } from '../../../helpers/utils';
import {
  toNotepadExportResult,
  toNotepadHandoffResult,
  type NotepadExportResult,
  type NotepadExportType,
  type NotepadHandoffResult,
} from './notepadExport';

export const getNotepadServerUrl = (): string =>
  getConfigValue<string>('serverUrl', 'http://localhost:8080', 'PLUG_N_MEET_SERVER_URL');

export interface NotepadExportRequest {
  format: NotepadExportType;
  html: string;
  fileName: string;
}

/**
 * Sends the prepared notepad HTML to b-server. A normal room answers with the
 * file it shared in the public chat, a 1-on-1 AI agent session only with the
 * path this user may download.
 */
export const exportNotepadDocument = async (
  params: NotepadExportRequest,
): Promise<NotepadExportResult> => {
  const serverUrl = getNotepadServerUrl();
  const req = create(NotepadExportReqSchema, {
    format: params.format === 'pdf' ? NotepadExportFormat.PDF : NotepadExportFormat.DOCX,
    html: params.html,
    fileName: params.fileName,
  });

  try {
    const raw = await sendAPIRequest(
      'sharedNotepad/export',
      toBinary(NotepadExportReqSchema, req),
      false,
      'application/protobuf',
      'arraybuffer',
    );

    const apiError = getPnmApiError(raw);
    if (apiError) {
      return { ok: false, errorKey: apiError.msg || UNKNOWN_ERROR_MSG_KEY };
    }

    return toNotepadExportResult(fromBinary(UploadedFileResSchema, new Uint8Array(raw)), serverUrl);
  } catch (error) {
    console.error('Notepad export failed', error);
    return { ok: false, errorKey: UNKNOWN_ERROR_MSG_KEY };
  }
};

/**
 * Hands the prepared notepad HTML to b-server so it can turn it into whiteboard
 * pages. The notepad PDF stays internal: it is neither shared in the chat nor
 * registered as a room file, and the board is not switched to the new file.
 */
export const handoffNotepadToWhiteboard = async (params: {
  html: string;
  fileName: string;
}): Promise<NotepadHandoffResult> => {
  const req = create(NotepadExportReqSchema, {
    format: NotepadExportFormat.PDF,
    html: params.html,
    fileName: params.fileName,
  });

  try {
    // Answers with the JSON conversion result, which reports a started
    // background conversion as a success without a file identity.
    const raw = await sendAPIRequest(
      'sharedNotepad/exportToWhiteboard',
      toBinary(NotepadExportReqSchema, req),
      false,
      'application/protobuf',
      'json',
    );

    const apiError = getPnmApiError(raw);
    if (apiError) {
      return { ok: false, errorKey: apiError.msg || UNKNOWN_ERROR_MSG_KEY };
    }

    return toNotepadHandoffResult(raw);
  } catch (error) {
    console.error('Notepad handoff to whiteboard failed', error);
    return { ok: false, errorKey: UNKNOWN_ERROR_MSG_KEY };
  }
};
