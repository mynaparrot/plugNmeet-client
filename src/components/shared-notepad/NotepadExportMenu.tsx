import React, { useCallback, useRef, useState, type RefObject } from 'react';
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import { deliverDownloadToTab, openPendingDownloadTab } from '../../helpers/exportDownload';
import { createAndRegisterOfficeFile } from '../whiteboard/helpers/handleFiles';
import { DownloadIconSVG } from '../../assets/Icons/DownloadIconSVG';
import type { NotepadEditorHandle } from './NotepadEditor';
import {
  buildNotepadExportFileName,
  prepareNotepadExportHTML,
  type NotepadExportMode,
  type NotepadExportType,
} from './helpers/notepadExport';
import { exportNotepadDocument, handoffNotepadToWhiteboard } from './helpers/notepadExportRequest';

const MENU_ITEM_CLASS =
  'h-7 cursor-pointer w-full flex items-center hover:bg-Gray-50 dark:hover:bg-dark-secondary2 text-sm gap-2 leading-none font-medium text-Gray-950 dark:text-white px-2 3xl:px-3 rounded-lg transition-all duration-300 relative disabled:opacity-50 disabled:cursor-wait';

const MENU_DIVIDER_CLASS = 'divider h-1 w-[110%] bg-Gray-50 dark:bg-Gray-700 -ms-3 my-0.5';

interface NotepadExportMenuProps {
  /** Imperative handle of the editor holding the document to export. */
  editorRef: RefObject<NotepadEditorHandle | null>;
  /** How an export reaches its user; `none` keeps the pad at Markdown. */
  exportMode: NotepadExportMode;
  /** Whether the pad may be handed over to the whiteboard. */
  canHandoff: boolean;
}

