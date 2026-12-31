import React from 'react';
import { useAppSelector } from '../../../../store';
import IconWrapper from './iconWrapper';
import { EyeSlashIconSVG } from '../../../../assets/Icons/EyeSlashIconSVG';
import { participantsSelector } from '../../../../store/slices/participantSlice';

interface VisibilityIconProps {
  userId: string;
}

const VisibilityIcon = ({ userId }: VisibilityIconProps) => {
  const visibility = useAppSelector(
    (state) => participantsSelector.selectById(state, userId)?.visibility,
  );

  return (
    visibility === 'hidden' && (
      <IconWrapper>
        <EyeSlashIconSVG classes="h-[11px] 3xl:h-3 w-auto text-Gray-950 dark:text-white" />
      </IconWrapper>
    )
  );
};

export default VisibilityIcon;
