import React from 'react';

import { useWaitingRoomController } from '../../engine/controllers/landing/useWaitingRoomController';
import QueueStatus from './queueStatus';
import useLogo from '../../helpers/hooks/useLogo';

const QueuePanel = () => {
  const logo = useLogo();
  const { queuePosition } = useWaitingRoomController();
  const hasWaitingQueue = queuePosition > 0;

  return (
    <>
      <div className="camera rounded-lg overflow-hidden w-full h-56 sm:h-72 3xl:h-80 bg-Gray-50 dark:bg-dark-secondary flex flex-col items-center justify-center gap-3 px-5 text-center">
        <img
          src={logo}
          alt="logo"
          className={`object-contain ${hasWaitingQueue ? 'max-w-[45%] max-h-[24%]' : 'max-w-[55%] max-h-[38%]'}`}
        />
        {hasWaitingQueue && <QueueStatus />}
      </div>
      <div className="micro-cam-wrap flex justify-center py-5 gap-5 empty:hidden" />
    </>
  );
};

export default QueuePanel;
