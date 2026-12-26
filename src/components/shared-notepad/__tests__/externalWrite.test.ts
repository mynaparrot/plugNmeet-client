// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { toast } from 'react-toastify';
import { BlockNoteEditor } from '@blocknote/core';
import type { Block } from '@blocknote/core';

import {
  createExternalWriteApplier,
  createNotepadContentReader,
  normalizeAgentMarkdown,
  parseMarkdownWithUnderline,
  removeLegacyEmptyInitialBlock,
} from '../helpers/externalWrite';
import { executeNotepadAI } from '../helpers/notepadAI';
import { runNotepadAI } from '../helpers/notepadAIActions';
import { notepadSchema } from '../helpers/utils';

vi.mock('react-toastify', () => ({
  toast: { loading: vi.fn(() => 'toast-id'), update: vi.fn() },
}));
vi.mock('../../../helpers/i18n', () => ({ default: { t: (key: string) => key } }));
vi.mock('../../assets/Icons/AiIconSVG', () => ({ AiIconSVG: () => null }));
vi.mock('../helpers/notepadAI', () => ({ executeNotepadAI: vi.fn() }));

/*
 * The applier reports which blocks an external write produced, and the reader
 * splits the note by author. Both are pure editor conversions, so a small stub
 * editor is enough; the real schema is irrelevant to the logic.
 */

type StubBlock = {
  id: string;
  type: string;
  props: Record<string, unknown>;
  content: { type: 'text'; text: string }[];
  children: StubBlock[];
};

const textBlock = (id: string, text: string, children: StubBlock[] = []): StubBlock => ({
  id,
  type: 'paragraph',
  props: {},
  content: [{ type: 'text', text }],
  children,
});

const headingBlock = (id: string, text: string, level = 2): StubBlock => ({
  id,
  type: 'heading',
  props: { level },
  content: [{ type: 'text', text }],
  children: [],
});

const headingLevelOf = (block: Block) => (block.props as { level?: number }).level;

const blockTextOf = (block: { content?: unknown }): string => {
  const content = block.content;
  if (typeof content === 'string') {
    return content;
  }
  return Array.isArray(content)
    ? content.map((item) => (item as { text?: string }).text ?? '').join('')
    : '';
};

const plainText = (blocks: StubBlock[]) => blocks.map(blockTextOf).join('\n');

