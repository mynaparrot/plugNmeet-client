import type { Block, BlockNoteEditor } from '@blocknote/core';

import type {
  NotepadBlockSummary,
  NotepadContentReader,
  NotepadExternalWriteApplier,
} from '../NotepadController';

type InlineItem = { type?: string; text?: string; styles?: Record<string, unknown> };

const UNDERLINE_OPEN = '<u>';
const UNDERLINE_CLOSE = '</u>';

const blockText = (block: Block): string => {
  const content = (block as { content?: unknown }).content;
  if (!Array.isArray(content)) {
    return '';
  }
  return content
    .map((item) => {
      const text = (item as { text?: unknown }).text;
      return typeof text === 'string' ? text : '';
    })
    .join('');
};

/**
 * BlockNote's markdown parser keeps `<u>word</u>` as literal text, so the tags
 * are rewritten into `styles.underline` runs here. The state survives across
 * inline items, because a parser may put the tags in their own run and keep
 * `**bold**` inside a second one.
 */
const inlineWithUnderline = (content: unknown[]): unknown[] => {
  const out: unknown[] = [];
  let open = false;

  for (const item of content) {
    const inline = item as InlineItem;
    // Code keeps its literal text, so `<u>` inside it stays as written.
    if (typeof inline.text !== 'string' || inline.styles?.code === true) {
      out.push(item);
      continue;
    }

    const segments: { text: string; underline: boolean }[] = [];
    let rest = inline.text;
    for (;;) {
      const marker = open ? UNDERLINE_CLOSE : UNDERLINE_OPEN;
      const index = rest.toLowerCase().indexOf(marker);
      if (index === -1) {
        segments.push({ text: rest, underline: open });
        break;
      }
      segments.push({ text: rest.slice(0, index), underline: open });
      rest = rest.slice(index + marker.length);
      open = !open;
    }

    for (const segment of segments) {
      if (!segment.text) {
        continue;
      }
      out.push({
        type: inline.type ?? 'text',
        text: segment.text,
        styles: segment.underline ? { ...inline.styles, underline: true } : (inline.styles ?? {}),
      });
    }
  }

  return out;
};

/** Rewrites `<u>` runs into inline styles and demotes H1 to H2, in one tree walk. */
const normalizeBlock = (block: Block): Block => {
  const content = (block as { content?: unknown }).content;
  const level = (block.props as { level?: unknown }).level;
  const demote = block.type === 'heading' && level === 1;

  return {
    ...block,
    props: demote ? { ...block.props, level: 2 } : block.props,
    // A code block holds raw text, so `<u>` there is content, not styling.
    ...(Array.isArray(content) && block.type !== 'codeBlock'
      ? { content: inlineWithUnderline(content) }
      : {}),
    children: block.children.map(normalizeBlock),
  } as Block;
};

/*
 * Agent markdown
 *
 * Agents stream markdown with literal `\n` escapes and whole HTML fragments,
 * neither of which BlockNote's parser understands: `Hello\nworld` collapses to
 * one line and `<b>bold</b>` shows up as markup. Both are rewritten here, in
 * one dependency-free place, before anything is parsed.
 */

/**
 * LaTeX commands that start with `\n` and must keep their backslash. The list
 * is explicit on purpose: a "backslash before a letter is LaTeX" rule would
 * leave the common `Hello\nworld` bug in place. Prose like `Hello\nu` cannot be
 * told apart from `\nu` and stays math; add the command here when one shows up.
 */
const LATEX_N_COMMANDS = new Set(
  [
    'nabla natural nearrow neg ne neq nequiv newline nexists ngeq ngtr ni nleftarrow',
    'nleq nless nmid nmodels noindent nolimits nonumber normalsize not notin nparallel',
    'nrightarrow nsubseteq nsupseteq nu nvdash nwarrow',
  ]
    .join(' ')
    .split(' '),
);

