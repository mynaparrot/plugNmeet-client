import { COLORS_DEFAULT } from '@blocknote/core';

import { UNKNOWN_ERROR_MSG_KEY } from '../../../helpers/api/apiError';
import {
  isAIAgentSessionExportParticipant,
  isAIAgentSessionRoom,
} from '../../../helpers/aiAgentSession';
import type { ICurrentUser, IRoomMetadata } from '../../../store/slices/interfaces/session';
import type { WhiteboardFileConversionRes } from '../../../store/slices/interfaces/whiteboard';

export type NotepadExportType = 'pdf' | 'docx';

/**
 * How an export reaches its user. `room` lets an admin who is also the presenter
 * export in a normal room, `agentic` lets the human participant of a 1-on-1 AI
 * agent session room export, and `none` keeps the notepad at Markdown. Every
 * export shares the file link only in the chat of the exporting participant.
 * Mirrors b-server's `CanExportNotepad`.
 */
export type NotepadExportMode = 'room' | 'agentic' | 'none';

export const getNotepadExportMode = (
  roomMetadata?: IRoomMetadata,
  user?: ICurrentUser,
): NotepadExportMode => {
  if (isAIAgentSessionRoom(roomMetadata)) {
    // The agent is the presenter of its own session, so only its human
    // participant may export there; observers get nothing.
    return isAIAgentSessionExportParticipant(roomMetadata, user?.userId) ? 'agentic' : 'none';
  }
  return user?.metadata?.isAdmin && user?.metadata?.isPresenter ? 'room' : 'none';
};

/** The server appends the extension, so the name carries no suffix. */
export const buildNotepadExportFileName = (now: number = Date.now()): string =>
  `shared-notepad-${now}`;