const makeEditor = (document: StubBlock[]) => {
  let seq = 0;
  const nextId = () => {
    seq += 1;
    return `new-${seq}`;
  };
  // BlockNote hands back real blocks for whatever was inserted, including a
  // bare `{type, content}` placeholder.
  const asStubBlock = (block: StubBlock): StubBlock => ({
    type: block.type,
    props: block.props ?? {},
    children: block.children ?? [],
    id: block.id || nextId(),
    content: Array.isArray(block.content) ? block.content : [{ type: 'text', text: '' }],
  });
  const editor = {
    document,
    tryParseMarkdownToBlocks: vi.fn((markdown: string) =>
      markdown
        .split('\n')
        .filter((line) => line.trim())
        .map((line) => {
          const headingMatch = /^(#{1,6})\s+(.*)$/.exec(line.trim());
          return headingMatch
            ? headingBlock(nextId(), headingMatch[2], headingMatch[1].length)
            : textBlock(nextId(), line.trim());
        }),
    ),
    replaceBlocks: vi.fn((removed: (StubBlock | string)[], inserted: StubBlock[]) => {
      // Mirrors BlockNote: only the given ids are swapped, the rest stays.
      const removedIds = new Set(
        removed.map((block) => (typeof block === 'string' ? block : block.id)),
      );
      const at = editor.document.findIndex((block) => removedIds.has(block.id));
      const rest = editor.document.filter((block) => !removedIds.has(block.id));
      const index = at < 0 ? rest.length : at;
      const insertedBlocks = inserted.map((block) => asStubBlock(block));
      editor.document = [...rest.slice(0, index), ...insertedBlocks, ...rest.slice(index)];
      return { insertedBlocks };
    }),
    insertBlocks: vi.fn((blocks: StubBlock[], reference: StubBlock) => {
      const index = editor.document.indexOf(reference);
      editor.document = [
        ...editor.document.slice(0, index + 1),
        ...blocks,
        ...editor.document.slice(index + 1),
      ];
    }),
    removeBlocks: vi.fn((blocks: (StubBlock | string)[]) => {
      const ids = new Set(blocks.map((block) => (typeof block === 'string' ? block : block.id)));
      editor.document = editor.document.filter((block) => !ids.has(block.id));
    }),
    getTextCursorPosition: vi.fn(() => ({ block: editor.document[0] })),
    setTextCursorPosition: vi.fn(),
    focus: vi.fn(),
    blocksToMarkdownLossy: vi.fn((blocks?: StubBlock[]) => plainText(blocks ?? editor.document)),
  };
  return editor;
};

const asEditor = (editor: ReturnType<typeof makeEditor>) => editor as unknown as BlockNoteEditor;

describe('createExternalWriteApplier', () => {
  it('returns only the blocks this write inserted', () => {
    const existing = textBlock('old-1', 'existing note');
    const editor = makeEditor([existing]);

    const written = createExternalWriteApplier(asEditor(editor))({
      mode: 'append',
      markdown: 'first line\nsecond line',
    });

    expect(written.map((block) => block.id)).toEqual(['new-1', 'new-2']);
    expect(written.every((block) => !block.id.startsWith('old-'))).toBe(true);
  });

  it('replaces the sole empty paragraph on the first append', () => {
    const editor = makeEditor([textBlock('initialBlockId', '')]);

    const written = createExternalWriteApplier(asEditor(editor))({
      mode: 'append',
      markdown: 'first note',
    });

    expect(editor.replaceBlocks).toHaveBeenCalledWith(
      [expect.objectContaining({ id: 'initialBlockId' })],
      [expect.objectContaining({ id: 'new-1' })],
    );
    expect(editor.insertBlocks).not.toHaveBeenCalled();
    expect(editor.document.map((block) => block.id)).toEqual(['new-1']);
    expect(written).toEqual([{ id: 'new-1', text: 'first note' }]);
  });

  it('returns the normalized text of every followed block', () => {
    const editor = makeEditor([textBlock('old-1', 'existing note')]);

    const written = createExternalWriteApplier(asEditor(editor))({
      mode: 'append',
      markdown: '1. I   ___ (go)',
    });

    expect(written).toEqual([{ id: 'new-1', text: '1. I ___ (go)' }]);
  });

  it('reports every block of a replace write, including nested children', () => {
    const editor = makeEditor([textBlock('old-1', 'old')]);
    const child = textBlock('new-child', 'nested');
    editor.tryParseMarkdownToBlocks = vi.fn(() => [textBlock('new-1', 'first', [child])]) as never;

    const written = createExternalWriteApplier(asEditor(editor))({
      mode: 'replace',
      markdown: 'x',
    });

    expect(written.map((block) => block.id)).toEqual(['new-1', 'new-child']);
    expect(editor.document.map((block) => block.id)).toEqual(['new-1']);
  });

  it('inserts after the matching heading section', () => {
    const editor = makeEditor([
      headingBlock('h-1', 'Recap'),
      textBlock('old-1', 'old body'),
      headingBlock('h-2', 'Next'),
    ]);

    const written = createExternalWriteApplier(asEditor(editor))({
      mode: 'insert_section',
      markdown: 'new body',
      heading: 'Recap',
    });

    expect(written.map((block) => block.id)).toEqual(['new-1']);
    expect(editor.document.map((block) => block.id)).toEqual(['h-1', 'old-1', 'new-1', 'h-2']);
  });

  it('returns nothing when markdown produced no blocks', () => {
    const editor = makeEditor([]);

    expect(
      createExternalWriteApplier(asEditor(editor))({ mode: 'append', markdown: '   ' }),
    ).toEqual([]);
  });

  it('rewrites a single block in place for replace_block', () => {
    const editor = makeEditor([textBlock('b1', '1. I ___ (go)'), textBlock('b2', '1. I goed')]);
    const replacement = textBlock('b2', '1. I went');
    editor.tryParseMarkdownToBlocks = vi.fn(() => [replacement]) as never;

    const written = createExternalWriteApplier(asEditor(editor))({
      mode: 'replace_block',
      markdown: '1. I went',
      blockId: 'b2',
    });

    expect(written).toEqual([{ id: 'b2', text: '1. I went' }]);
    expect(editor.replaceBlocks).toHaveBeenCalledWith(
      ['b2'],
      [expect.objectContaining({ id: 'b2' })],
    );
    // Only the marked block changed; the other one keeps its text.
    expect(plainText(editor.document)).toBe('1. I ___ (go)\n1. I went');
  });

  it('reports nothing for an unknown block_id and leaves the note alone', () => {
    const editor = makeEditor([textBlock('b1', 'note')]);

    const written = createExternalWriteApplier(asEditor(editor))({
      mode: 'replace_block',
      markdown: 'marked',
      blockId: 'missing',
    });

    expect(written).toEqual([]);
    expect(editor.replaceBlocks).not.toHaveBeenCalled();
  });

  it('creates a level 3 heading for a section that does not exist yet', () => {
    const editor = makeEditor([textBlock('old-1', 'old')]);

    createExternalWriteApplier(asEditor(editor))({
      mode: 'insert_section',
      markdown: 'body',
      heading: 'Recap',
    });

    const inserted = editor.document.filter((block) => block.id.startsWith('new-'));
    expect(inserted.map((block) => [block.type, block.props.level])).toEqual([
      ['heading', 3],
      ['paragraph', undefined],
    ]);
    expect(plainText(inserted.slice(0, 1))).toBe('Recap');
  });

  it('turns <u>underlined</u> markdown into underlined inline content', () => {
    const editor = makeEditor([textBlock('old-1', 'old')]);

    createExternalWriteApplier(asEditor(editor))({
      mode: 'append',
      markdown: 'I <u>went</u> home',
    });

    expect(editor.document[1].content).toEqual([
      { type: 'text', text: 'I ', styles: {} },
      { type: 'text', text: 'went', styles: { underline: true } },
      { type: 'text', text: ' home', styles: {} },
    ]);
  });

  it('keeps bold inside <u> when the parser splits the tags into their own runs', () => {
    const editor = makeEditor([textBlock('old-1', 'old')]);
    // What BlockNote's parser produces for `<u>**very wrong**</u>`.
    editor.tryParseMarkdownToBlocks = vi.fn(() => [
      {
        ...textBlock('new-1', ''),
        content: [
          { type: 'text', text: '<u>', styles: {} },
          { type: 'text', text: 'very wrong', styles: { bold: true } },
          { type: 'text', text: '</u>', styles: {} },
        ],
      },
    ]) as never;

    createExternalWriteApplier(asEditor(editor))({ mode: 'append', markdown: 'x' });

    expect(editor.document[1].content).toEqual([
      { type: 'text', text: 'very wrong', styles: { bold: true, underline: true } },
    ]);
  });
});

describe('removeLegacyEmptyInitialBlock', () => {
  it('removes legacy empty initialBlockId only when real content exists', () => {
    const editor = makeEditor([textBlock('initialBlockId', ''), textBlock('b1', 'real')]);

    removeLegacyEmptyInitialBlock(asEditor(editor));
    // A repeated call is a no-op, so the change listener cannot loop.
    removeLegacyEmptyInitialBlock(asEditor(editor));

    expect(editor.removeBlocks).toHaveBeenCalledTimes(1);
    expect(editor.removeBlocks).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'initialBlockId' }),
    ]);
    expect(editor.document.map((block) => block.id)).toEqual(['b1']);
  });

  it('keeps a sole empty block', () => {
    const editor = makeEditor([textBlock('initialBlockId', '')]);

    removeLegacyEmptyInitialBlock(asEditor(editor));

    expect(editor.removeBlocks).not.toHaveBeenCalled();
    expect(editor.document.map((block) => block.id)).toEqual(['initialBlockId']);
  });

  it('keeps a non-empty initialBlockId paragraph', () => {
    const editor = makeEditor([
      textBlock('initialBlockId', 'participant note'),
      textBlock('b1', 'more'),
    ]);

    removeLegacyEmptyInitialBlock(asEditor(editor));

    expect(editor.removeBlocks).not.toHaveBeenCalled();
    expect(editor.document.map((block) => block.id)).toEqual(['initialBlockId', 'b1']);
  });
});

