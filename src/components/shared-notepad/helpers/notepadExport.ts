import { UNKNOWN_ERROR_MSG_KEY } from '../../../helpers/api/apiError';
import { buildUploadedFileDownloadUrl } from '../../../helpers/exportDownload';
import {
  isAIAgentSessionExportParticipant,
  isAIAgentSessionRoom,
} from '../../../helpers/aiAgentSession';
import type { ICurrentUser, IRoomMetadata } from '../../../store/slices/interfaces/session';
import type { WhiteboardFileConversionRes } from '../../../store/slices/interfaces/whiteboard';

export type NotepadExportType = 'pdf' | 'docx';

/**
 * How an export reaches its user. `room` lets the server publish the file in the
 * public chat, `direct` only hands it to the exporting user, and `none` keeps the
 * notepad at Markdown. Mirrors b-server's `CanExportNotepad`.
 */
export type NotepadExportMode = 'room' | 'direct' | 'none';

export const getNotepadExportMode = (
  roomMetadata?: IRoomMetadata,
  user?: ICurrentUser,
): NotepadExportMode => {
  if (isAIAgentSessionRoom(roomMetadata)) {
    // The agent is the presenter of its own session, so only its human
    // participant may export there; observers get nothing.
    return isAIAgentSessionExportParticipant(roomMetadata, user?.userId) ? 'direct' : 'none';
  }
  return user?.metadata?.isAdmin && user?.metadata?.isPresenter ? 'room' : 'none';
};

/** The server appends the extension, so the name carries no suffix. */
export const buildNotepadExportFileName = (now: number = Date.now()): string =>
  `shared-notepad-${now}`;

export interface NotepadImagePolicy {
  /** Origin of the meeting UI; relative image URLs resolve against it. */
  pageOrigin: string;
  /** plugNmeet server root, which may live on another origin than the UI. */
  serverUrl?: string;
}

/** `embedded` may be sent as is, `fetchable` may be read into a data URL, the rest becomes a placeholder. */
export type NotepadImageKind = 'embedded' | 'fetchable' | 'external';

/** The only data images b-server accepts. */
const EMBEDDED_IMAGE = /^data:image\/(?:png|jpeg|gif|webp);base64,/i;
const SAFE_IMAGE_MIME = /^image\/(?:png|jpeg|gif|webp)$/i;

const originOf = (url?: string): string | undefined => {
  try {
    return url ? new URL(url).origin : undefined;
  } catch {
    return undefined;
  }
};

const fetchableOrigins = (policy: NotepadImagePolicy): string[] =>
  [originOf(policy.pageOrigin), originOf(policy.serverUrl)].filter(
    (origin): origin is string => !!origin,
  );

/**
 * Decides whether an `<img src>` of the notepad may be embedded into the export
 * payload. Only same-origin (UI or plugNmeet server) and blob images can be read
 * into a data URL; anything else is left to the caller to replace, so no remote
 * URL ever reaches the backend or a third party.
 */
export const classifyNotepadImageSrc = (
  src: string,
  policy: NotepadImagePolicy,
): NotepadImageKind => {
  const value = src.trim();
  if (!value) {
    return 'external';
  }
  if (EMBEDDED_IMAGE.test(value)) {
    return 'embedded';
  }
  if (value.startsWith('blob:')) {
    return 'fetchable';
  }

  let url: URL;
  try {
    url = new URL(value, originOf(policy.pageOrigin));
  } catch {
    return 'external';
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return 'external';
  }
  return fetchableOrigins(policy).includes(url.origin) ? 'fetchable' : 'external';
};

export const toNotepadImagePlaceholder = (
  alt: string | null | undefined,
  label: string,
): string => {
  const text = alt?.trim();
  return text ? `[${label}: ${text}]` : `[${label}]`;
};

const readBlobAsDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error('failed to read image'));
    reader.readAsDataURL(blob);
  });

/** Reads a same-origin image into a data URL; null when it cannot be embedded. */
const toDataUrl = async (src: string, fetchImpl: typeof fetch): Promise<string | null> => {
  try {
    const res = await fetchImpl(src, { credentials: 'same-origin' });
    if (!res.ok) {
      return null;
    }
    const blob = await res.blob();
    if (!SAFE_IMAGE_MIME.test(blob.type)) {
      return null;
    }
    const dataUrl = await readBlobAsDataUrl(blob);
    return EMBEDDED_IMAGE.test(dataUrl) ? dataUrl : null;
  } catch {
    return null;
  }
};

