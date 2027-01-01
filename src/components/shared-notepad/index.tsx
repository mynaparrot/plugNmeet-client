import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import Draggable from 'react-draggable';
import { useTranslation } from 'react-i18next';

import { store, useAppDispatch, useAppSelector } from '../../store';
import {
  setActiveSidePanel,
  updateIsSharedNotepadDocked,
} from '../../store/slices/bottomIconsActivitySlice';
import { setSharedNotepadActive } from '../../engine/controllers/stageCoordinator';
import { addUserNotification } from '../../store/slices/roomSettingsSlice';
import {
  getSharedNotepadPlacement,
  isCentralNotepadWorkspace,
  isWorkspaceControlledByAIAgent,
  resolveSharedNotepadClose,
} from '../../helpers/aiAgentSession';
import usePrevious from '../whiteboard/helpers/hooks/usePrevious';
import { getNotepadController } from './NotepadController';
import NotepadEditor, { type NotepadEditorHandle } from './NotepadEditor';
import NotepadExportMenu from './NotepadExportMenu';
import { canHandoffNotepadToWhiteboard, getNotepadExportMode } from './helpers/notepadExport';
import { LoadingIcon } from '../../assets/Icons/Loading';
import { PopupCloseSVGIcon } from '../../assets/Icons/PopupCloseSVGIcon';
import { DockPanelIconSVG, FloatWindowIconSVG } from '../../assets/Icons/NotepadModeIconSVG';

