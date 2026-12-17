// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AIAgentSessionMode } from 'plugnmeet-protocol-js';

import type { ICurrentUser, IRoomMetadata } from '../../../store/slices/interfaces/session';
import {
  buildNotepadExportFileName,
  calculateNotepadImageSize,
  canHandoffNotepadToWhiteboard,
  classifyNotepadImageSrc,
  fetchNotepadImageAsDataUrl,
  getNotepadExportMode,
  normalizeNotepadExportHTML,
  prepareNotepadExportHTML,
  replaceNotepadMathWithSource,
  toNotepadExportResult,
  toNotepadHandoffResult,
  toNotepadImagePlaceholder,
  type NotepadDiagramRenderer,
  type NotepadImageSizeLoader,
  type NotepadMathRenderer,
  type PrepareNotepadExportOptions,
} from '../helpers/notepadExport';

const LABEL = 'image not included';

const user = (userId: string, isAdmin = false, isPresenter = false): ICurrentUser =>
  ({ userId, metadata: { isAdmin, isPresenter } }) as unknown as ICurrentUser;

const normalRoom = (): IRoomMetadata => ({ isBreakoutRoom: false }) as unknown as IRoomMetadata;

const agentSessionRoom = (
  sessionMode: AIAgentSessionMode,
  allowedParticipantIds: string[] = [],
): IRoomMetadata =>
  ({
    isBreakoutRoom: true,
    roomFeatures: {
      insightsFeatures: {
        aiAgentFeatures: {
          isAllow: true,
          sessionMode,
          autoSessionConfig: { allowedParticipantIds },
        },
      },
    },
  }) as unknown as IRoomMetadata;

const controlledSessionRoom = () =>
  agentSessionRoom(AIAgentSessionMode.AI_AGENT_SESSION_MODE_CONTROLLED_USERS, ['learner-1']);

const openPerUserSessionRoom = () =>
  agentSessionRoom(AIAgentSessionMode.AI_AGENT_SESSION_MODE_OPEN_PER_USER);

describe('getNotepadExportMode', () => {
  it('lets an admin who is also the presenter export into the room chat', () => {
    expect(getNotepadExportMode(normalRoom(), user('admin-1', true, true))).toBe('room');
  });

  it('keeps Markdown only for an admin who is not the presenter', () => {
    expect(getNotepadExportMode(normalRoom(), user('admin-1', true, false))).toBe('none');
  });

  it('keeps Markdown only for a presenter who is not an admin', () => {
    expect(getNotepadExportMode(normalRoom(), user('presenter-1', false, true))).toBe('none');
  });

  it('keeps Markdown only for a plain participant or a missing user', () => {
    expect(getNotepadExportMode(normalRoom(), user('user-1'))).toBe('none');
    expect(getNotepadExportMode(normalRoom(), undefined)).toBe('none');
  });

  it('lets the participant of a 1-on-1 agent session room export', () => {
    expect(getNotepadExportMode(controlledSessionRoom(), user('learner-1'))).toBe('agentic');
    expect(getNotepadExportMode(openPerUserSessionRoom(), user('learner-1'))).toBe('agentic');
  });

  it('offers nothing to an observer of a 1-on-1 agent session room, even an admin presenter', () => {
    expect(getNotepadExportMode(controlledSessionRoom(), user('admin-1', true, true))).toBe('none');
    expect(getNotepadExportMode(openPerUserSessionRoom(), user('pnm_agent-ai_agent-1'))).toBe(
      'none',
    );
  });

  it('keeps an agent session export agentic, whatever role the participant has', () => {
    expect(getNotepadExportMode(openPerUserSessionRoom(), user('learner-1', true, true))).toBe(
      'agentic',
    );
  });

  it('treats a per-user parent room as a normal room', () => {
    const parentRoom = {
      isBreakoutRoom: false,
      roomFeatures: {
        insightsFeatures: {
          aiAgentFeatures: {
            isAllow: true,
            sessionMode: AIAgentSessionMode.AI_AGENT_SESSION_MODE_OPEN_PER_USER,
          },
        },
      },
    } as unknown as IRoomMetadata;

    expect(getNotepadExportMode(parentRoom, user('admin-1', true, true))).toBe('room');
  });
});

describe('buildNotepadExportFileName', () => {
  it('carries no extension, because the server adds it', () => {
    expect(buildNotepadExportFileName(1700000000000)).toBe('shared-notepad-1700000000000');
  });

  it('defaults to the current time', () => {
    expect(buildNotepadExportFileName()).toMatch(/^shared-notepad-1\d{12}$/);
  });
});

