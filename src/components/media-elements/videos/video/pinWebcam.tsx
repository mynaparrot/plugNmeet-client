import React, { useCallback, useEffect, useState } from 'react';

import { useAppDispatch, useAppSelector } from '../../../../store';
import { updatePinCamUserId } from '../../../../store/slices/roomSettingsSlice';
import { PinIconSVG } from '../../../../assets/Icons/PinIconSVG';

interface IPinWebcamProps {
  userId: string;
}

const PinWebcam = ({ userId }: IPinWebcamProps) => {
  const dispatch = useAppDispatch();
  const pinCamUserId = useAppSelector((state) => state.roomSettings.pinCamUserId);
  const [isPinCamActive, setIsPinCamActive] = useState<boolean>(false);

  useEffect(() => {
    setIsPinCamActive(!!(pinCamUserId && pinCamUserId === userId));
  }, [pinCamUserId, userId]);

  const togglePin = useCallback(() => {
    dispatch(updatePinCamUserId(isPinCamActive ? undefined : userId));
  }, [isPinCamActive, userId, dispatch]);

  return (
    <button
      type="button"
      className="pin-webcam cursor-pointer w-7 h-7 rounded-full bg-Gray-950/50 shadow-shadowXS flex items-center justify-center focus-ring"
      onClick={togglePin}
    >
      {isPinCamActive ? (
        <PinIconSVG classes="h-3 w-auto text-white" />
      ) : (
        <PinIconSVG classes="h-3 w-auto text-white -rotate-90" />
      )}
    </button>
  );
};

export default PinWebcam;
