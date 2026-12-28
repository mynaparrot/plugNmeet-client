import React, { useEffect, useState } from 'react';
import { Menu, MenuButton } from '@headlessui/react';
import { useTranslation } from 'react-i18next';

import { store, useAppDispatch, useAppSelector } from '../../store';
import {
  updateShowExportHub,
  updateShowLogoutConfirmation,
} from '../../store/slices/roomSettingsSlice';
import HeaderMenus from './menus';
import VolumeControl from './volumeControl';
import DurationView from './durationView';
import DarkThemeSwitcher from './darkThemeSwitcher';
import CountdownTimer from '../countdown-timer';
import AIAgentStatusBar from '../insights-ai/ai-agent/ui/AIAgentStatusBar';
import HeaderLogo from './headerLogo';
import { HeaderMenuIcon } from '../../assets/Icons/HeaderMenuIcon';
import UserNotifications from '../user-notifications';
import ConnectionStatus from './connectionStatus';
import MediaDegradationBanner from './mediaDegradationBanner';
import BackToMainBtn from '../breakout-room/backToMainBtn';
import { APP_LAYOUT_CLASSES } from '../../helpers/dimensions';

const Header = () => {
  const dispatch = useAppDispatch();
  const roomTitle = useAppSelector((state) => state.session.currentRoom.metadata?.roomTitle);
  const isRecorder = store.getState().session.currentUser?.isRecorder;

  const { t } = useTranslation();
  const [title, setTitle] = useState<string>('');

  useEffect(() => {
    if (roomTitle) {
      setTitle(roomTitle);
    }
  }, [roomTitle]);

  return (
    !isRecorder && (
      <>
        <header
          id="main-header"
          aria-label={t('header.aria-label').toString()}
          className={`relative z-99999 px-4 ${APP_LAYOUT_CLASSES.headerHeight} py-1 md:py-0 flex flex-nowrap items-center justify-between bg-white dark:bg-dark-primary transition-transform border-b border-Gray-200 dark:border-Gray-800`}
        >
          <div className="left md:relative z-20 flex flex-1 items-center gap-2 md:gap-2.5 lg:gap-5 justify-start">
            <HeaderLogo />
            <DarkThemeSwitcher />
            {/* Mobile: both pills share the same full-width origin under the header, matching
                #main-area exactly so react-draggable's `bounds` math lines up; px-3 keeps the
                default positions 12px off the edges. */}
            <div className="max-md:absolute max-md:top-full max-md:inset-x-0 max-md:px-3 max-md:mt-1.5 max-md:pointer-events-none md:relative">
              <CountdownTimer />
            </div>
            <div className="max-md:absolute max-md:top-full max-md:inset-x-0 max-md:px-3 max-md:mt-1.5 max-md:pointer-events-none max-md:flex max-md:justify-end md:relative">
              <AIAgentStatusBar />
            </div>
          </div>
          <div className="middle flex-initial min-w-0 flex items-center justify-center z-10 order-2 py-0.5 mx-2 gap-2">
            <h2 className="header-title text-xs sm:text-sm 3xl:text-base font-medium text-Gray-950 dark:text-white leading-tight text-center cursor-text truncate min-w-0">
              {title}
            </h2>
          </div>
          <div className="right flex flex-1 items-center justify-end relative gap-0.5 z-30 order-3">
            <BackToMainBtn />
            <DurationView />
            <UserNotifications />
            <div className="hidden md:block">
              <ConnectionStatus />
            </div>
            <div className="hidden md:block">
              <VolumeControl />
            </div>
            <Menu>
              {({ open }) => (
                <div>
                  <MenuButton
                    className={`relative shrink-0 w-7 md:w-8 h-7 md:h-8 flex items-center justify-center rounded-[10px] cursor-pointer focus-ring ${open ? 'bg-Gray-50 dark:bg-Gray-800' : ''}`}
                    aria-label={t('header.menus.menu').toString()}
                  >
                    <div className="text-gray-700 dark:text-white cursor-pointer">
                      <HeaderMenuIcon />
                    </div>
                  </MenuButton>

                  <HeaderMenus
                    onOpenAlert={() => dispatch(updateShowLogoutConfirmation(true))}
                    onOpenExportHub={() => dispatch(updateShowExportHub(true))}
                  />
                </div>
              )}
            </Menu>
          </div>
        </header>
        <MediaDegradationBanner />
      </>
    )
  );
};

export default React.memo(Header);
