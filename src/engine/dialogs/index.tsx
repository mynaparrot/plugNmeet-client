import React, { Suspense, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { store, useAppDispatch, useAppSelector } from '../../store';
import {
  updateShowExportHub,
  updateShowLogoutConfirmation,
} from '../../store/slices/roomSettingsSlice';
import ConfirmationModal from '../../helpers/ui/confirmationModal';
import { getNatsConn } from '../../helpers/nats';
import { getEndActionUi } from '../../components/breakout-room/utils/breakoutRoom';
import RoomSettings from '../../components/header/room-settings';
import KeyboardShortcuts from '../../components/header/keyboardShortcuts';
import ExportHub from '../../components/export-hub';
import LockSettingsModal from '../../components/footer/modals/lockSettingsModal';
import RtmpModal from '../../components/footer/modals/rtmpModal';
import ManageWaitingRoom from '../../components/waiting-room';
import ExternalMediaPlayerModal from '../../components/external-media-player/modal';
import DisplayExternalLinkModal from '../../components/display-external-link/modal';
import TranslationTranscriptionSettingModal from '../../components/translation-transcription/settingModal';
import InsightsAiSettingsModal from '../../components/insights-ai';

const BreakoutRoom = React.lazy(() => import('../../components/breakout-room'));

const CoreDialogHost = () => {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();

  const endAction = useMemo(() => {
    const { session } = store.getState();
    return getEndActionUi(session.currentRoom.metadata, !!session.currentUser?.metadata?.isAdmin);
  }, []);

  const showExportHub = useAppSelector((state) => state.roomSettings.isShowExportHub);
  const showLogoutConfirmation = useAppSelector(
    (state) => state.roomSettings.isShowLogoutConfirmation,
  );

  const showLockSettingsModal = useAppSelector(
    (state) => state.bottomIconsActivity.showLockSettingsModal,
  );
  const showRtmpModal = useAppSelector((state) => state.bottomIconsActivity.showRtmpModal);
  const showExternalMediaPlayerModal = useAppSelector(
    (state) => state.bottomIconsActivity.showExternalMediaPlayerModal,
  );
  const showManageWaitingRoomModal = useAppSelector(
    (state) => state.bottomIconsActivity.showManageWaitingRoomModal,
  );
  const showManageBreakoutRoomModal = useAppSelector(
    (state) => state.bottomIconsActivity.showManageBreakoutRoomModal,
  );
  const showDisplayExternalLinkModal = useAppSelector(
    (state) => state.bottomIconsActivity.showDisplayExternalLinkModal,
  );
  const showSpeechSettingsModal = useAppSelector(
    (state) => state.bottomIconsActivity.showSpeechSettingsModal,
  );
  const showInsightsAISettingsModal = useAppSelector(
    (state) => state.bottomIconsActivity.showInsightsAISettingsModal,
  );

  const closeLogoutConfirmation = () => dispatch(updateShowLogoutConfirmation(false));
  const confirmLogout = () => {
    const conn = getNatsConn();
    void conn.leaveRoom('notifications.user-logged-out');
    closeLogoutConfirmation();
  };

  return (
    <>
      <RoomSettings />
      <KeyboardShortcuts />
      <ExportHub show={showExportHub} onClose={() => dispatch(updateShowExportHub(false))} />
      <ConfirmationModal
        show={showLogoutConfirmation}
        onClose={closeLogoutConfirmation}
        onConfirm={confirmLogout}
        title={t(endAction.titleKey)}
        text={t(endAction.textKey)}
      />
      {showLockSettingsModal && <LockSettingsModal />}
      {showRtmpModal && <RtmpModal />}
      {showExternalMediaPlayerModal && <ExternalMediaPlayerModal />}
      {showManageWaitingRoomModal && <ManageWaitingRoom />}
      {showManageBreakoutRoomModal && (
        <Suspense fallback={null}>
          <BreakoutRoom />
        </Suspense>
      )}
      {showDisplayExternalLinkModal && <DisplayExternalLinkModal />}
      {showSpeechSettingsModal && <TranslationTranscriptionSettingModal />}
      {showInsightsAISettingsModal && <InsightsAiSettingsModal />}
    </>
  );
};

export default CoreDialogHost;
