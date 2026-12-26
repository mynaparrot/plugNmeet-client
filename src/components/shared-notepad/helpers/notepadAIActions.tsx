import { toast } from 'react-toastify';
import type { Block, BlockNoteEditor, PartialBlock } from '@blocknote/core';
import type { DefaultReactSuggestionItem } from '@blocknote/react';

import { AiIconSVG } from '../../../assets/Icons/AiIconSVG';
import i18n from '../../../helpers/i18n';
import { parseMarkdownWithUnderline } from './externalWrite';
import { executeNotepadAI } from './notepadAI';

export interface INotepadAISelection {
  text: string;
  blocks: Block<any, any, any>[];
  cursorBlock: Block<any, any, any>;
}

export type NotepadAIAction =
  | 'continue-writing'
  | 'summarize'
  | 'improve-writing'
  | 'fix-spelling'
  | 'simplify'
  | 'custom';

const NOTEPAD_AI_PROMPTS: Record<Exclude<NotepadAIAction, 'custom'>, (text: string) => string> = {
  'continue-writing': (text) =>
    `Continue writing the following text in the same tone and style. Return only the continuation, without repeating the original text:\n\n${text}`,
  summarize: (text) => `Summarize the following text concisely:\n\n${text}`,
  'improve-writing': (text) =>
    `Improve the clarity, tone, and style of the following text while preserving its meaning. Return only the improved text:\n\n${text}`,
  'fix-spelling': (text) =>
    `Fix spelling, grammar, and punctuation in the following text. Return only the corrected text:\n\n${text}`,
  simplify: (text) =>
    `Rewrite the following text in simpler language. Return only the simplified text:\n\n${text}`,
};

const MARKDOWN_FORMATTING_INSTRUCTION =
  'Format your response using compact Markdown when it improves clarity: never use # (H1) headings — use ### (H3) or ## (H2) for section headings and **bold** for sub-labels, along with bullet or numbered lists, bold/italic emphasis, fenced code blocks for code, and GFM pipe tables with header and separator rows when a table is clearer.';

export const blockToPlainText = (block: Block<any, any, any>): string => {
  const content = block.content;
  if (typeof content === 'string') {
    return content;
  }
  if (!Array.isArray(content)) {
    return '';
  }
  return content
    .map((item) => {
      if (typeof item === 'string') {
        return item;
      }
      const inline = item as unknown as {
        type?: string;
        text?: string;
        content?: Array<{ text?: string }>;
      };
      if (typeof inline.text === 'string') {
        return inline.text;
      }
      if (Array.isArray(inline.content)) {
        return inline.content.map((c) => c.text ?? '').join('');
      }
      return '';
    })
    .join('');
};