describe('parseMarkdownWithUnderline', () => {
  it('demotes H1 to H2 while keeping H2 and H3 as written', () => {
    const blocks = parseMarkdownWithUnderline(
      asEditor(makeEditor([])),
      '# Title\n## Section\n### Detail',
    );

    expect(blocks.map((block) => [block.type, headingLevelOf(block)])).toEqual([
      ['heading', 2],
      ['heading', 2],
      ['heading', 3],
    ]);
  });

  it('demotes a nested H1 as well', () => {
    const editor = makeEditor([]);
    const child = headingBlock('child', 'Nested', 1);
    editor.tryParseMarkdownToBlocks = vi.fn(() => [textBlock('parent', 'p', [child])]) as never;

    const blocks = parseMarkdownWithUnderline(asEditor(editor), 'x');

    expect(headingLevelOf(blocks[0].children[0])).toBe(2);
  });

  it('parses normalized agent markdown instead of the raw text', () => {
    const editor = makeEditor([]);

    const blocks = parseMarkdownWithUnderline(asEditor(editor), 'Hello\\nworld');

    expect(editor.tryParseMarkdownToBlocks).toHaveBeenCalledWith('Hello\nworld');
    expect(blocks).toHaveLength(2);
  });

  it('leaves <u> inside code runs and code blocks alone', () => {
    const editor = makeEditor([]);
    editor.tryParseMarkdownToBlocks = vi.fn(() => [
      {
        ...textBlock('new-1', ''),
        content: [{ type: 'text', text: '<u>kept</u>', styles: { code: true } }],
      },
      { ...textBlock('new-2', ''), type: 'codeBlock' },
    ]) as never;

    const blocks = parseMarkdownWithUnderline(asEditor(editor), 'x');

    expect(blocks[0].content).toEqual([
      { type: 'text', text: '<u>kept</u>', styles: { code: true } },
    ]);
    expect(blocks[1].content).toEqual([{ type: 'text', text: '' }]);
  });

  it('applies the underline pass to each cell of an ordinary table', () => {
    const editor = makeEditor([]);
    // What the parser leaves when it keeps `<u>` as literal cell text.
    editor.tryParseMarkdownToBlocks = vi.fn(() => [
      {
        ...textBlock('new-1', ''),
        type: 'table',
        content: {
          type: 'tableContent',
          rows: [
            {
              cells: [
                { type: 'tableCell', content: [{ type: 'text', text: '<u>went</u>', styles: {} }] },
              ],
            },
          ],
        },
      } as never,
    ]) as never;

    const blocks = parseMarkdownWithUnderline(asEditor(editor), 'x');

    const rows = (blocks[0].content as { rows: { cells: { content: unknown }[] }[] }).rows;
    expect(rows[0].cells[0].content).toEqual([
      { type: 'text', text: 'went', styles: { underline: true } },
    ]);
  });
});

