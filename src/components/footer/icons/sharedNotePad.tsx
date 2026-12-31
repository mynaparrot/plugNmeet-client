import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { store, useAppDispatch, useAppSelector } from '../../../store';
import {
  setActiveSidePanel,
  updateIsActiveSharedNotePad,
} from '../../../store/slices/bottomIconsActivitySlice';
import { addUserNotification } from '../../../store/slices/roomSettingsSlice';
import { SharedNotepadIconSVG } from '../../../assets/Icons/SharedNotepadIconSVG';
import { LockIconSVG } from '../../../assets/Icons/LockIconSVG';
import { participantsSelector } from '../../../store/slices/participantSlice';
import {
  getSharedNotepadPlacement,
  isWorkspaceControlledByAIAgent,
  resolveSharedNotepadToggle,
} from '../../../helpers/aiAgentSession';
import { canControlSharedNotepad } from '../../shared-notepad/helpers/sharedNotepadVisibility';
import { setSharedNotepadActive } from '../../../engine/controllers/stageCoordinator';

const SharedNotePadIcon = () => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { showTooltip, isRecorder, currentUserId } = useMemo(() => {
    const session = store.getState().session;
    const currentUser = session.currentUser;
    return {
      showTooltip: session.userDeviceType === 'desktop',
      isRecorder: !!currentUser?.isRecorder,
      currentUserId: currentUser?.userId,
    };
  }, []);

  const isActiveSharedNotePad = useAppSelector(
    (state) => state.bottomIconsActivity.isActiveSharedNotePad,
  );
  const activeSidePanel = useAppSelector((state) => state.bottomIconsActivity.activeSidePanel);
  const placement = useAppSelector(getSharedNotepadPlacement);
  const isNotepadSide = placement === 'side';
  const isNotepadEnabled = useAppSelector(
    (state) => !!state.session.currentRoom.metadata?.roomFeatures?.sharedNotePadFeatures?.isActive,
  );
  const isNotepadVisibleByPresenter = useAppSelector(
    (state) => !!state.session.currentRoom.metadata?.roomFeatures?.sharedNotePadFeatures?.visible,
  );
  const isPresenter = useAppSelector(
    (state) => participantsSelector.selectById(state, currentUserId ?? '')?.metadata.isPresenter,
  );

  const [shouldRenderIcon, setShouldRenderIcon] = useState<boolean>(false);

  const isAiWorkspaceControlled = useAppSelector(isWorkspaceControlledByAIAgent);
  const canControlNotepad = canControlSharedNotepad({
    isAiWorkspaceControlled,
    isPresenter,
    isRecorder,
  });
  // A pad the presenter opened stays open for everyone.
  const isPresenterPadInProgress =
    !canControlNotepad && !!isNotepadVisibleByPresenter && !!isActiveSharedNotePad;

  useEffect(() => {
    if (isRecorder) {
      // the recorder will follow the Presenter
      setShouldRenderIcon(isNotepadVisibleByPresenter);
    } else {
      setShouldRenderIcon(isNotepadEnabled);
    }
  }, [isRecorder, isNotepadVisibleByPresenter, isNotepadEnabled]);

  // Docked, the pad is one of the side panels: the icon mirrors the panel, like Chat.
  const isNotepadShown =
    isActiveSharedNotePad && (!isNotepadSide || activeSidePanel === 'SHARED_NOTEPAD');
  const isFloatingPadInProgress = isPresenterPadInProgress && placement === 'floating';

  const toggle = useCallback(() => {
    const action = resolveSharedNotepadToggle({
      isAiWorkspaceControlled,
      placement,
      isActiveSharedNotePad,
      activeSidePanel,
      isPresenterPadInProgress,
    });
    switch (action) {
      case 'open-side-panel':
        dispatch(setActiveSidePanel('SHARED_NOTEPAD'));
        break;
      case 'activate-local':
        dispatch(updateIsActiveSharedNotePad(true));
        break;
      case 'warn-in-progress':
        dispatch(
          addUserNotification({
            message: t('footer.notice.notepad-in-progress'),
            typeOption: 'warning',
          }),
        );
        break;
      default:
        void setSharedNotepadActive(!isActiveSharedNotePad);
    }
  }, [
    activeSidePanel,
    isActiveSharedNotePad,
    isAiWorkspaceControlled,
    isPresenterPadInProgress,
    placement,
    dispatch,
    t,
  ]);

  const tooltipText = isFloatingPadInProgress
    ? t('footer.notice.notepad-in-progress')
    : isNotepadShown
      ? t('footer.icons.hide-shared-notepad')
      : t('footer.icons.show-shared-notepad');

  return (
    shouldRenderIcon && (
      <button
        type="button"
        className={`sharedNotePad hidden md:block relative footer-icon cursor-pointer w-11 3xl:w-[52px] h-11 3xl:h-[52px] rounded-[15px] 3xl:rounded-[18px] border-[3px] 3xl:border-4 focus-ring ${
          isNotepadShown ? 'border-focus-ring dark:border-Gray-800' : 'border-transparent'
        }`}
        onClick={toggle}
        aria-label={tooltipText.toString()}
      >
        <div
          className={`footer-icon-bg h-full w-full flex items-center justify-center rounded-[12px] 3xl:rounded-[15px] border border-Gray-300 dark:border-Gray-700 shadow transition-all duration-300 hover:bg-gray-100 dark:hover:bg-Gray-700 text-Gray-950 dark:text-white ${
            showTooltip ? 'has-tooltip' : ''
          } ${isNotepadShown ? 'bg-gray-100 dark:bg-Gray-700' : 'bg-white dark:bg-Gray-800'}`}
        >
          <span className="tooltip">{tooltipText}</span>
          {isFloatingPadInProgress && (
            <LockIconSVG classes="primaryColor absolute top-1 end-1 h-2.5 w-auto" />
          )}
          <SharedNotepadIconSVG classes="h-5 w-auto" />
        </div>
      </button>
    )
  );
};

export default SharedNotePadIcon;
