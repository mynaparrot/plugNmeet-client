import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import clsx from 'clsx';
import { RecorderBotOptions } from 'plugnmeet-protocol-js';

import { store, useAppDispatch, useAppSelector } from '../../../store';
import { IRoomMetadata } from '../../../store/slices/interfaces/session';
import RecordingModal from './recording/recordingModal';
import { RecordingEvent, RecordingType, SelectedRecordingType } from './recording/IRecording';
import useLocalRecording from './recording/useLocalRecording';
import useCloudRecording from './recording/useCloudRecording';
import { addUserNotification } from '../../../store/slices/roomSettingsSlice';
import { RecIconSVG } from '../../../assets/Icons/RecIconSVG';
import { RecordIconSVG } from '../../../assets/Icons/RecordIconSVG';

interface IRecordingIconProps {
  /** Opt-in universally recognizable record symbol for header placements. */
  recordSymbol?: boolean;
}

const RecordingIcon = ({ recordSymbol = false }: IRecordingIconProps = {}) => {
  const dispatch = useAppDispatch();
  const {
    hasError: localRecordingError,
    recordingEvent: localRecordingEvent,
    startRecording: startLocalRecording,
    stopRecording: stopLocalRecording,
    resetError: resetLocalRecordingError,
  } = useLocalRecording();

  const {
    hasError: hasCloudRecordingError,
    resetError: resetCloudRecordingError,
    startRecording: startCloudRecording,
    stopRecording: stopCloudRecording,
  } = useCloudRecording();

  const { t } = useTranslation();
  const { roomMetadata, isAllowRecording, isAdmin, isPresenter, showTooltip } = useMemo(() => {
    const session = store.getState().session;
    const roomMetadata = session.currentRoom.metadata as IRoomMetadata;
    return {
      roomMetadata,
      isAllowRecording: roomMetadata.roomFeatures?.recordingFeatures?.isAllow,
      isAdmin: !!session.currentUser?.metadata?.isAdmin,
      isPresenter: !!session.currentUser?.metadata?.isPresenter,
      showTooltip: session.userDeviceType === 'desktop',
    };
  }, []);

  const isRunningCloudRecording = useAppSelector((state) => state.session.isActiveRecording);

  const [disable, setDisable] = useState<boolean>(false);
  const [openModal, setOpenModal] = useState<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingType, setRecordingType] = useState<RecordingType>(
    RecordingType.RECORDING_TYPE_NONE,
  );
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const checkedAutoRecording = useRef(false);

  useEffect(() => {
    if (isRunningCloudRecording && recordingType !== RecordingType.RECORDING_TYPE_CLOUD) {
      if (recordingType === RecordingType.RECORDING_TYPE_LOCAL && isRecording) {
        stopLocalRecording();
      }

      setRecordingType(RecordingType.RECORDING_TYPE_CLOUD);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      setDisable(false);
      setIsRecording(true);
    } else if (
      isRunningCloudRecording &&
      recordingType === RecordingType.RECORDING_TYPE_CLOUD &&
      !isRecording
    ) {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      setDisable(false);
      setIsRecording(true);
    } else if (
      !isRunningCloudRecording &&
      recordingType === RecordingType.RECORDING_TYPE_CLOUD &&
      isRecording
    ) {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      setDisable(false);
      setIsRecording(false);
      setRecordingType(RecordingType.RECORDING_TYPE_NONE);
    }
    //eslint-disable-next-line
  }, [isRunningCloudRecording, recordingType, isRecording]);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (localRecordingEvent === RecordingEvent.STARTED_RECORDING) {
      setDisable(false);
      setIsRecording(true);
    } else if (localRecordingEvent === RecordingEvent.STOPPED_RECORDING) {
      setDisable(false);
      setIsRecording(false);
    }
  }, [localRecordingEvent]);

  useEffect(() => {
    const reset = () => {
      setDisable(false);
      setIsRecording(false);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };

    if (hasCloudRecordingError) {
      reset();
      resetCloudRecordingError();
    }
    if (localRecordingError) {
      reset();
      resetLocalRecordingError();
    }
    //eslint-disable-next-line
  }, [hasCloudRecordingError, localRecordingError]);

  const onClickRecordingBtn = async () => {
    if (!isRecording) {
      setOpenModal(true);
    } else {
      setOpenModal(false);
      setDisable(true);

      if (recordingType === RecordingType.RECORDING_TYPE_LOCAL) {
        stopLocalRecording();
      } else if (recordingType === RecordingType.RECORDING_TYPE_CLOUD) {
        if (timerRef.current) {
          clearTimeout(timerRef.current);
        }
        timerRef.current = setTimeout(() => {
          if (store.getState().session.isActiveRecording) {
            dispatch(
              addUserNotification({
                message: t('footer.notice.recording-did-not-stop'),
                typeOption: 'error',
              }),
            );
          }
          setDisable(false);
        }, 30000);

        await stopCloudRecording();

        if (!store.getState().session.isActiveRecording) {
          if (timerRef.current) {
            clearTimeout(timerRef.current);
          }
        }
      }
    }
  };

  const startRecording = async (
    selectedRecordingType: SelectedRecordingType,
    botOptions?: RecorderBotOptions,
  ) => {
    if (selectedRecordingType.type === RecordingType.RECORDING_TYPE_LOCAL) {
      setDisable(true);
      setRecordingType(selectedRecordingType.type);
      startLocalRecording();
    } else if (selectedRecordingType.type === RecordingType.RECORDING_TYPE_CLOUD) {
      setDisable(true);
      setRecordingType(selectedRecordingType.type);

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        if (!store.getState().session.isActiveRecording) {
          dispatch(
            addUserNotification({
              message: t('footer.notice.recording-not-start'),
              typeOption: 'error',
            }),
          );
        }
        setDisable(false);
      }, 30000);

      await startCloudRecording(selectedRecordingType.variant, botOptions);

      if (store.getState().session.isActiveRecording) {
        if (timerRef.current) {
          clearTimeout(timerRef.current);
        }
      }
    }
  };

  const onCloseModal = (
    selectedRecordingType: SelectedRecordingType,
    botOptions?: RecorderBotOptions,
  ) => {
    setOpenModal(false);
    void startRecording(selectedRecordingType, botOptions);
  };

  // for auto cloud recording
  useEffect(() => {
    if (
      isAllowRecording &&
      isAdmin &&
      isPresenter &&
      !isRunningCloudRecording &&
      !checkedAutoRecording.current &&
      roomMetadata.roomFeatures?.recordingFeatures?.enableAutoCloudRecording
    ) {
      const timeout = setTimeout(async () => {
        await startRecording({ type: RecordingType.RECORDING_TYPE_CLOUD });
      }, 1000);
      checkedAutoRecording.current = true;
      return () => clearTimeout(timeout);
    }
    //eslint-disable-next-line
  }, [isRunningCloudRecording]);

  if (!isAllowRecording || !isAdmin) {
    return null;
  }

  const buttonClasses = clsx(
    'recorder-icon relative footer-icon cursor-pointer w-10 md:w-11 3xl:w-[52px] h-10 md:h-11 3xl:h-[52px] rounded-[15px] 3xl:rounded-[18px] border-[3px] 3xl:border-4',
    {
      'focus-ring': true,
      'record border-Red-400/20 dark:border-Gray-800': isRecording,
      'border-transparent': !isRecording,
    },
  );

  const innerDivClasses = clsx(
    'footer-icon-bg h-full w-full flex items-center justify-center rounded-[12px] 3xl:rounded-[15px] border border-Gray-300 dark:border-Gray-700 shadow transition-all duration-300 hover:bg-gray-100 dark:hover:bg-Gray-700 text-Gray-950 dark:text-white',
    {
      'has-tooltip': showTooltip,
      'bg-gray-100 dark:bg-Gray-700': isRecording,
      'bg-white dark:bg-Gray-800': !isRecording,
    },
  );

  const tooltipText = isRecording
    ? t('footer.icons.stop-recording')
    : t('footer.icons.start-recording');

  return (
    <>
      {openModal && <RecordingModal showModal={openModal} onCloseModal={onCloseModal} />}
      <button
        className={buttonClasses}
        onClick={() => onClickRecordingBtn()}
        disabled={disable}
        aria-label={tooltipText.toString()}
      >
        <div className={innerDivClasses}>
          <span className="tooltip">{tooltipText}</span>
          {recordSymbol ? (
            <RecordIconSVG classes="record-symbol h-4 3xl:h-5 w-auto" />
          ) : (
            <RecIconSVG classes="h-[7px] w-auto" />
          )}
        </div>
      </button>
    </>
  );
};

export default RecordingIcon;