describe('normalizeAgentMarkdown', () => {
  const fence = (...lines: string[]) => lines.join('\n');

  it('turns literal \\n escapes into real newlines in prose', () => {
    expect(normalizeAgentMarkdown('Hello\\nworld')).toBe('Hello\nworld');
    expect(normalizeAgentMarkdown('Hello\\nWorld')).toBe('Hello\nWorld');
    expect(normalizeAgentMarkdown('one\\n\\ntwo')).toBe('one\n\ntwo');
  });

  it('keeps LaTeX commands that start with \\n', () => {
    expect(normalizeAgentMarkdown('$\\nu$ and $\\neq$')).toBe('$\\nu$ and $\\neq$');
    expect(normalizeAgentMarkdown('$\\nu$ then\\nnext line')).toBe('$\\nu$ then\nnext line');
  });

  it('does not touch a trailing backslash', () => {
    expect(normalizeAgentMarkdown('Hello\\')).toBe('Hello\\');
  });

  it('passes fenced and inline code through untouched', () => {
    const fenced = fence('```ts', 'const a = "Hello\\nworld"; // <b>x</b>', '```');
    const inline = 'use `<b>x</b>` and `Hello\\nworld` here';

    expect(normalizeAgentMarkdown(fenced)).toBe(fenced);
    expect(normalizeAgentMarkdown(inline)).toBe(inline);
  });

  it('converts the simple supported HTML tags', () => {
    expect(normalizeAgentMarkdown('one<br>two<br/>three<BR />four')).toBe('one\ntwo\nthree\nfour');
    expect(normalizeAgentMarkdown('a <strong>bold</strong> b <b>also</b>')).toBe(
      'a **bold** b **also**',
    );
    expect(normalizeAgentMarkdown('a <EM>soft</EM> b <i>it</i>')).toBe('a *soft* b *it*');
    expect(normalizeAgentMarkdown('use <code>npm i</code> now')).toBe('use `npm i` now');
    expect(normalizeAgentMarkdown('<ul><li>one</li><li>two</li></ul>')).toBe('- one\n- two');
    expect(normalizeAgentMarkdown('<ol><li>one</li><li>two</li></ol>')).toBe('1. one\n2. two');
    expect(normalizeAgentMarkdown('<li>loose</li>')).toBe('- loose');
    expect(normalizeAgentMarkdown('<p>first</p><p>second</p>')).toBe('first\n\nsecond');
  });

  it('unwraps any other complete tag and keeps its text', () => {
    expect(normalizeAgentMarkdown('a <span class="x">kept</span> b')).toBe('a kept b');
    expect(normalizeAgentMarkdown('<a href="https://example.com">link</a>')).toBe('link');
    expect(normalizeAgentMarkdown('<script>alert(1)</script>')).toBe('alert(1)');
  });

  it('keeps <u> as a canonical tag for the underline pass', () => {
    expect(normalizeAgentMarkdown('I <U class="x">went</U> home')).toBe('I <u>went</u> home');
  });

  it('turns non-breaking space entities into ordinary spaces', () => {
    expect(normalizeAgentMarkdown('a&nbsp;b')).toBe('a b');
    expect(normalizeAgentMarkdown('a&#160;b')).toBe('a b');
    expect(normalizeAgentMarkdown('a&#xA0;b')).toBe('a b');
    expect(normalizeAgentMarkdown('a&#XA0;b&NBSP;c')).toBe('a b c');
    expect(normalizeAgentMarkdown('a&nbsp;&nbsp;&nbsp;b')).toBe('a   b');
  });

  it('keeps every other entity exactly as written', () => {
    const entities = '&amp; &lt; &gt; &#39; &quot; &copy; &#x2014;';
    expect(normalizeAgentMarkdown(entities)).toBe(entities);
  });

  it('leaves non-breaking space entities inside code and LaTeX alone', () => {
    const fenced = fence('```html', '<p>a&nbsp;b</p>', '```');
    const inline = 'use `a&nbsp;b` and <code>c&nbsp;d</code> here';

    expect(normalizeAgentMarkdown(fenced)).toBe(fenced);
    expect(normalizeAgentMarkdown(inline)).toBe('use `a&nbsp;b` and `c&nbsp;d` here');
    expect(normalizeAgentMarkdown('$\\nu$&nbsp;and $\\neq$')).toBe('$\\nu$ and $\\neq$');
    expect(normalizeAgentMarkdown('I <u>went</u>&nbsp;home')).toBe('I <u>went</u> home');
  });

  it('leaves comparison text with a bare less-than alone', () => {
    expect(normalizeAgentMarkdown('1 < 2 and 3 > 2')).toBe('1 < 2 and 3 > 2');
    expect(normalizeAgentMarkdown('if a < b then')).toBe('if a < b then');
  });

  it('is idempotent', () => {
    const samples = [
      'Hello\\nworld',
      fence('```ts', 'const a = "<b>\\n</b>";', '```'),
      '`<b>code</b>` and \\n text',
      '<p>first</p><p>second</p>',
      '<ul><li>one</li><li>two</li></ul>',
      'a <span>kept</span> and <b>bold</b>',
      '1 < 2 and 3 > 2',
      'a&nbsp;b&#160;c&#xA0;d',
      '<p>a&nbsp;b</p><p>c&nbsp;d</p>',
    ];

    for (const sample of samples) {
      const once = normalizeAgentMarkdown(sample);
      expect(normalizeAgentMarkdown(once)).toBe(once);
    }
  });

  it('resolves split escapes and tags as chunks accumulate', () => {
    const chunks = ['Hello\\', 'nworld <stro', 'ng>bold</strong>'];
    let accumulated = '';
    const renders = chunks.map((chunk) => {
      accumulated += chunk;
      return normalizeAgentMarkdown(accumulated);
    });

    // The half-written tag never renders; the next chunk resolves it.
    expect(renders).toEqual(['Hello\\', 'Hello\nworld ', 'Hello\nworld **bold**']);
  });

  it('keeps a fence open until its closing fence arrives', () => {
    const chunks = ['```js', '\nconst a = "x\\ny";', '\n```', ' and <b>y</b>'];
    let accumulated = '';
    const renders = chunks.map((chunk) => {
      accumulated += chunk;
      return normalizeAgentMarkdown(accumulated);
    });

    expect(renders[0]).toBe('```js');
    expect(renders[1]).toBe('```js\nconst a = "x\\ny";');
    expect(renders[2]).toBe('```js\nconst a = "x\\ny";\n```');
    expect(renders[3]).toBe('```js\nconst a = "x\\ny";\n``` and **y**');
  });
});

