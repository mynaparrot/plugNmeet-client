import React, { useEffect, useId, useRef } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';

import {
  Chat,
  Participants,
  Polls,
  SharedNotepad,
  closePanel,
  getSharedNotepadPlacement,
  openPanel,
  useBlockState,
} from '../sdk';
import { useAppSelector } from '../sdk/unstable';

type TabId = 'chat' | 'polls' | 'participants' | 'notepad';

// Matches the stylesheet breakpoint where the panel stacks under the stage.
const STACKED_LAYOUT_BREAKPOINT_PX = 768;

const TAB_ORDER: TabId[] = ['chat', 'polls', 'participants', 'notepad'];
const TAB_LABEL_KEYS: Record<TabId, string> = {
  chat: 'webinar.chat',
  polls: 'left-panel.polls-tab',
  participants: 'left-panel.participants-tab',
  notepad: 'footer.modal.shared-notepad',
};

const EngagementPanel = () => {
  const { t } = useTranslation();
  const baseId = useId();
  const isRecorder = useAppSelector((state) => !!state.session?.currentUser?.isRecorder);
  const activeSidePanel = useAppSelector(
    (state) => state.bottomIconsActivity?.activeSidePanel ?? null,
  );
  const isActiveScreenshare = useAppSelector(
    (state) => !!state.bottomIconsActivity?.isActiveScreenshare,
  );
  const chat = useBlockState('chat');
  const polls = useBlockState('polls');
  const pollsControl = useBlockState('pollsControl');
  const participants = useBlockState('participants');
  const sharedNotepad = useBlockState('sharedNotepad');
  const sharedNotepadPlacement = useAppSelector(getSharedNotepadPlacement);
  const chatAllowed = !isRecorder && chat.allowed;
  const pollsAllowed = !isRecorder && polls.allowed && pollsControl.allowed;
  const participantsAllowed = !isRecorder && participants.allowed;
  const notepadAllowed =
    !isRecorder &&
    sharedNotepadPlacement === 'side' &&
    sharedNotepad.allowed &&
    sharedNotepad.active;

  const isTabAllowed = (tab: TabId) => {
    if (tab === 'chat') {
      return chatAllowed;
    }
    if (tab === 'polls') {
      return pollsAllowed;
    }
    if (tab === 'notepad') {
      return notepadAllowed;
    }
    return participantsAllowed;
  };

  const availableTabs = TAB_ORDER.filter(isTabAllowed);

  const activeTab: TabId | null =
    activeSidePanel === 'CHAT' && chatAllowed
      ? 'chat'
      : activeSidePanel === 'POLLS' && pollsAllowed
        ? 'polls'
        : activeSidePanel === 'PARTICIPANTS' && participantsAllowed
          ? 'participants'
          : activeSidePanel === 'SHARED_NOTEPAD' && notepadAllowed
            ? 'notepad'
            : null;

  // The global slice clears activeSidePanel when local screen sharing starts so
  // the default overlay layout can reclaim the stage. This template keeps the
  // panel inline, so restore whatever tab was open before sharing began.
  const previousActiveTabRef = useRef<TabId | null>(activeTab);
  const previousScreenshareRef = useRef(isActiveScreenshare);

  useEffect(() => {
    const screenshareStarted = isActiveScreenshare && !previousScreenshareRef.current;
    const previousTab = previousActiveTabRef.current;
    previousScreenshareRef.current = isActiveScreenshare;
    previousActiveTabRef.current = activeTab;

    if (
      screenshareStarted &&
      activeTab === null &&
      previousTab &&
      availableTabs.includes(previousTab)
    ) {
      openPanel(previousTab);
    }
  }, [activeTab, availableTabs, isActiveScreenshare]);

  useEffect(() => {
    if (isRecorder) {
      return;
    }
    const requested: TabId | null =
      activeSidePanel === 'CHAT'
        ? 'chat'
        : activeSidePanel === 'POLLS'
          ? 'polls'
          : activeSidePanel === 'PARTICIPANTS'
            ? 'participants'
            : activeSidePanel === 'SHARED_NOTEPAD' && notepadAllowed
              ? 'notepad'
              : null;
    if (!requested) {
      return;
    }
    const requestedAllowed =
      requested === 'chat'
        ? chatAllowed
        : requested === 'polls'
          ? pollsAllowed
          : requested === 'notepad'
            ? notepadAllowed
            : participantsAllowed;
    if (requestedAllowed) {
      return;
    }
    const fallback = TAB_ORDER.find((tab) =>
      tab === 'chat'
        ? chatAllowed
        : tab === 'polls'
          ? pollsAllowed
          : tab === 'notepad'
            ? notepadAllowed
            : participantsAllowed,
    );
    if (fallback) {
      openPanel(fallback);
    } else {
      closePanel();
    }
  }, [activeSidePanel, chatAllowed, isRecorder, notepadAllowed, participantsAllowed, pollsAllowed]);

  if (availableTabs.length === 0) {
    return null;
  }

  const tabId = (tab: TabId) => `${baseId}-${tab}-tab`;
  const panelId = `${baseId}-panel`;

  const selectTab = (tab: TabId) => {
    if (tab === activeTab) {
      // The stacked layout collapses so the stage regains height; the desktop
      // side column would only be left empty, so it stays open.
      if (window.innerWidth < STACKED_LAYOUT_BREAKPOINT_PX) {
        closePanel();
      }
      return;
    }
    openPanel(tab);
  };

  const onTabKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, tab: TabId) => {
    if (availableTabs.length < 2 || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) {
      return;
    }
    event.preventDefault();
    const isRtl = typeof document !== 'undefined' && document.documentElement.dir === 'rtl';
    const direction = event.key === 'ArrowRight' ? 1 : -1;
    const delta = isRtl ? -direction : direction;
    const index = availableTabs.indexOf(tab);
    const next = availableTabs[(index + delta + availableTabs.length) % availableTabs.length];
    document.getElementById(tabId(next))?.focus();
    selectTab(next);
  };

  const engagementLabel = t('webinar.engagement').toString();

  return (
    <aside
      className={`wb-engage side-panel-bg-color bg-Gray-25 dark:bg-dark-primary${
        activeTab ? ' wb-engage-open' : ''
      }`}
      aria-label={engagementLabel}
    >
      <div className="wb-engage-tabs" role="tablist" aria-label={engagementLabel}>
        {availableTabs.map((tab) => (
          <button
            key={tab}
            id={tabId(tab)}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            aria-controls={panelId}
            className={`wb-engage-tab focus-ring ${
              activeTab === tab
                ? 'is-active text-Gray-950 dark:text-white'
                : 'text-Gray-600 dark:text-Gray-500'
            }`}
            onClick={() => selectTab(tab)}
            onKeyDown={(event) => onTabKeyDown(event, tab)}
          >
            {t(TAB_LABEL_KEYS[tab])}
            {activeTab === tab && (
              <span className="wb-engage-tab-indicator bg-primary-color" aria-hidden="true" />
            )}
          </button>
        ))}
      </div>
      <div
        id={panelId}
        className="wb-engage-body"
        role="tabpanel"
        aria-labelledby={activeTab ? tabId(activeTab) : undefined}
      >
        {chatAllowed && <Chat />}
        {pollsAllowed && <Polls />}
        {participantsAllowed && <Participants />}
        {notepadAllowed && <SharedNotepad slot="panel" />}
      </div>
    </aside>
  );
};

export default React.memo(EngagementPanel);
