import React from 'react';
import { useTranslation } from 'react-i18next';

import {
  AIAgentStatus,
  BackToMainButton,
  ConnectionStatus,
  CountdownTimer,
  Duration,
  AdminMenus,
  HeaderMenu,
  IconsInMenu,
  MediaDegradationBanner,
  RoomTitle,
  UserNotifications,
  VolumeControl,
  useBlockState,
} from '../sdk';
import {
  LeaveButton,
  MicIcon,
  ReactionsIcon,
  RecordingIcon,
  ScreenShareIcon,
  WebcamIcon,
  WhiteboardIcon,
} from '../sdk/controls';
import { useAppSelector } from '../sdk/unstable';

const Header = () => {
  const { t } = useTranslation();
  const isRecorder = useAppSelector((state) => !!state.session?.currentUser?.isRecorder);
  const isLive = useAppSelector((state) => !!state.session?.isActiveRtmpBroadcasting);
  const mic = useBlockState('microphone');
  const webcam = useBlockState('webcam');
  const screenShare = useBlockState('screenShareControl');
  const whiteboard = useBlockState('whiteboardControl');
  const recording = useBlockState('recording');
  const reactions = useBlockState('reactions');

  if (isRecorder) {
    return null;
  }

  const devicesAllowed = mic.allowed || webcam.allowed;
  const presentAllowed = screenShare.allowed || whiteboard.allowed || recording.allowed;
  const audienceAllowed = reactions.allowed;
  const roomHasPrecedingGroup = devicesAllowed || presentAllowed || audienceAllowed;

  return (
    <>
      <header
        id="main-header"
        aria-label={t('header.aria-label').toString()}
        className="wb-header border-b border-Gray-200 bg-white dark:border-Gray-800 dark:bg-dark-primary"
      >
        <div className="wb-header-main">
          <RoomTitle className="wb-title text-Gray-950 dark:text-white" />
          {isLive && (
            <span
              className="wb-live bg-Red-100 text-Red-600 dark:bg-Red-700/30 dark:text-Red-100"
              role="status"
              aria-label={t('webinar.live').toString()}
            >
              <span className="wb-live-dot" aria-hidden="true" />
              {t('webinar.live')}
            </span>
          )}
          <div className="wb-header-timers">
            <Duration />
            <CountdownTimer />
          </div>
        </div>
        <div className="wb-header-actions">
          {devicesAllowed && (
            <div className="wb-group wb-group-devices">
              <MicIcon menuPlacement="bottom" />
              <WebcamIcon menuPlacement="bottom" />
            </div>
          )}
          {devicesAllowed && presentAllowed && (
            <span className="wb-sep wb-sep-present-before" aria-hidden="true" />
          )}
          {presentAllowed && (
            <div className="wb-group wb-group-present">
              <ScreenShareIcon showOnCompact />
              <WhiteboardIcon />
              <RecordingIcon recordSymbol />
            </div>
          )}
          {audienceAllowed && (devicesAllowed || presentAllowed) && (
            <span className="wb-sep" aria-hidden="true" />
          )}
          {audienceAllowed && (
            <div className="wb-group wb-group-audience">
              <ReactionsIcon placement="bottom" />
            </div>
          )}
          {roomHasPrecedingGroup && <span className="wb-sep" aria-hidden="true" />}
          <div className="wb-header-utils">
            <AIAgentStatus />
            <BackToMainButton />
            <UserNotifications />
            <div className="hidden md:block">
              <ConnectionStatus />
            </div>
            <div className="hidden md:block">
              <VolumeControl />
            </div>
          </div>
          <div className="wb-group wb-group-room">
            <HeaderMenu
              showLabel
              hideLeaveItem
              extraItems={
                <>
                  <IconsInMenu exposeSecondaryTools />
                  <div
                    role="separator"
                    aria-hidden="true"
                    className="divider my-1 block h-px w-full shrink-0 bg-Gray-200 dark:bg-Gray-700"
                  />
                  <AdminMenus />
                </>
              }
            />
            <LeaveButton />
          </div>
        </div>
      </header>
      <MediaDegradationBanner />
    </>
  );
};

export default React.memo(Header);
