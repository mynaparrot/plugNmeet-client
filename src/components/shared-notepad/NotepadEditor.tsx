import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  BlockPopover,
  FormattingToolbar,
  getDefaultReactSlashMenuItems,
  getFormattingToolbarItems,
  SuggestionMenuController,
  useCreateBlockNote,
} from '@blocknote/react';
import { BlockNoteView } from '@blocknote/mantine';
import { withCollaboration } from '@blocknote/core/yjs';
import { filterSuggestionItems } from '@blocknote/core/extensions';

import '@blocknote/core/fonts/inter.css';
import '@blocknote/mantine/style.css';
import '@blocknote/math-block/style.css';
import './notepad.css';

import { useTranslation } from 'react-i18next';
import { useAppSelector } from '../../store';
import { participantsSelector } from '../../store/slices/participantSlice';
import { getNotepadController, type NotepadSnapshot } from './NotepadController';
import {
  createExternalWriteApplier,
  createNotepadContentReader,
  removeLegacyEmptyInitialBlock,
} from './helpers/externalWrite';
import NotepadAIToolbarButton from './helpers/NotepadAIToolbarButton';
import NotepadAIMenu from './helpers/NotepadAIMenu';
import NotepadAIDisabledNotice from './helpers/NotepadAIDisabledNotice';
import { getNotepadAISlashMenuItems, INotepadAISelection } from './helpers/notepadAIActions';
import {
  getBlockNoteDictionary,
  getContrastTextColor,
  getUserColor,
  notepadSchema,
} from './helpers/utils';

export interface NotepadEditorHandle {
  exportMarkdown: () => void;
  /** HTML snapshot of the current document, for the PDF/DOCX export. */
  getExportHTML: () => string;
}

// Only Mermaid's own drawing: the placeholder icons inside the same block are
// sized by their own CSS.
const DIAGRAM_SVG_SELECTOR =
  ".bn-block-content[data-content-type='diagram'] .bn-preview-container > div > svg";

/**
 * Mermaid's SVG fills its container, which shrinks a wide diagram until its
 * labels are unreadable. Giving it the viewBox width as `min-width` keeps it at
 * its natural scale; the preview block scrolls locally instead (see notepad.css).
 * A container resize needs no work: `min-width` and the SVG's own `max-width`
 * already resolve to `max(available width, natural width)`.
 */
const applyNaturalDiagramWidths = (root: ParentNode) => {
  root.querySelectorAll<SVGSVGElement>(DIAGRAM_SVG_SELECTOR).forEach((svg) => {
    const naturalWidth = svg.viewBox.baseVal.width;
    if (naturalWidth <= 0) {
      return;
    }
    const minWidth = `${naturalWidth}px`;
    if (svg.style.minWidth !== minWidth) {
      svg.style.minWidth = minWidth;
    }
  });
};

/**
 * The central workspace fits diagrams to its width, so the inline width the
 * side panel and floating card need has to be dropped there — a layout switch
 * keeps the mounted SVGs, and an inline `min-width` beats the central CSS.
 */
const clearNaturalDiagramWidths = (root: ParentNode) => {
  root.querySelectorAll<SVGSVGElement>(DIAGRAM_SVG_SELECTOR).forEach((svg) => {
    if (svg.style.minWidth) {
      svg.style.minWidth = '';
    }
  });
};

interface INotepadEditorProps {
  snapshot: NotepadSnapshot;
  userId?: string;
  userName?: string;
  editable: boolean;
  theme: 'light' | 'dark';
  isCentral: boolean;
}