const BR_TAG = /<br\s*\/?>/gi;
const CODE_ELEMENT = /<code\b[^>]*>([\s\S]*?)<\/code\s*>/gi;
const LIST_BLOCK = /<(ul|ol)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi;
const LIST_ITEM = /<li\b[^>]*>([\s\S]*?)<\/li\s*>/gi;
const BOLD_TAG = /<(strong|b)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi;
const ITALIC_TAG = /<(em|i)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi;
const BLOCK_TAG = /<\/?(?:p|div|h[1-6]|blockquote)\b[^>]*>/gi;
const UNDERLINE_OPEN_TAG = /<u\b[^>]*>/gi;
const UNDERLINE_CLOSE_TAG = /<\/u\s*>/gi;
/** Any other complete tag is dropped; `<u>` is kept for the underline pass. */
const OTHER_TAG = /<\/?(?!u\b)[a-zA-Z][a-zA-Z0-9-]*(?:\s[^<>]*)?\/?>/gi;
/** A tag the stream stopped in the middle of; never rendered as markup. */
const TRAILING_TAG_PREFIX = /<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s[^<>]*)?$/;
const BACKSLASH_COMMAND = /\\([a-zA-Z]+)/g;

/** Literal `\n` escapes -> real newlines, keeping LaTeX commands intact. */
const unescapeLiteralNewlines = (text: string): string =>
  text.replace(BACKSLASH_COMMAND, (match, command: string) =>
    command.startsWith('n') && !LATEX_N_COMMANDS.has(command) ? `\n${command.slice(1)}` : match,
  );

/** Inline HTML of one prose run: breaks, emphasis, `<u>`, then leftover tags. */
const normalizeInlineHtml = (text: string): string =>
  text
    .replace(BR_TAG, '\n')
    .replace(BOLD_TAG, (_match, _tag: string, inner: string) => `**${inner}**`)
    .replace(ITALIC_TAG, (_match, _tag: string, inner: string) => `*${inner}*`)
    .replace(UNDERLINE_OPEN_TAG, UNDERLINE_OPEN)
    .replace(UNDERLINE_CLOSE_TAG, UNDERLINE_CLOSE)
    .replace(OTHER_TAG, '');

const listItemText = (item: string): string => normalizeInlineHtml(item).trim();

const lineBefore = (offset: number, whole: string): string =>
  offset === 0 || whole[offset - 1] === '\n' ? '' : '\n';

/** `<ul>`/`<ol>` blocks become Markdown lists; a loose `<li>` becomes a bullet. */
const normalizeLists = (text: string): string => {
  const withBlocks = text.replace(
    LIST_BLOCK,
    (match, kind: string, inner: string, offset: number, whole: string) => {
      const items = Array.from(inner.matchAll(LIST_ITEM), (item) => listItemText(item[1])).filter(
        Boolean,
      );
      if (items.length === 0) {
        return listItemText(inner);
      }
      const ordered = kind.toLowerCase() === 'ol';
      const lines = items.map((item, index) => (ordered ? `${index + 1}. ${item}` : `- ${item}`));
      const after = offset + match.length === whole.length ? '' : '\n';
      return `${lineBefore(offset, whole)}${lines.join('\n')}${after}`;
    },
  );

  return withBlocks.replace(LIST_ITEM, (match, item: string, offset: number, whole: string) => {
    const after = offset + match.length === whole.length ? '' : '\n';
    return `${lineBefore(offset, whole)}- ${listItemText(item)}${after}`;
  });
};

/** `<p>`-like tags: the text stays, the closing tag separates lines. */
const normalizeBlockTags = (text: string): string =>
  text.replace(BLOCK_TAG, (tag, offset: number, whole: string) =>
    tag.startsWith('</') && offset + tag.length < whole.length ? '\n\n' : '',
  );

/** `<code>x</code>` -> `` `x` ``, so the HTML pass cannot touch its content. */
const replaceCodeElements = (text: string): string =>
  text.replace(CODE_ELEMENT, (_match, inner: string) =>
    inner.includes('`') ? inner : `\`${inner}\``,
  );

/** Drops a trailing half-written tag, keeping the whitespace around it. */
const stripTrailingTagPrefix = (text: string): string => {
  const trimmed = text.replace(/\s+$/, '');
  const trailing = text.slice(trimmed.length);
  return `${trimmed.replace(TRAILING_TAG_PREFIX, '')}${trailing}`;
};

/** Prose run (no code inside): escapes, HTML, then a dangling tag. */
const normalizeProse = (text: string): string =>
  stripTrailingTagPrefix(
    normalizeInlineHtml(normalizeBlockTags(normalizeLists(unescapeLiteralNewlines(text)))),
  );

