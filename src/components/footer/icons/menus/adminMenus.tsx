import React, { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { store, useAppDispatch, useAppSelector } from '../../../../store';
import useSharedNotepad from './hooks/useSharedNotepad';
import useCountdownTimer from './hooks/useCountdownTimer';
import usePolls from './hooks/usePolls';
import useMuteAll from './hooks/useMuteAll';
import useExternalMediaPlayer from './hooks/useExternalMediaPlayer';
import useDisplayExternalLink from './hooks/useDisplayExternalLink';
import {
  updateDisplayInsightsAISettingsModal,
  updateDisplaySpeechSettingsModal,
  updateShowLockSettingsModal,
  updateShowManageBreakoutRoomModal,
  updateShowManageWaitingRoomModal,
  updateShowRtmpModal,
} from '../../../../store/slices/bottomIconsActivitySlice';
import { RTMPIconSVG } from '../../../../assets/Icons/RTMPIconSVG';
import { PlayerIconSVG } from '../../../../assets/Icons/PlayerIconSVG';
import { ExternalPlayerIconSVG } from '../../../../assets/Icons/ExternalPlayerIconSVG';
import { SharedNotepadIconSVG } from '../../../../assets/Icons/SharedNotepadIconSVG';
import { SpeechIconSVG } from '../../../../assets/Icons/SpeechIconSVG';
import { PollsIconSVG } from '../../../../assets/Icons/PollsIconSVG';
import { BreakoutRoomIconSVG } from '../../../../assets/Icons/BreakoutRoomIconSVG';
import { RoomLockIconSVG } from '../../../../assets/Icons/RoomLockIconSVG';
import { AiIconSVG } from '../../../../assets/Icons/AiIconSVG';
import { TimerIconSVG } from '../../../../assets/Icons/TimerIconSVG';
import { MicrophoneOff } from '../../../../assets/Icons/MicrophoneOff';
import { WaitingRoomIconSVG } from '../../../../assets/Icons/WaitingRoomIconSVG';
import { hasInsightsAiSettingsTabs } from '../../../insights-ai/featureGate';
import { isWorkspaceControlledByAIAgent } from '../../../../helpers/aiAgentSession';
import {
  isAIAgentSessionRoom,
  isAutoPerUserAISessionRoom,
} from '../../../../helpers/aiAgentSession';
import MenuItemHelper from '../../../../helpers/ui/menuItemHelper';

const AdminMenus = () => {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const isAdmin = useAppSelector((state) => !!state.session.currentUser?.metadata?.isAdmin);

  const isActiveRtmpBroadcasting = useAppSelector(
    (state) => state.session.isActiveRtmpBroadcasting,
  );

  const { roomFeatures, isBreakoutRoom } = useMemo(() => {
    const currentRoom = store.getState().session.currentRoom;
    return {
      roomFeatures: currentRoom?.metadata?.roomFeatures,
      isBreakoutRoom: !!currentRoom?.metadata?.isBreakoutRoom,
    };
  }, []);
  // Reactive on purpose: metadata can arrive/update after the first render.
  const metadata = useAppSelector((state) => state.session.currentRoom?.metadata);

  const { toggleSharedNotepad, sharedNotepadStatus } = useSharedNotepad();
  const { toggleCountdownTimer, isActiveCountdownTimer } = useCountdownTimer();
  const { togglePolls, isActivePoll } = usePolls();
  const { muteAllUsers } = useMuteAll();
  const { toggleExternalMediaPlayer, isActiveExternalMediaPlayer } = useExternalMediaPlayer();
  const { toggleDisplayExternalLinkModal, isActiveDisplayExternalLink } = useDisplayExternalLink();

  const openLockSettingsModal = useCallback(() => {
    dispatch(updateShowLockSettingsModal(true));
  }, [dispatch]);

  const openRtmpModal = useCallback(() => {
    dispatch(updateShowRtmpModal(true));
  }, [dispatch]);

  const openManageWaitingRoomModal = useCallback(() => {
    dispatch(updateShowManageWaitingRoomModal(true));
  }, [dispatch]);

  const openSpeechServiceSettingsModal = useCallback(() => {
    dispatch(updateDisplaySpeechSettingsModal(true));
  }, [dispatch]);

  const openManageBreakoutRoomModal = useCallback(() => {
    dispatch(updateShowManageBreakoutRoomModal(true));
  }, [dispatch]);

  const openInsightsAISettingsModal = useCallback(() => {
    dispatch(updateDisplayInsightsAISettingsModal(true));
  }, [dispatch]);

  const isAutoAgentic = isAutoPerUserAISessionRoom(metadata);
  // A 1-on-1 AI session has no group controls to offer.
  const isAgentSession = isAIAgentSessionRoom(metadata);
  // The agent owns the workspace surfaces, so they are not toggled from here.
  const isAiWorkspaceControlled = useAppSelector(isWorkspaceControlledByAIAgent);
  const isAiAgentAllowed = !!metadata?.roomFeatures?.insightsFeatures?.aiAgentFeatures?.isAllow;

  if (!isAdmin) {
    return null;
  }

  return (
    <>
      {hasInsightsAiSettingsTabs(metadata) && (
        <MenuItemHelper
          onClick={openInsightsAISettingsModal}
          icon={<AiIconSVG classes="w-6" />}
          text={t('footer.menus.ai-settings')}
        />
      )}
      {roomFeatures?.externalBroadcastingFeatures?.isAllow &&
        roomFeatures?.externalBroadcastingFeatures?.isAllowRtmp && (
          <MenuItemHelper
            onClick={openRtmpModal}
            icon={<RTMPIconSVG />}
            text={
              isActiveRtmpBroadcasting
                ? t('footer.icons.stop-rtmp-broadcasting')
                : t('footer.icons.start-rtmp-broadcasting')
            }
            isActive={isActiveRtmpBroadcasting}
          />
        )}
      {roomFeatures?.insightsFeatures?.isAllow &&
        roomFeatures?.insightsFeatures?.transcriptionFeatures?.isAllow && (
          <MenuItemHelper
            onClick={openSpeechServiceSettingsModal}
            icon={<SpeechIconSVG classes="w-6" />}
            text={t('footer.menus.speech-to-text-settings')}
          />
        )}
      <div className="divider h-1 w-[110%] bg-Gray-50 dark:bg-Gray-700 -ms-3 my-0.5"></div>
      {roomFeatures?.pollsFeatures?.isAllow && (
        <MenuItemHelper
          onClick={togglePolls}
          icon={<PollsIconSVG classes="" />}
          text={isActivePoll ? t('footer.menus.disable-polls') : t('footer.menus.enable-polls')}
          isActive={isActivePoll}
        />
      )}
      {roomFeatures?.externalMediaPlayerFeatures?.isAllow && (
        <MenuItemHelper
          onClick={toggleExternalMediaPlayer}
          icon={<PlayerIconSVG />}
          text={
            isActiveExternalMediaPlayer
              ? t('footer.menus.stop-external-media-player')
              : t('footer.menus.start-external-media-player')
          }
          isActive={isActiveExternalMediaPlayer}
        />
      )}
      {roomFeatures?.displayExternalLinkFeatures?.isAllow && (
        <MenuItemHelper
          onClick={toggleDisplayExternalLinkModal}
          icon={<ExternalPlayerIconSVG />}
          text={
            isActiveDisplayExternalLink
              ? t('footer.menus.stop-display-external-link')
              : t('footer.menus.start-display-external-link')
          }
          isActive={isActiveDisplayExternalLink}
        />
      )}
      {!isAiWorkspaceControlled && roomFeatures?.sharedNotePadFeatures?.isAllow && (
        <MenuItemHelper
          onClick={toggleSharedNotepad}
          icon={<SharedNotepadIconSVG classes="" />}
          text={
            sharedNotepadStatus
              ? t('footer.menus.disable-shared-notepad')
              : t('footer.menus.enable-shared-notepad')
          }
          isActive={sharedNotepadStatus}
        />
      )}
      {roomFeatures?.countdownTimerFeatures?.isAllow && (
        <MenuItemHelper
          onClick={toggleCountdownTimer}
          icon={<TimerIconSVG classes="w-5 h-5" />}
          text={
            isActiveCountdownTimer
              ? t('footer.menus.disable-countdown-timer')
              : t('footer.menus.enable-countdown-timer')
          }
          isActive={isActiveCountdownTimer}
        />
      )}
      {!isAgentSession && (
        <>
          <div className="divider h-1 w-[110%] bg-Gray-50 dark:bg-Gray-700 -ms-3 my-0.5"></div>
          <MenuItemHelper
            onClick={muteAllUsers}
            icon={<MicrophoneOff classes="h-4 w-auto" />}
            text={t('footer.menus.mute-all-users')}
          />
          <MenuItemHelper
            onClick={openLockSettingsModal}
            icon={<RoomLockIconSVG />}
            text={t('footer.menus.room-lock-settings')}
          />
        </>
      )}
      {roomFeatures?.waitingRoomFeatures?.isActive && (
        <MenuItemHelper
          onClick={openManageWaitingRoomModal}
          icon={<WaitingRoomIconSVG classes="h-3.5 w-auto" />}
          text={t('footer.menus.manage-waiting-room')}
        />
      )}
      {!isBreakoutRoom && (roomFeatures?.breakoutRoomFeatures?.isAllow || isAutoAgentic) && (
        <MenuItemHelper
          onClick={openManageBreakoutRoomModal}
          icon={<BreakoutRoomIconSVG classes="w-6 h-auto" />}
          text={
            isAiAgentAllowed
              ? t('footer.menus.manage-breakout-ai-room')
              : t('footer.menus.manage-breakout-room')
          }
        />
      )}
    </>
  );
};

export default AdminMenus;
