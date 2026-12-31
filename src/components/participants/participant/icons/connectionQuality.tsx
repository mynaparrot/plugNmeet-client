import React from 'react';

import { useAppSelector } from '../../../../store';
import { participantsSelector } from '../../../../store/slices/participantSlice';
import { PnmConnectionQuality } from '../../../../helpers/livekit/ConnectionQualityMonitor';
import IconWrapper from './iconWrapper';
import { NetworkIconSVG } from '../../../../assets/Icons/NetworkIconSVG';

interface ConnectionQualityIconProps {
  userId: string;
}

const ConnectionQualityIcon = ({ userId }: ConnectionQualityIconProps) => {
  const connectionQuality = useAppSelector(
    (state) => participantsSelector.selectById(state, userId)?.connectionQuality,
  );

  const getColor = () => {
    if (connectionQuality === PnmConnectionQuality.Poor) {
      return '#f97316'; // orange
    }
    if (connectionQuality === PnmConnectionQuality.Lost) {
      return '#ef4444'; // red
    }
    return '';
  };

  if (
    connectionQuality === PnmConnectionQuality.Poor ||
    connectionQuality === PnmConnectionQuality.Lost
  ) {
    return (
      <IconWrapper>
        <span style={{ color: getColor() }} className="inline-flex">
          <NetworkIconSVG classes="h-3 3xl:h-3.5 w-auto" />
        </span>
      </IconWrapper>
    );
  }

  return null;
};

export default ConnectionQualityIcon;