export const runNotepadAI = async (
  editor: BlockNoteEditor,
  action: NotepadAIAction,
  customPrompt?: string,
  scrollToBottom?: () => void,
  selection?: INotepadAISelection,
): Promise<void> => {
  const cursorPosition = editor.getTextCursorPosition();
  const cursorBlock = selection?.cursorBlock ?? cursorPosition.block;

  let text = selection?.text ?? editor.getSelectedText();
  if (!text.trim()) {
    text = blockToPlainText(cursorBlock);
  }
  if (!text.trim()) {
    toast(i18n.t('insights.notepad-ai.select-text'), { type: 'error' });
    return;
  }

  const basePrompt =
    action === 'custom'
      ? `${customPrompt}\n\n${text.trim()}`
      : NOTEPAD_AI_PROMPTS[action](text.trim());

  const prompt = `${basePrompt}\n\n${MARKDOWN_FORMATTING_INSTRUCTION}`;
  const toastId = toast.loading(i18n.t('insights.notepad-ai.generating'));

  try {
    const placeholderBlockPartial: PartialBlock = {
      type: 'paragraph',
      content: '',
    };

    let placeholderBlock: Block<any, any, any> | undefined;
    if (action === 'continue-writing') {
      placeholderBlock = editor.insertBlocks([placeholderBlockPartial], cursorBlock, 'after')[0];
    } else {
      const selectedBlocks = selection?.blocks ?? editor.getSelection()?.blocks;
      if (selectedBlocks && selectedBlocks.length > 0) {
        placeholderBlock = editor.replaceBlocks(selectedBlocks, [placeholderBlockPartial])
          .insertedBlocks[0];
      } else {
        placeholderBlock = editor.replaceBlocks([cursorBlock], [placeholderBlockPartial])
          .insertedBlocks[0];
      }
    }

    let streamedText = '';
    let renderedBlocks: Block<any, any, any>[] = [];

    // Parses the whole text written so far, so a chunk that ended inside a
    // fence, a tag or an escape is replaced by its resolved form.
    const renderPlaceholder = (markdown: string): boolean => {
      if (!placeholderBlock) {
        return false;
      }
      const blocks = parseMarkdownWithUnderline(editor, markdown);
      if (blocks.length === 0) {
        return false;
      }
      const targetIds =
        renderedBlocks.length > 0 ? renderedBlocks.map((b) => b.id) : [placeholderBlock.id];
      renderedBlocks = editor.replaceBlocks(targetIds, blocks).insertedBlocks;
      return true;
    };

    const fullText = await executeNotepadAI(prompt, (chunk) => {
      streamedText += chunk;
      if (renderPlaceholder(streamedText)) {
        scrollToBottom?.();
      }
    });

    if (placeholderBlock) {
      // The finished text is rendered once more, so anything the last chunk did
      // not carry to completion cannot stay on screen.
      renderPlaceholder(fullText);
      if (renderedBlocks.length > 0) {
        editor.setTextCursorPosition(renderedBlocks[renderedBlocks.length - 1], 'end');
        editor.focus();
        scrollToBottom?.();
      } else {
        editor.replaceBlocks([placeholderBlock.id], []);
      }
    } else {
      const blocks = parseMarkdownWithUnderline(editor, fullText);
      if (action === 'continue-writing') {
        const insertedBlocks = editor.insertBlocks(blocks, cursorBlock, 'after');
        const insertedBlock = insertedBlocks[insertedBlocks.length - 1];

        if (insertedBlock) {
          editor.setTextCursorPosition(insertedBlock, 'end');
          editor.focus();
          scrollToBottom?.();
        }
      } else {
        const selectedBlocks = selection?.blocks ?? editor.getSelection()?.blocks;
        let resultBlock: Block<any, any, any> | undefined;

        if (selectedBlocks && selectedBlocks.length > 0) {
          const { insertedBlocks } = editor.replaceBlocks(selectedBlocks, blocks);
          resultBlock = insertedBlocks[insertedBlocks.length - 1];
        } else {
          const { insertedBlocks } = editor.replaceBlocks([cursorBlock], blocks);
          resultBlock = insertedBlocks[insertedBlocks.length - 1];
        }

        if (resultBlock) {
          editor.setTextCursorPosition(resultBlock, 'end');
          editor.focus();
          scrollToBottom?.();
        }
      }
    }

    toast.update(toastId, {
      render: i18n.t('insights.notepad-ai.done'),
      type: 'success',
      isLoading: false,
      autoClose: 3000,
    });
  } catch {
    toast.update(toastId, {
      render: i18n.t('insights.notepad-ai.failed'),
      type: 'error',
      isLoading: false,
      autoClose: 3000,
    });
  }
};

export const NOTEPAD_AI_PRESET_ACTIONS: Array<{
  action: Exclude<NotepadAIAction, 'custom'>;
  labelKey: string;
}> = [
  {
    action: 'continue-writing',
    labelKey: 'insights.notepad-ai.continue-writing',
  },
  { action: 'summarize', labelKey: 'insights.notepad-ai.summarize' },
  {
    action: 'improve-writing',
    labelKey: 'insights.notepad-ai.improve-writing',
  },
  {
    action: 'fix-spelling',
    labelKey: 'insights.notepad-ai.fix-spelling',
  },
  { action: 'simplify', labelKey: 'insights.notepad-ai.simplify' },
];

export const getNotepadAISlashMenuItems = (
  editor: BlockNoteEditor,
  onOpen: (blockId: string) => void,
): DefaultReactSuggestionItem[] => [
  {
    title: i18n.t('insights.notepad-ai.title'),
    subtext: i18n.t('insights.notepad-ai.sub-title'),
    aliases: ['ai'],
    group: 'AI',
    icon: <AiIconSVG classes="h-4 w-4" />,
    onItemClick: () => {
      const cursor = editor.getTextCursorPosition();
      const block = cursor.block;
      const id = block.id ?? cursor.prevBlock?.id;
      if (id) onOpen(id);
    },
  },
];
