import React, { useCallback, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import clsx from 'clsx';
import { LocalTrack, Track } from 'livekit-client';
import { NativeMediaSource } from 'plugnmeet-protocol-js';

import { store, useAppDispatch, useAppSelector } from '../../../store';
import {
  updateIsActiveWebcam,
  updateIsWebcamMuted,
  updateShowVideoShareModal,
} from '../../../store/slices/bottomIconsActivitySlice';
import WebcamMenu from './webcam-menu';
import ShareWebcamModal from '../modals/webcam';
import {
  addVideoDevices,
  updateSelectedVideoDevice,
} from '../../../store/slices/roomSettingsSlice';
import { getInputMediaDevices, isEffectiveMediaLocked, sleep } from '../../../helpers/utils';
import {
  getFirstRealVideoDeviceId,
  getStoredVideoDeviceId,
  sortVideoDevices,
} from '../modals/microphone/deviceUtils';
import { getMediaServerConnRoom } from '../../../helpers/livekit/utils';
import { Camera } from '../../../assets/Icons/Camera';
import { CameraOff } from '../../../assets/Icons/CameraOff';
import { PlusIcon } from '../../../assets/Icons/PlusIcon';
import { LockIconSVG } from '../../../assets/Icons/LockIconSVG';
import useWebcamPublisher from './hooks/useWebcamPublisher';
import {
  isHybridMode,
  muteNativeMedia,
  publishNativeMedia,
  unmuteNativeMedia,
  useNativePublisherStatus,
} from '../../../helpers/nativeBridge';

interface IWebcamIconProps {
  menuPlacement?: 'top' | 'bottom';
}

const WebcamIcon = ({ menuPlacement }: IWebcamIconProps = {}) => {
  const dispatch = useAppDispatch();
  const currentRoom = getMediaServerConnRoom();
  const { t } = useTranslation();

  const { showTooltip, isAdmin, defaultLock, isWebcamAllowed } = useMemo(() => {
    const session = store.getState().session;
    const roomFeatures = session.currentRoom.metadata?.roomFeatures;
    const isAdmin = !!session.currentUser?.metadata?.isAdmin;

    let show = true;
    if (!roomFeatures?.allowWebcams) {
      show = false;
    } else if (roomFeatures?.adminOnlyWebcams && !isAdmin) {
      show = false;
    }

    return {
      showTooltip: session.userDeviceType === 'desktop',
      isAdmin,
      defaultLock: !!session.currentRoom?.metadata?.defaultLockSettings?.lockWebcam,
      isWebcamAllowed: show,
    };
  }, []);
  const showVideoShareModal = useAppSelector(
    (state) => state.bottomIconsActivity.showVideoShareModal,
  );
  const isActiveWebcam = useAppSelector((state) => state.bottomIconsActivity.isActiveWebcam);
  const isWebcamMuted = useAppSelector((state) => state.bottomIconsActivity.isWebcamMuted);

  const outgoingCameraPaused = useAppSelector(
    (state) => state.roomSettings.mediaDegradation.outgoingCameraPaused,
  );

  const hybrid = isHybridMode();
  const { available: nativeAvailable } = useNativePublisherStatus();
  const isMuted = isWebcamMuted;

  const isWebcamLock = useAppSelector(
    (state) => state.session.currentUser?.metadata?.lockSettings?.lockWebcam,
  );
  const virtualBackground = useAppSelector((state) => state.roomSettings.virtualBackground);
  const selectedVideoDevice = useAppSelector((state) => state.roomSettings.selectedVideoDevice);
  const knownVideoDevices = useAppSelector((state) => state.roomSettings.videoDevices);

  // Lock if not an admin & user-specific lock is set, or fall back to room default.
  const isWebcamLocked = useMemo(
    () => isEffectiveMediaLocked({ isAdmin, userLock: isWebcamLock, defaultLock }),
    [isAdmin, isWebcamLock, defaultLock],
  );

  const { publishNewTrack } = useWebcamPublisher();

  // for change in webcam lock setting
  // NOTE: native lock handled in useHybridLockForwarder (nativeBridge/hooks.ts)
  useEffect(() => {
    if (!currentRoom) return;

    const closeWebcamOnLock = async (cameraTrack: LocalTrack) => {
      await currentRoom.localParticipant.unpublishTrack(cameraTrack, true);
      dispatch(updateIsActiveWebcam(false));
      dispatch(updateIsWebcamMuted(false));
    };

    if (isWebcamLocked) {
      const hasCameraTrack = currentRoom.localParticipant.getTrackPublication(Track.Source.Camera);
      if (hasCameraTrack && hasCameraTrack.track) {
        closeWebcamOnLock(hasCameraTrack.track).catch((error) => {
          console.error('Failed to close webcam on lock:', error);
        });
      }
    }
  }, [isWebcamLocked, currentRoom, dispatch]);

  // this is required during changing webcam device
  useEffect(() => {
    if (!selectedVideoDevice || !isActiveWebcam || !currentRoom) {
      return;
    }

    const changeDevice = async (deviceId: string) => {
      await currentRoom.switchActiveDevice('videoinput', deviceId);
    };

    if (virtualBackground.type === 'none') {
      changeDevice(selectedVideoDevice).catch((error) => {
        console.error('Failed to switch video device:', error);
      });
    } else {
      // virtual background stream will be handled by its own hook
    }
  }, [selectedVideoDevice, isActiveWebcam, currentRoom, virtualBackground.type]);

  const onSelectedDevice = useCallback(
    async (deviceId: string) => {
      dispatch(updateSelectedVideoDevice(deviceId));
      dispatch(updateIsActiveWebcam(true));
      await publishNewTrack(deviceId, undefined, virtualBackground);
    },
    [dispatch, publishNewTrack, virtualBackground],
  );

  // only for initial if device was selected in landing page.
  useEffect(() => {
    let deviceId = selectedVideoDevice;
    if (selectedVideoDevice === '' && knownVideoDevices.length === 0) {
      // the slice doesn't restore this device from storage on init
      deviceId = getStoredVideoDeviceId() ?? '';
    }
    if (!deviceId) {
      return;
    }

    const restoreDevice = async () => {
      if (knownVideoDevices.length === 0) {
        try {
          const devices = await getInputMediaDevices('video');
          const sorted = sortVideoDevices(devices.video);
          dispatch(addVideoDevices(sorted));
          // remembered device is gone; fall back to the first real one
          if (!sorted.some((device) => device.id === deviceId)) {
            deviceId = getFirstRealVideoDeviceId(sorted);
          }
          if (deviceId !== selectedVideoDevice) {
            dispatch(updateSelectedVideoDevice(deviceId));
          }
        } catch {
          // enumeration failed; still publish with the remembered deviceId
        }
      }
      if (deviceId) {
        sleep(500).then(() => onSelectedDevice(deviceId));
      }
    };

    restoreDevice().catch((e) => console.error('Failed to hydrate webcam devices:', e));
    //eslint-disable-next-line
  }, []);

  const toggleWebcam = useCallback(async () => {
    if (hybrid) {
      if (isWebcamLocked || !nativeAvailable) return;
      if (!isActiveWebcam) {
        publishNativeMedia(NativeMediaSource.WEBCAM);
      } else if (isWebcamMuted) {
        unmuteNativeMedia(NativeMediaSource.WEBCAM);
      } else {
        muteNativeMedia(NativeMediaSource.WEBCAM);
      }
      return;
    }

    if (isWebcamLocked || !currentRoom) {
      return;
    }

    if (!isActiveWebcam) {
      if (selectedVideoDevice !== '') {
        await onSelectedDevice(selectedVideoDevice);
      } else {
        dispatch(updateShowVideoShareModal(true));
      }
      return;
    }

    if (isWebcamMuted) {
      await currentRoom.localParticipant.setCameraEnabled(true);
    } else {
      await currentRoom.localParticipant.setCameraEnabled(false);
    }
  }, [
    hybrid,
    isWebcamLocked,
    nativeAvailable,
    isActiveWebcam,
    isWebcamMuted,
    selectedVideoDevice,
    currentRoom,
    onSelectedDevice,
    dispatch,
  ]);

  const getTooltipText = () => {
    if (hybrid && !nativeAvailable) {
      return t('footer.icons.native-publisher-unavailable');
    }
    if (!isActiveWebcam && isWebcamLocked) {
      return t('footer.icons.webcam-locked');
    }
    if (!isActiveWebcam && !isWebcamLocked) {
      return t('footer.icons.start-webcam');
    }
    if (isActiveWebcam && isMuted && outgoingCameraPaused) {
      return t('footer.icons.paused-by-connection-tooltip');
    }
    if (isActiveWebcam && isMuted) {
      return t('footer.icons.start-webcam');
    }
    if (isActiveWebcam && !isMuted) {
      return t('footer.icons.turn-off-webcam');
    }
    return ''; // Fallback
  };

  const renderIcon = () => {
    if (!isActiveWebcam) {
      // Webcam is not active at all
      const showPlusIcon =
        isWebcamLocked || (hybrid && !isActiveWebcam) || (!hybrid && selectedVideoDevice === '');

      if (showPlusIcon) {
        return (
          <>
            <Camera classes={'h-4 3xl:h-5 w-auto'} />
            <span className="add absolute -top-2 -end-2 z-10">
              {isWebcamLocked ? <LockIconSVG classes="h-4 w-auto primaryColor" /> : <PlusIcon />}
            </span>
          </>
        );
      } else {
        // Not active, but a device is selected (web only, means it's off but ready to be turned on)
        return <CameraOff classes={'h-4 3xl:h-5 w-auto'} />;
      }
    } else {
      // Webcam is active
      if (isMuted) {
        return <CameraOff classes={'h-4 3xl:h-5 w-auto'} />;
      } else {
        return <Camera classes={'h-4 3xl:h-5 w-auto'} />;
      }
    }
  };

  if (!isWebcamAllowed) {
    return null;
  }

  const wrapperClasses = clsx(
    'relative footer-icon cursor-pointer min-w-10 md:min-w-11 3xl:min-w-[52px] h-10 md:h-11 3xl:h-[52px] rounded-[15px] 3xl:rounded-[20px] border-[3px] 3xl:border-4',
    {
      'border-Red-100! dark:!border-Red-600 cursor-not-allowed': isWebcamLocked,
      'border-Red-100!':
        !isWebcamLocked &&
        ((isActiveWebcam && isMuted && !outgoingCameraPaused) ||
          (!isActiveWebcam && selectedVideoDevice !== '')),
      'border-amber-400': !isWebcamLocked && isActiveWebcam && isMuted && outgoingCameraPaused,
      'border-focus-ring': !isWebcamLocked && isActiveWebcam && !isMuted,
      'border-transparent': !isWebcamLocked && !isActiveWebcam && selectedVideoDevice === '',
    },
  );

  const camWrapClasses = clsx(
    'footer-icon-bg cam-wrap relative cursor-pointer shadow-IconBox border border-Gray-300 dark:border-Gray-700 rounded-[12px] 3xl:rounded-2xl h-full w-full flex items-center justify-center transition-all duration-300 hover:bg-gray-100 dark:hover:bg-Gray-700 text-Gray-950 dark:text-white bg-white dark:bg-Gray-800',
    {
      'border-Red-200! dark:!border-Red-400 text-Red-400': isWebcamLocked,
      'border-Red-200!':
        !isWebcamLocked &&
        ((isActiveWebcam && isMuted && !outgoingCameraPaused) ||
          (!isActiveWebcam && selectedVideoDevice !== '')),
      'border-amber-300 text-amber-400':
        !isWebcamLocked && isActiveWebcam && isMuted && outgoingCameraPaused,
    },
  );

  const iconDivClasses = clsx(
    'w-[32px] md:w-[36px] 3xl:w-[42px] h-full relative flex items-center justify-center cursor-pointer',
    {
      'focus-ring': true,
      'has-tooltip': showTooltip,
      'cursor-not-allowed opacity-50': hybrid && !nativeAvailable && !isWebcamLocked,
    },
  );

  return (
    <>
      <div className={wrapperClasses}>
        <div className={camWrapClasses}>
          <button
            type="button"
            className={iconDivClasses}
            onClick={() => toggleWebcam()}
            aria-label={getTooltipText()}
          >
            <span className="tooltip">{getTooltipText()}</span>
            {renderIcon()}
          </button>
          {isActiveWebcam && (
            <WebcamMenu
              currentRoom={currentRoom}
              isHybrid={hybrid}
              toggleWebcam={toggleWebcam}
              isLocked={isWebcamLocked}
              placement={menuPlacement}
            />
          )}
        </div>
      </div>

      {showVideoShareModal && (
        <ShareWebcamModal
          onSelectedDevice={onSelectedDevice}
          selectedDeviceId={selectedVideoDevice}
          displayWebcamSelection={true}
          initialDevices={knownVideoDevices}
        />
      )}
    </>
  );
};

export default WebcamIcon;