interface MarkdownSegment {
  code: boolean;
  text: string;
}

/** Index of the next run of exactly `length` backticks, or -1. */
const findBacktickRun = (markdown: string, from: number, length: number): number => {
  let index = from;
  while (index < markdown.length) {
    if (markdown[index] !== '`') {
      index += 1;
      continue;
    }
    let end = index;
    while (markdown[end] === '`') {
      end += 1;
    }
    if (end - index === length) {
      return index;
    }
    index = end;
  }
  return -1;
};

/**
 * Splits markdown into fenced/inline code and prose runs, so code is passed
 * through byte for byte. A run that is still open (streaming) counts as code up
 * to the end of the text, and is re-read when the closing fence arrives.
 */
const splitCodeSegments = (markdown: string): MarkdownSegment[] => {
  const segments: MarkdownSegment[] = [];
  const push = (text: string, code: boolean) => {
    if (!text) {
      return;
    }
    const last = segments[segments.length - 1];
    if (last && last.code === code) {
      last.text += text;
    } else {
      segments.push({ code, text });
    }
  };

  let cursor = 0;
  let index = 0;
  while (index < markdown.length) {
    if (markdown[index] !== '`') {
      index += 1;
      continue;
    }
    let end = index;
    while (markdown[end] === '`') {
      end += 1;
    }
    const length = end - index;
    const close = findBacktickRun(markdown, end, length);
    push(markdown.slice(cursor, index), false);
    const codeEnd = close === -1 ? markdown.length : close + length;
    push(markdown.slice(index, codeEnd), true);
    cursor = codeEnd;
    index = codeEnd;
  }
  push(markdown.slice(cursor), false);

  return segments;
};

/** `<code>` spans only exist after this step, so they are split out as well. */
const normalizeProseSegment = (text: string): string =>
  splitCodeSegments(replaceCodeElements(text))
    .map((part) => (part.code ? part.text : normalizeProse(part.text)))
    .join('');

/**
 * Normalizes agent markdown into what BlockNote can parse. Idempotent, so
 * re-running it on accumulated streaming text is safe.
 */
export const normalizeAgentMarkdown = (markdown: string): string =>
  splitCodeSegments(markdown)
    .map((segment) => (segment.code ? segment.text : normalizeProseSegment(segment.text)))
    .join('');

/** Markdown -> blocks, with real underline styles and H1 demoted to H2. */
export const parseMarkdownWithUnderline = (editor: BlockNoteEditor, markdown: string): Block[] =>
  editor.tryParseMarkdownToBlocks(normalizeAgentMarkdown(markdown)).map(normalizeBlock);

/** Plain text of the runs BlockNote marked as underlined. */
const underlinedTexts = (block: Block): string[] => {
  const content = (block as { content?: unknown }).content;
  if (!Array.isArray(content)) {
    return [];
  }
  return content
    .map((item) => item as InlineItem)
    .filter((item) => item.styles?.underline === true && typeof item.text === 'string')
    .map((item) => item.text as string)
    .filter(Boolean);
};

/**
 * BlockNote does not emit `<u>` in its markdown, so underlined runs are wrapped
 * back in the tag when the note is read out.
 */
const blockToMarkdownWithUnderline = (editor: BlockNoteEditor, block: Block): string => {
  const markdown = editor.blocksToMarkdownLossy([block]).trim();
  return underlinedTexts(block).reduce(
    // A function replacement keeps `$&` and friends in the text literal.
    (out, text) => out.replace(text, () => `${UNDERLINE_OPEN}${text}${UNDERLINE_CLOSE}`),
    markdown,
  );
};

/** Whitespace-insensitive text, so re-wrapping a line never reads as an edit. */
const normalizedBlockText = (block: Block): string => blockText(block).replace(/\s+/g, ' ').trim();

const flattenBlocks = (blocks: Block[]): Block[] =>
  blocks.flatMap((block) => [block, ...flattenBlocks(block.children)]);

const blockIds = (blocks: Block[]): Set<string> =>
  new Set(flattenBlocks(blocks).map((block) => block.id));

const headingLevel = (block: Block): number =>
  Number((block.props as { level?: number }).level ?? 0);

