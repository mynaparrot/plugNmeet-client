import React from 'react';

import { useAppSelector } from '../../../../store';
import IconWrapper from './iconWrapper';
import { ShareScreenIconSVG } from '../../../../assets/Icons/ShareScreenIconSVG';
import { participantsSelector } from '../../../../store/slices/participantSlice';

interface IScreenShareIconProps {
  userId: string;
}

const ScreenShareIcon = ({ userId }: IScreenShareIconProps) => {
  const screenShareTrack = useAppSelector(
    (state) => participantsSelector.selectById(state, userId)?.screenShareTrack,
  );

  return (
    screenShareTrack > 0 && (
      <IconWrapper>
        <ShareScreenIconSVG classes="h-2.5 3xl:h-3.5 w-auto text-Gray-950 dark:text-white" />
      </IconWrapper>
    )
  );
};

export default ScreenShareIcon;
