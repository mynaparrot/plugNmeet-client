import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';

import { store, useAppDispatch, useAppSelector } from '../../store';
import { toggleStartup } from '../../store/slices/sessionSlice';
import { getConfigValue } from '../../helpers/utils';
import { getNatsConn } from '../../helpers/nats';
import {
  consumeSkipLandingOnce,
  hasSkipLandingOnce,
} from '../../engine/controllers/landing/skipLandingOnce';
import { isAIAgentSessionRoom, isAutoPerUserAISessionRoom } from '../../helpers/aiAgentSession';
import type { roomConnectionStatus } from './helper';

export interface SkipLandingInput {
  isRecorder?: boolean;
  waitingRoomActive?: boolean;
  waitForApproval?: boolean;
  disableLandingPage?: boolean;
  skipLandingOnce?: boolean;
  aiAgentSessionRoom?: boolean;
  autoPerUserAISessionRoom?: boolean;
}

export const shouldSkipLanding = ({
  isRecorder,
  waitingRoomActive,
  waitForApproval,
  disableLandingPage,
  skipLandingOnce,
  aiAgentSessionRoom,
  autoPerUserAISessionRoom,
}: SkipLandingInput): boolean => {
  if (isRecorder) {
    return false;
  }
  if (waitingRoomActive || waitForApproval) {
    return false;
  }
  return !!(
    disableLandingPage ||
    skipLandingOnce ||
    aiAgentSessionRoom ||
    autoPerUserAISessionRoom
  );
};

export type JoinPhase = 'idle' | 'connecting' | 'waiting' | 'finalizing';

export interface AppContextValue {
  skipLanding?: boolean;
  joinRequested: boolean;
  phase: JoinPhase;
  requestJoin: () => void;
  openConnection: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const useAppContext = (): AppContextValue => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppContext must be used within AppProvider');
  }
  return context;
};

interface AppProviderProps {
  children?: ReactNode;
  roomConnectionStatus: roomConnectionStatus;
  openConnection: () => void;
  onRoomReady: () => void;
}

export const AppProvider = ({
  children,
  roomConnectionStatus,
  openConnection,
  onRoomReady,
}: AppProviderProps) => {
  const dispatch = useAppDispatch();
  const waitForApproval = !!useAppSelector(
    (state) => state.session.currentUser?.metadata?.waitForApproval,
  );
  const isAutoPerUserRoom = useAppSelector((state) =>
    isAutoPerUserAISessionRoom(state.session.currentRoom.metadata),
  );
  const autoWaiting = waitForApproval && isAutoPerUserRoom;

  const [joinRequested, setJoinRequested] = useState(false);
  const [phase, setPhase] = useState<JoinPhase>('idle');

  // Decide once initial session data is ready; recorder and waiting-room users are never skipped.
  const skipLandingRef = useRef<boolean | undefined>(undefined);
  if (skipLandingRef.current === undefined && roomConnectionStatus === 'ready') {
    const session = store.getState().session;
    if (session.currentUser && session.currentRoom?.roomId) {
      skipLandingRef.current = shouldSkipLanding({
        isRecorder: !!session.currentUser.isRecorder,
        waitingRoomActive:
          !!session.currentRoom.metadata?.roomFeatures?.waitingRoomFeatures?.isActive,
        waitForApproval: !!session.currentUser.metadata?.waitForApproval,
        disableLandingPage: getConfigValue<boolean>(
          'disableLandingPage',
          false,
          'DISABLE_LANDING_PAGE',
        ),
        skipLandingOnce: hasSkipLandingOnce(),
        aiAgentSessionRoom: isAIAgentSessionRoom(session.currentRoom.metadata),
        autoPerUserAISessionRoom: isAutoPerUserAISessionRoom(session.currentRoom.metadata),
      });
    }
  }
  const skipLanding = skipLandingRef.current;

  const consumedSkipOnceRef = useRef(false);
  useEffect(() => {
    if (skipLanding !== undefined && !consumedSkipOnceRef.current) {
      consumedSkipOnceRef.current = true;
      consumeSkipLandingOnce();
    }
  }, [skipLanding]);

  useEffect(() => {
    if (roomConnectionStatus === 'media-server-conn-established') {
      setPhase('finalizing');
    }
  }, [roomConnectionStatus]);

  useEffect(() => {
    if (roomConnectionStatus === 'room-ready') {
      dispatch(toggleStartup(false));
      setPhase('idle');
      onRoomReady();
    }
  }, [dispatch, onRoomReady, roomConnectionStatus]);

  useEffect(() => {
    if (!skipLanding || joinRequested || waitForApproval) {
      return;
    }
    setPhase('connecting');
    setJoinRequested(true);
  }, [joinRequested, skipLanding, waitForApproval]);

  const effectiveJoinRequested = joinRequested || autoWaiting;
  const effectivePhase = phase === 'idle' && autoWaiting ? 'waiting' : phase;

  useEffect(() => {
    if (autoWaiting) {
      setPhase('waiting');
      setJoinRequested(true);
      return;
    }
    if (waitForApproval) {
      if (effectiveJoinRequested) {
        setPhase('waiting');
      }
      return;
    }
    if (!effectiveJoinRequested) {
      return;
    }
    const conn = getNatsConn();
    if (conn) {
      setPhase('connecting');
      void conn.requestMediaServerData();
    }
  }, [autoWaiting, effectiveJoinRequested, waitForApproval]);

  const requestJoin = useCallback(() => setJoinRequested(true), []);
  const value = useMemo<AppContextValue>(
    () => ({
      skipLanding,
      joinRequested: effectiveJoinRequested,
      phase: effectivePhase,
      requestJoin,
      openConnection,
    }),
    [skipLanding, effectiveJoinRequested, effectivePhase, requestJoin, openConnection],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};
