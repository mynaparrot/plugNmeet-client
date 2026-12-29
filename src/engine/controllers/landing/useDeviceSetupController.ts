import { useCallback, useMemo } from 'react';
import type { Dispatch, SetStateAction } from 'react';

import { store, useAppSelector } from '../../../store';
import type { IMediaDevice } from '../../../store/slices/interfaces/roomSettings';
import { isHybridMode } from '../../../helpers/nativeBridge';
import { useDeviceSetupContext } from './DeviceSetupProvider';

export interface DeviceSetupController {
  audioDevices: IMediaDevice[];
  videoDevices: IMediaDevice[];
  selectedAudioDevice: string;
  selectedVideoDevice: string;
  setAudioDevices: Dispatch<SetStateAction<IMediaDevice[]>>;
  setVideoDevices: Dispatch<SetStateAction<IMediaDevice[]>>;
  setSelectedAudioDevice: Dispatch<SetStateAction<string>>;
  setSelectedVideoDevice: Dispatch<SetStateAction<string>>;
  disableMic: () => void;
  disableWebcam: () => void;
  selectedAudioLabel?: string;
  selectedResolution: string;
  enableDevices: () => Promise<void>;
  micLocked: boolean;
  webcamLocked: boolean;
  isWebcamAllowed: boolean;
  isHybrid: boolean;
}

export const useDeviceSetupController = (): DeviceSetupController => {
  const {
    audioDevices,
    videoDevices,
    selectedAudioDevice,
    selectedVideoDevice,
    setAudioDevices,
    setVideoDevices,
    setSelectedAudioDevice,
    setSelectedVideoDevice,
    enableMediaDevices,
    disableWebcam,
    disableMic,
  } = useDeviceSetupContext();

  const { isWebcamAllowed } = useMemo(() => {
    const session = store.getState().session;
    const roomFeatures = session.currentRoom.metadata?.roomFeatures;
    const isAdmin = !!session.currentUser?.metadata?.isAdmin;

    let show = true;
    if (!roomFeatures?.allowWebcams) {
      show = false;
    } else if (roomFeatures?.adminOnlyWebcams && !isAdmin) {
      show = false;
    }

    return { isWebcamAllowed: show };
  }, []);

  const isHybrid = isHybridMode();
  const micLocked = !!useAppSelector(
    (state) => state.session.currentUser?.metadata?.lockSettings?.lockMicrophone,
  );
  const webcamLocked = !!useAppSelector(
    (state) => state.session.currentUser?.metadata?.lockSettings?.lockWebcam,
  );
  const selectedResolution = useAppSelector((state) => state.roomSettings.selectedWebcamResolution);

  const selectedAudioLabel = useMemo(
    () => audioDevices.find((device) => device.id === selectedAudioDevice)?.label,
    [audioDevices, selectedAudioDevice],
  );

  const enableDevices = useCallback(async () => {
    const availableKinds: ('audio' | 'video')[] = [];
    if (!micLocked) availableKinds.push('audio');
    if (!webcamLocked && isWebcamAllowed) availableKinds.push('video');

    if (availableKinds.length === 2) {
      try {
        await enableMediaDevices('both', { quickEnable: true });
        return;
      } catch {
        // Retry separately so one unavailable or denied device doesn't block the other.
      }
    }

    await Promise.allSettled(
      availableKinds.map((kind) => enableMediaDevices(kind, { quickEnable: true })),
    );
  }, [micLocked, webcamLocked, isWebcamAllowed, enableMediaDevices]);

  return {
    audioDevices,
    videoDevices,
    selectedAudioDevice,
    selectedVideoDevice,
    setAudioDevices,
    setVideoDevices,
    setSelectedAudioDevice,
    setSelectedVideoDevice,
    disableMic,
    disableWebcam,
    selectedAudioLabel,
    selectedResolution,
    enableDevices,
    micLocked,
    webcamLocked,
    isWebcamAllowed,
    isHybrid,
  };
};