describe('classifyNotepadImageSrc', () => {
  const policy = {
    pageOrigin: 'https://meet.example.com',
    serverUrl: 'https://server.example.com',
  };

  it('keeps an already embedded image untouched', () => {
    expect(classifyNotepadImageSrc('data:image/png;base64,iVBORw0KGgo=', policy)).toBe('embedded');
  });

  it('rejects data images of an unsupported type', () => {
    expect(classifyNotepadImageSrc('data:image/svg+xml;base64,PHN2Zz4=', policy)).toBe('external');
    expect(classifyNotepadImageSrc('data:text/html;base64,PGI+', policy)).toBe('external');
  });

  it('reads blob and same-origin room images into a data URL', () => {
    expect(classifyNotepadImageSrc('blob:https://meet.example.com/a8f0-1', policy)).toBe(
      'fetchable',
    );
    expect(
      classifyNotepadImageSrc(
        'https://meet.example.com/download/uploadedFile/room-1/a.png',
        policy,
      ),
    ).toBe('fetchable');
  });

  it('accepts the plugNmeet server origin when it differs from the UI origin', () => {
    expect(
      classifyNotepadImageSrc(
        'https://server.example.com/download/uploadedFile/room-1/a.png',
        policy,
      ),
    ).toBe('fetchable');
    expect(
      classifyNotepadImageSrc(
        'https://server.example.com:8443/download/uploadedFile/room-1/a.png',
        { ...policy, serverUrl: 'https://server.example.com:8443' },
      ),
    ).toBe('fetchable');
  });

  it('resolves relative room images against the UI origin', () => {
    expect(classifyNotepadImageSrc('/download/uploadedFile/room-1/a.png', policy)).toBe(
      'fetchable',
    );
    expect(classifyNotepadImageSrc('download/uploadedFile/room-1/a.png', policy)).toBe('fetchable');
  });

  it('offers any remote http(s) image to the browser, whatever its origin', () => {
    expect(classifyNotepadImageSrc('https://cdn.example.net/chart.png', policy)).toBe('fetchable');
    expect(classifyNotepadImageSrc('http://server.example.com/a.png', policy)).toBe('fetchable');
  });

  it('offers a server image even when no server origin is configured', () => {
    expect(
      classifyNotepadImageSrc('https://server.example.com/download/uploadedFile/a.png', {
        pageOrigin: 'https://meet.example.com',
      }),
    ).toBe('fetchable');
  });

  it('rejects empty and non-http sources', () => {
    expect(classifyNotepadImageSrc('javascript:alert(1)', policy)).toBe('external');
    expect(classifyNotepadImageSrc('', policy)).toBe('external');
  });

  it('survives a malformed origin in the policy', () => {
    expect(classifyNotepadImageSrc('/a.png', { pageOrigin: 'not a url' })).toBe('external');
  });
});

/** The test environment has no FileReader; only its data URL result matters here. */
class FakeFileReader {
  onload: (() => void) | null = null;
  onerror: ((error: unknown) => void) | null = null;
  result: string | null = null;

  readAsDataURL() {
    this.result = 'data:image/png;base64,AA==';
    queueMicrotask(() => this.onload?.());
  }
}