describe('non-breaking space entities', () => {
  const realEditor = (): BlockNoteEditor =>
    BlockNoteEditor.create({ schema: notepadSchema }) as unknown as BlockNoteEditor;

  it('hands the parser ordinary spaces instead of &nbsp; entities', () => {
    const editor = makeEditor([]);

    parseMarkdownWithUnderline(asEditor(editor), 'Hello&nbsp;world&#160;again');

    expect(editor.tryParseMarkdownToBlocks).toHaveBeenCalledWith('Hello world again');
  });

  it('parses a real editor write with &nbsp; into plain spaced text', () => {
    const editor = realEditor();
    const written = createExternalWriteApplier(editor)({
      mode: 'append',
      markdown: 'Hello&nbsp;world, this&nbsp;is&nbsp;plain prose.',
    });

    expect(written.map((block) => block.text)).toEqual(['Hello world, this is plain prose.']);
    expect(editor.blocksToMarkdownLossy()).not.toContain('&nbsp;');
  });
});

describe('display math and diagrams', () => {
  const realEditor = (): BlockNoteEditor =>
    BlockNoteEditor.create({ schema: notepadSchema }) as unknown as BlockNoteEditor;

  const parsed = (markdown: string): Block[] => parseMarkdownWithUnderline(realEditor(), markdown);

  it('parses same-line display math into a math block', () => {
    const blocks = parsed('$$x^2$$');

    expect(blocks.map((block) => block.type)).toEqual(['mathBlock']);
    expect(blockTextOf(blocks[0])).toBe('x^2');
  });

  it('parses multiline display math and keeps its newlines and LaTeX', () => {
    const source = '\\begin{aligned}\nx &= 1 \\\\\ny &= 2\n\\end{aligned}';
    const blocks = parsed(`$$\n${source}\n$$`);

    expect(blocks.map((block) => block.type)).toEqual(['mathBlock']);
    expect(blockTextOf(blocks[0])).toBe(source);
  });

  it('protects formula source from the literal newline and HTML passes', () => {
    const blocks = parsed('$$\nHello\\nworld <u>x</u>\n$$');

    expect(blocks.map((block) => block.type)).toEqual(['mathBlock']);
    expect(blockTextOf(blocks[0])).toBe('Hello\\nworld <u>x</u>');
    // `<u>` inside a formula is source, not underline styling.
    expect((blocks[0].content as { styles?: Record<string, unknown> }[])[0].styles).toEqual({});
  });

  it('leaves $$ inside fenced and inline code alone', () => {
    const editor = makeEditor([]);
    const fence = ['```ts', 'const math = "$$x^2$$";', '```'].join('\n');
    const markdown = `${fence}\n\nInline \`$$y^2$$\` stays.\n\n$$\nz^2\n$$`;

    parseMarkdownWithUnderline(asEditor(editor), markdown);

    const parsedMarkdown = editor.tryParseMarkdownToBlocks.mock.calls[0][0] as string;
    expect(parsedMarkdown).toContain(fence);
    expect(parsedMarkdown).toContain('Inline `$$y^2$$` stays.');
    expect(parsedMarkdown).not.toContain('$$\nz^2');
    expect(parsedMarkdown).toMatch(/<math[^>]*display="block"/);
  });

  it('keeps a $$ pair inside a sentence as prose', () => {
    const blocks = parsed('Use $$x^2$$ inline.');

    expect(blocks.map((block) => String(block.type))).not.toContain('mathBlock');
  });

  it('keeps an unparsable formula as an editable math block with its source', () => {
    const blocks = parsed('$$\n\\frac{1\n$$');

    expect(blocks.map((block) => block.type)).toEqual(['mathBlock']);
    expect(blockTextOf(blocks[0])).toBe('\\frac{1');
  });

  it('keeps an invalid Mermaid diagram as a diagram block with its source', () => {
    const blocks = parsed('```mermaid\nnot a diagram\n```');

    expect(blocks.map((block) => block.type)).toEqual(['diagram']);
    expect(blockTextOf(blocks[0])).toBe('not a diagram');
  });

  it('round-trips display math and Mermaid diagrams through markdown', () => {
    const editor = realEditor();
    const markdown = [
      '$$',
      'x^2 + y^2',
      '$$',
      '',
      '```mermaid',
      'graph TD',
      '  A --> B',
      '```',
    ].join('\n');

    const blocks = parseMarkdownWithUnderline(editor, markdown);
    expect(blocks.map((block) => block.type)).toEqual(['mathBlock', 'diagram']);
    expect(blockTextOf(blocks[0])).toBe('x^2 + y^2');
    expect(blockTextOf(blocks[1])).toBe('graph TD\n  A --> B');

    editor.replaceBlocks(editor.document, blocks);
    const exported = editor.blocksToMarkdownLossy();
    expect(exported).toContain('$$\nx^2 + y^2\n$$');
    expect(exported).toContain('```mermaid\ngraph TD\n  A --> B\n```');

    const reparsed = parseMarkdownWithUnderline(editor, exported);
    expect(reparsed.map((block) => block.type)).toEqual(['mathBlock', 'diagram']);
    expect(blockTextOf(reparsed[0])).toBe('x^2 + y^2');
  });

  it('writes, tracks and reads math and diagram blocks in a real editor', () => {
    const editor = realEditor();
    const written = createExternalWriteApplier(editor)({
      mode: 'append',
      markdown: '$$\nx^2\n$$\n\n```mermaid\ngraph TD\n  A --> B\n```',
    });

    // The diagram keeps its lines; only the indentation inside them collapses.
    expect(written.map((block) => block.text)).toEqual(['x^2', 'graph TD\nA --> B']);

    const content = createNotepadContentReader(
      editor,
      (id) => written.find((block) => block.id === id)?.text ?? null,
    )();

    expect(content.externalBlocks.map((block) => [block.type, block.markdown])).toEqual([
      ['mathBlock', '$$\nx^2\n$$'],
      ['diagram', '```mermaid\ngraph TD\n  A --> B\n```'],
    ]);
  });
});

