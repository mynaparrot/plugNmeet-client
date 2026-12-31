import React from 'react';
import { useTranslation } from 'react-i18next';
import { isSupported } from '@twilio/video-processors';

import { useAppDispatch } from '../../../../store';
import { updateVirtualBackground } from '../../../../store/slices/roomSettingsSlice';
import { BackgroundConfig } from '../../../../helpers/libs/TwilioTrackProcessor';
import WebcamPreview from './webcamPreview';
import BackgroundItems from './backgroundItems';

interface WebcamSettingsProps {
  deviceId: string;
  resolution: string;
  onRetry?: () => void;
}

const WebcamSettings = ({ deviceId, resolution, onRetry }: WebcamSettingsProps) => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();

  const onSelectBg = (bg: BackgroundConfig) => {
    dispatch(updateVirtualBackground(bg));
  };

  if (!deviceId) {
    return null;
  }

  return (
    <>
      <div className="min-w-0">
        <div className="relative w-full aspect-video max-h-[38dvh] overflow-hidden rounded-lg bg-black">
          <WebcamPreview deviceId={deviceId} resolution={resolution} onRetry={onRetry} />
        </div>
      </div>
      {isSupported && (
        <div className="col-span-full">
          <div className="title text-xs md:text-sm leading-none text-Gray-700 dark:text-dark-text px-1 uppercase pb-3">
            {t('footer.modal.chose-virtual-bg')}
          </div>
          <BackgroundItems onSelect={onSelectBg} />
        </div>
      )}
    </>
  );
};

export default WebcamSettings;
