import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { throttle } from 'es-toolkit';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import {
  CaptureUpdateAction,
  Excalidraw,
  Footer,
  MainMenu,
  reconcileElements,
} from '@excalidraw/excalidraw';
import {
  AppState,
  BinaryFiles,
  CollaboratorPointer,
  ExcalidrawImperativeAPI,
  Gesture,
} from '@excalidraw/excalidraw/types';
import { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import { SetViewportOptions } from '@excalidraw/excalidraw/viewport';
import { RemoteExcalidrawElement } from '@excalidraw/excalidraw/data/reconcile';

import '@excalidraw/excalidraw/index.css';
import './style.css';

import ManageOfficeFilesModal from './manage-office-files';
import FooterUI from './footerUI';
import ExportPDFModal from './export-pdf';
import WhiteboardAI from './ai';

import { store, useAppDispatch, useAppSelector } from '../../store';
import { addUserNotification } from '../../store/slices/roomSettingsSlice';
import { isWorkspaceControlledByAIAgent } from '../../helpers/aiAgentSession';
import { AttachmentIconSVG } from '../../assets/Icons/AttachmentIconSVG';
import { broadcastAppStateChanges, broadcastCurrentFileId } from './helpers/handleRequests';
import usePrevious from './helpers/hooks/usePrevious';
import useWhiteboardSetup from './helpers/hooks/useWhiteboardSetup';
import useWhiteboardAppStateSync from './helpers/hooks/useWhiteboardAppStateSync';
import useOfficePageSyncer from './helpers/hooks/useOfficePageSyncer';
import useWhiteboardFileDrop from './helpers/hooks/useWhiteboardFileDrop';
import useWhiteboardSessionPersistence from './helpers/hooks/useWhiteboardSessionPersistence';
import useWhiteboardPageTransition from './helpers/hooks/useWhiteboardPageTransition';
import {
  A4_BOUNDARY_GUIDE_ID,
  ensureAllImagesDataIsLoaded,
  getA4WidthBasedZoom,
  getPageBoundaryMetrics,
  getSceneAndVersionWithoutBoundary,
  isPendingImageElement,
  prepareA4BoundaryGuide,
  ResolvedPageInfo,
  resolvePageInfoFromElements,
} from './helpers/utils';
import { setWhiteboardExcalidrawAPI } from './helpers/liveScene';
import {
  cleanProcessedImageElementsMap,
  primeExcalidrawImageCache,
  registerRoomWhiteboardFiles,
  uploadCanvasBinaryFile,
} from './helpers/handleFiles';
import { getWhiteboardController, loadWhiteboardLastPage, saveWhiteboardLastPage } from './collab';
import { setWhiteboardCurrentPage } from '../../store/slices/whiteboard';
import type { WhiteboardPresence } from './collab/types';
import {
  LatestNavigationQueue,
  resolvePageTransitionDirection,
  runNavigationTransition,
  shouldHydrateInitialSync,
  type NavigationTarget,
  type OfficePageLoad,
} from './helpers/navigationQueue';
import { getNatsConn } from '../../helpers/nats';
import {
  isAIAgentSessionExportParticipant,
  isAIAgentSessionRoom,
} from '../../helpers/aiAgentSession';
import {
  A4_VIEWPORT_PADDING_LEFT,
  A4_VIEWPORT_PADDING_TOP,
  DEFAULT_PAGE_ORIENTATION,
} from './export-pdf/types';

const DEFAULT_PAGE_INFO: ResolvedPageInfo = {
  orientation: DEFAULT_PAGE_ORIENTATION,
};

import ToolbarBar from '../../assets/Icons/ToolbarBar';
import PdfIcon from '../../assets/Icons/PdfIcon';
import { RefreshIcon } from '../../assets/Icons/RefreshIcon';

interface WhiteboardProps {
  onReadyExcalidrawAPI?: (excalidrawAPI: ExcalidrawImperativeAPI) => void;
}

const CURSOR_SYNC_TIMEOUT = 33;

const Whiteboard = ({ onReadyExcalidrawAPI }: WhiteboardProps) => {
  const { i18n, t } = useTranslation();
  const dispatch = useAppDispatch();
  // static variables
  const { currentUser, isRecorder, roomId, roomSid } = useMemo(() => {
    const session = store.getState().session;
    const currentUser = session.currentUser;
    return {
      currentUser,
      isRecorder: !!currentUser?.isRecorder,
      roomId: session.currentRoom.roomId,
      roomSid: session.currentRoom.sid,
    };
  }, []);

  // Selectors
  const isPresenter = useAppSelector((state) => state.session.currentUser?.metadata?.isPresenter);
  const defaultRoomLock = useAppSelector(
    (state) => state.session.currentRoom.metadata?.defaultLockSettings?.lockWhiteboard,
  );
  const currentUserLock = useAppSelector(
    (state) => state.session.currentUser?.metadata?.lockSettings?.lockWhiteboard,
  );

  const theme = useAppSelector((state) => state.roomSettings.theme);
  const screenWidth = useAppSelector((state) => state.bottomIconsActivity.screenWidth);
  const currentPage = useAppSelector((state) => state.whiteboard.currentPage);
  const currentWhiteboardOfficeFileId = useAppSelector(
    (state) => state.whiteboard.currentWhiteboardOfficeFileId,
  );
  const isAiAgentSession = useAppSelector((state) =>
    isAIAgentSessionRoom(state.session.currentRoom.metadata),
  );
  // The agent is the presenter of a 1-on-1 AI agent session room, so its human
  // participant stands in for it to export the PDF.
  const isAgenticExportParticipant = useAppSelector((state) =>
    isAIAgentSessionExportParticipant(
      state.session.currentRoom.metadata,
      state.session.currentUser?.userId,
    ),
  );
  // State and Refs
  const [excalidrawAPI, setExcalidrawAPI] = useState<ExcalidrawImperativeAPI | null>(null);
  const [isFollowing, setIsFollowing] = useState(true);
  const [isOpenManageFilesUI, setIsOpenManageFilesUI] = useState<boolean>(false);
  const [isOpenExportPdfUI, setIsOpenExportPdfUI] = useState<boolean>(false);
  const [isToolbarHidden, setIsToolbarHidden] = useState<boolean>(false);

  const previousFileId = usePrevious(currentWhiteboardOfficeFileId);
  const previousPage = usePrevious(currentPage);

  const isSwitching = useRef(false);
  const lastBroadcastOrReceivedSceneVersion = useRef<number>(-1);

  // The yjs CRDT session (doc + elements map) owns all whiteboard scene sync.
  const controller = useMemo(() => getWhiteboardController(), []);

  // Latest-request-wins ownership for page/file switches and the bootstrap.
  const navigation = useMemo(() => new LatestNavigationQueue(), []);

  /** Whether the controller's active doc is still the newest navigation target. */
  const isControllerAtTarget = useCallback(() => {
    const target = navigation.target;
    if (!target) {
      return true;
    }
    const snapshot = controller.getSnapshot();
    return !!snapshot && snapshot.fileId === target.fileId && snapshot.page === target.page;
  }, [controller, navigation]);

  const isAiWorkspaceControlled = useAppSelector(isWorkspaceControlledByAIAgent);

  // Determines if the current user has editing privileges.
  const canEdit = useMemo(() => {
    if (isRecorder) return false;
    if (isPresenter) return true;
    if (typeof currentUserLock === 'boolean') return !currentUserLock;
    return !(defaultRoomLock ?? true);
  }, [isPresenter, isRecorder, currentUserLock, defaultRoomLock]);

  // Exporting the whole board as PDF is the presenter's job, except in a 1-on-1
  // AI agent session room where its human participant does it for the agent.
  const canExportPdf = !!isPresenter || isAgenticExportParticipant;

  // An agent unlocking the board for the participant is worth announcing.
  const wasCanEdit = usePrevious(canEdit);
  useEffect(() => {
    if (!isAiWorkspaceControlled || wasCanEdit !== false || !canEdit) {
      return;
    }
    dispatch(
      addUserNotification({
        message: t('ai-agent.notifications.whiteboard-unlocked'),
        typeOption: 'info',
      }),
    );
  }, [isAiWorkspaceControlled, wasCanEdit, canEdit, dispatch, t]);

  // Custom Hooks for modularity
  const { viewModeEnabled } = useWhiteboardSetup({
    excalidrawAPI,
    canEdit,
  });
  const { tryRestoreViewport } = useWhiteboardSessionPersistence({
    excalidrawAPI,
    viewModeEnabled,
    currentFileId: currentWhiteboardOfficeFileId,
    currentPage,
    isSwitching,
  });
  useWhiteboardAppStateSync({
    excalidrawAPI,
    isFollowing,
    isPresenter: !!isPresenter,
  });
  const { syncOfficeFilePage } = useOfficePageSyncer({
    excalidrawAPI,
    isPresenter,
    currentPage,
  });
  const { dropContainerRef } = useWhiteboardFileDrop({
    excalidrawAPI,
    isPresenter: !!isPresenter,
  });
  const {
    snapshotCanvasRef,
    transitionClass,
    captureBeforeReset,
    revealPreparedPage,
    cancelTransition,
  } = useWhiteboardPageTransition();

  // Last page/file that is fully painted; it gives every switch its direction.
  const settledTargetRef = useRef<NavigationTarget | null>(null);

  /**
   * The A4 guide is the source of truth for placement, so it is part of the
   * local scene from the first paint whenever this client draws on the board
   * (presenter, unlocked participant, or a room where the AI agent works).
   */
  const showA4Boundary = !!isPresenter || isAiAgentSession || canEdit;

  const addBoundaryToElements = useCallback(
    (elements: readonly ExcalidrawElement[], pageInfo: ResolvedPageInfo = DEFAULT_PAGE_INFO) => {
      if (!showA4Boundary) {
        return elements;
      }
      const boundary = prepareA4BoundaryGuide(
        pageInfo.orientation,
        pageInfo.pageWidth,
        pageInfo.pageHeight,
      );
      const finalElements = elements.filter((e) => e.id !== A4_BOUNDARY_GUIDE_ID);
      finalElements.push(...boundary);
      return finalElements;
    },
    [showA4Boundary],
  );

  /** Paints the yjs CRDT scene; `reconcileElements` restores Excalidraw's z-order. */
  const applySceneToExcalidraw = useCallback(
    ({ init = false }: { init?: boolean } = {}) => {
      // 1. Do nothing if Excalidraw API is not ready.
      if (!excalidrawAPI) {
        return;
      }

      // 2. Read the current CRDT elements (including tombstones).
      const remoteElements = controller.getElements();
      // 3. An empty page still needs the local A4 guide, or placements would
      // have no boundary to align to.
      if (!remoteElements.length) {
        const local = excalidrawAPI.getSceneElementsIncludingDeleted();
        if (!showA4Boundary || local.some((e) => e.id === A4_BOUNDARY_GUIDE_ID)) {
          return;
        }
        excalidrawAPI.updateScene({
          elements: addBoundaryToElements(local),
          captureUpdate: CaptureUpdateAction.NEVER,
        });
        return;
      }

      // 4. Get the current local elements and app state from the canvas. The
      // guide never takes part in reconciliation: it is local chrome.
      const localElements = excalidrawAPI
        .getSceneElementsIncludingDeleted()
        .filter((element) => element.id !== A4_BOUNDARY_GUIDE_ID);
      const appState = excalidrawAPI.getAppState();

      // 5. The cast satisfies the `RemoteExcalidrawElement[]` parameter type.
      const reconciledElements = reconcileElements(
        localElements,
        remoteElements as RemoteExcalidrawElement[],
        appState,
      );

      // 6. Register cached binary data synchronously so the images paint immediately.
      ensureAllImagesDataIsLoaded(excalidrawAPI, reconciledElements);

      // 7. Keep the follow-up onChange from re-broadcasting what we just applied.
      lastBroadcastOrReceivedSceneVersion.current =
        getSceneAndVersionWithoutBoundary(reconciledElements).version;

      // 8. Update the Excalidraw scene with the reconciled elements.
      excalidrawAPI.updateScene({
        elements: addBoundaryToElements(
          reconciledElements,
          resolvePageInfoFromElements(reconciledElements),
        ),
        captureUpdate: init ? CaptureUpdateAction.IMMEDIATELY : CaptureUpdateAction.NEVER,
        animateTransforms: !init,
      });

      // 9. Clear the history to ensure a clean state after the remote update.
      excalidrawAPI.history.clear();
    },
    [excalidrawAPI, controller, addBoundaryToElements, showA4Boundary],
  );

  // Read by the controller on every write: a permission change must never
  // re-configure (and so tear down) the session.
  const canEditRef = useRef(canEdit);
  canEditRef.current = canEdit;

  // Wire the yjs controller to this room's NATS transport and role.
  useEffect(() => {
    if (!excalidrawAPI) {
      return;
    }

    // A fresh instance has an empty image cache: stale bookkeeping would leave
    // image elements as grey placeholders.
    cleanProcessedImageElementsMap(excalidrawAPI);

    controller.configure({
      excalidrawAPI,
      roomSid,
      onRemoteUpdate: () => {
        // During a switch only the doc of the newest navigation target may
        // paint: an obsolete controller scope must not leak onto the canvas.
        if (isSwitching.current && !isControllerAtTarget()) {
          return;
        }
        applySceneToExcalidraw({ init: false });
      },
      canWrite: () => canEditRef.current,
    });
    setWhiteboardExcalidrawAPI(excalidrawAPI);

    // A closed board must not leave a stale canvas API or painted scope behind:
    // the controller is a singleton that outlives the component.
    return () => {
      setWhiteboardExcalidrawAPI(null);
      controller.setCanvasSettled(null);
      controller.configure(null);
    };
  }, [excalidrawAPI, controller, roomSid, applySceneToExcalidraw, isControllerAtTarget]);

  // Resync the active CRDT doc after reconnects and when the tab becomes
  // visible again (state-vector handshake with the room).
  useEffect(() => {
    const conn = getNatsConn();
    if (!conn) return;
    const unsub = conn.onReconnect(() => getWhiteboardController().resync());
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        getWhiteboardController().resync();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      unsub();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Presenter only: backfill missing page snapshots and register the room's
  // office files. Without a human presenter (an agent-only room) this client has
  // to register the files itself, so page counts are available to everyone.
  useEffect(() => {
    if (isPresenter) {
      void getWhiteboardController().backfillMissingPages();
    }
    if (isPresenter || isAiWorkspaceControlled || !controller.hasPresenterOnline()) {
      void registerRoomWhiteboardFiles(roomId);
    }
  }, [isPresenter, isAiWorkspaceControlled, controller, roomId]);

  const resetWhiteboardState = useCallback((excalidrawAPI: ExcalidrawImperativeAPI) => {
    excalidrawAPI.updateScene({
      elements: [],
      captureUpdate: CaptureUpdateAction.NEVER,
    });
    excalidrawAPI.history.clear();

    // Re-arm the broadcast guard for the next page/file.
    lastBroadcastOrReceivedSceneVersion.current = -1;

    // Drop the image cache so nothing from the previous file leaks into the next.
    cleanProcessedImageElementsMap(excalidrawAPI);
    setIsFollowing(true);
  }, []);

  /**
   * Restores the stored viewport of `target`, else positions the viewport at the
   * page boundary with a width-based zoom.
   */
  const restoreOrScrollToBoundary = useCallback(
    async (
      api: ExcalidrawImperativeAPI,
      pageInfo: ResolvedPageInfo = DEFAULT_PAGE_INFO,
      target?: NavigationTarget,
    ): Promise<void> => {
      if (target && (await tryRestoreViewport(target.fileId, target.page))) {
        return;
      }

      const { width: viewportWidth } = api.getAppState();
      const {
        width: targetWidth,
        startX,
        startY,
      } = getPageBoundaryMetrics(pageInfo.orientation, pageInfo.pageWidth, pageInfo.pageHeight);

      const initialZoom = getA4WidthBasedZoom(viewportWidth, targetWidth);

      api.updateScene({
        appState: {
          // Snap to the top-left of the red guide box plus comfortable visual padding
          scrollX: -startX + A4_VIEWPORT_PADDING_LEFT,
          scrollY: -startY + A4_VIEWPORT_PADDING_TOP,
          zoom: {
            value: initialZoom,
          },
        },
      });
    },
    [tryRestoreViewport],
  );

  /** Merges the canvas scene into the CRDT; pending images sync via the follow-up onChange. */
  const syncCanvasToCrdt = useCallback(
    (
      elements: readonly ExcalidrawElement[],
      appState: AppState,
      files: BinaryFiles | null | undefined,
      options?: { force?: boolean },
    ) => {
      if (!excalidrawAPI || !canEdit) {
        return;
      }
      const { elms, version } = getSceneAndVersionWithoutBoundary(elements);
      if (!elms.length) {
        return;
      }
      // Skip re-broadcasting the scene we just applied, or a redundant CRDT
      // write of an unchanged scene. `force` bypasses that gate (page switch).
      if (!options?.force && version === lastBroadcastOrReceivedSceneVersion.current) {
        return;
      }
      lastBroadcastOrReceivedSceneVersion.current = version;

      const syncableElements: ExcalidrawElement[] = [];
      for (const elm of elms) {
        if (isPendingImageElement(elm)) {
          const fileData = elm.fileId ? files?.[elm.fileId] : undefined;
          if (fileData) {
            void uploadCanvasBinaryFile(elm, fileData, excalidrawAPI);
          }
          continue;
        }
        syncableElements.push(elm);
      }
      if (syncableElements.length) {
        controller.mergeElements(
          syncableElements,
          (id) =>
            id === appState.editingTextElement?.id ||
            id === appState.resizingElement?.id ||
            id === appState.newElement?.id,
        );
      }
    },
    [excalidrawAPI, canEdit, controller],
  );

  /**
   * Releases the switch lock. Only the queue calls this once nothing is left,
   * and only while the CRDT is still at the newest target.
   */
  const releaseTransitionLock = useCallback(() => {
    isSwitching.current = false;
    // A failed or aborted switch must never leave the snapshot over the canvas.
    revealPreparedPage();
    if (!excalidrawAPI || !isControllerAtTarget()) {
      return;
    }
    // Edits dropped during the switch are merged now (the merge is version-aware).
    syncCanvasToCrdt(
      excalidrawAPI.getSceneElementsIncludingDeleted(),
      excalidrawAPI.getAppState(),
      excalidrawAPI.getFiles(),
      { force: true },
    );
  }, [excalidrawAPI, syncCanvasToCrdt, isControllerAtTarget, revealPreparedPage]);

  /** One page/file switch; a superseded transition leaves no trace anywhere. */
  const runNavigation = useCallback(
    async (target: NavigationTarget, isCurrent: () => boolean): Promise<boolean> => {
      if (!excalidrawAPI) {
        return false;
      }

      const direction = resolvePageTransitionDirection(settledTargetRef.current, target);

      const completed = await runNavigationTransition(target, isCurrent, {
        isPresenter: !!isPresenter,
        reset: () => {
          // Freeze the page that is on screen before the canvas is cleared.
          captureBeforeReset(dropContainerRef.current, direction);
          isSwitching.current = true;
          controller.setCanvasSettled(null);
          resetWhiteboardState(excalidrawAPI);
        },
        // Without an online presenter nobody would answer a peer sync, so the
        // server snapshot is the only way to hydrate the new page.
        sync: (next) =>
          controller.sync(next.fileId, next.page, {
            hydrate: !!isPresenter || !controller.hasPresenterOnline(),
          }),
        paint: () => applySceneToExcalidraw({ init: true }),
        // Office pages are presenter-only and idempotent: existing CRDT content needs no insert.
        loadOfficePage: (next, stillCurrent) =>
          controller.getElements().length > 0
            ? Promise.resolve(null)
            : syncOfficeFilePage(next.fileId, next.page, stillCurrent),
        applyOfficePage: async (load: OfficePageLoad | null) => {
          // Re-read the live scene: edits made while the page image loaded must survive.
          const existingScene = excalidrawAPI.getSceneElementsIncludingDeleted();
          const scene = load ? [...existingScene, ...load.elements] : existingScene;
          const pageInfo = resolvePageInfoFromElements(scene);

          if (load) {
            excalidrawAPI.addFiles(load.images);
          }
          // `addFiles` drops the image-cache entry of each new file, so hand over
          // the pre-decoded bitmaps afterwards.
          const primed = load ? primeExcalidrawImageCache(excalidrawAPI, load.images) : true;
          excalidrawAPI.updateScene({
            elements: addBoundaryToElements(scene, pageInfo),
            captureUpdate: CaptureUpdateAction.NEVER,
          });
          if (!primed) {
            // Nothing was primed and the scene was empty on `addFiles`: re-running it
            // with the image elements present lets Excalidraw decode right away.
            excalidrawAPI.addFiles([]);
          }
          // Persist newly inserted office-page elements so followers receive them.
          // Merged before the viewport restore awaits: a superseded transition must
          // never write this page's elements into the CRDT of the next page.
          if (load?.elements.length) {
            controller.mergeElements(load.elements);
          }

          await restoreOrScrollToBoundary(excalidrawAPI, pageInfo, target);
        },
        // Broadcast the full authoritative scene so followers converge.
        broadcast: () => controller.broadcastFullState(),
      });

      if (!completed) {
        return false;
      }

      // The new page is painted: only now may the snapshot animate away.
      settledTargetRef.current = target;
      controller.setCanvasSettled(target);
      revealPreparedPage();
      // Remember where this device is, so a reload lands on the same page.
      void saveWhiteboardLastPage(target.fileId, target.page);
      return true;
    },
    [
      excalidrawAPI,
      isPresenter,
      controller,
      resetWhiteboardState,
      syncOfficeFilePage,
      addBoundaryToElements,
      restoreOrScrollToBoundary,
      applySceneToExcalidraw,
      captureBeforeReset,
      revealPreparedPage,
      dropContainerRef,
    ],
  );

  /** Queues a switch to `target`; only the newest target is ever applied. */
  const startNavigation = useCallback(
    (target: NavigationTarget, options?: { force?: boolean }) => {
      navigation.request(target, options);
      void navigation.drain(runNavigation, releaseTransitionLock);
    },
    [navigation, runNavigation, releaseTransitionLock],
  );

  /**
   * Initial navigation: resolves the room's active scope (donor data for followers,
   * the store scope for the presenter) and paints it; a newer switch supersedes it.
   */
  const runInitialNavigation = useCallback(
    async (isCurrent: () => boolean): Promise<void> => {
      if (!excalidrawAPI || !isCurrent()) {
        return;
      }
      isSwitching.current = true;
      controller.setCanvasSettled(null);

      // Read the live values: a page/file change may already have landed.
      const { currentWhiteboardOfficeFileId, currentPage } = store.getState().whiteboard;
      let target: NavigationTarget = { fileId: currentWhiteboardOfficeFileId, page: currentPage };

      // Only a human presenter on another client dictates the page here.
      let followingPresenter = false;
      // Peer that answered the initial handshake, or null when none did.
      let donor: NavigationTarget | null = null;

      if (isPresenter) {
        // Broadcast the active file id (control message); scene content syncs via yjs.
        await broadcastCurrentFileId(target.fileId, target.page);
        if (!isCurrent()) {
          return;
        }
      } else {
        donor = await Promise.race([
          controller.requestInitialData(),
          navigation.waitForSupersede().then(() => null),
        ]);
        if (!isCurrent()) {
          return;
        }
        followingPresenter = !!donor?.page && controller.hasPresenterOnline();
        target = {
          fileId: donor?.fileId ?? currentWhiteboardOfficeFileId,
          page: donor?.page ?? currentPage,
        };
      }

      // Nobody holds this client on a page (presenter, or no human presenter to
      // follow): come back to the page this device left off on.
      if (!followingPresenter) {
        const savedPage = await loadWhiteboardLastPage(target.fileId);
        const { totalPages } = store.getState().whiteboard;
        if (
          typeof savedPage === 'number' &&
          savedPage >= 1 &&
          savedPage <= totalPages &&
          savedPage !== target.page
        ) {
          target = { ...target, page: savedPage };
          dispatch(setWhiteboardCurrentPage(savedPage));
        }
        if (!isCurrent()) {
          return;
        }
      }

      // Hydrate from the server when no presenter is online to answer a peer sync,
      // and when the handshake ended without a donor (timeout / nobody to ask):
      // the donor-first path above leaves nothing to paint in that case.
      const hydrate = shouldHydrateInitialSync({
        isPresenter: !!isPresenter,
        hasPresenterOnline: controller.hasPresenterOnline(),
        hasDonor: !!donor,
      });
      await controller.sync(target.fileId, target.page, { hydrate });
      if (!isCurrent()) {
        return;
      }

      applySceneToExcalidraw({ init: true });
      const elements = excalidrawAPI.getSceneElements();
      const pageInfo = resolvePageInfoFromElements(elements);
      // The guide is local chrome: hydrated elements need it just as much as a
      // fresh presenter scene, or an AI-agent session draws off the A4 frame.
      if (showA4Boundary) {
        excalidrawAPI.updateScene({
          elements: addBoundaryToElements(elements, pageInfo),
          captureUpdate: CaptureUpdateAction.NEVER,
        });
      }
      await restoreOrScrollToBoundary(excalidrawAPI, pageInfo, target);
      if (!isCurrent()) {
        return;
      }
      if (isPresenter) {
        controller.broadcastFullState();
      }
      settledTargetRef.current = target;
      controller.setCanvasSettled(target);
      void saveWhiteboardLastPage(target.fileId, target.page);
    },
    [
      excalidrawAPI,
      isPresenter,
      showA4Boundary,
      controller,
      navigation,
      dispatch,
      addBoundaryToElements,
      restoreOrScrollToBoundary,
      applySceneToExcalidraw,
    ],
  );

  // clean up during exit: drop presence from the room and clear image state.
  useEffect(() => {
    return () => {
      controller.clearLocalPresence();
      cleanProcessedImageElementsMap();
      cancelTransition();
    };
  }, [controller, cancelTransition]);

  // on mount: point the CRDT at the active page/file and apply the scene.
  useEffect(() => {
    if (!excalidrawAPI) {
      return;
    }
    const timer = setTimeout(() => {
      void navigation.startBootstrap(runInitialNavigation, releaseTransitionLock);
    }, 50);
    return () => {
      clearTimeout(timer);
      // Unmount/StrictMode cleanup: abandoned work must not touch the canvas or room.
      navigation.invalidate();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps, react/exhaustive-effect-dependencies
  }, [excalidrawAPI]);

  // Effect for page or file changes
  useEffect(() => {
    const hasFileChanged = previousFileId && currentWhiteboardOfficeFileId !== previousFileId;
    const hasPageChanged = previousPage && currentPage !== previousPage;

    if (hasFileChanged || hasPageChanged) {
      // Never dropped while a previous switch is still running: the queue keeps
      // only the newest target and supersedes the older one.
      startNavigation({ fileId: currentWhiteboardOfficeFileId, page: currentPage });
    }
  }, [currentWhiteboardOfficeFileId, previousFileId, currentPage, previousPage, startNavigation]);

  /**
   * Primary canvas callback; it receives the entire scene on every change. Local edits
   * go into the CRDT, pending images sync via the follow-up onChange once saved.
   */
  const handleCanvasChange = useCallback(
    (elements: readonly ExcalidrawElement[], appState: AppState, files: BinaryFiles) => {
      if (
        !excalidrawAPI || // API not ready
        !currentUser || // User not available
        isSwitching.current // A page/file switch is in progress
      ) {
        return;
      }

      // Presenters or unlocked users can broadcast scene changes.
      syncCanvasToCrdt(elements, appState, files);

      // Only the presenter can broadcast app state changes (zoom, scroll, etc.).
      if (isPresenter) {
        void broadcastAppStateChanges(
          appState.height,
          appState.width,
          appState.scrollX,
          appState.scrollY,
          appState.zoom.value,
          appState.theme,
          appState.viewBackgroundColor,
          appState.zenModeEnabled,
          appState.gridSize,
        );
      }
    },
    [excalidrawAPI, currentUser, isPresenter, syncCanvasToCrdt],
  );

  // oxlint-disable-next-line react-hooks/exhaustive-deps
  const onPointerUpdate = useCallback(
    // eslint-disable-next-line react/use-memo
    throttle(
      (payload: {
        pointer: CollaboratorPointer;
        button: 'down' | 'up';
        pointersMap: Gesture['pointers'];
      }) => {
        if (!canEdit || !currentUser || payload.pointersMap.size >= 2) {
          return;
        }
        const msg: WhiteboardPresence = {
          pointer: payload.pointer,
          button: payload.button || 'up',
          selectedElementIds: excalidrawAPI?.getAppState().selectedElementIds,
          id: currentUser.userId,
          username: currentUser.name,
          avatarUrl: currentUser.metadata?.profilePic,
        };
        controller.setLocalPresence(msg);
      },
      CURSOR_SYNC_TIMEOUT,
    ),
    [canEdit, currentUser, excalidrawAPI, controller],
  );

  const showSwitchingWarning = useCallback(() => {
    if (isSwitching.current) {
      toast(t('notifications.whiteboard-other-task-to-finish'), {
        type: 'warning',
      });
      return true;
    }
    return false;
  }, [t]);

  const isMobileUI = screenWidth <= 767;

  const renderFooter = useMemo(
    () => (
      <FooterUI
        excalidrawAPI={excalidrawAPI}
        isPresenter={!!isPresenter}
        isFollowing={isFollowing}
        setIsFollowing={setIsFollowing}
        showSwitchingWarning={showSwitchingWarning}
        compact={isMobileUI}
      />
    ),
    [excalidrawAPI, isPresenter, isFollowing, showSwitchingWarning, isMobileUI],
  );

  const renderTopRightUI = useCallback(
    () => (
      <>
        {isPresenter && excalidrawAPI && (
          <>
            {isMobileUI ? (
              // Keep the page navigation reachable without opening the main menu.
              <div className="wb-top-right-page-navigation relative z-10">{renderFooter}</div>
            ) : (
              <div className="menu relative z-10">
                <button
                  type="button"
                  onClick={() => setIsOpenManageFilesUI(true)}
                  className="wb-manage-upload-file ml-1 focus-ring"
                >
                  <AttachmentIconSVG classes="h-[13px] w-auto" />
                  {t('whiteboard.manage-files')}
                </button>
              </div>
            )}
          </>
        )}
      </>
    ),
    [isPresenter, excalidrawAPI, isMobileUI, t, renderFooter],
  );

  const onInitializeSetExcalidrawAPI = useCallback(
    (api: ExcalidrawImperativeAPI) => {
      setExcalidrawAPI(api);
      if (onReadyExcalidrawAPI) {
        onReadyExcalidrawAPI(api);
      }
    },
    // oxlint-disable-next-line eslint-plugin-react-hooks/exhaustive-deps, react/memo-dependencies
    [],
  );

  const initialStateViewport = useMemo(() => {
    // Fixed portrait reference frame. Do not retarget by orientation at runtime —
    // page switches only adjust scroll/zoom via restoreOrScrollToBoundary.
    const {
      width: targetWidth,
      height: targetHeight,
      startX,
      startY,
    } = getPageBoundaryMetrics('portrait');
    const extraPages = targetHeight * 3;

    const viewport: SetViewportOptions = {
      target: [startX, startY, startX + targetWidth, startY + extraPages],
      fit: 'none',
      lock: {
        scroll: true,
        overscroll: false,
        zoom: false,
      },
      offsets: {
        top: 60,
        left: 20,
        right: 20,
      },
    };

    return {
      viewport: viewport,
    };
  }, []);

  return (
    <div
      ref={dropContainerRef}
      className={`excalidraw-wrapper flex-1 w-full max-w-[1280px] m-auto h-[calc(100%-50px)] sm:px-5 mt-9 z-0 ${
        isToolbarHidden ? 'toolbar-hidden' : ''
      }`}
      role="region"
      aria-label={t('whiteboard.whiteboard-area').toString()}
    >
      {isPresenter && excalidrawAPI && isOpenManageFilesUI && (
        <ManageOfficeFilesModal
          roomId={roomId}
          excalidrawAPI={excalidrawAPI}
          onClose={() => setIsOpenManageFilesUI(false)}
          isOpen={isOpenManageFilesUI}
          showSwitchingWarning={showSwitchingWarning}
        />
      )}
      {canExportPdf && excalidrawAPI && isOpenExportPdfUI && (
        <ExportPDFModal
          excalidrawAPI={excalidrawAPI}
          onClose={() => setIsOpenExportPdfUI(false)}
          isOpen={isOpenExportPdfUI}
        />
      )}
      <div
        dir="ltr"
        className={`wb-canvas-stage relative h-full w-full overflow-hidden ${transitionClass}`}
      >
        <Excalidraw
          onInitialize={onInitializeSetExcalidrawAPI}
          onChange={handleCanvasChange}
          onPointerUpdate={onPointerUpdate}
          viewModeEnabled={viewModeEnabled}
          isCollaborating={true}
          initialState={initialStateViewport}
          theme={theme}
          name="plugNmeet whiteboard"
          aiEnabled={canEdit}
          ui={{ disabled: { minimap: true } }}
          UIOptions={{
            canvasActions: {
              loadScene: false,
              export: false,
              saveAsImage: !isRecorder,
            },
            tools: {
              image: true,
            },
            getFormFactor: (width) => {
              // Use mobile UI on screens smaller than 768px
              if (width < 768) {
                return 'phone';
              }
              // Force 'tablet' on larger screens for a compact desktop layout
              return 'tablet';
            },
          }}
          langCode={i18n.languages[0]}
          renderTopRightUI={renderTopRightUI}
        >
          <MainMenu>
            <MainMenu.DefaultItems.SaveAsImage />
            {canExportPdf && excalidrawAPI && (
              <button
                type="button"
                className="radix-menu-item dropdown-menu-item dropdown-menu-item-base focus-ring"
                onClick={() => setIsOpenExportPdfUI(true)}
              >
                <div className="dropdown-menu-item__icon">
                  <PdfIcon className="w-[13px] h-[13px]" />
                </div>
                <div className="dropdown-menu-item__text">{t('whiteboard.export-pdf-title')}</div>
              </button>
            )}
            {isPresenter && excalidrawAPI && (
              <>
                <button
                  type="button"
                  className="radix-menu-item dropdown-menu-item dropdown-menu-item-base focus-ring"
                  onClick={() => {
                    setIsOpenManageFilesUI(true);
                  }}
                >
                  <div className="dropdown-menu-item__icon">
                    <AttachmentIconSVG classes="h-[13px] w-auto" />
                  </div>
                  <div className="dropdown-menu-item__text">
                    {t('whiteboard.manage-files-menu-title')}
                  </div>
                </button>
                <button
                  type="button"
                  className="radix-menu-item dropdown-menu-item dropdown-menu-item-base focus-ring"
                  onClick={() =>
                    startNavigation(
                      { fileId: currentWhiteboardOfficeFileId, page: currentPage },
                      { force: true },
                    )
                  }
                >
                  <div className="dropdown-menu-item__icon">
                    <RefreshIcon />
                  </div>
                  <div className="dropdown-menu-item__text">{t('whiteboard.force-sync')}</div>
                </button>
              </>
            )}
            {!viewModeEnabled && (
              <button
                type="button"
                className="radix-menu-item dropdown-menu-item dropdown-menu-item-base focus-ring"
                onClick={() => setIsToolbarHidden(!isToolbarHidden)}
              >
                <div className="dropdown-menu-item__icon">
                  <ToolbarBar className="w-[13px] h-[13px]" />
                </div>
                <div className="dropdown-menu-item__text">
                  {isToolbarHidden ? t('whiteboard.show-toolbar') : t('whiteboard.hide-toolbar')}
                </div>
              </button>
            )}
            <MainMenu.DefaultItems.Help />
            {isMobileUI && !isPresenter && renderFooter}
          </MainMenu>
          <WhiteboardAI canEdit={canEdit} />
          {!isMobileUI && <Footer>{renderFooter}</Footer>}
        </Excalidraw>
        <canvas
          ref={snapshotCanvasRef}
          aria-hidden="true"
          className="wb-page-snapshot pointer-events-none"
        />
      </div>
    </div>
  );
};

export default Whiteboard;
