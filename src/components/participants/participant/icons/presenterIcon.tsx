import React from 'react';

import { useAppSelector } from '../../../../store';
import IconWrapper from './iconWrapper';
import { PresenterIconSVG } from '../../../../assets/Icons/PresenterIconSVG';
import { participantsSelector } from '../../../../store/slices/participantSlice';

interface IPresenterIconProps {
  userId: string;
}

const PresenterIcon = ({ userId }: IPresenterIconProps) => {
  const isPresenter = useAppSelector(
    (state) => participantsSelector.selectById(state, userId)?.metadata.isPresenter,
  );

  return (
    isPresenter && (
      <IconWrapper>
        <PresenterIconSVG classes="h-3.5 3xl:h-4 w-auto text-Gray-950 dark:text-white" />
      </IconWrapper>
    )
  );
};

export default PresenterIcon;