const NotepadExportMenu = ({ editorRef, exportMode, canHandoff }: NotepadExportMenuProps) => {
  const { t } = useTranslation();
  const [isExporting, setIsExporting] = useState(false);
  const exportInFlight = useRef(false);

  // The snapshot of the current document with every embeddable image inlined.
  // Shared by the file download and the whiteboard handoff.
  const prepareExportHTML = useCallback(
    async (html: string): Promise<string> => {
      const prepared = await prepareNotepadExportHTML(html, {
        pageOrigin: window.location.origin,
        placeholderLabel: t('footer.modal.notepad-export-image-placeholder').toString(),
      });
      if (prepared.unavailableImages > 0) {
        toast.warn(t('footer.modal.notepad-export-image-warning').toString());
      }
      return prepared.html;
    },
    [t],
  );

  const exportDocument = useCallback(
    async (format: NotepadExportType) => {
      // A second click must not start another export or open another tab.
      if (exportMode === 'none' || exportInFlight.current) {
        return;
      }
      const html = editorRef.current?.getExportHTML();
      if (!html?.trim()) {
        return;
      }

      exportInFlight.current = true;
      setIsExporting(true);
      // Opened inside the click handler so the browser still allows the later
      // navigation. Only a 1-on-1 session downloads directly, and the server
      // sends its chat message to that user only; a normal room gets the file
      // link in its public chat without a download.
      const downloadTab = exportMode === 'direct' ? openPendingDownloadTab() : null;
      const toastId = toast.loading(t('footer.modal.notepad-export-pending').toString(), {
        closeButton: false,
        autoClose: false,
      });
      let downloadUrl: string | null = null;

      try {
        const preparedHTML = await prepareExportHTML(html);

        const result = await exportNotepadDocument({
          format,
          html: preparedHTML,
          fileName: buildNotepadExportFileName(),
        });

        if (result.ok) {
          downloadUrl = result.downloadUrl;
          toast.update(toastId, {
            render: t(
              exportMode === 'direct'
                ? 'footer.modal.notepad-export-success'
                : 'footer.modal.notepad-export-shared-in-chat',
            ).toString(),
            type: 'success',
            isLoading: false,
            autoClose: 6000,
          });
        } else {
          toast.update(toastId, {
            render: t(result.errorKey).toString(),
            type: 'error',
            isLoading: false,
            autoClose: 5000,
          });
        }
      } catch (error) {
        // The helper reports its own failures; this only keeps the click handler
        // from leaking an unhandled rejection.
        console.error('Notepad export failed', error);
        toast.update(toastId, {
          render: t('footer.modal.notepad-export-error').toString(),
          type: 'error',
          isLoading: false,
          autoClose: 5000,
        });
      } finally {
        if (exportMode === 'direct') {
          // Navigates on success, closes the tab when the export produced nothing.
          deliverDownloadToTab(downloadTab, downloadUrl);
        }
        exportInFlight.current = false;
        setIsExporting(false);
      }
    },
    [editorRef, exportMode, prepareExportHTML, t],
  );

  // Hands the notepad to the whiteboard: no download tab and no chat message,
  // the converted pages only join the whiteboard file list.
  const handoffDocumentToWhiteboard = useCallback(async () => {
    if (!canHandoff || exportInFlight.current) {
      return;
    }
    const html = editorRef.current?.getExportHTML();
    if (!html?.trim()) {
      toast.error(t('footer.modal.notepad-export-error').toString());
      return;
    }

    exportInFlight.current = true;
    setIsExporting(true);
    const toastId = toast.loading(t('footer.modal.notepad-handoff-pending').toString(), {
      closeButton: false,
      autoClose: false,
    });

    try {
      const result = await handoffNotepadToWhiteboard({
        html: await prepareExportHTML(html),
        fileName: buildNotepadExportFileName(),
      });

      if (!result.ok) {
        toast.update(toastId, {
          render: t(result.errorKey).toString(),
          type: 'error',
          isLoading: false,
          autoClose: 5000,
        });
      } else if (result.status === 'added') {
        // Registered for this client only; the board stays on the current file
        // and everyone else receives the file through the server's broadcast.
        createAndRegisterOfficeFile(result.file);
        toast.update(toastId, {
          render: t('footer.modal.notepad-handoff-success').toString(),
          type: 'success',
          isLoading: false,
          autoClose: 6000,
        });
      } else {
        // The conversion continues in the background and announces its file.
        toast.update(toastId, {
          render: t('file.notifications.conversion-started').toString(),
          type: 'info',
          isLoading: false,
          autoClose: 6000,
        });
      }
    } catch (error) {
      console.error('Notepad handoff to whiteboard failed', error);
      toast.update(toastId, {
        render: t('footer.modal.notepad-export-error').toString(),
        type: 'error',
        isLoading: false,
        autoClose: 5000,
      });
    } finally {
      exportInFlight.current = false;
      setIsExporting(false);
    }
  }, [canHandoff, editorRef, prepareExportHTML, t]);

  // Without PDF/DOCX permission the pad keeps a plain Markdown download.
  if (exportMode === 'none') {
    return (
      <button
        type="button"
        title={t('footer.modal.export-notepad')}
        aria-label={t('footer.modal.export-notepad').toString()}
        className="cursor-pointer focus-ring [&_path]:stroke-current text-Gray-600 dark:text-white notepad-export-btn"
        onClick={() => editorRef.current?.exportMarkdown()}
      >
        <DownloadIconSVG />
      </button>
    );
  }

  return (
    <Menu as="div" className="relative flex items-center">
      <MenuButton
        title={t('footer.modal.notepad-export-menu').toString()}
        aria-label={t('footer.modal.notepad-export-menu').toString()}
        aria-busy={isExporting}
        disabled={isExporting}
        className="cursor-pointer focus-ring [&_path]:stroke-current text-Gray-600 dark:text-white notepad-export-btn disabled:opacity-60 disabled:cursor-wait"
      >
        <DownloadIconSVG />
      </MenuButton>
      <MenuItems
        anchor="bottom end"
        transition
        className="ltr:origin-top-right rtl:origin-top-left z-20 w-[200px] shadow-dropdown-menu rounded-[15px] overflow-hidden border border-Gray-100 dark:border-Gray-700 bg-white dark:bg-dark-primary p-2 ring-0 focus:outline-hidden transition ease-out data-[closed]:scale-95 data-[closed]:opacity-0 data-[enter]:duration-200 data-[leave]:duration-150"
      >
        <MenuItem>
          <button
            type="button"
            className={MENU_ITEM_CLASS}
            onClick={() => editorRef.current?.exportMarkdown()}
          >
            {t('footer.modal.export-notepad')}
          </button>
        </MenuItem>
        <div className={MENU_DIVIDER_CLASS}></div>
        <MenuItem>
          <button
            type="button"
            disabled={isExporting}
            className={MENU_ITEM_CLASS}
            onClick={() => void exportDocument('pdf')}
          >
            {t('footer.modal.notepad-export-pdf')}
          </button>
        </MenuItem>
        <MenuItem>
          <button
            type="button"
            disabled={isExporting}
            className={MENU_ITEM_CLASS}
            onClick={() => void exportDocument('docx')}
          >
            {t('footer.modal.notepad-export-docx')}
          </button>
        </MenuItem>
        {canHandoff && (
          <>
            <div className={MENU_DIVIDER_CLASS}></div>
            <MenuItem>
              <button
                type="button"
                disabled={isExporting}
                className={MENU_ITEM_CLASS}
                onClick={() => void handoffDocumentToWhiteboard()}
              >
                {t('footer.modal.notepad-handoff-to-whiteboard')}
              </button>
            </MenuItem>
          </>
        )}
      </MenuItems>
    </Menu>
  );
};

export default NotepadExportMenu;
