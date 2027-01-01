import React from 'react';
import { useTranslation } from 'react-i18next';

import {
  ActiveSpeakers,
  BreakoutRooms,
  ExternalLink,
  ExternalMediaPlayer,
  InsightsAiChat,
  LayoutWrapper,
  ScreenShare,
  SharedNotepad,
  Transcription,
  Webcams,
  Whiteboard,
  getSharedNotepadPlacement,
  isCentralNotepadVisible,
  useBlockState,
  useMainAreaCustomCSS,
  useMainAreaState,
  useVideoLayout,
} from '../sdk';
import { useAppSelector } from '../sdk/unstable';

interface StageProps {
  expanded: boolean;
  onToggleExpanded: () => void;
  children?: React.ReactNode;
}

const Stage = ({ expanded, onToggleExpanded, children }: StageProps) => {
  const { t } = useTranslation();
  const isRecorder = useAppSelector((state) => !!state.session.currentUser?.isRecorder);
  const chat = useBlockState('chat');
  const polls = useBlockState('polls');
  const pollsControl = useBlockState('pollsControl');
  const participants = useBlockState('participants');

  const {
    isActiveSharedNotePad,
    hasScreenShareSubscribers,
    hasVideoSubscribers,
    isActiveWhiteboard,
    isActiveExternalMediaPlayer,
    isActiveDisplayExternalLink,
  } = useMainAreaState();

  const sharedNotepadPlacement = useAppSelector(getSharedNotepadPlacement);
  const centralNotepadVisible = isCentralNotepadVisible({
    placement: sharedNotepadPlacement,
    isActiveSharedNotePad,
    hasScreenShareSubscribers,
    isActiveWhiteboard,
    isActiveExternalMediaPlayer: !!isActiveExternalMediaPlayer,
    isActiveDisplayExternalLink: !!isActiveDisplayExternalLink,
  });

  const hasSharedContent =
    hasScreenShareSubscribers ||
    isActiveWhiteboard ||
    !!isActiveExternalMediaPlayer ||
    !!isActiveDisplayExternalLink;

  const mainAreaCustomCSS = useMainAreaCustomCSS({
    hasScreenShareSubscribers,
    isActiveWhiteboard,
    isActiveExternalMediaPlayer: !!isActiveExternalMediaPlayer,
    isActiveDisplayExternalLink: !!isActiveDisplayExternalLink,
    isActiveCentralNotepad: centralNotepadVisible,
  });

  const { showVerticalVideoView, showVideoElms, pinCamUserId } = useVideoLayout({
    hasScreenShareSubscribers,
    isActiveWhiteboard,
    isActiveExternalMediaPlayer: !!isActiveExternalMediaPlayer,
    isActiveDisplayExternalLink: !!isActiveDisplayExternalLink,
    isActiveCentralNotepad: centralNotepadVisible,
    hasVideoSubscribers,
  });

  const hasEngagement =
    participants.allowed || chat.allowed || (polls.allowed && pollsControl.allowed);
  const showExpand = !isRecorder && (hasSharedContent || hasVideoSubscribers || hasEngagement);
  const expandLabel = t(expanded ? 'webinar.collapse' : 'webinar.expand').toString();
  const expandToneClasses = expanded
    ? 'border-primary-color bg-primary-color text-white'
    : 'border-Gray-200 bg-white/90 text-Gray-950 hover:bg-Gray-100 dark:border-Gray-800 dark:bg-dark-primary/90 dark:text-white dark:hover:bg-Gray-800';

  return (
    <div
      id="main-area"
      className={`plugNmeet-app-main-area overflow-hidden relative flex flex-1 w-full ${mainAreaCustomCSS}`}
    >
      <div className="wb-body">
        <section className="wb-stage">
          <ActiveSpeakers />
          <LayoutWrapper
            isActiveScreenShare={hasScreenShareSubscribers}
            showVideoElms={showVideoElms}
            showVerticalVideoView={showVerticalVideoView}
            pinCamUserId={pinCamUserId}
          >
            <Webcams mode={showVerticalVideoView ? 'vertical' : 'grid'} />
            <ScreenShare />
            <InsightsAiChat />
            <Whiteboard />
            <Transcription />
            <ExternalMediaPlayer />
            <ExternalLink />
            <SharedNotepad slot="central" />
          </LayoutWrapper>
          {showExpand && (
            <button
              type="button"
              className={`wb-expand focus-ring border ${expandToneClasses}`}
              aria-pressed={expanded}
              aria-label={expandLabel}
              onClick={onToggleExpanded}
            >
              <svg
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="wb-icon"
                aria-hidden="true"
              >
                {expanded ? (
                  <path d="M7 3v4H3M13 17v-4h4M17 7h-4V3M3 13h4v4" />
                ) : (
                  <path d="M3 7V3h4M17 7V3h-4M3 13v4h4M17 13v4h-4" />
                )}
              </svg>
              <span>{expandLabel}</span>
            </button>
          )}
        </section>
        {children}
      </div>
      {!isRecorder && <BreakoutRooms />}
      {!isRecorder && sharedNotepadPlacement !== 'side' && <SharedNotepad slot="panel" />}
    </div>
  );
};

export default Stage;
