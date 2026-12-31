import React, { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { store, useAppDispatch, useAppSelector } from '../../../store';
import { addUserNotification } from '../../../store/slices/roomSettingsSlice';
import { WhiteBoardIconSVG } from '../../../assets/Icons/WhiteBoardIconSVG';
import { LockIconSVG } from '../../../assets/Icons/LockIconSVG';
import { participantsSelector } from '../../../store/slices/participantSlice';
import { isWorkspaceControlledByAIAgent } from '../../../helpers/aiAgentSession';
import { canControlWhiteboard } from '../../whiteboard/helpers/whiteboardVisibility';
import { setWhiteboardActive } from '../../../engine/controllers/stageCoordinator';

const WhiteboardIcon = () => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();

  const { showTooltip, allowedWhiteboard, currentUserId, isAdmin, isRecorder } = useMemo(() => {
    const session = store.getState().session;
    const currentUser = session.currentUser;
    return {
      showTooltip: session.userDeviceType === 'desktop',
      allowedWhiteboard: session.currentRoom.metadata?.roomFeatures?.whiteboardFeatures?.isAllow,
      currentUserId: currentUser?.userId,
      isAdmin: currentUser?.metadata?.isAdmin,
      isRecorder: currentUser?.isRecorder,
    };
  }, []);

  const isActiveWhiteboard = useAppSelector(
    (state) => state.bottomIconsActivity.isActiveWhiteboard,
  );
  const isVisible = useAppSelector(
    (state) => state.session.currentRoom.metadata?.roomFeatures?.whiteboardFeatures?.visible,
  );
  const isPresenter = useAppSelector(
    (state) => participantsSelector.selectById(state, currentUserId ?? '')?.metadata.isPresenter,
  );

  const isAiWorkspaceControlled = useAppSelector(isWorkspaceControlledByAIAgent);
  const canControl = canControlWhiteboard({
    isAiWorkspaceControlled,
    isAdmin,
    isPresenter,
    isRecorder,
  });
  // The AI agent automates the board; a board the presenter opened stays open.
  const isPresenterBoardInProgress = !canControl && !!isVisible && !!isActiveWhiteboard;
  const isLockedControl = isAiWorkspaceControlled || isPresenterBoardInProgress;

  const toggleWhiteboard = useCallback(() => {
    // prevent toggling whiteboard during screen sharing
    if (store.getState().bottomIconsActivity.isActiveScreenshare) {
      return;
    }
    if (isAiWorkspaceControlled) {
      dispatch(
        addUserNotification({
          message: t('ai-agent.notifications.workspace-controlled-by-ai'),
          typeOption: 'warning',
        }),
      );
      return;
    }
    if (isPresenterBoardInProgress) {
      dispatch(
        addUserNotification({
          message: t('footer.notice.whiteboard-in-progress'),
          typeOption: 'warning',
        }),
      );
      return;
    }
    void setWhiteboardActive(!isActiveWhiteboard);
  }, [dispatch, isActiveWhiteboard, isAiWorkspaceControlled, isPresenterBoardInProgress, t]);

  const tooltipText = isAiWorkspaceControlled
    ? t('ai-agent.notifications.workspace-controlled-by-ai')
    : isPresenterBoardInProgress
      ? t('footer.notice.whiteboard-in-progress')
      : isActiveWhiteboard
        ? t('footer.icons.hide-whiteboard')
        : t('footer.icons.show-whiteboard');

  return (
    allowedWhiteboard && (
      <button
        type="button"
        className={`whiteboard hidden md:block relative footer-icon cursor-pointer w-11 3xl:w-[52px] h-11 3xl:h-[52px] rounded-[15px] 3xl:rounded-[18px] border-[3px] 3xl:border-4 focus-ring ${isActiveWhiteboard ? 'border-focus-ring dark:border-Gray-800' : 'border-transparent'}`}
        onClick={toggleWhiteboard}
        aria-label={tooltipText.toString()}
      >
        <div
          className={`footer-icon-bg h-full w-full flex items-center justify-center rounded-[12px] 3xl:rounded-[15px] border border-Gray-300  dark:border-Gray-700 shadow transition-all duration-300 hover:bg-gray-100 dark:hover:bg-Gray-700  text-Gray-950 dark:text-white ${
            showTooltip ? 'has-tooltip' : ''
          } ${isActiveWhiteboard ? 'bg-gray-100 dark:bg-Gray-700' : 'bg-white dark:bg-Gray-800'}`}
        >
          <span className="tooltip">{tooltipText}</span>
          {isLockedControl && (
            <LockIconSVG classes="primaryColor absolute top-1 end-1 h-2.5 w-auto" />
          )}
          <WhiteBoardIconSVG />
        </div>
      </button>
    )
  );
};

export default WhiteboardIcon;
