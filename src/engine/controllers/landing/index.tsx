import React from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useAppSelector } from '../../../store';
import TemplateRoot from '../../templates';
import { DeviceSetupProvider } from './DeviceSetupProvider';
import { useAppContext } from '../../../components/app/AppProvider';

export const LandingRoot = ({ isRecorder }: { isRecorder: boolean }) => {
  const { t } = useTranslation();
  const { skipLanding, phase } = useAppContext();
  const waitForApproval = useAppSelector(
    (state) => !!state.session.currentUser?.metadata?.waitForApproval,
  );
  const isStartup = useAppSelector((state) => state.session.isStartup);
  const screen =
    phase === 'waiting' && waitForApproval ? 'waiting' : skipLanding ? 'loading' : 'landing';
  const message =
    phase === 'finalizing' ? t('landing.finalizing-app') : t('landing.connecting-media-server');

  let content: ReactNode = null;
  if (screen === 'loading') {
    content = <TemplateRoot screen="loading" screenProps={{ message }} isRecorder={isRecorder} />;
  } else if (!isStartup) {
    content = null;
  } else if (screen === 'waiting') {
    content = <TemplateRoot screen="waiting" isRecorder={isRecorder} />;
  } else {
    content = <TemplateRoot screen="landing" isRecorder={isRecorder} />;
  }

  return <DeviceSetupProvider>{content}</DeviceSetupProvider>;
};

export default LandingRoot;
