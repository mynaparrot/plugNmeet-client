import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { IErrorPageProps } from '../extra-pages/Error';
import CoreControllers, { RoomEntryEffects } from '../../engine/controllers';
import { AppProvider } from './AppProvider';
import LandingRoot from '../../engine/controllers/landing';
import CoreDialogHost from '../../engine/dialogs';
import TemplateRoot from '../../engine/templates';
import DummyAudio from './dummyAudio';
import ErrorBoundary from './ErrorBoundary';
import AudioElements from '../media-elements/audios';
import { PipProvider } from '../pip/pipProvider';
import PublicChatPip from '../pip/publicChatPip';

import { store, useAppDispatch, useAppSelector } from '../../store';
import { addServerVersion, addToken } from '../../store/slices/sessionSlice';
import AudioNotification from './audioNotification';
import AudioPlayModal from './audioPlayModal';
import ReactionsOverlay from '../reactions';
import useKeyboardShortcuts from '../../helpers/hooks/useKeyboardShortcuts';
import useClientCustomization from '../../helpers/hooks/useClientCustomization';
import useWatchWindowSize from '../../helpers/hooks/useWatchWindowSize';
import useWatchVisibilityChange from '../../helpers/hooks/useWatchVisibilityChange';
import useThemeSettings from '../../helpers/hooks/useThemeSettings';
import { IConnectLivekit } from '../../helpers/livekit/types';
import { isUserRecorder } from '../../helpers/utils';
import { startNatsConn } from '../../helpers/nats';
import { InfoToOpenConn, roomConnectionStatus, verifyToken } from './helper';
import { setActiveSidePanel } from '../../store/slices/bottomIconsActivitySlice';

const App = () => {
  const dispatch = useAppDispatch();
  const { t, i18n } = useTranslation();

  const [loading, setLoading] = useState<boolean>(true);
  // it could be recorder or RTMP bot
  const [userTypeClass, setUserTypeClass] = useState('participant');
  const [currentMediaServerConn, setCurrentMediaServerConn] = useState<IConnectLivekit>();

  const [error, setError] = useState<IErrorPageProps | undefined>();
  const [roomConnectionStatus, setRoomConnectionStatus] = useState<roomConnectionStatus>('loading');
  const [openConnInfo, setOpenConnInfo] = useState<InfoToOpenConn | undefined>(undefined);
  const [openConn, setOpenConn] = useState<boolean>(false);
  const [isAppReady, setIsAppReady] = useState<boolean>(false);

  useKeyboardShortcuts(currentMediaServerConn?.room);
  // to handle different customization
  useClientCustomization();
  useWatchVisibilityChange();
  const { deviceClass, orientationClass } = useWatchWindowSize(currentMediaServerConn?.room);
  useThemeSettings();
  const isRecorderFromStore = useAppSelector((state) => !!state.session.currentUser?.isRecorder);
  const isRecorder = (!!openConnInfo && isUserRecorder(openConnInfo.userId)) || isRecorderFromStore;
  const openConnection = useCallback(() => setOpenConn(true), []);
  const handleRoomReady = useCallback(() => setIsAppReady(true), []);

  useEffect(() => {
    // make sure we're using correct body dir
    document.body.dir = i18n.dir();
    document.documentElement.dir = i18n.dir();
    document.documentElement.lang = i18n.language;
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [i18n, i18n.language]);

  useEffect(() => {
    // Guard against external code (e.g., Excalidraw or future deps) changing
    // the document direction or language. Restore our desired values.
    const desiredDir = i18n.dir();
    const desiredLang = i18n.language;

    const observer = new MutationObserver(() => {
      if (document.documentElement.dir !== desiredDir) {
        document.documentElement.dir = desiredDir;
      }
      if (document.documentElement.lang !== desiredLang) {
        document.documentElement.lang = desiredLang;
      }
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['dir', 'lang'],
    });

    return () => observer.disconnect();
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [i18n, i18n.language]);

  useEffect(() => {
    void verifyToken(setLoading, setError, setOpenConnInfo, setRoomConnectionStatus, setOpenConn);
  }, []);

  useEffect(() => {
    if (openConnInfo && openConn) {
      // we'll store the token that we received from the URL
      dispatch(addToken(openConnInfo.accessToken));
      dispatch(addServerVersion(openConnInfo.serverVersion));

      setRoomConnectionStatus('connecting');
      void startNatsConn(
        openConnInfo.natsWsUrls,
        openConnInfo.accessToken,
        openConnInfo.roomId,
        openConnInfo.userId,
        openConnInfo.roomStreamName,
        openConnInfo.natsSubjects,
        setError,
        setRoomConnectionStatus,
        setCurrentMediaServerConn,
      );
    }
  }, [dispatch, openConnInfo, openConn]);

  useEffect(() => {
    switch (roomConnectionStatus) {
      case 'connecting':
      case 'checking':
      case 'receiving-data':
        setLoading(true);
        break;
      case 'error':
        setLoading(false);
        break;
      case 'ready': {
        setLoading(false);
        const session = store.getState().session;
        if (session.currentUser && isUserRecorder(session.currentUser.userId)) {
          dispatch(setActiveSidePanel(null));
        }
        if (session.currentUser?.metadata?.isAdmin) {
          setUserTypeClass('admin');
        }
        break;
      }
    }
  }, [dispatch, roomConnectionStatus]);

  const renderElms = () => {
    if (loading) {
      return (
        <TemplateRoot
          screen="loading"
          screenProps={{ message: t(`app.${roomConnectionStatus}`) }}
          isRecorder={isRecorder}
        />
      );
    }

    if (error) {
      return (
        <TemplateRoot
          screen="error"
          screenProps={{ title: error.title, text: error.text }}
          isRecorder={isRecorder}
        />
      );
    }

    if (roomConnectionStatus === 'insert-e2ee-key') {
      return <TemplateRoot screen="e2ee" isRecorder={isRecorder} />;
    }

    if (!isAppReady) {
      return <LandingRoot isRecorder={isRecorder} />;
    }

    return (
      // Kept below App's connection effects so remounting never re-creates the session.
      <ErrorBoundary autoRemount>
        <PipProvider>
          <TemplateRoot isRecorder={isRecorder} />
          <PublicChatPip />
          <RoomEntryEffects />
          <CoreControllers />
          <CoreDialogHost />
          <AudioNotification />
          <DummyAudio />
          <ReactionsOverlay />
          {roomConnectionStatus === 'room-ready' && <AudioPlayModal />}
          <AudioElements />
        </PipProvider>
      </ErrorBoundary>
    );
  };

  return (
    <AppProvider
      roomConnectionStatus={roomConnectionStatus}
      openConnection={openConnection}
      onRoomReady={handleRoomReady}
    >
      <div
        className={`${orientationClass} ${deviceClass} ${userTypeClass} ${
          isRecorder ? 'isRecorder' : ''
        } h-dvh bg-Gray-50 dark:bg-dark-secondary`}
      >
        {renderElms()}
      </div>
    </AppProvider>
  );
};

export default App;