/** Index of the last block that still belongs to the section starting at `headingIndex`. */
const findSectionEnd = (blocks: Block[], headingIndex: number): number => {
  const level = headingLevel(blocks[headingIndex]);
  let end = headingIndex;
  for (let i = headingIndex + 1; i < blocks.length; i++) {
    if (blocks[i].type === 'heading' && headingLevel(blocks[i]) <= level) {
      break;
    }
    end = i;
  }
  return end;
};

const insertAtEnd = (editor: BlockNoteEditor, blocks: Block[]) => {
  const document = editor.document;
  const last = document[document.length - 1];
  if (last) {
    editor.insertBlocks(blocks, last, 'after');
  }
};

/**
 * Builds the applier an external writer (e.g. the AI agent tool dispatcher)
 * uses through `NotepadController.applyExternalWrite`. The markdown -> block
 * conversion lives here because only an editor instance owns the schema.
 * Returns the blocks this write produced, so their authorship can be recorded.
 */
export const createExternalWriteApplier =
  (editor: BlockNoteEditor): NotepadExternalWriteApplier =>
  ({ mode, markdown, heading, blockId }) => {
    const before = blockIds(editor.document);
    const blocks = parseMarkdownWithUnderline(editor, markdown);
    if (blocks.length === 0) {
      return [];
    }

    if (mode === 'replace_block') {
      const targetId = blockId?.trim();
      const target = targetId
        ? flattenBlocks(editor.document).find((block) => block.id === targetId)
        : undefined;
      // An unknown id is reported as "nothing written", so the caller can tell
      // the agent to read the note again instead of silently doing nothing.
      if (!target) {
        return [];
      }

      const res = editor.replaceBlocks([target.id], blocks);
      const written = new Map<string, string>();
      for (const block of (res?.insertedBlocks ?? []) as Block[]) {
        written.set(block.id, normalizedBlockText(block));
      }
      // In-place rewrites often keep the id, so the updated block is added too.
      const updated = flattenBlocks(editor.document).find((block) => block.id === target.id);
      if (updated) {
        written.set(updated.id, normalizedBlockText(updated));
      }
      return [...written].map(([id, text]) => ({ id, text }));
    }

    if (mode === 'replace') {
      editor.replaceBlocks(editor.document, blocks);
    } else {
      const document = editor.document;
      const target = mode === 'insert_section' ? heading?.trim().toLowerCase() : undefined;
      const headingIndex = target
        ? document.findIndex(
            (block) => block.type === 'heading' && blockText(block).trim().toLowerCase() === target,
          )
        : -1;

      if (headingIndex === -1) {
        const toInsert = heading
          ? parseMarkdownWithUnderline(editor, `### ${heading}\n\n${markdown}`)
          : blocks;
        insertAtEnd(editor, toInsert);
      } else {
        const sectionEnd = document[findSectionEnd(document, headingIndex)];
        if (sectionEnd) {
          editor.insertBlocks(blocks, sectionEnd, 'after');
        }
      }
    }

    return flattenBlocks(editor.document)
      .filter((block) => !before.has(block.id))
      .map((block) => ({ id: block.id, text: normalizedBlockText(block) }));
  };

/**
 * Reads the notepad as author-tagged blocks for an external reader. A block
 * counts as externally written only while its text still matches what the
 * external writer put there, so a filled-in blank or a rewritten answer reads
 * as participant work; `originalText` keeps the prompt line it came from.
 */
export const createNotepadContentReader = (
  editor: BlockNoteEditor,
  externalTextFor: (blockId: string) => string | null,
): NotepadContentReader => {
  return () => {
    const blocks: NotepadBlockSummary[] = [];

    for (const block of flattenBlocks(editor.document)) {
      const text = normalizedBlockText(block);
      if (!text) {
        continue;
      }
      const original = externalTextFor(block.id);
      const author = original !== null && original === text ? 'external' : 'participant';
      blocks.push({
        id: block.id,
        type: block.type,
        text,
        markdown: blockToMarkdownWithUnderline(editor, block) || text,
        author,
        ...(author === 'participant' && original !== null ? { originalText: original } : {}),
      });
    }

    return {
      markdown: editor.blocksToMarkdownLossy().trim(),
      blocks,
      externalBlocks: blocks.filter((block) => block.author === 'external'),
      participantBlocks: blocks.filter((block) => block.author === 'participant'),
    };
  };
};