describe('fetchNotepadImageAsDataUrl', () => {
  const pngBlob = () => new Blob([new Uint8Array([1])], { type: 'image/png' });

  const fetchLike = (impl: () => Promise<unknown>) => {
    const mock = vi.fn(impl);
    return { mock, fetchImpl: mock as unknown as typeof fetch };
  };

  beforeEach(() => {
    vi.stubGlobal('FileReader', FakeFileReader);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fetches a remote image without credentials or referrer and inlines it', async () => {
    const { mock, fetchImpl } = fetchLike(async () => ({ ok: true, blob: async () => pngBlob() }));

    expect(await fetchNotepadImageAsDataUrl('https://cdn.example.net/chart.png', fetchImpl)).toBe(
      'data:image/png;base64,AA==',
    );
    expect(mock).toHaveBeenCalledWith('https://cdn.example.net/chart.png', {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
  });

  it('gives up on a failed request, a refused CORS read, or a non-image body', async () => {
    const notOk = fetchLike(async () => ({ ok: false, blob: async () => pngBlob() }));
    const blocked = fetchLike(async () => {
      throw new TypeError('Failed to fetch');
    });
    const wrongMime = fetchLike(async () => ({
      ok: true,
      blob: async () => new Blob(['<b>x</b>'], { type: 'text/html' }),
    }));
    const unsupportedImage = fetchLike(async () => ({
      ok: true,
      blob: async () => new Blob(['<svg/>'], { type: 'image/svg+xml' }),
    }));

    expect(await fetchNotepadImageAsDataUrl('https://x.test/a.png', notOk.fetchImpl)).toBeNull();
    expect(await fetchNotepadImageAsDataUrl('https://x.test/a.png', blocked.fetchImpl)).toBeNull();
    expect(
      await fetchNotepadImageAsDataUrl('https://x.test/a.png', wrongMime.fetchImpl),
    ).toBeNull();
    expect(
      await fetchNotepadImageAsDataUrl('https://x.test/a.svg', unsupportedImage.fetchImpl),
    ).toBeNull();
  });
});

describe('toNotepadImagePlaceholder', () => {
  it('keeps the alternative text visible when there is one', () => {
    expect(toNotepadImagePlaceholder('quarterly chart', LABEL)).toBe(
      '[image not included: quarterly chart]',
    );
  });

  it('falls back to the bare label', () => {
    expect(toNotepadImagePlaceholder(null, LABEL)).toBe('[image not included]');
    expect(toNotepadImagePlaceholder('   ', LABEL)).toBe('[image not included]');
  });
});

describe('calculateNotepadImageSize', () => {
  it('keeps the natural size of an image that fits the page', () => {
    expect(calculateNotepadImageSize({ naturalWidth: 400, naturalHeight: 300 })).toEqual({
      width: 400,
      height: 300,
    });
  });

  it('scales a wide image down to the printable page width', () => {
    expect(calculateNotepadImageSize({ naturalWidth: 2400, naturalHeight: 1200 })).toEqual({
      width: 660,
      height: 330,
    });
  });

  it('uses the preview width of the editor and keeps the aspect ratio', () => {
    expect(
      calculateNotepadImageSize({
        naturalWidth: 1200,
        naturalHeight: 800,
        requestedWidth: '320',
      }),
    ).toEqual({ width: 320, height: 213 });
  });

  it('clamps an oversized preview width to the page', () => {
    expect(
      calculateNotepadImageSize({
        naturalWidth: 1200,
        naturalHeight: 900,
        requestedWidth: 1180,
      }),
    ).toEqual({ width: 660, height: 495 });
  });

  it('keeps a tall image at its own width', () => {
    expect(calculateNotepadImageSize({ naturalWidth: 300, naturalHeight: 1500 })).toEqual({
      width: 300,
      height: 1500,
    });
  });

  it('never rounds a wide extreme aspect ratio down to no height', () => {
    expect(calculateNotepadImageSize({ naturalWidth: 100000, naturalHeight: 1 })).toEqual({
      width: 660,
      height: 1,
    });
  });

  it('accepts an image of exactly the height bound', () => {
    expect(calculateNotepadImageSize({ naturalWidth: 100, naturalHeight: 9999 })).toEqual({
      width: 100,
      height: 9999,
    });
  });

  it('refuses an image taller than the height bound instead of distorting it', () => {
    expect(calculateNotepadImageSize({ naturalWidth: 100, naturalHeight: 10000 })).toBeNull();
    expect(calculateNotepadImageSize({ naturalWidth: 1, naturalHeight: 100000 })).toBeNull();
  });

  it('ignores a preview width the converter cannot use', () => {
    const natural = { naturalWidth: 2400, naturalHeight: 1200 };
    for (const requestedWidth of ['', '0', 'abc', '320.5', '320px', '-320']) {
      expect(calculateNotepadImageSize({ ...natural, requestedWidth })).toEqual({
        width: 660,
        height: 330,
      });
    }
  });

  it('cannot size an image without positive natural dimensions', () => {
    expect(calculateNotepadImageSize({})).toBeNull();
    expect(calculateNotepadImageSize({ naturalWidth: 0, naturalHeight: 100 })).toBeNull();
    expect(calculateNotepadImageSize({ naturalWidth: 100, naturalHeight: 'auto' })).toBeNull();
    expect(calculateNotepadImageSize({ naturalWidth: null, naturalHeight: null })).toBeNull();
  });
});

/** A 1200x800 image, i.e. the natural size of the fixture images of the DOM tests. */
const EMBEDDED_IMAGE = 'data:image/png;base64,AA==';

const measuringImage =
  (width: number, height: number): NotepadImageSizeLoader =>
  async () => ({
    width,
    height,
  });

const prepare = (
  html: string,
  options: Partial<PrepareNotepadExportOptions> = {},
): Promise<{ html: string; unavailableImages: number }> =>
  prepareNotepadExportHTML(html, {
    pageOrigin: 'https://meet.example.com',
    placeholderLabel: LABEL,
    loadImageSize: measuringImage(1200, 800),
    ...options,
  });

const blockedFetch = (async () => {
  throw new TypeError('Failed to fetch');
}) as unknown as typeof fetch;

/** Measures every embedded image as the raster of the diagram it was rendered from. */
const measuringImages =
  (sizes: Record<string, { width: number; height: number }>): NotepadImageSizeLoader =>
  async (dataUrl) =>
    sizes[dataUrl] ?? null;

/** A diagram of the given natural size; the rendered PNG is empty, so any bytes do. */
const renderedDiagram = (
  width: number,
  height: number,
  dataUrl = 'data:image/png;base64,QUJD',
) => ({
  dataUrl,
  width,
  height,
});

/** The diagram block as `toExternalHTML` writes it, with the source as it appears in the HTML. */
const diagramBlock = (
  source = 'graph TD\n  A --- B',
  attributes = 'class="language-mermaid" data-language="mermaid"',
): string => `<pre><code ${attributes}>${source}</code></pre>`;

/** Answers each render call with the next diagram of the list. */
const renderingDiagrams =
  (...diagrams: { dataUrl: string; width: number; height: number }[]): NotepadDiagramRenderer =>
  async () =>
    diagrams.shift() ?? null;

/** A formula of the given natural size, on the same figure contract as a diagram. */
const renderedFormula = renderedDiagram;

/** Answers each render call with the next formula of the list. */
const renderingFormulas = renderingDiagrams;

/** A TeX display formula as the math block exports it: MathML with its TeX annotation. */
const mathBlock = (source = 'x^2', alttext = 'x^2'): string =>
  `<math xmlns="http://www.w3.org/1998/Math/MathML" display="block" alttext="${alttext}">` +
  '<semantics><mrow><msup><mi>x</mi><mn>2</mn></msup></mrow>' +
  `<annotation encoding="application/x-tex">${source}</annotation></semantics></math>`;

describe('prepareNotepadExportHTML', () => {
  it('exports both dimensions and leaves a bare image unwrapped', async () => {
    const prepared = await prepare(`<img src="${EMBEDDED_IMAGE}" alt="shot">`);

    expect(prepared.html).toBe(`<img src="${EMBEDDED_IMAGE}" alt="shot" width="660" height="440">`);
    expect(prepared.unavailableImages).toBe(0);
  });

  it('moves the centered alignment of an image onto a block around it', async () => {
    const prepared = await prepare(
      `<img data-text-alignment="center" src="${EMBEDDED_IMAGE}" alt="shot" width="320">`,
    );

    expect(prepared.html).toBe(
      `<div style="text-align: center"><img src="${EMBEDDED_IMAGE}" alt="shot" width="320" height="213"></div>`,
    );
  });

  it('turns a captioned figure into an image block and an emphasised caption', async () => {
    const prepared = await prepare(
      `<figure data-text-alignment="center"><img src="${EMBEDDED_IMAGE}" alt="chart" width="320"><figcaption>my caption</figcaption></figure>`,
    );

    expect(prepared.html).toBe(
      `<div style="text-align: center"><img src="${EMBEDDED_IMAGE}" alt="chart" width="320" height="213"></div>` +
        `<div style="text-align: center"><em>my caption</em></div>`,
    );
    expect(prepared.unavailableImages).toBe(0);
  });

  it('keeps the inline content of a caption intact', async () => {
    const prepared = await prepare(
      `<figure><img src="${EMBEDDED_IMAGE}" alt="chart"><figcaption>a <strong>bold</strong> note</figcaption></figure>`,
    );

    expect(prepared.html).toBe(
      `<div><img src="${EMBEDDED_IMAGE}" alt="chart" width="660" height="440"></div>` +
        `<div><em>a <strong>bold</strong> note</em></div>`,
    );
  });

  it('drops a caption without text together with its figure', async () => {
    const prepared = await prepare(
      `<figure data-text-alignment="right"><img src="${EMBEDDED_IMAGE}" alt="chart"><figcaption>   </figcaption></figure>`,
    );

    expect(prepared.html).toBe(
      `<div style="text-align: right"><img src="${EMBEDDED_IMAGE}" alt="chart" width="660" height="440"></div>`,
    );
  });

  it('replaces an image the browser cannot decode with the placeholder', async () => {
    const prepared = await prepare(`<img src="${EMBEDDED_IMAGE}" alt="chart">`, {
      loadImageSize: async () => null,
    });

    expect(prepared.html).toBe(`<span>[${LABEL}: chart]</span>`);
    expect(prepared.unavailableImages).toBe(1);
  });

  it('replaces an image taller than the height bound with the placeholder', async () => {
    const prepared = await prepare(`<img src="${EMBEDDED_IMAGE}" alt="chart">`, {
      loadImageSize: measuringImage(1, 100000),
    });

    expect(prepared.html).toBe(`<span>[${LABEL}: chart]</span>`);
    expect(prepared.unavailableImages).toBe(1);
  });

  it('replaces an unfetchable remote image and counts it once', async () => {
    const prepared = await prepare(
      `<p>before</p><img src="https://cdn.example.net/a.png" alt="chart">`,
      { fetchImpl: blockedFetch },
    );

    expect(prepared.html).toBe(`<p>before</p><span>[${LABEL}: chart]</span>`);
    expect(prepared.unavailableImages).toBe(1);
  });

  it('keeps a caption of a figure whose image became a placeholder', async () => {
    const prepared = await prepare(
      `<figure data-text-alignment="center"><img src="https://cdn.example.net/a.png" alt="chart"><figcaption>my caption</figcaption></figure>`,
      { fetchImpl: blockedFetch },
    );

    expect(prepared.html).toBe(
      `<div style="text-align: center"><span>[${LABEL}: chart]</span></div>` +
        `<div style="text-align: center"><em>my caption</em></div>`,
    );
    expect(prepared.unavailableImages).toBe(1);
  });

  it('exports a display formula as readable source instead of MathML', async () => {
    const prepared = await prepare(
      '<p>before</p><math xmlns="http://www.w3.org/1998/Math/MathML" display="block" alttext="x^2">' +
        '<semantics><mrow><msup><mi>x</mi><mn>2</mn></msup></mrow>' +
        '<annotation encoding="application/x-tex">x^2 &amp; y</annotation></semantics></math>',
    );

    expect(prepared.html).toBe('<p>before</p><p>$$<br>x^2 &amp; y<br>$$</p>');
    expect(prepared.html).not.toContain('<math');
  });

  it('sizes an image it had to fetch and embeds it as a data URL', async () => {
    vi.stubGlobal('FileReader', FakeFileReader);
    try {
      const fetchImpl = (async () => ({
        ok: true,
        blob: async () => new Blob([new Uint8Array([1])], { type: 'image/png' }),
      })) as unknown as typeof fetch;

      const prepared = await prepare(`<img src="https://cdn.example.net/a.png" alt="chart">`, {
        fetchImpl,
      });

      expect(prepared.html).toBe(
        `<img src="${EMBEDDED_IMAGE}" alt="chart" width="660" height="440">`,
      );
      expect(prepared.unavailableImages).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('exports a Mermaid diagram as a centered PNG figure the sanitizer keeps', async () => {
    const renderDiagram = vi.fn(
      renderingDiagrams(renderedDiagram(1000, 500)),
    ) as NotepadDiagramRenderer;

    const prepared = await prepare(diagramBlock('graph TD\n  A --&gt; B'), {
      renderDiagram,
      loadImageSize: measuringImages({
        'data:image/png;base64,QUJD': { width: 2000, height: 1000 },
      }),
    });

    expect(prepared.html).toBe(
      '<div style="text-align: center">' +
        '<img src="data:image/png;base64,QUJD" width="660" height="330" alt="Diagram"></div>',
    );
    expect(prepared.html).not.toMatch(/class=|data-|mermaid/i);
    expect(prepared.unavailableImages).toBe(0);
    // The escaped source of the code block reaches Mermaid decoded.
    expect(renderDiagram).toHaveBeenCalledWith('graph TD\n  A --> B', 2);
  });

  it('exports every diagram of a document, each clamped on its own', async () => {
    const wide = 'data:image/png;base64,QQ==';
    const small = 'data:image/png;base64,Qg==';

    const prepared = await prepare(
      `<p>before</p>${diagramBlock('graph TD\n  A --- B', 'data-language="mermaid" class="language-mermaid"')}` +
        diagramBlock('graph LR\n  C --- D'),
      {
        renderDiagram: renderingDiagrams(
          renderedDiagram(1000, 500, wide),
          renderedDiagram(300, 200, small),
        ),
        loadImageSize: measuringImages({
          [wide]: { width: 2000, height: 1000 },
          [small]: { width: 600, height: 400 },
        }),
      },
    );

    expect(prepared.html).toBe(
      `<p>before</p><div style="text-align: center"><img src="${wide}" width="660" height="330" alt="Diagram"></div>` +
        `<div style="text-align: center"><img src="${small}" width="300" height="200" alt="Diagram"></div>`,
    );
    expect(prepared.unavailableImages).toBe(0);
  });

  it('keeps the readable source of a diagram that cannot be rendered', async () => {
    const source = 'graph TD\n  A --- B';

    const failed = await prepare(diagramBlock(source), {
      renderDiagram: async () => null,
    });
    const thrown = await prepare(diagramBlock(source), {
      renderDiagram: async () => {
        throw new Error('Canvas produced no PNG data');
      },
    });
    const empty = await prepare(diagramBlock('   '), {
      renderDiagram: renderingDiagrams(renderedDiagram(1000, 500)),
    });

    expect(failed.html).toBe(`<pre><code>${source}</code></pre>`);
    expect(thrown.html).toBe(`<pre><code>${source}</code></pre>`);
    expect(empty.html).toBe('<pre><code>   </code></pre>');
  });

  it('keeps the readable source of a diagram that does not fit the image budgets', async () => {
    const source = 'graph TD\n  A --- B';
    const huge = `data:image/png;base64,${'A'.repeat(3_000_000)}`;

    const tooManyPixels = await prepare(diagramBlock(source), {
      renderDiagram: renderingDiagrams(renderedDiagram(5000, 5000)),
    });
    const tooMuchData = await prepare(diagramBlock(source), {
      renderDiagram: renderingDiagrams(renderedDiagram(1000, 500, huge)),
    });

    expect(tooManyPixels.html).toBe(`<pre><code>${source}</code></pre>`);
    expect(tooMuchData.html).toBe(`<pre><code>${source}</code></pre>`);
  });

  it('leaves a document without a diagram untouched and never renders', async () => {
    const renderDiagram = vi.fn(renderingDiagrams(renderedDiagram(1000, 500)));

    const prepared = await prepare(`<p>plain</p><img src="${EMBEDDED_IMAGE}" alt="shot">`, {
      renderDiagram,
    });

    expect(prepared.html).toBe(
      `<p>plain</p><img src="${EMBEDDED_IMAGE}" alt="shot" width="660" height="440">`,
    );
    expect(renderDiagram).not.toHaveBeenCalled();
  });

  it('exports a display formula as a centered PNG figure the sanitizer keeps', async () => {
    const renderMath = vi.fn(renderingFormulas(renderedFormula(700, 350))) as NotepadMathRenderer;

    const prepared = await prepare(mathBlock('x^2 + \\frac{1}{2}', 'x^2 + 1/2'), {
      renderMath,
      loadImageSize: measuringImages({
        'data:image/png;base64,QUJD': { width: 2100, height: 1050 },
      }),
    });

    expect(prepared.html).toBe(
      '<div style="text-align: center">' +
        '<img src="data:image/png;base64,QUJD" width="660" height="330" alt="Formula"></div>',
    );
    expect(prepared.html).not.toMatch(/class=|data-|<math|annotation/i);
    expect(prepared.unavailableImages).toBe(0);
    // The TeX of the annotation reaches the renderer, not the MathML around it.
    expect(renderMath).toHaveBeenCalledWith('x^2 + \\frac{1}{2}', 3);
  });

  it('keeps the readable source of a formula that cannot be rendered', async () => {
    const formula = mathBlock('x^2 &amp; y');

    const failed = await prepare(formula, { renderMath: async () => null });
    const thrown = await prepare(formula, {
      renderMath: async () => {
        throw new Error('MathJax produced no SVG');
      },
    });

    expect(failed.html).toBe('<p>$$<br>x^2 &amp; y<br>$$</p>');
    expect(thrown.html).toBe('<p>$$<br>x^2 &amp; y<br>$$</p>');
    // The fallback is exactly the source block the replacement writes on its own.
    expect(failed.html).toBe(replaceNotepadMathWithSource(formula));
  });

  it('keeps the readable source of a formula that does not fit the image budgets', async () => {
    const source = 'x^2';
    const huge = `data:image/png;base64,${'A'.repeat(3_000_000)}`;

    const unmeasurable = await prepare(mathBlock(source), {
      renderMath: renderingFormulas(renderedFormula(0, 0)),
    });
    const tooTall = await prepare(mathBlock(source), {
      renderMath: renderingFormulas(renderedFormula(1, 100000)),
    });
    const tooManyPixels = await prepare(mathBlock(source), {
      renderMath: renderingFormulas(renderedFormula(660, 9999)),
    });
    const tooMuchData = await prepare(mathBlock(source), {
      renderMath: renderingFormulas(renderedFormula(100, 100, huge)),
    });

    for (const prepared of [unmeasurable, tooTall, tooManyPixels, tooMuchData]) {
      expect(prepared.html).toBe(`<p>$$<br>${source}<br>$$</p>`);
    }
  });

  it('exports a formula and a Mermaid diagram of the same document', async () => {
    const prepared = await prepare(`${mathBlock('x^2')}${diagramBlock('graph TD\n  A --&gt; B')}`, {
      renderMath: renderingFormulas(renderedFormula(320, 160)),
      renderDiagram: renderingDiagrams(renderedDiagram(1000, 500)),
      loadImageSize: measuringImages({
        'data:image/png;base64,QUJD': { width: 960, height: 480 },
      }),
    });

    expect(prepared.html).toBe(
      '<div style="text-align: center">' +
        '<img src="data:image/png;base64,QUJD" width="320" height="160" alt="Formula"></div>' +
        '<div style="text-align: center">' +
        '<img src="data:image/png;base64,QUJD" width="660" height="330" alt="Diagram"></div>',
    );
    expect(prepared.unavailableImages).toBe(0);
  });

  it('leaves a document without a display formula untouched and never renders math', async () => {
    const renderMath = vi.fn(renderingFormulas(renderedFormula(320, 160)));

    const prepared = await prepare(`<p>plain</p><img src="${EMBEDDED_IMAGE}" alt="shot">`, {
      renderMath,
    });

    expect(prepared.html).toBe(
      `<p>plain</p><img src="${EMBEDDED_IMAGE}" alt="shot" width="660" height="440">`,
    );
    expect(renderMath).not.toHaveBeenCalled();
  });
});

describe('replaceNotepadMathWithSource', () => {
  it('replaces a display formula with its TeX annotation as readable source', () => {
    const html =
      '<p>before</p><math xmlns="http://www.w3.org/1998/Math/MathML" display="block" alttext="x^2">' +
      '<semantics><mrow><msup><mi>x</mi><mn>2</mn></msup></mrow>' +
      '<annotation encoding="application/x-tex">x^2 + \\frac{1}{2}</annotation></semantics></math>' +
      '<p>after</p>';

    expect(replaceNotepadMathWithSource(html)).toBe(
      '<p>before</p><p>$$<br>x^2 + \\frac{1}{2}<br>$$</p><p>after</p>',
    );
  });

  it('falls back to alttext and then to the formula text', () => {
    expect(replaceNotepadMathWithSource('<math display="block" alttext="a&lt;b"></math>')).toBe(
      '<p>$$<br>a&lt;b<br>$$</p>',
    );
    expect(replaceNotepadMathWithSource('<math display="block">x^2</math>')).toBe(
      '<p>$$<br>x^2<br>$$</p>',
    );
  });

  it('keeps a multiline formula as separate source lines', () => {
    expect(
      replaceNotepadMathWithSource(
        '<math display="block"><annotation encoding="application/x-tex">a\nb</annotation></math>',
      ),
    ).toBe('<p>$$<br>a<br>b<br>$$</p>');
  });

  it('leaves HTML without a display formula untouched', () => {
    const html = '<p>plain</p><hr>';

    expect(replaceNotepadMathWithSource(html)).toBe(html);
  });
});

/** The lossy export of a notepad with a centered heading, brown/red spans, a table and a divider. */
const NOTEPAD_FIXTURE = [
  `<h2 class="bn-block-content" data-content-type="heading" data-text-alignment="center">Report</h2>`,
  `<p data-text-alignment="center"><span data-style-type="textColor" data-value="brown">brown</span> and <span data-style-type="textColor" data-value="red">red</span></p>`,
  `<ul><li data-text-alignment="right"><p>item</p><ul><li><p>nested</p></li></ul></li></ul>`,
  `<table><tbody><tr><td colspan="2" data-text-color="blue" data-background-color="yellow"><p>cell</p></td></tr></tbody></table>`,
  `<hr>`,
].join('');

describe('normalizeNotepadExportHTML', () => {
  it('turns the alignment attribute into a text-align declaration', () => {
    for (const alignment of ['left', 'center', 'right', 'justify']) {
      expect(normalizeNotepadExportHTML(`<p data-text-alignment="${alignment}">x</p>`)).toBe(
        `<p style="text-align: ${alignment}">x</p>`,
      );
    }
  });

  it('aligns a table cell through the same attribute', () => {
    expect(
      normalizeNotepadExportHTML(
        '<table><tbody><tr><td data-text-alignment="center">x</td></tr></tbody></table>',
      ),
    ).toBe('<table><tbody><tr><td style="text-align: center">x</td></tr></tbody></table>');
  });

  it('ignores an alignment the converter cannot use', () => {
    expect(normalizeNotepadExportHTML('<p data-text-alignment="baseline">x</p>')).toBe('<p>x</p>');
  });

  it('keeps the declarations that are already inline', () => {
    expect(
      normalizeNotepadExportHTML(
        '<p style="color: rgb(230, 0, 0)" data-text-alignment="center">x</p>',
      ),
    ).toBe('<p style="color: rgb(230, 0, 0); text-align: center">x</p>');
  });

  it('maps the palette names of a table cell to plain colors', () => {
    expect(
      normalizeNotepadExportHTML(
        '<table><tbody><tr><td data-text-color="blue" data-background-color="yellow">x</td></tr></tbody></table>',
      ),
    ).toBe(
      '<table><tbody><tr><td style="color: #0b6e99; background-color: #fbf3db">x</td></tr></tbody></table>',
    );
  });

  it('maps the palette styles of a span to plain colors', () => {
    expect(
      normalizeNotepadExportHTML(
        '<span data-style-type="textColor" data-value="brown">brown</span><span data-style-type="backgroundColor" data-value="red">red</span>',
      ),
    ).toBe(
      '<span style="color: #64473a">brown</span><span style="background-color: #fbe4e4">red</span>',
    );
  });

  it('ignores palette names core does not know instead of passing them through', () => {
    expect(
      normalizeNotepadExportHTML(
        '<table><tbody><tr><td data-text-color="url(https://x.test/a.png)">x</td></tr></tbody></table>',
      ),
    ).toBe('<table><tbody><tr><td>x</td></tr></tbody></table>');
    expect(
      normalizeNotepadExportHTML(
        '<span data-style-type="textColor" data-value="rgb(1, 2, 3)">x</span>',
      ),
    ).toBe('<span>x</span>');
    expect(
      normalizeNotepadExportHTML('<p data-text-alignment="center; position: fixed">x</p>'),
    ).toBe('<p>x</p>');
  });

  it('removes editor attributes and keeps export attributes', () => {
    expect(
      normalizeNotepadExportHTML(
        '<div id="block-1" class="bn-block-content" contenteditable="false" draggable="true" data-content-type="paragraph"><p>text</p><img src="data:image/png;base64,AA==" alt="shot" width="320"></div>',
      ),
    ).toBe('<div><p>text</p><img src="data:image/png;base64,AA==" alt="shot" width="320"></div>');
    expect(
      normalizeNotepadExportHTML(
        '<table><tbody><tr><td colspan="2" rowspan="3">x</td></tr></tbody></table>',
      ),
    ).toBe('<table><tbody><tr><td colspan="2" rowspan="3">x</td></tr></tbody></table>');
    expect(normalizeNotepadExportHTML('<input type="checkbox" checked="">')).toBe(
      '<input type="checkbox" checked="">',
    );
  });

  it('keeps an attribute that mixes quotes and entities intact', () => {
    const normalized = normalizeNotepadExportHTML(
      `<img src="data:image/png;base64,AA==" alt='he said "hi" &amp; left' title="it's a &quot;quote&quot;">`,
    );
    const image = new DOMParser()
      .parseFromString(normalized, 'text/html')
      .body.querySelector('img');

    expect(image?.getAttribute('alt')).toBe('he said "hi" & left');
    expect(image?.getAttribute('title')).toBe(`it's a "quote"`);
    expect(image?.getAttribute('src')).toBe('data:image/png;base64,AA==');
  });

  it('keeps the semantic nesting of lists and marks', () => {
    expect(
      normalizeNotepadExportHTML(
        '<ul><li><p>a</p><ul><li><p>b</p></li></ul></li></ul><p><strong>bold</strong></p>',
      ),
    ).toBe('<ul><li><p>a</p><ul><li><p>b</p></li></ul></li></ul><p><strong>bold</strong></p>');
  });

  it('turns a divider into the bordered paragraph the converter renders', () => {
    expect(normalizeNotepadExportHTML('<hr>')).toBe(
      '<p style="border-top: 1px solid #cccccc">&nbsp;</p>',
    );
    expect(normalizeNotepadExportHTML('<p>a</p><hr />')).toBe(
      '<p>a</p><p style="border-top: 1px solid #cccccc">&nbsp;</p>',
    );
  });

  it('normalizes the reported centered brown and red example', () => {
    const normalized = normalizeNotepadExportHTML(NOTEPAD_FIXTURE);

    expect(normalized).toContain('<h2 style="text-align: center">Report</h2>');
    expect(normalized).toContain(
      '<span style="color: #64473a">brown</span> and <span style="color: #e03e3e">red</span>',
    );
    expect(normalized).toContain(
      '<li style="text-align: right"><p>item</p><ul><li><p>nested</p></li></ul></li>',
    );
    expect(normalized).toContain(
      '<td colspan="2" style="color: #0b6e99; background-color: #fbf3db"><p>cell</p></td>',
    );
    expect(normalized).toContain('<p style="border-top: 1px solid #cccccc">&nbsp;</p>');
    expect(normalized).not.toMatch(/data-|class=|contenteditable|draggable/);
  });
});

describe('toNotepadExportResult', () => {
  it('reports a successful export without any download URL', () => {
    expect(toNotepadExportResult({ status: true })).toEqual({ ok: true });
  });

  it('reports the server message key of a failed conversion', () => {
    expect(toNotepadExportResult({ status: false, msg: 'file.errors.too-large' })).toEqual({
      ok: false,
      errorKey: 'file.errors.too-large',
    });
  });

  it('falls back to the generic error key when the response carries no usable data', () => {
    expect(toNotepadExportResult({ status: false })).toEqual({
      ok: false,
      errorKey: 'notifications.error-occurred',
    });
    expect(toNotepadExportResult(undefined)).toEqual({
      ok: false,
      errorKey: 'notifications.error-occurred',
    });
  });
});

describe('canHandoffNotepadToWhiteboard', () => {
  const eligible = {
    exportMode: 'room' as const,
    whiteboardAllowed: true,
    workspaceControlledByAIAgent: false,
  };

  it('offers the action to an admin presenter of a room with a whiteboard', () => {
    expect(canHandoffNotepadToWhiteboard(eligible)).toBe(true);
  });

  it('hides it when the room does not allow the whiteboard', () => {
    expect(canHandoffNotepadToWhiteboard({ ...eligible, whiteboardAllowed: false })).toBe(false);
  });

  it('hides it while an AI agent controls the workspace', () => {
    expect(canHandoffNotepadToWhiteboard({ ...eligible, workspaceControlledByAIAgent: true })).toBe(
      false,
    );
  });

  it('never hands an agent session notepad over, even with a whiteboard', () => {
    expect(canHandoffNotepadToWhiteboard({ ...eligible, exportMode: 'agentic' })).toBe(false);
    expect(
      canHandoffNotepadToWhiteboard({
        exportMode: getNotepadExportMode(openPerUserSessionRoom(), user('learner-1')),
        whiteboardAllowed: true,
        workspaceControlledByAIAgent: false,
      }),
    ).toBe(false);
  });

  it('hides it for the markdown-only export mode', () => {
    expect(canHandoffNotepadToWhiteboard({ ...eligible, exportMode: 'none' })).toBe(false);
  });
});

describe('toNotepadHandoffResult', () => {
  it('keeps the file identity of a conversion that finished in time', () => {
    expect(
      toNotepadHandoffResult({
        status: true,
        msg: 'success',
        fileName: 'shared-notepad-1.pdf',
        fileId: 'file-1',
        filePath: 'room-1/file-1',
        totalPages: 3,
      }),
    ).toEqual({
      ok: true,
      status: 'added',
      file: {
        status: true,
        msg: 'success',
        fileName: 'shared-notepad-1.pdf',
        fileId: 'file-1',
        filePath: 'room-1/file-1',
        totalPages: 3,
      },
    });
  });

  it('reports a started background conversion when no file identity is returned', () => {
    expect(
      toNotepadHandoffResult({
        status: true,
        msg: 'file.notifications.conversion-started',
        fileName: '',
        fileId: '',
        filePath: '',
        totalPages: 0,
      }),
    ).toEqual({ ok: true, status: 'converting' });
  });

  it('treats a page-less response as a background conversion too', () => {
    expect(
      toNotepadHandoffResult({ status: true, fileId: 'file-1', filePath: 'room-1/file-1' }),
    ).toEqual({ ok: true, status: 'converting' });
  });

  it('reports the server message key of a failure', () => {
    expect(
      toNotepadHandoffResult({ status: false, msg: 'file.errors.notepad-export-not-allowed' }),
    ).toEqual({ ok: false, errorKey: 'file.errors.notepad-export-not-allowed' });
  });

  it('falls back to the generic error key for an empty body', () => {
    expect(toNotepadHandoffResult(undefined)).toEqual({
      ok: false,
      errorKey: 'notifications.error-occurred',
    });
  });
});
