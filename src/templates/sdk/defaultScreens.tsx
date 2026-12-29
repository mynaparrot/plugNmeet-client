import React from 'react';

import Loading from '../../components/extra-pages/Loading';
import type { LoadingScreenProps } from './index';

export const LoadingScreen = ({ message }: LoadingScreenProps) => <Loading text={message} />;
export { default as ErrorScreen } from '../../components/extra-pages/Error';
export { default as E2EEKeyScreen } from '../../components/extra-pages/InsertE2EEKey';