export interface PrepareNotepadExportOptions extends NotepadImagePolicy {
  /** Text of the placeholder that replaces an image which cannot be embedded. */
  placeholderLabel: string;
  fetchImpl?: typeof fetch;
}

export interface NotepadExportHTML {
  html: string;
  /** Number of images that had to be replaced by the placeholder. */
  unavailableImages: number;
}

/**
 * Rewrites the notepad HTML snapshot so the backend only ever sees embedded
 * images. Images that cannot be embedded are replaced by a visible placeholder
 * instead of being dropped silently or leaked to the server as a remote URL.
 */
export const prepareNotepadExportHTML = async (
  html: string,
  options: PrepareNotepadExportOptions,
): Promise<NotepadExportHTML> => {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const fetchImpl = options.fetchImpl ?? fetch;
  let unavailableImages = 0;

  for (const image of Array.from(doc.body.querySelectorAll('img'))) {
    const src = image.getAttribute('src') ?? '';
    const kind = classifyNotepadImageSrc(src, options);
    if (kind === 'embedded') {
      continue;
    }

    const dataUrl = kind === 'fetchable' ? await toDataUrl(src, fetchImpl) : null;
    if (dataUrl) {
      image.setAttribute('src', dataUrl);
      continue;
    }

    const placeholder = doc.createElement('span');
    placeholder.textContent = toNotepadImagePlaceholder(
      image.getAttribute('alt'),
      options.placeholderLabel,
    );
    image.replaceWith(placeholder);
    unavailableImages += 1;
  }

  return { html: doc.body.innerHTML, unavailableImages };
};

export type NotepadExportResult =
  | { ok: true; downloadUrl: string }
  | { ok: false; errorKey: string };

export interface NotepadHandoffEligibility {
  exportMode: NotepadExportMode;
  /** Whiteboard feature of the room (`whiteboardFeatures.isAllow`). */
  whiteboardAllowed: boolean;
  /** An AI agent owns the workspace, so no one may change the board from here. */
  workspaceControlledByAIAgent: boolean;
}

/**
 * Whether "Add to whiteboard" may be offered. `room` mode already means an admin
 * who is also the presenter of a normal room; b-server still re-checks that.
 */
export const canHandoffNotepadToWhiteboard = (eligible: NotepadHandoffEligibility): boolean =>
  eligible.exportMode === 'room' &&
  eligible.whiteboardAllowed &&
  !eligible.workspaceControlledByAIAgent;

export type NotepadHandoffResult =
  /** Converted in time: the pages are ready to register locally. */
  | { ok: true; status: 'added'; file: WhiteboardFileConversionRes }
  /** The server kept converting; the new file arrives through its normal flow. */
  | { ok: true; status: 'converting' }
  | { ok: false; errorKey: string };

/**
 * Maps the JSON `WhiteboardFileConversionRes` of `sharedNotepad/exportToWhiteboard`.
 * A finished conversion carries the file identity and its page count; a timeout
 * only reports `status: true` with the conversion-started message.
 */
export const toNotepadHandoffResult = (res: unknown): NotepadHandoffResult => {
  const value = (res ?? {}) as Partial<WhiteboardFileConversionRes>;
  if (value.status !== true) {
    return { ok: false, errorKey: value.msg || UNKNOWN_ERROR_MSG_KEY };
  }

  const totalPages = value.totalPages ?? 0;
  if (value.fileId && value.filePath && totalPages > 0) {
    return {
      ok: true,
      status: 'added',
      file: {
        status: true,
        msg: value.msg ?? '',
        fileName: value.fileName ?? '',
        fileId: value.fileId,
        filePath: value.filePath,
        totalPages,
      },
    };
  }
  return { ok: true, status: 'converting' };
};

/** Maps a protobuf `UploadedFileRes` to the download URL, or to its error key. */
export const toNotepadExportResult = (
  res: { status?: boolean; msg?: string; filePath?: string } | undefined,
  serverUrl: string,
): NotepadExportResult => {
  if (res?.status && res.filePath) {
    return { ok: true, downloadUrl: buildUploadedFileDownloadUrl(serverUrl, res.filePath) };
  }
  return { ok: false, errorKey: res?.msg || UNKNOWN_ERROR_MSG_KEY };
};
