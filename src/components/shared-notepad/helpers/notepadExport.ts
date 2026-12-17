import { COLORS_DEFAULT, exportImageToDataURL } from '@blocknote/core';
import { renderDiagramToImage } from '@blocknote/diagram-block';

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

/** The LaTeX source of an exported display formula: TeX annotation, alttext, or its text. */
const readNotepadMathSource = (math: Element): string => {
  for (const annotation of Array.from(math.getElementsByTagName('annotation'))) {
    if (annotation.getAttribute('encoding') !== 'application/x-tex') {
      continue;
    }
    const latex = annotation.textContent?.trim();
    if (latex) {
      return latex;
    }
  }
  return (math.getAttribute('alttext') ?? math.textContent ?? '').trim();
};

/** The readable `$$` source block a formula falls back to when it cannot be printed as a figure. */
const toNotepadMathSourceBlock = (doc: Document, source: string): HTMLElement => {
  const block = doc.createElement('p');
  ['$$', ...source.split(/\r?\n/), '$$'].forEach((line, index) => {
    if (index > 0) {
      block.append(doc.createElement('br'));
    }
    block.append(doc.createTextNode(line));
  });
  return block;
};

/**
 * Replaces every exported display formula with its readable `$$` source block,
 * because the PDF/DOCX converters cannot render MathML. HTML without a display
 * formula is returned unchanged, so existing note exports stay as they are.
 */
