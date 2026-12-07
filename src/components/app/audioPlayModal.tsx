import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useAppDispatch, useAppSelector } from '../../store';
import { updateCanPlaybackAudio } from '../../store/slices/sessionSlice';
import { getMediaServerConnRoom } from '../../helpers/livekit/utils';

// Grace period before the overlay may paint
const OVERLAY_RENDER_DELAY_MS = 600;

/**
 * Browsers block audio autoplay until the user interacts with the page, so we
 * ask for a single click and then resume playback of the room audio.
 */
const AudioPlayModal = () => {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const [isBusy, setIsBusy] = useState(false);
  const [isRenderGateOpen, setIsRenderGateOpen] = useState(false);
  const canPlaybackAudio = useAppSelector((state) => state.session.canPlaybackAudio);
  const isRecorder = useAppSelector((state) => !!state.session.currentUser?.isRecorder);
  const showMicrophoneModal = useAppSelector(
    (state) => state.bottomIconsActivity.showMicrophoneModal,
  );

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setIsRenderGateOpen(true);
    }, OVERLAY_RENDER_DELAY_MS);

    return () => window.clearTimeout(timeoutId);
  }, []);

  const enableAudio = useCallback(async () => {
    const room = getMediaServerConnRoom();
    if (!room) {
      return;
    }
    setIsBusy(true);
    try {
      await room.startAudio();
      dispatch(updateCanPlaybackAudio(room.canPlaybackAudio));
    } catch (e) {
      console.error('Failed to start audio playback:', e);
      dispatch(updateCanPlaybackAudio(room.canPlaybackAudio));
    } finally {
      setIsBusy(false);
    }
  }, [dispatch]);

  // The recorder always goes through the landing page, so a real user gesture
  // already happened as well as have "autoplay-policy=no-user-gesture-required";
  // a false "blocked" report must never cover the recording.
  // The microphone picker already asks for the click that unlocks audio, so the
  // fallback overlay stays hidden while it is open instead of stacking on it.
  // The render gate keeps the overlay unrendered during the initial grace period.
  if (!isRenderGateOpen || canPlaybackAudio || isRecorder || showMicrophoneModal) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="audio-playback-title"
      className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-Gray-950/70 dark:bg-Gray-950/80"
    >
      <div className="w-full max-w-md rounded-2xl border border-Gray-300 dark:border-Gray-800 bg-Gray-50 dark:bg-dark-primary shadow-virtualPOP px-6 py-6 text-center">
        <h3
          id="audio-playback-title"
          className="text-base md:text-lg font-semibold text-Gray-950 dark:text-white pb-2"
        >
          {t('notifications.audio-playback-title', 'Enable audio')}
        </h3>
        <p className="text-sm 3xl:text-base text-Gray-800 dark:text-white/90 pb-5">
          {t(
            'notifications.audio-playback-desc',
            'Your browser blocked audio playback. Click the button below to hear the meeting.',
          )}
        </p>
        <button
          type="button"
          className="primary-button h-10 w-full cursor-pointer text-sm 3xl:text-base font-semibold bg-Blue hover:bg-white border border-Blue2-600 rounded-[15px] text-white hover:text-Gray-950 transition-all duration-300 shadow-button-shadow disabled:bg-Gray-200 disabled:border-Gray-300 disabled:text-Gray-400 disabled:cursor-not-allowed"
          onClick={() => void enableAudio()}
          disabled={isBusy}
        >
          {t('notifications.audio-playback-btn', 'Enable audio')}
        </button>
      </div>
    </div>
  );
};

export default React.memo(AudioPlayModal);