const SharedNotepad = () => {
  const { t } = useTranslation();
  const { currentUser, isAdmin, isRecorder } = useMemo(() => {
    const session = store.getState().session;
    return {
      currentUser: session.currentUser,
      isAdmin: !!session.currentUser?.metadata?.isAdmin,
      isRecorder: !!session.currentUser?.isRecorder,
    };
  }, []);
  const isActiveSharedNotePad = useAppSelector(
    (state) => state.bottomIconsActivity.isActiveSharedNotePad,
  );
  const isSharedNotepadDocked = useAppSelector(
    (state) => state.bottomIconsActivity.isSharedNotepadDocked,
  );
  const placement = useAppSelector(getSharedNotepadPlacement);
  const canUseCentralNotepad = useAppSelector(isCentralNotepadWorkspace);
  const isCentral = placement === 'central';
  const isSide = placement === 'side';
  const isFloating = placement === 'floating';
  const dispatch = useAppDispatch();
  const nodeRef = useRef(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const notepadEditorRef = useRef<NotepadEditorHandle>(null);

  const controller = useMemo(() => getNotepadController(), []);
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot);

  const theme = useAppSelector((state) => state.roomSettings.theme);
  const lockSharedNotepad = useAppSelector(
    (state) => state.session.currentUser?.metadata?.lockSettings?.lockSharedNotepad,
  );
  const defaultRoomLock = useAppSelector(
    (state) => state.session.currentRoom.metadata?.defaultLockSettings?.lockSharedNotepad,
  );
  const isAiWorkspaceControlled = useAppSelector(isWorkspaceControlledByAIAgent);
  const isPresenter = useAppSelector((state) => !!state.session.currentUser?.metadata?.isPresenter);
  const isNotepadVisibleByPresenter = useAppSelector(
    (state) => !!state.session.currentRoom.metadata?.roomFeatures?.sharedNotePadFeatures?.visible,
  );
  // PDF/DOCX stay hidden for everyone else; Markdown remains available for all.
  const notepadExportMode = useAppSelector((state) =>
    getNotepadExportMode(state.session.currentRoom.metadata, state.session.currentUser),
  );
  const isWhiteboardAllowed = useAppSelector(
    (state) => !!state.session.currentRoom.metadata?.roomFeatures?.whiteboardFeatures?.isAllow,
  );
  // The server re-checks both the role and the agent control before converting.
  const canHandoffToWhiteboard = canHandoffNotepadToWhiteboard({
    exportMode: notepadExportMode,
    whiteboardAllowed: isWhiteboardAllowed,
    workspaceControlledByAIAgent: isAiWorkspaceControlled,
  });
  const editable = useMemo(() => {
    if (isRecorder) return false;
    // an admin normally bypasses the pad lock, but the agent owns the pad in its session
    if (isAdmin && !isAiWorkspaceControlled) return true;
    if (typeof lockSharedNotepad === 'boolean') return !lockSharedNotepad;
    return !(defaultRoomLock ?? true);
  }, [isRecorder, isAdmin, isAiWorkspaceControlled, lockSharedNotepad, defaultRoomLock]);

  // An agent unlocking the pad for the participant is worth announcing.
  const wasEditable = usePrevious(editable);
  useEffect(() => {
    if (!isAiWorkspaceControlled || wasEditable !== false || editable !== true) {
      return;
    }
    dispatch(
      addUserNotification({
        message: t('ai-agent.notifications.notepad-unlocked'),
        typeOption: 'info',
      }),
    );
  }, [isAiWorkspaceControlled, wasEditable, editable, dispatch, t]);

  // Docked, the close button only closes the side panel, like Chat and Participants.
  // A floating pad opened by a remote presenter stays theirs to close. The
  // central pad is part of the main view, so it has no close button at all.
  const hideCloseButton = isCentral || (isFloating && !isPresenter && isNotepadVisibleByPresenter);

  const [dragPosition, setDragPosition] = useState({ x: 0, y: 0 });

  // Native `resize: both` writes inline size on `.inner`, which would beat `w-full h-full`.
  const resetFloatingSize = useCallback(() => {
    const inner = innerRef.current;
    if (inner) {
      inner.style.width = '';
      inner.style.height = '';
    }
    setDragPosition({ x: 0, y: 0 });
  }, []);

  // A whiteboard-enabled agent session docks the pad so its board stays visible;
  // the notepad-only workspace keeps the user's central/side choice. Normal
  // rooms keep the user's side/floating choice across template remounts.
  useEffect(() => {
    resetFloatingSize();
    if (canUseCentralNotepad || !isAiWorkspaceControlled) {
      return;
    }
    dispatch(updateIsSharedNotepadDocked(true));
  }, [isAiWorkspaceControlled, canUseCentralNotepad, dispatch, resetFloatingSize]);

  const toggleMode = useCallback(() => {
    resetFloatingSize();
    dispatch(updateIsSharedNotepadDocked(!isSharedNotepadDocked));
  }, [dispatch, isSharedNotepadDocked, resetFloatingSize]);

  useEffect(() => {
    if (isActiveSharedNotePad) {
      const timer = setTimeout(() => {
        closeBtnRef.current?.focus();
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [isActiveSharedNotePad]);

  // A pad this user may not close (agent-run side dock, or a remote presenter's
  // dock) only closes the panel; otherwise the close applies to the whole room.
  const minimizePad = useCallback(() => {
    const action = resolveSharedNotepadClose({
      placement,
      isAiWorkspaceControlled,
      isPresenter,
      isNotepadVisibleByPresenter,
    });
    if (action === 'close-side-panel') {
      dispatch(setActiveSidePanel(null));
    } else {
      void setSharedNotepadActive(false);
    }
  }, [dispatch, placement, isAiWorkspaceControlled, isPresenter, isNotepadVisibleByPresenter]);

  const modeClass = (central: string, sidePanel: string, floating: string) => {
    if (isCentral) {
      return central;
    }
    if (isSide) {
      return sidePanel;
    }
    return floating;
  };

  const modeToggleLabel = t(
    canUseCentralNotepad
      ? isSide
        ? 'footer.modal.notepad-move-to-main-area'
        : 'footer.modal.notepad-move-to-side-panel'
      : isSide
        ? 'footer.modal.notepad-floating'
        : 'footer.modal.notepad-side-panel',
  ).toString();
  // The notepad-only AI workspace offers central and side panel; whiteboard-enabled
  // AI sessions keep the pad forced into the side panel.
  const showModeToggle = !isAiWorkspaceControlled || canUseCentralNotepad;

  const padNode = (
    <div
      className={modeClass(
        'h-full w-full relative pointer-events-auto',
        'h-full w-full relative pointer-events-auto',
        'h-[calc(100%-80px)] w-full max-w-[550px] max-h-[500px] relative pointer-events-auto rounded-xl',
      )}
      ref={nodeRef}
    >
      <div
        ref={innerRef}
        className={modeClass(
          'inner w-full h-full pt-[45px] relative bg-white dark:bg-dark-surface rounded-xl border border-Gray-200 dark:border-Gray-700',
          'inner w-full h-full pt-[45px] relative bg-white dark:bg-dark-surface',
          'inner w-full h-full pt-[45px] relative bg-white dark:bg-dark-surface rounded-xl border border-Gray-200 dark:border-Gray-700 shadow-virtualPOP',
        )}
      >
        <div
          id={isFloating ? 'draggable-h1' : undefined}
          className={modeClass(
            'absolute top-0 w-full flex items-center justify-between cursor-default text-sm font-medium leading-7 text-Gray-950 dark:text-white px-3.5 py-2 border-b border-Gray-200 dark:border-Gray-700 bg-white dark:bg-dark-surface rounded-t-xl',
            'absolute top-0 w-full flex items-center justify-between cursor-default text-sm font-medium leading-7 text-Gray-950 dark:text-white px-3.5 py-2 border-b border-Gray-200 dark:border-Gray-700 bg-white dark:bg-dark-surface',
            'absolute top-0 w-full flex items-center justify-between cursor-move text-base font-medium leading-7 text-Gray-950 dark:text-white px-4 py-2 border-b border-Gray-200 dark:border-Gray-700 bg-white dark:bg-dark-surface rounded-t-xl',
          )}
        >
          <span>{t('footer.modal.shared-notepad')}</span>
          <div className="flex items-center gap-2">
            <NotepadExportMenu
              editorRef={notepadEditorRef}
              exportMode={notepadExportMode}
              canHandoff={canHandoffToWhiteboard}
            />
            {showModeToggle && (
              <button
                type="button"
                title={modeToggleLabel}
                aria-label={modeToggleLabel}
                className="cursor-pointer focus-ring text-Gray-600 dark:text-white notepad-mode-btn"
                onClick={toggleMode}
              >
                {isSide ? <FloatWindowIconSVG /> : <DockPanelIconSVG />}
              </button>
            )}
            {!hideCloseButton && (
              <button
                ref={closeBtnRef}
                type="button"
                aria-label={t('close').toString()}
                className="cursor-pointer relative z-30 focus-ring notepad-close-btn"
                onClick={minimizePad}
              >
                <PopupCloseSVGIcon classes="text-Gray-600 dark:text-white" />
              </button>
            )}
          </div>
        </div>
        {snapshot.fragment && snapshot.awareness ? (
          <NotepadEditor
            ref={notepadEditorRef}
            snapshot={snapshot}
            userId={currentUser?.userId}
            userName={currentUser?.name}
            editable={editable}
            theme={theme === 'dark' ? 'dark' : 'light'}
            isCentral={isCentral}
          />
        ) : (
          <div className="loading-status absolute inset-0 z-10 flex h-full w-full items-center justify-center bg-white/50 dark:bg-black/50">
            <LoadingIcon
              className="inline h-10 w-10 animate-spin text-gray-200"
              fillColor="#004D90"
            />
          </div>
        )}
      </div>
    </div>
  );

  const wrapperClass = modeClass(
    'notepad-central m-auto h-[calc(100%-50px)] w-full max-w-[1280px] flex-1 sm:px-5 mt-9 flex justify-center',
    'notepad-wrapper notepad-side-panel h-full w-full flex border-s border-Gray-200 dark:border-Gray-800',
    'notepad-wrapper h-[calc(100%-50px)] mt-9 flex items-end justify-center',
  );

  if (!isFloating) {
    return <div className={wrapperClass}>{padNode}</div>;
  }

  return (
    <div className={wrapperClass}>
      <Draggable
        handle="#draggable-h1"
        nodeRef={nodeRef}
        bounds="#main-area"
        position={dragPosition}
        onStop={(_, data) => setDragPosition({ x: data.x, y: data.y })}
        cancel=".notepad-close-btn, .notepad-export-btn, .notepad-mode-btn"
      >
        {padNode}
      </Draggable>
    </div>
  );
};

export default SharedNotepad;