export const replaceNotepadMathWithSource = (html: string): string => {
  if (!/<math[\s/>]/i.test(html)) {
    return html;
  }

  const doc = new DOMParser().parseFromString(html, 'text/html');
  for (const math of Array.from(doc.body.querySelectorAll('math'))) {
    if (math.getAttribute('display') !== 'block') {
      continue;
    }
    math.replaceWith(toNotepadMathSourceBlock(doc, readNotepadMathSource(math)));
  }
  return doc.body.innerHTML;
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

/** Class and language attribute a Mermaid diagram block exports with. */
const NOTEPAD_DIAGRAM_CLASS = 'language-mermaid';
const NOTEPAD_DIAGRAM_LANGUAGE = 'mermaid';

/** The only description of a diagram a converter can show. */
const NOTEPAD_DIAGRAM_ALT = 'Diagram';

/**
 * Diagrams are rasterized at twice their natural size to stay sharp in print;
 * the renderer still reports the natural dimensions.
 */
const NOTEPAD_DIAGRAM_SCALE = 2;

/** Server policy: at most 25 Mpx per figure and 50 Mpx across the export. */
const NOTEPAD_FIGURE_MAX_PIXELS = 25_000_000;
const NOTEPAD_FIGURE_MAX_TOTAL_PIXELS = 50_000_000;

/**
 * Base64 grows an image by a third, so 3 MB of data URLs keep the export HTML
 * inside the server's 4 MiB bound and its decoded images far below 8 MiB.
 */
const NOTEPAD_FIGURE_MAX_TOTAL_DATA_URL = 3_000_000;

/** A diagram rasterized to a data URL, with the natural size of the diagram. */
export interface NotepadRenderedDiagram {
  dataUrl: string;
  width: number;
  height: number;
}

/** Renders Mermaid source at `scale` times its natural size; null when it cannot. */
export type NotepadDiagramRenderer = (
  source: string,
  scale: number,
) => Promise<NotepadRenderedDiagram | null>;

/** Draws with BlockNote's browser renderer, which is the only one that can run Mermaid. */
const renderNotepadDiagram: NotepadDiagramRenderer = async (source, scale) => {
  try {
    const result = await renderDiagramToImage(source, scale);
    if (!('image' in result)) {
      return null;
    }
    const { width, height } = result.image;
    const dataUrl = exportImageToDataURL(result.image);
    return EMBEDDED_IMAGE.test(dataUrl) ? { dataUrl, width, height } : null;
  } catch {
    return null;
  }
};

/** A figure that cannot be rendered stays the readable source it was. */
const renderNotepadFigureSafely = async (
  source: string,
  renderFigure: NotepadDiagramRenderer,
  scale: number,
): Promise<NotepadRenderedDiagram | null> => {
  if (!source) {
    return null;
  }
  try {
    return await renderFigure(source, scale);
  } catch {
    return null;
  }
};

/** What an export has spent so far of the images the server allows it to carry. */
export interface NotepadFigureBudget {
  pixels: number;
  dataUrlLength: number;
}

/** Reserves the room a figure needs; false when the export cannot carry it. */
const reserveNotepadFigureBudget = (
  figure: NotepadRenderedDiagram,
  budget: NotepadFigureBudget,
  scale: number,
): boolean => {
  const pixels = Math.round(figure.width * scale) * Math.round(figure.height * scale);
  const dataUrlLength = budget.dataUrlLength + figure.dataUrl.length;
  const totalPixels = budget.pixels + pixels;
  if (
    pixels > NOTEPAD_FIGURE_MAX_PIXELS ||
    totalPixels > NOTEPAD_FIGURE_MAX_TOTAL_PIXELS ||
    dataUrlLength > NOTEPAD_FIGURE_MAX_TOTAL_DATA_URL
  ) {
    return false;
  }
  budget.pixels = totalPixels;
  budget.dataUrlLength = dataUrlLength;
  return true;
};

/** A `code` element of the diagram block; the language is in the class or the attribute. */
const isNotepadDiagramCode = (element: Element): boolean =>
  element.classList.contains(NOTEPAD_DIAGRAM_CLASS) ||
  element.getAttribute('data-language')?.trim().toLowerCase() === NOTEPAD_DIAGRAM_LANGUAGE;

/** A centered figure holding the PNG, which is the only shape the sanitizer keeps. */
const toNotepadFigure = (
  doc: Document,
  figure: NotepadRenderedDiagram,
  size: NotepadImageSize,
  alt: string,
): HTMLElement => {
  const block = toNotepadBlock(doc, 'center');
  const image = doc.createElement('img');
  image.setAttribute('src', figure.dataUrl);
  image.setAttribute('width', String(size.width));
  image.setAttribute('height', String(size.height));
  image.setAttribute('alt', alt);
  block.append(image);
  return block;
};

/**
 * Replaces every exported Mermaid diagram with a centered PNG figure, because
 * the PDF/DOCX converters cannot draw Mermaid. The class and `data-language`
 * attribute naming a diagram are dropped by the normalization that follows, so
 * this runs before it. A diagram that cannot be rendered, does not fit the page
 * or does not fit the image budgets the server allows keeps its readable source.
 */
export const replaceNotepadDiagramsWithImages = async (
  html: string,
  renderDiagram: NotepadDiagramRenderer,
  budget: NotepadFigureBudget = { pixels: 0, dataUrlLength: 0 },
): Promise<string> => {
  if (!/mermaid/i.test(html)) {
    return html;
  }

  const doc = new DOMParser().parseFromString(html, 'text/html');
  const codes = Array.from(doc.body.querySelectorAll('code')).filter(isNotepadDiagramCode);
  if (!codes.length) {
    return html;
  }

  for (const code of codes) {
    const source = code.textContent?.trim() ?? '';
    const diagram = await renderNotepadFigureSafely(source, renderDiagram, NOTEPAD_DIAGRAM_SCALE);
    const size =
      diagram &&
      calculateNotepadImageSize({ naturalWidth: diagram.width, naturalHeight: diagram.height });
    if (!diagram || !size || !reserveNotepadFigureBudget(diagram, budget, NOTEPAD_DIAGRAM_SCALE)) {
      continue;
    }
    (code.closest('pre') ?? code).replaceWith(
      toNotepadFigure(doc, diagram, size, NOTEPAD_DIAGRAM_ALT),
    );
  }
  return doc.body.innerHTML;
};

/** The only description of a rendered formula a converter can show. */
const NOTEPAD_MATH_ALT = 'Formula';

/** A TeX display formula has the same figure contract as a diagram. */
export type NotepadMathRenderer = NotepadDiagramRenderer;

/**
 * MathJax measures its SVG output in 1000 units per em, so a viewBox of
 * `0 -1342 3171 2028` is a formula 51 x 33 CSS px large at the print font size.
 */
const NOTEPAD_MATH_EM_UNITS = 1000;

/** 16px is the 12pt body text the converters print a notepad export at. */
const NOTEPAD_MATH_FONT_SIZE = 16;

/** Formulas are rasterized sharper than diagrams, because their glyphs are thin strokes. */
const NOTEPAD_MATH_SCALE = 3;

/** TeX the notepad can export; every package registers itself when its module is imported. */
// oxfmt-ignore
const NOTEPAD_MATH_TEX_PACKAGES = ['base', 'ams', 'boldsymbol', 'braket', 'cancel', 'color', 'mathtools', 'newcommand', 'noundefined', 'textmacros', 'unicode'];

interface NotepadMathJax {
  adaptor: {
    kind(node: unknown): string;
    firstChild(node: unknown): unknown;
    getAttribute(node: unknown, name: string): string | null;
    outerHTML(node: unknown): string;
  };
  document: { convert(tex: string, options: { display: boolean }): unknown };
}

let notepadMathJax: Promise<NotepadMathJax> | null = null;

/** Loads MathJax the first time an export carries a formula, and keeps it for the next one. */
const loadNotepadMathJax = (): Promise<NotepadMathJax> => {
  notepadMathJax ??= (async () => {
    const [{ liteAdaptor }, { RegisterHTMLHandler }, { TeX }, { SVG }, { mathjax }] =
      await Promise.all([
        import('@mathjax/src/js/adaptors/liteAdaptor.js'),
        import('@mathjax/src/js/handlers/html.js'),
        import('@mathjax/src/js/input/tex.js'),
        import('@mathjax/src/js/output/svg.js'),
        import('@mathjax/src/js/mathjax.js'),
      ]);
    // A TeX package is a module that registers its macros when it is imported.
    await Promise.all([
      import('@mathjax/src/js/input/tex/ams/AmsConfiguration.js'),
      import('@mathjax/src/js/input/tex/boldsymbol/BoldsymbolConfiguration.js'),
      import('@mathjax/src/js/input/tex/braket/BraketConfiguration.js'),
      import('@mathjax/src/js/input/tex/cancel/CancelConfiguration.js'),
      import('@mathjax/src/js/input/tex/color/ColorConfiguration.js'),
      import('@mathjax/src/js/input/tex/mathtools/MathtoolsConfiguration.js'),
      import('@mathjax/src/js/input/tex/newcommand/NewcommandConfiguration.js'),
      import('@mathjax/src/js/input/tex/noundefined/NoUndefinedConfiguration.js'),
      import('@mathjax/src/js/input/tex/textmacros/TextMacrosConfiguration.js'),
      import('@mathjax/src/js/input/tex/unicode/UnicodeConfiguration.js'),
    ]);

    const adaptor = liteAdaptor();
    RegisterHTMLHandler(adaptor);
    return {
      adaptor,
      document: mathjax.document('', {
        InputJax: new TeX({
          packages: NOTEPAD_MATH_TEX_PACKAGES,
          // A formula MathJax cannot typeset must fail, so that its source stays in the export.
          formatError: (_jax: unknown, error: unknown) => {
            throw error;
          },
        }),
        // The glyphs are inlined as paths, so the rasterized SVG needs no webfont.
        OutputJax: new SVG({ fontCache: 'none' }),
      }),
    };
  })();
  return notepadMathJax;
};

/** Typesets a TeX display formula to a standalone SVG of glyph paths. */
const typesetNotepadMath = async (source: string): Promise<string | null> => {
  const { adaptor, document: mathDocument } = await loadNotepadMathJax();
  const svg = adaptor.firstChild(mathDocument.convert(source, { display: true }));
  return adaptor.kind(svg) === 'svg' ? adaptor.outerHTML(svg) : null;
};

/** The print size of a formula, read from the viewBox MathJax writes in thousandths of an em. */
const readNotepadMathSize = (svg: Element): NotepadImageSize | null => {
  const box = (svg.getAttribute('viewBox') ?? '')
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (box.length !== 4 || box.some((value) => !Number.isFinite(value))) {
    return null;
  }
  const [, , width, height] = box;
  const toPixels = (units: number): number =>
    Math.ceil((units * NOTEPAD_MATH_FONT_SIZE) / NOTEPAD_MATH_EM_UNITS);
  const size = { width: toPixels(width), height: toPixels(height) };
  return size.width > 0 && size.height > 0 ? size : null;
};

/**
 * Draws a typeset formula on a canvas and returns the PNG, because the converters
 * cannot read SVG. The SVG is serialized with a pixel size first, as MathJax
 * measures it in `ex`, which a browser cannot resolve without the webfont the
 * glyph paths replace.
 */
const rasterizeNotepadMath = async (
  svg: Element,
  size: NotepadImageSize,
  scale: number,
): Promise<string | null> => {
  svg.setAttribute('width', String(size.width * scale));
  svg.setAttribute('height', String(size.height * scale));
  const markup = new XMLSerializer().serializeToString(svg).replace(/currentColor/g, '#000000');
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  await image.decode();

  const canvas = document.createElement('canvas');
  canvas.width = size.width * scale;
  canvas.height = size.height * scale;
  const context = canvas.getContext('2d');
  if (!context) {
    return null;
  }
  // A formula is printed on the white page the converter lays out.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  const dataUrl = canvas.toDataURL('image/png');
  return EMBEDDED_IMAGE.test(dataUrl) ? dataUrl : null;
};

/** Typesets a display formula with MathJax and rasterizes it on a canvas at `scale`. */
const renderNotepadMath: NotepadMathRenderer = async (source, scale) => {
  try {
    const markup = await typesetNotepadMath(source);
    if (!markup) {
      return null;
    }
    // MathJax writes the TeX into `data-latex` attributes unescaped, which only an
    // HTML parser reads back as written; serializing restores the XML an
    // `image/svg+xml` data URL needs.
    const svg = new DOMParser().parseFromString(markup, 'text/html').body.querySelector('svg');
    if (!svg) {
      return null;
    }
    const size = readNotepadMathSize(svg);
    if (!size) {
      return null;
    }
    const dataUrl = await rasterizeNotepadMath(svg, size, scale);
    return dataUrl ? { dataUrl, width: size.width, height: size.height } : null;
  } catch {
    return null;
  }
};

/**
 * Replaces every exported display formula with a centered PNG figure, because the
 * PDF/DOCX converters cannot render MathML either. This runs before the
 * normalization that strips `class` and `data-*`, and shares the figure budget of
 * the export with the diagrams. A formula that cannot be rendered, does not fit
 * the page or does not fit the budgets keeps the `$$` source block. Inline math is
 * not part of the notepad schema and is left untouched.
 */
export const replaceNotepadMathWithImages = async (
  html: string,
  renderMath: NotepadMathRenderer,
  budget: NotepadFigureBudget = { pixels: 0, dataUrlLength: 0 },
): Promise<string> => {
  if (!/<math[\s/>]/i.test(html)) {
    return html;
  }

  const doc = new DOMParser().parseFromString(html, 'text/html');
  const formulas = Array.from(doc.body.querySelectorAll('math')).filter(
    (math) => math.getAttribute('display') === 'block',
  );
  if (!formulas.length) {
    return html;
  }

  for (const math of formulas) {
    const source = readNotepadMathSource(math);
    const formula = await renderNotepadFigureSafely(source, renderMath, NOTEPAD_MATH_SCALE);
    const size =
      formula &&
      calculateNotepadImageSize({ naturalWidth: formula.width, naturalHeight: formula.height });
    math.replaceWith(
      formula && size && reserveNotepadFigureBudget(formula, budget, NOTEPAD_MATH_SCALE)
        ? toNotepadFigure(doc, formula, size, NOTEPAD_MATH_ALT)
        : toNotepadMathSourceBlock(doc, source),
    );
  }
  return doc.body.innerHTML;
};

export interface PrepareNotepadExportOptions extends NotepadImagePolicy {
  /** Text of the placeholder that replaces an image which cannot be embedded. */
  placeholderLabel: string;
  fetchImpl?: typeof fetch;
  /** Measures an embedded image; defaults to the decoder of the browser. */
  loadImageSize?: NotepadImageSizeLoader;
  /** Renders a Mermaid diagram; defaults to BlockNote's browser renderer. */
  renderDiagram?: NotepadDiagramRenderer;
  /** Renders a TeX display formula; defaults to MathJax rasterized on a canvas. */
  renderMath?: NotepadMathRenderer;
}

export interface NotepadExportHTML {
  html: string;
  /** Number of images that had to be replaced by the placeholder. */
  unavailableImages: number;
}

/**
 * Rewrites the notepad HTML snapshot so the backend only ever sees embedded
 * images of a known size. Display formulas and Mermaid diagrams become PNG
 * figures first, because the converters can draw neither; each image is then
 * measured and exported with both dimensions, its alignment moves onto a block
 * around it, and a caption becomes emphasised text. Images that cannot be
 * embedded or measured are replaced by a visible placeholder instead of being
 * dropped silently, leaked to the server as a remote URL, or rendered as a
 * broken image.
 */
export const prepareNotepadExportHTML = async (
  html: string,
  options: PrepareNotepadExportOptions,
): Promise<NotepadExportHTML> => {
  const fetchImpl = options.fetchImpl ?? fetch;
  const loadImageSize = options.loadImageSize ?? decodeNotepadImageSize;
  const renderDiagram = options.renderDiagram ?? renderNotepadDiagram;
  const renderMath = options.renderMath ?? renderNotepadMath;
  // The server bounds the figures of the whole export, not of one kind.
  const budget: NotepadFigureBudget = { pixels: 0, dataUrlLength: 0 };
  const doc = new DOMParser().parseFromString(
    normalizeNotepadExportHTML(
      await replaceNotepadDiagramsWithImages(
        await replaceNotepadMathWithImages(html, renderMath, budget),
        renderDiagram,
        budget,
      ),
    ),
    'text/html',
  );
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
