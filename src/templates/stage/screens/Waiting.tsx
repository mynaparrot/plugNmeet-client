import React from 'react';
import { useTranslation } from 'react-i18next';

import { RoomTitle, useWaitingRoomController } from '../../sdk';
import { DevicePanel, LoadingIcon, QueuePanel } from '../../sdk/landing';
import StageGate from './StageGate';

const Waiting = () => {
  const { t } = useTranslation();
  const { message, isAiSessionQueue } = useWaitingRoomController();

  return (
    <StageGate
      kicker={<RoomTitle className="stage-gate-room-title" />}
      title={t('landing.waiting-room-title')}
      description={message}
      panel={isAiSessionQueue ? <QueuePanel /> : <DevicePanel />}
    >
      <div role="status" aria-live="polite" aria-atomic="true" className="stage-gate-status">
        <LoadingIcon className="inline h-5 w-5 animate-spin" fillColor="#7aa2ff" />
        <span>{t('landing.waiting-for-approval-title')}</span>
      </div>
    </StageGate>
  );
};

export default Waiting;