export interface NotepadImagePolicy {
  /** Origin of the meeting UI; relative image URLs resolve against it. */
  pageOrigin: string;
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

/**
 * Embedded images pass through, HTTP(S)/blob images are fetched by the browser into data
 * URLs, and unsupported sources become placeholders; only data URLs are sent to the backend.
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
  return 'fetchable';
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

/**
 * Reads an HTTP(S) or blob image into a data URL; null when it cannot be embedded,
 * i.e. a CORS/network failure, a non-OK response, or a non-image body.
 */
export const fetchNotepadImageAsDataUrl = async (
  src: string,
  fetchImpl: typeof fetch,
): Promise<string | null> => {
  try {
    const res = await fetchImpl(src, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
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

/** Alignment values b-server accepts as `text-align`. */
const NOTEPAD_ALIGNMENTS = new Set(['left', 'center', 'right', 'justify']);

/** Editor-only attributes of BlockNote markup; none of them belongs in an export. */
const NOTEPAD_EDITOR_ATTRIBUTES = new Set(['class', 'id', 'contenteditable', 'draggable']);

/** A divider is ignored by the converter as `<hr>`, but not as a bordered empty paragraph. */
const NOTEPAD_DIVIDER_STYLE = 'border-top: 1px solid #cccccc';

/** Palette attributes of BlockNote's table cells. */
const NOTEPAD_PALETTE_ATTRIBUTES: [string, string, 'text' | 'background'][] = [
  ['data-text-color', 'color', 'text'],
  ['data-background-color', 'background-color', 'background'],
];

/** Palette markers of BlockNote's inline spans, which carry the name in `data-value`. */
const NOTEPAD_PALETTE_STYLE_TYPES: Record<string, [string, 'text' | 'background']> = {
  textColor: ['color', 'text'],
  backgroundColor: ['background-color', 'background'],
};

/** Palette name to the color of core's light theme; unknown names are dropped, never passed through. */
const paletteColor = (
  name: string | undefined,
  kind: 'text' | 'background',
): string | undefined => {
  const color = name ? COLORS_DEFAULT[name]?.[kind] : undefined;
  return typeof color === 'string' ? color : undefined;
};

/** Applies a palette name as a declaration; false when the name is not a known color. */
const applyPaletteColor = (
  element: HTMLElement,
  property: string,
  kind: 'text' | 'background',
  name: string | null,
): boolean => {
  const color = paletteColor(name ?? undefined, kind);
  if (!color) {
    return false;
  }
  element.style.setProperty(property, color);
  return true;
};

/** Re-serializes the inline declarations, so every DOM implementation writes them alike. */
const writeInlineStyle = (element: HTMLElement): void => {
  const declarations = element.style.cssText.replace(/;\s*$/, '');
  if (declarations) {
    element.setAttribute('style', declarations);
  } else {
    element.removeAttribute('style');
  }
};

/** Moves the alignment and palette attributes of an element into inline declarations. */
const normalizeElementStyle = (element: HTMLElement): boolean => {
  let styled = false;
  const alignment = (element.getAttribute('data-text-alignment') ?? '').toLowerCase();
  if (NOTEPAD_ALIGNMENTS.has(alignment)) {
    element.style.setProperty('text-align', alignment);
    styled = true;
  }

  for (const [attribute, property, kind] of NOTEPAD_PALETTE_ATTRIBUTES) {
    if (applyPaletteColor(element, property, kind, element.getAttribute(attribute))) {
      styled = true;
    }
  }

  const styleType = NOTEPAD_PALETTE_STYLE_TYPES[element.getAttribute('data-style-type') ?? ''];
  if (element.tagName === 'SPAN' && styleType) {
    const [property, kind] = styleType;
    if (applyPaletteColor(element, property, kind, element.getAttribute('data-value'))) {
      styled = true;
    }
  }
  return styled;
};

/** Drops the editor-only attributes and every remaining `data-*` one. */
const removeEditorAttributes = (element: Element): void => {
  for (const { name } of Array.from(element.attributes)) {
    const attribute = name.toLowerCase();
    if (NOTEPAD_EDITOR_ATTRIBUTES.has(attribute) || attribute.startsWith('data-')) {
      element.removeAttribute(name);
    }
  }
};

const toNotepadDivider = (doc: Document): HTMLElement => {
  const paragraph = doc.createElement('p');
  paragraph.setAttribute('style', NOTEPAD_DIVIDER_STYLE);
  paragraph.innerHTML = '&nbsp;';
  return paragraph;
};

const normalizeElement = (element: Element, doc: Document): void => {
  if (element.tagName === 'HR') {
    element.replaceWith(toNotepadDivider(doc));
    return;
  }
  if (element instanceof HTMLElement && normalizeElementStyle(element)) {
    writeInlineStyle(element);
  }
  removeEditorAttributes(element);
};

/**
 * Turns BlockNote's semantic HTML into markup a converter can render: alignment and
 * palette colors become inline declarations, editor attributes are removed, and a
 * divider becomes the bordered paragraph LibreOffice keeps. The markup is parsed into
 * a real document, so attribute values and quoting survive unchanged.
 */
export const normalizeNotepadExportHTML = (html: string): string => {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  for (const element of Array.from(doc.body.querySelectorAll('*'))) {
    normalizeElement(element, doc);
  }
  return doc.body.innerHTML;
};

export interface NotepadImageSize {
  width: number;
  height: number;
}

/** Measures an embedded image; null when it cannot be read. */
export type NotepadImageSizeLoader = (dataUrl: string) => Promise<NotepadImageSize | null>;

/**
 * The printable width of an A4 page inside the server's margins: a wider image
 * would run past the page, so every exported image is scaled down to fit it.
 */
const NOTEPAD_IMAGE_MAX_WIDTH = 660;

/** The height bound of the server policy: a taller image is not exported at all. */
const NOTEPAD_IMAGE_MAX_HEIGHT = 9999;

/** A plain decimal number, which is all an HTML width or height attribute may carry. */
const NOTEPAD_POSITIVE_INTEGER = /^\d+$/;

const toPositiveInteger = (value: string | number | null | undefined): number | undefined => {
  const text = typeof value === 'number' ? String(value) : (value ?? '').trim();
  if (!NOTEPAD_POSITIVE_INTEGER.test(text)) {
    return undefined;
  }
  const parsed = Number(text);
  return parsed > 0 ? parsed : undefined;
};

/**
 * Both dimensions are exported, because LibreOffice ignores a width without a
 * height: the requested width (BlockNote's `previewWidth`) or the natural one is
 * clamped to the printable page width, and the height follows the natural aspect
 * ratio. Null when the image has no measurable size or the height it would need
 * exceeds the server's bound, so it becomes a placeholder instead of a broken or
 * visibly distorted image.
 */
export const calculateNotepadImageSize = (image: {
  naturalWidth?: string | number | null;
  naturalHeight?: string | number | null;
  requestedWidth?: string | number | null;
}): NotepadImageSize | null => {
  const naturalWidth = toPositiveInteger(image.naturalWidth);
  const naturalHeight = toPositiveInteger(image.naturalHeight);
  if (!naturalWidth || !naturalHeight) {
    return null;
  }

  const width = Math.min(
    toPositiveInteger(image.requestedWidth) ?? naturalWidth,
    NOTEPAD_IMAGE_MAX_WIDTH,
  );
  const height = Math.round((naturalHeight * width) / naturalWidth);
  if (height > NOTEPAD_IMAGE_MAX_HEIGHT) {
    return null;
  }
  return { width, height: Math.max(height, 1) };
};

/** Measures an embedded image with the browser's decoder; null when it cannot be read. */
const decodeNotepadImageSize: NotepadImageSizeLoader = async (dataUrl) => {
  try {
    const image = new Image();
    image.src = dataUrl;
    await image.decode();
    return { width: image.naturalWidth, height: image.naturalHeight };
  } catch {
    return null;
  }
};

const readNotepadAlignment = (element: Element | null): string | undefined => {
  const alignment = element instanceof HTMLElement ? element.style.textAlign.toLowerCase() : '';
  return NOTEPAD_ALIGNMENTS.has(alignment) ? alignment : undefined;
};

/** Drops an alignment the surrounding block carries instead of the element itself. */
const clearNotepadAlignment = (element: Element | null): void => {
  if (!(element instanceof HTMLElement)) {
    return;
  }
  element.style.removeProperty('text-align');
  writeInlineStyle(element);
};

/** A block the converter aligns through; without an alignment it carries no style at all. */
const toNotepadBlock = (doc: Document, alignment?: string): HTMLElement => {
  const block = doc.createElement('div');
  if (alignment) {
    block.setAttribute('style', `text-align: ${alignment}`);
  }
  return block;
};

/**
 * Replaces the editor's `figure`/`figcaption` with markup the converter lays out
 * reliably: an aligned div holding the image, followed by an aligned div holding
 * the caption as emphasised text. The caption content moves as it is, so no
 * caption is ever re-parsed from a string.
 */
const toNotepadFigureBlocks = (figure: Element, doc: Document): void => {
  const caption = figure.querySelector('figcaption');
  const alignment =
    readNotepadAlignment(figure) ?? readNotepadAlignment(figure.querySelector('img'));

  const imageBlock = toNotepadBlock(doc, alignment);
  for (const child of Array.from(figure.childNodes)) {
    if (child !== caption) {
      imageBlock.append(child);
    }
  }
  for (const image of Array.from(imageBlock.querySelectorAll('img'))) {
    clearNotepadAlignment(image);
  }

  const blocks: HTMLElement[] = [];
  if (imageBlock.hasChildNodes()) {
    blocks.push(imageBlock);
  }
  if (caption?.textContent?.trim()) {
    const captionBlock = toNotepadBlock(doc, alignment);
    const text = doc.createElement('em');
    text.append(...Array.from(caption.childNodes));
    captionBlock.append(text);
    blocks.push(captionBlock);
  }
  // The empty figure and its caption wrapper go with it.
  figure.replaceWith(...blocks);
};

/**
 * Applies the image layout LibreOffice needs: an alignment that the editor put on
 * an image or its figure moves onto a block around it, because the converter
 * aligns an image through its parent. A bare image without an alignment stays
 * where it is.
 */
const normalizeNotepadImageLayout = (doc: Document): void => {
  for (const figure of Array.from(doc.body.querySelectorAll('figure'))) {
    toNotepadFigureBlocks(figure, doc);
  }
  for (const image of Array.from(doc.body.querySelectorAll('img'))) {
    const alignment = readNotepadAlignment(image);
    if (!alignment) {
      continue;
    }
    clearNotepadAlignment(image);
    const block = toNotepadBlock(doc, alignment);
    image.replaceWith(block);
    block.append(image);
  }
};

export interface PrepareNotepadExportOptions extends NotepadImagePolicy {
  /** Text of the placeholder that replaces an image which cannot be embedded. */
  placeholderLabel: string;
  fetchImpl?: typeof fetch;
  /** Measures an embedded image; defaults to the decoder of the browser. */
  loadImageSize?: NotepadImageSizeLoader;
}

export interface NotepadExportHTML {
  html: string;
  /** Number of images that had to be replaced by the placeholder. */
  unavailableImages: number;
}

/**
 * Rewrites the notepad HTML snapshot so the backend only ever sees embedded
 * images of a known size. Each image is then measured and exported with both
 * dimensions, its alignment moves onto a block around it, and a caption becomes
 * emphasised text. Images that cannot be embedded or measured are replaced by a
 * visible placeholder instead of being dropped silently, leaked to the server as
 * a remote URL, or rendered as a broken image.
 */
export const prepareNotepadExportHTML = async (
  html: string,
  options: PrepareNotepadExportOptions,
): Promise<NotepadExportHTML> => {
  const doc = new DOMParser().parseFromString(normalizeNotepadExportHTML(html), 'text/html');
  const fetchImpl = options.fetchImpl ?? fetch;
  const loadImageSize = options.loadImageSize ?? decodeNotepadImageSize;
  let unavailableImages = 0;

  const replaceWithPlaceholder = (image: Element): void => {
    const placeholder = doc.createElement('span');
    placeholder.textContent = toNotepadImagePlaceholder(
      image.getAttribute('alt'),
      options.placeholderLabel,
    );
    image.replaceWith(placeholder);
    unavailableImages += 1;
  };

  for (const image of Array.from(doc.body.querySelectorAll('img'))) {
    const src = image.getAttribute('src') ?? '';
    const kind = classifyNotepadImageSrc(src, options);
    if (kind !== 'embedded') {
      const dataUrl =
        kind === 'fetchable' ? await fetchNotepadImageAsDataUrl(src, fetchImpl) : null;
      if (!dataUrl) {
        replaceWithPlaceholder(image);
        continue;
      }
      image.setAttribute('src', dataUrl);
    }

    // The width attribute of the editor image is the `previewWidth` of BlockNote.
    const requestedWidth = image.getAttribute('width');
    const measured = await loadImageSize(image.getAttribute('src') ?? '');
    const size = calculateNotepadImageSize({
      naturalWidth: measured?.width,
      naturalHeight: measured?.height,
      requestedWidth,
    });
    if (!size) {
      replaceWithPlaceholder(image);
      continue;
    }
    image.setAttribute('width', String(size.width));
    image.setAttribute('height', String(size.height));
  }

  normalizeNotepadImageLayout(doc);

  return { html: doc.body.innerHTML, unavailableImages };
};

export type NotepadExportResult = { ok: true } | { ok: false; errorKey: string };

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

/** Maps a protobuf `UploadedFileRes` to its success, or to its error key. */
export const toNotepadExportResult = (
  res: { status?: boolean; msg?: string } | undefined,
): NotepadExportResult => {
  if (res?.status) {
    return { ok: true };
  }
  return { ok: false, errorKey: res?.msg || UNKNOWN_ERROR_MSG_KEY };
};
