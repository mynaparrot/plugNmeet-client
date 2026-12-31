import React, { useCallback, useMemo, useRef } from 'react';
import { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types';
import { toast } from 'react-toastify';
import {
  CommonResponseSchema,
  SwitchPresenterReqSchema,
  SwitchPresenterTask,
} from 'plugnmeet-protocol-js';
import { debounce } from 'es-toolkit';
import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import { useTranslation } from 'react-i18next';

import { store, useAppDispatch, useAppSelector } from '../../store';
import { setWhiteboardCurrentPage } from '../../store/slices/whiteboard';
import { addUserNotification } from '../../store/slices/roomSettingsSlice';
import { broadcastCurrentPageNumber } from './helpers/handleRequests';
import sendAPIRequest from '../../helpers/api/plugNmeetAPI';
import { getWhiteboardController, saveWhiteboardLastPage } from './collab';
import { isAIAgentSessionRoom } from '../../helpers/aiAgentSession';
import { ArrowLeftShortIconSVG } from '../../assets/Icons/ArrowLeftShortIconSVG';
import { ArrowRightShortIconSVG } from '../../assets/Icons/ArrowRightShortIconSVG';
import { PresenterIconSVG } from '../../assets/Icons/PresenterIconSVG';

interface IFooterUIProps {
  excalidrawAPI: ExcalidrawImperativeAPI | null;
  isPresenter: boolean;
  isFollowing?: boolean;
  setIsFollowing?: (value: boolean) => void;
  showSwitchingWarning: () => boolean;
  /** Numeric-only page selector and tighter spacing for narrow top-right UI. */
  compact?: boolean;
}

const FooterUI = ({
  excalidrawAPI,
  isPresenter,
  isFollowing,
  setIsFollowing,
  showSwitchingWarning,
  compact,
}: IFooterUIProps) => {
  const totalPages = useAppSelector((state) => state.whiteboard.totalPages);
  const currentPage = useAppSelector((state) => state.whiteboard.currentPage);

  const dispatch = useAppDispatch();
  const { t } = useTranslation();

  const { currentUser, isAdmin, isRecorder, roomMetadata } = useMemo(() => {
    const session = store.getState().session;
    const currentUser = session.currentUser;
    return {
      currentUser,
      isAdmin: currentUser?.metadata?.isAdmin,
      isRecorder: currentUser?.isRecorder,
      roomMetadata: session.currentRoom.metadata,
    };
  }, []);

  // A page switch waits for the presenter's save; ignore repeated clicks meanwhile.
  const isFlushingRef = useRef(false);

  const debouncedSetCurrentPage = useMemo(
    () =>
      debounce(async (newPage: number) => {
        if (isFlushingRef.current) {
          return;
        }
        isFlushingRef.current = true;
        try {
          // Flush the current page to the server before leaving it.
          if (isPresenter && excalidrawAPI) {
            const saved = await getWhiteboardController().flushBeforeSwitch();
            if (!saved) {
              dispatch(
                addUserNotification({
                  message: t('whiteboard.save-pending-warning'),
                  typeOption: 'warning',
                }),
              );
            }
          }
          // Remember the last page for the current file.
          const { currentWhiteboardOfficeFileId } = store.getState().whiteboard;
          await saveWhiteboardLastPage(currentWhiteboardOfficeFileId, newPage);
          // Switch locally first: the page change must already be visible to this
          // client (and to the controller's scope) before peers react to it.
          dispatch(setWhiteboardCurrentPage(newPage));
          await broadcastCurrentPageNumber(newPage);
        } finally {
          isFlushingRef.current = false;
        }
      }, 300),
    // oxlint-disable-next-line react/memo-dependencies
    [dispatch, isPresenter, excalidrawAPI, t],
  );

  const setCurrentPage = (page: number) => {
    if (showSwitchingWarning()) return;
    debouncedSetCurrentPage(page);
  };

  const handlePre = () => {
    if (showSwitchingWarning()) return;
    setCurrentPage(currentPage - 1);
  };

  const handleNext = () => {
    if (showSwitchingWarning()) return;
    setCurrentPage(currentPage + 1);
  };

  const handleFollowPresenter = () => {
    if (setIsFollowing) {
      setIsFollowing(!isFollowing);
    }
  };

  const takeOverPresenter = useCallback(async () => {
    if (!currentUser) {
      return;
    }
    const body = create(SwitchPresenterReqSchema, {
      userId: currentUser.userId,
      task: SwitchPresenterTask.PROMOTE,
    });

    const r = await sendAPIRequest(
      'switchPresenter',
      toBinary(SwitchPresenterReqSchema, body),
      false,
      'application/protobuf',
      'arraybuffer',
    );
    const res = fromBinary(CommonResponseSchema, new Uint8Array(r));

    if (res.status) {
      toast(t('left-panel.menus.notice.presenter-changed'), {
        toastId: 'presenter-change-status',
        type: 'info',
      });
    } else {
      toast(t(res.msg), {
        toastId: 'presenter-change-status',
        type: 'error',
      });
    }
  }, [currentUser, t]);

  const renderForAdmin = () => {
    return (
      <div
        className={`flex wb-page-navigation ml-2 ${compact ? 'wb-page-navigation--compact' : ''}`}
      >
        <button
          type="button"
          className="pre focus-ring"
          onClick={handlePre}
          disabled={currentPage <= 1}
          aria-label={t('whiteboard.previous-page')}
        >
          <ArrowLeftShortIconSVG classes="h-[9px] w-auto text-black dark:text-white opacity-50 rtl:rotate-180" />
        </button>
        <select
          id="pages"
          name="pages"
          className="pagesOpts appearance-none cursor-pointer block h-8 py-1 px-3 border border-gray-300 dark:border-gray-100 border-t-0 border-b-0 bg-transparent shadow-xs focus:outline-hidden sm:text-sm"
          onChange={(e) => setCurrentPage(Number(e.currentTarget.value))}
          value={currentPage}
          aria-label={t('whiteboard.page', { count: currentPage })}
        >
          {Array.from({ length: totalPages }, (_, i) => (
            <option key={i} value={i + 1}>
              {compact ? i + 1 : t('whiteboard.page', { count: i + 1 })}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="next focus-ring"
          onClick={handleNext}
          disabled={currentPage >= totalPages}
          aria-label={t('whiteboard.next-page')}
        >
          <ArrowRightShortIconSVG classes="h-[9px] w-auto text-black dark:text-white opacity-50 rtl:rotate-180" />
        </button>
      </div>
    );
  };

  const renderForParticipant = () => {
    return (
      <div
        className={`renderForParticipant flex gap-2 text-sm items-center justify-start md:justify-center relative ${
          isAdmin && !isRecorder ? 'ltr:pl-3 rtl:pr-3 md:pl-12  md:rtl:pr-4' : 'ltr:pl-3 rtl:pr-3'
        } `}
      >
        {isAdmin && !isRecorder && !isAIAgentSessionRoom(roomMetadata) && (
          <button
            type="button"
            className="presenter focus-ring"
            onClick={takeOverPresenter}
            aria-label={t('whiteboard.take-over-presenter')}
          >
            <PresenterIconSVG classes="h-3.5 w-auto" />
          </button>
        )}
        {!isRecorder && (
          <button
            type="button"
            className={`px-2 focus-ring ${isFollowing ? 'following' : ''}`}
            onClick={handleFollowPresenter}
            title={
              isFollowing
                ? t('whiteboard.unfollow-presenter-tooltip')
                : t('whiteboard.follow-presenter-tooltip')
            }
          >
            <i
              className={`pnm-device-connected text-[14px] ltr:mr-1 rtl:ml-1 ${
                isFollowing ? 'animate-pulse' : ''
              }`}
            />
            {isFollowing ? t('whiteboard.unfollow') : t('whiteboard.follow')}
          </button>
        )}
        <span className="page-number px-2.5">{t('whiteboard.page', { count: currentPage })}</span>
      </div>
    );
  };

  return isPresenter ? renderForAdmin() : renderForParticipant();
};

export default FooterUI;