describe('tables', () => {
  const realEditor = (): BlockNoteEditor =>
    BlockNoteEditor.create({ schema: notepadSchema }) as unknown as BlockNoteEditor;

  const markdown = ['| Name | Age |', '| --- | --- |', '| Ann | 30 |', '| Bob | 25 |'].join('\n');

  const writeTable = (editor: BlockNoteEditor) =>
    createExternalWriteApplier(editor)({ mode: 'append', markdown });

  const read = (editor: BlockNoteEditor, external: Record<string, string> = {}) =>
    createNotepadContentReader(editor, (id) => external[id] ?? null)();

  const tableRows = (editor: BlockNoteEditor) =>
    (editor.document[0].content as { rows: { cells: { content: unknown[] }[] }[] }).rows;

  it('reads a GFM markdown table as one block with its id, text and counts', () => {
    const editor = realEditor();
    const written = writeTable(editor);

    expect(written.map((block) => block.text)).toEqual(['Name | Age Ann | 30 Bob | 25']);

    const content = read(editor, { [written[0].id]: written[0].text });

    expect(content.blocks).toHaveLength(1);
    expect(content.blocks[0]).toMatchObject({
      id: written[0].id,
      type: 'table',
      text: 'Name | Age Ann | 30 Bob | 25',
      author: 'external',
    });
    expect(content.blocks[0].markdown).toContain('| Name');
    expect(content.externalBlocks).toHaveLength(1);
    expect(content.participantBlocks).toHaveLength(0);
  });

  it('turns a table with an edited cell into participant work and keeps the original text', () => {
    const editor = realEditor();
    const written = writeTable(editor);
    const table = editor.document[0];
    const rows = tableRows(editor).map((row, rowIndex) => ({
      cells: row.cells.map((cell, colIndex) =>
        rowIndex === 1 && colIndex === 0
          ? { ...cell, content: [{ type: 'text', text: 'Anna', styles: {} }] }
          : cell,
      ),
    }));
    // A participant types into a body cell, which keeps the table's id.
    editor.updateBlock(table.id, { content: { ...table.content, rows } } as never);

    const content = read(editor, { [written[0].id]: written[0].text });

    expect(content.participantBlocks).toEqual([
      {
        id: table.id,
        type: 'table',
        text: 'Name | Age Anna | 30 Bob | 25',
        markdown: expect.stringContaining('| Anna'),
        author: 'participant',
        originalText: 'Name | Age Ann | 30 Bob | 25',
      },
    ]);
    expect(content.externalBlocks).toHaveLength(0);
  });

  it('replaces a table by the id the reader returned', () => {
    const editor = realEditor();
    writeTable(editor);
    const tableId = read(editor).blocks[0].id;

    const written = createExternalWriteApplier(editor)({
      mode: 'replace_block',
      markdown: 'Summary line',
      blockId: tableId,
    });

    expect(written.map((block) => block.text)).toEqual(['Summary line']);
    expect(editor.document.map((block) => block.type)).toEqual(['paragraph']);
  });

  it('keeps <u> runs inside an ordinary table cell', () => {
    const editor = realEditor();

    createExternalWriteApplier(editor)({
      mode: 'append',
      markdown: '| Name |\n| --- |\n| I <u>went</u> home |',
    });

    expect(tableRows(editor)[1].cells[0].content).toEqual([
      { type: 'text', text: 'I ', styles: {} },
      { type: 'text', text: 'went', styles: { underline: true } },
      { type: 'text', text: ' home', styles: {} },
    ]);

    // The read-back table markdown restores the tag the editor dropped.
    expect(read(editor).blocks[0].markdown).toContain('| I <u>went</u> home |');
  });
});