const NotepadEditor = forwardRef<NotepadEditorHandle, INotepadEditorProps>(
  ({ snapshot, userId, userName, editable, theme, isCentral }, ref) => {
    const aiTextChatFeatures = useAppSelector(
      (state) =>
        state.session.currentRoom.metadata?.roomFeatures?.insightsFeatures?.aiFeatures
          ?.aiTextChatFeatures,
    );
    const aiEnabled =
      !!aiTextChatFeatures?.isEnabled &&
      !aiTextChatFeatures?.isNotepadAiDisabled &&
      (aiTextChatFeatures?.isAllowedEveryone ||
        (aiTextChatFeatures?.allowedUserIds ?? []).includes(userId ?? ''));
    const onlineUsers = useAppSelector(participantsSelector.selectIds);

    const [aiMenuBlockId, setAiMenuBlockId] = useState<string | undefined>();
    const [aiSelection, setAiSelection] = useState<INotepadAISelection>();

    const { i18n } = useTranslation();

    const dictionary = useMemo(() => getBlockNoteDictionary(i18n.language), [i18n.language]);

    const user = useMemo(
      () => ({
        id: userId,
        name: userName ?? '',
        color: getUserColor(),
        editable,
      }),
      [userId, userName, editable],
    );

    const editor = useCreateBlockNote(
      {
        schema: notepadSchema,
        dictionary,
        tables: { headers: true },
        ...withCollaboration({
          collaboration: {
            provider: { awareness: snapshot.awareness ?? undefined },
            fragment: snapshot.fragment!,
            user,
            renderCursor: (collabUser) => {
              if (!collabUser.editable || !collabUser.id) {
                return document.createElement('span');
              }

              if (!onlineUsers.includes(collabUser.id)) {
                return document.createElement('span');
              }

              const caret = document.createElement('span');
              caret.style.position = 'absolute';
              caret.style.zIndex = '100';
              caret.style.pointerEvents = 'none';
              caret.style.borderLeft = `2px solid ${collabUser.color}`;
              caret.style.height = '1.2em';
              caret.style.width = '0';

              const label = document.createElement('span');
              label.style.position = 'absolute';
              label.style.top = '1.2em';
              label.style.left = '0';
              label.style.zIndex = '100';
              label.style.pointerEvents = 'none';
              label.style.padding = '1px 6px';
              label.style.borderRadius = '4px';
              label.style.backgroundColor = collabUser.color;
              label.style.color = getContrastTextColor(collabUser.color);
              label.style.fontSize = '11px';
              label.style.fontWeight = '600';
              label.style.lineHeight = '1.4';
              label.style.whiteSpace = 'nowrap';
              label.textContent = collabUser.name;

              caret.appendChild(label);
              return caret;
            },
          },
        }),
      },
      [snapshot.fragment, snapshot.awareness, snapshot.generation, dictionary, user, onlineUsers],
    );

    // The controller performs the Y transaction and the persistence; only this
    // editor can turn markdown into blocks or report them by author, so it
    // lends both conversions.
    useEffect(() => {
      const controller = getNotepadController();
      controller.setExternalWriteApplier(createExternalWriteApplier(editor));
      controller.setContentReader(
        createNotepadContentReader(editor, (id) => controller.getExternalBlockText(id)),
      );
      return () => {
        controller.setExternalWriteApplier(null);
        controller.setContentReader(null);
      };
    }, [editor]);

    // Cleans legacy empty default paragraphs, including ones hydrated later.
    // Also runs in read-only mode: the removal is programmatic on purpose.
    useEffect(() => {
      removeLegacyEmptyInitialBlock(editor);
      return editor.onChange(() => removeLegacyEmptyInitialBlock(editor));
    }, [editor]);

    const scrollContainerRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = useCallback(() => {
      requestAnimationFrame(() => {
        const el = scrollContainerRef.current;
        if (el) {
          el.scrollTop = el.scrollHeight;
        }
      });
    }, []);

    // Mermaid renders asynchronously and replaces the SVG when the source
    // changes, so each diagram is sized as it appears. Only new nodes are
    // watched: the width is written as an inline style, which cannot retrigger it.
    // The central workspace scales diagrams to fit instead (see notepad.css).
    useEffect(() => {
      const root = scrollContainerRef.current;
      if (!root) {
        return undefined;
      }

      if (isCentral) {
        clearNaturalDiagramWidths(root);
        return undefined;
      }

      applyNaturalDiagramWidths(root);
      const observer = new MutationObserver(() => applyNaturalDiagramWidths(root));
      observer.observe(root, { childList: true, subtree: true });
      return () => observer.disconnect();
    }, [isCentral]);

    // Acts on the selected text, or on the block the cursor sits in when
    // nothing is selected (see `runNotepadAI`).
    const openAIMenu = useCallback(() => {
      const text = editor.getSelectedText();
      const selectionBlocks = editor.getSelection()?.blocks ?? [];
      const cursorBlock = editor.getTextCursorPosition().block;
      const blocks = selectionBlocks.length > 0 ? selectionBlocks : [cursorBlock];

      setAiSelection({ text, blocks, cursorBlock });
      setAiMenuBlockId(blocks[0].id);
    }, [editor]);

    // In view-only mode, keep the editor pinned to the latest content so the
    // recorder bot / locked participants always see newly appended content.
    useEffect(() => {
      if (!editable) {
        scrollToBottom();
        return editor.onChange(() => scrollToBottom());
      }
      return undefined;
    }, [editor, editable, scrollToBottom]);

    const exportMarkdown = useCallback(() => {
      const md = editor.blocksToMarkdownLossy();
      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `shared-notepad-${Date.now()}.md`;
      a.click();
      URL.revokeObjectURL(url);
    }, [editor]);

    // Lossy semantic HTML is what LibreOffice can read back; the full HTML of
    // blocksToFullHTML carries editor attributes no converter understands.
    const getExportHTML = useCallback(() => {
      return editor.blocksToHTMLLossy(editor.document);
    }, [editor]);

    useImperativeHandle(ref, () => ({ exportMarkdown, getExportHTML }), [
      exportMarkdown,
      getExportHTML,
    ]);

    return (
      <div
        ref={scrollContainerRef}
        className="h-full overflow-y-auto border-t border-Gray-200 dark:border-Gray-800"
      >
        <BlockNoteView
          editor={editor}
          theme={theme}
          editable={editable}
          slashMenu={false}
          formattingToolbar={false}
          className="notepad-editor"
        >
          {/* Always visible, pinned above the content: selecting text is not
              needed to reach the formatting options, and unlike the floating
              toolbar it never has to chase the selection on touch devices. */}
          {editable && (
            <div className="notepad-toolbar-bar order-first sticky top-0 z-20 flex shrink-0 items-center border-b border-Gray-200 bg-white px-2 py-1 dark:border-Gray-800 dark:bg-dark-surface">
              <FormattingToolbar>
                {getFormattingToolbarItems()}
                <NotepadAIToolbarButton onClick={openAIMenu} />
              </FormattingToolbar>
            </div>
          )}
          <SuggestionMenuController
            triggerCharacter="/"
            getItems={async (query) =>
              filterSuggestionItems(
                [
                  ...getDefaultReactSlashMenuItems(editor),
                  ...getNotepadAISlashMenuItems(editor, (id) => setAiMenuBlockId(id)),
                ],
                query,
              )
            }
          />
          <BlockPopover
            blockId={aiMenuBlockId}
            useFloatingOptions={{
              open: !!aiMenuBlockId,
              placement: 'bottom',
              middleware: [
                {
                  name: 'offset',
                  fn: ({ y }) => ({ y: y + 10 }),
                },
              ],
              onOpenChange: (open) => {
                if (!open) {
                  setAiMenuBlockId(undefined);
                  setAiSelection(undefined);
                }
              },
            }}
            useDismissProps={{
              enabled: !!aiMenuBlockId,
              outsidePress: true,
              escapeKey: true,
            }}
            focusManagerProps={{
              disabled: false,
            }}
            elementProps={{
              style: { zIndex: 100 },
            }}
          >
            {aiMenuBlockId &&
              (aiEnabled ? (
                <NotepadAIMenu
                  editor={editor}
                  onClose={() => setAiMenuBlockId(undefined)}
                  scrollToBottom={scrollToBottom}
                  selection={aiSelection}
                />
              ) : (
                <NotepadAIDisabledNotice />
              ))}
          </BlockPopover>
        </BlockNoteView>
      </div>
    );
  },
);

export default NotepadEditor;
