import React from 'react';
import { useTranslation } from 'react-i18next';

import { useDeviceSetupController } from '../../engine/controllers/landing/useDeviceSetupController';
import { MicrophoneOff } from '../../assets/Icons/MicrophoneOff';
import { Microphone } from '../../assets/Icons/Microphone';
import { CameraOff } from '../../assets/Icons/CameraOff';
import { LockIconSVG } from '../../assets/Icons/LockIconSVG';
import MicrophoneIcon from './microphone';
import WebcamIcon from './webcam';
import WebcamPreview from '../footer/modals/webcam/webcamPreview';
import useLogo from '../../helpers/hooks/useLogo';

const DevicePanel = () => {
  const { t } = useTranslation();
  const logo = useLogo();
  const {
    audioDevices,
    videoDevices,
    selectedAudioDevice,
    selectedVideoDevice,
    setAudioDevices,
    setVideoDevices,
    setSelectedAudioDevice,
    setSelectedVideoDevice,
    disableWebcam,
    disableMic,
    selectedAudioLabel,
    selectedResolution,
    micLocked: lockMicrophone,
    webcamLocked: lockWebcam,
    isWebcamAllowed,
    isHybrid: hybrid,
  } = useDeviceSetupController();

  return (
    <>
      {!isWebcamAllowed && !hybrid ? (
        // Mic-only room: keep the same stage height as the webcam view so
        // both columns stay balanced, and surface the mic status here.
        <div className="camera rounded-lg overflow-hidden w-full h-56 sm:h-72 3xl:h-80 bg-Gray-50 dark:bg-dark-secondary flex flex-col items-center justify-center gap-3 px-5 text-center">
          <img src={logo} alt="logo" className="max-w-[45%] max-h-[28%] object-contain" />
          <div className="flex max-w-full items-center gap-2 rounded-full border border-Gray-200 dark:border-Gray-700 bg-white dark:bg-dark-secondary2 px-3 py-1.5 shadow-sm">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${lockMicrophone ? 'bg-Red-50 text-Red-600' : 'bg-Blue2-50 text-Blue2-600 dark:text-white'}`}
            >
              {lockMicrophone ? (
                <MicrophoneOff classes="h-4 w-4" />
              ) : (
                <Microphone classes="h-4 w-auto" />
              )}
            </span>
            <span className="truncate text-xs font-semibold text-Gray-800 dark:text-white">
              {lockMicrophone
                ? t('landing.audio-only-mic-locked')
                : selectedAudioLabel || t('landing.audio-only-no-mic')}
            </span>
          </div>
          <p className="max-w-[20rem] text-xs leading-relaxed text-Gray-600 dark:text-white/70">
            {lockMicrophone
              ? t('landing.audio-only-mic-locked-prompt')
              : t('landing.audio-only-prompt')}
          </p>
        </div>
      ) : (
        <div
          className={`camera rounded-lg overflow-hidden w-full h-56 sm:h-72 3xl:h-80 ${hybrid ? 'bg-transparent' : 'bg-Gray-950'}`}
        >
          {hybrid ? (
            <div className="w-full h-full flex items-center justify-center">
              <img src={logo} alt="logo" className="max-w-[60%] max-h-[60%] object-contain" />
            </div>
          ) : (
            selectedVideoDevice !== '' && (
              <WebcamPreview deviceId={selectedVideoDevice} resolution={selectedResolution} />
            )
          )}
        </div>
      )}
      <div className="micro-cam-wrap flex justify-center py-5 gap-5 empty:hidden">
        {!hybrid && (
          <>
            {lockMicrophone ? (
              <div className="microphone-wrap relative cursor-not-allowed shadow-IconBox border border-Red-200 rounded-2xl h-11 w-11 flex items-center justify-center transition-all duration-300 text-Gray-950">
                <MicrophoneOff classes="h-6 w-6 text-red-200" />
                <LockIconSVG classes="absolute -top-1 -end-1 z-10 h-4 w-auto text-red-500" />
              </div>
            ) : (
              <MicrophoneIcon
                audioDevices={audioDevices}
                disableMic={disableMic}
                setAudioDevices={setAudioDevices}
                setSelectedAudioDevice={setSelectedAudioDevice}
                selectedAudioDevice={selectedAudioDevice}
              />
            )}
            {isWebcamAllowed &&
              (lockWebcam ? (
                <div className="cam-wrap relative cursor-not-allowed shadow-IconBox border border-Red-200 rounded-2xl h-11 w-11 flex items-center justify-center transition-all duration-300 text-Gray-950">
                  <CameraOff classes="h-6 w-6 text-red-200" />
                  <LockIconSVG classes="absolute -top-1 -end-1 z-10 h-4 w-auto text-red-500" />
                </div>
              ) : (
                <WebcamIcon
                  videoDevices={videoDevices}
                  setVideoDevices={setVideoDevices}
                  disableWebcam={disableWebcam}
                  setSelectedVideoDevice={setSelectedVideoDevice}
                  selectedVideoDevice={selectedVideoDevice}
                />
              ))}
          </>
        )}
      </div>
    </>
  );
};

export default DevicePanel;