describe('runNotepadAI', () => {
  it('renders the finished text once more after the stream ends', async () => {
    const source = textBlock('src-1', 'source');
    const editor = makeEditor([source]);
    vi.mocked(executeNotepadAI).mockImplementation(async (_prompt, onChunk) => {
      // The last chunk stops mid-tag; only the final text closes it.
      onChunk?.('Hello\\');
      onChunk?.('nworld <b>bold');
      return 'Hello\\nworld <b>bold</b>';
    });

    await runNotepadAI(asEditor(editor), 'summarize', undefined, undefined, {
      text: 'source',
      blocks: [source as unknown as Block],
      cursorBlock: source as unknown as Block,
    });

    expect(editor.document.map(blockTextOf)).toEqual(['Hello', 'world **bold**']);
    // The placeholder ids handed to replaceBlocks come from insertedBlocks.
    expect(editor.setTextCursorPosition).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'new-6' }),
      'end',
    );
    expect(toast.update).toHaveBeenLastCalledWith(
      'toast-id',
      expect.objectContaining({ type: 'success' }),
    );
  });
});

describe('createNotepadContentReader', () => {
  const read = (document: StubBlock[], external: Record<string, string> = {}) =>
    createNotepadContentReader(asEditor(makeEditor(document)), (id) => external[id] ?? null)();

  it('keeps an untouched externally written block as external', () => {
    const content = read([textBlock('b1', '1. I ___ (go)')], { b1: '1. I ___ (go)' });

    expect(content.blocks).toEqual([
      {
        id: 'b1',
        type: 'paragraph',
        text: '1. I ___ (go)',
        markdown: '1. I ___ (go)',
        author: 'external',
      },
    ]);
    expect(content.externalBlocks).toHaveLength(1);
    expect(content.participantBlocks).toHaveLength(0);
  });

  it('turns an edited agent block into participant work and keeps the prompt', () => {
    const content = read([textBlock('b1', '1. I went to school')], { b1: '1. I ___ (go)' });

    expect(content.participantBlocks).toEqual([
      {
        id: 'b1',
        type: 'paragraph',
        text: '1. I went to school',
        markdown: '1. I went to school',
        author: 'participant',
        originalText: '1. I ___ (go)',
      },
    ]);
    expect(content.externalBlocks).toHaveLength(0);
  });

  it('treats a block the agent never wrote as participant work', () => {
    const content = read([textBlock('b2', 'my own note')]);

    expect(content.participantBlocks[0]).toMatchObject({ id: 'b2', author: 'participant' });
    expect(content.participantBlocks[0].originalText).toBeUndefined();
  });

  it('wraps underlined runs back into <u> tags when reading', () => {
    const underlined: StubBlock = {
      ...textBlock('b1', 'I went'),
      content: [
        { type: 'text', text: 'I ' },
        { type: 'text', text: 'went' },
      ],
    };
    (underlined.content[1] as { styles?: unknown }).styles = { underline: true };

    const content = read([underlined]);

    expect(content.blocks[0].markdown).toBe('I <u>went</u>');
  });

  it('reads and attributes a block whose plain source is a string', () => {
    const sourceBlock = (id: string, type: string, source: string): StubBlock => ({
      id,
      type,
      props: {},
      children: [],
      content: source as unknown as StubBlock['content'],
    });
    const content = read(
      [sourceBlock('m1', 'mathBlock', 'x^2'), sourceBlock('d1', 'diagram', 'graph TD')],
      { m1: 'x^2' },
    );

    expect(content.blocks).toEqual([
      { id: 'm1', type: 'mathBlock', text: 'x^2', markdown: 'x^2', author: 'external' },
      { id: 'd1', type: 'diagram', text: 'graph TD', markdown: 'graph TD', author: 'participant' },
    ]);
  });

  it('keeps the line structure of diagram and math sources but collapses prose', () => {
    const sourceBlock = (id: string, type: string, source: string): StubBlock => ({
      id,
      type,
      props: {},
      children: [],
      content: source as unknown as StubBlock['content'],
    });
    const content = read([
      textBlock('p1', 'wrapped   over\n   lines'),
      sourceBlock('d1', 'diagram', 'xychart-beta\n   y-axis "y" 0 --> 9\n\n  bar [1, 2]'),
      sourceBlock('m1', 'mathBlock', '\\begin{aligned}\n  x &= 1 \\\\\n  y &= 2\n\\end{aligned}'),
    ]);

    expect(content.blocks.map((block) => block.text)).toEqual([
      'wrapped over lines',
      'xychart-beta\ny-axis "y" 0 --> 9\n\nbar [1, 2]',
      '\\begin{aligned}\nx &= 1 \\\\\ny &= 2\n\\end{aligned}',
    ]);
  });

  it('ignores whitespace-only blocks and keeps nested ones', () => {
    const content = read([
      textBlock('b1', '   '),
      textBlock('b2', 'parent', [textBlock('b3', 'child')]),
    ]);

    expect(content.blocks.map((block) => block.id)).toEqual(['b2', 'b3']);
    // The full-note markdown is the editor's job; only non-empty blocks are summarized.
    expect(content.markdown).toBe('parent');
  });
});
