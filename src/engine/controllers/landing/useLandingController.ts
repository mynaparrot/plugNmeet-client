import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { useAppDispatch } from '../../../store';
import {
  addAudioDevices,
  addVideoDevices,
  updateSelectedAudioDevice,
  updateSelectedVideoDevice,
} from '../../../store/slices/roomSettingsSlice';
import { useAppContext } from '../../../components/app/AppProvider';
import { useDeviceSetupController } from './useDeviceSetupController';

export type LandingStatus = 'idle' | 'connecting' | 'finalizing';

export interface JoinPromptInput {
  isHybrid?: boolean;
  micLocked?: boolean;
  webcamLocked?: boolean;
  isWebcamAllowed?: boolean;
}

export const getJoinPromptKey = ({
  isHybrid,
  micLocked,
  webcamLocked,
  isWebcamAllowed,
}: JoinPromptInput): string => {
  if (isHybrid) {
    return 'landing.join-prompt-hybrid';
  }
  if (micLocked && (webcamLocked || !isWebcamAllowed)) {
    return 'landing.join-prompt-both-locked';
  }
  if (micLocked) {
    return 'landing.join-prompt-mic-locked';
  }
  if (webcamLocked || !isWebcamAllowed) {
    return 'landing.join-prompt-cam-locked';
  }
  return 'landing.join-prompt';
};

export interface LandingController {
  joinPrompt: string;
  join: () => void;
  joinAsListener: () => void;
  isJoinRequested: boolean;
  status: LandingStatus;
  message?: string;
}

export const useLandingController = (): LandingController => {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const flow = useAppContext();
  const {
    audioDevices,
    videoDevices,
    selectedAudioDevice,
    selectedVideoDevice,
    micLocked,
    webcamLocked,
    isWebcamAllowed,
    isHybrid,
  } = useDeviceSetupController();

  const joinPrompt = getJoinPromptKey({
    isHybrid,
    micLocked,
    webcamLocked,
    isWebcamAllowed,
  });

  const status: LandingStatus =
    flow.phase === 'idle' ? 'idle' : flow.phase === 'finalizing' ? 'finalizing' : 'connecting';
  const message =
    flow.phase === 'connecting'
      ? t('landing.connecting-media-server')
      : flow.phase === 'waiting'
        ? t('landing.waiting-for-approval-title')
        : flow.phase === 'finalizing'
          ? t('landing.finalizing-app')
          : undefined;

  const join = useCallback(() => {
    if (!isHybrid) {
      if (selectedVideoDevice !== '') {
        dispatch(updateSelectedVideoDevice(selectedVideoDevice));
        dispatch(addVideoDevices(videoDevices));
      }
      if (selectedAudioDevice !== '') {
        dispatch(updateSelectedAudioDevice(selectedAudioDevice));
        dispatch(addAudioDevices(audioDevices));
      }
    }
    flow.requestJoin();
  }, [
    audioDevices,
    dispatch,
    flow,
    isHybrid,
    selectedAudioDevice,
    selectedVideoDevice,
    videoDevices,
  ]);

  return {
    joinPrompt,
    join,
    joinAsListener: join,
    isJoinRequested: flow.joinRequested,
    status,
    message,
  };
};
