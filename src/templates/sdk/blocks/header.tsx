import React, { useEffect, useState } from 'react';
import { Menu, MenuButton } from '@headlessui/react';
import { useTranslation } from 'react-i18next';

import { useAppDispatch, useAppSelector } from '../../../store';
import { updateShowExportHub } from '../../../store/slices/roomSettingsSlice';
import { openDialog } from '../actions';
import HeaderLogo from '../../../components/header/headerLogo';
import DurationView from '../../../components/header/durationView';
import ConnectionStatusView from '../../../components/header/connectionStatus';
import CountdownTimerView from '../../../components/countdown-timer';
import DarkThemeSwitcherView from '../../../components/header/darkThemeSwitcher';
import UserNotificationsView from '../../../components/user-notifications';
import VolumeControlView from '../../../components/header/volumeControl';
import AIAgentStatusBar from '../../../components/insights-ai/ai-agent/ui/AIAgentStatusBar';
import BackToMainButtonView from '../../../components/breakout-room/backToMainBtn';
import MediaDegradationBannerView from '../../../components/header/mediaDegradationBanner';
import HeaderMenus from '../../../components/header/menus';
import { HeaderMenuIcon } from '../../../assets/Icons/HeaderMenuIcon';

export const Logo = () => <HeaderLogo />;

export const RoomTitle: React.FC<{ className?: string }> = ({ className }) => {
  const roomTitle = useAppSelector((state) => state.session.currentRoom.metadata?.roomTitle);
  const [title, setTitle] = useState('');

  useEffect(() => {
    if (roomTitle) {
      setTitle(roomTitle);
    }
  }, [roomTitle]);

  return (
    <h2
      className={
        className ??
        'header-title text-xs sm:text-sm 3xl:text-base font-medium text-Gray-950 dark:text-white leading-tight text-center cursor-text truncate min-w-0'
      }
    >
      {title}
    </h2>
  );
};

export const Duration = () => <DurationView />;
export const ConnectionStatus = () => <ConnectionStatusView />;
export const CountdownTimer = () => <CountdownTimerView />;
export const DarkThemeSwitcher = () => <DarkThemeSwitcherView />;
export const UserNotifications = () => <UserNotificationsView />;
export const VolumeControl = () => <VolumeControlView />;
export const AIAgentStatus = () => <AIAgentStatusBar />;
export const BackToMainButton = () => <BackToMainButtonView />;
export const MediaDegradationBanner = () => <MediaDegradationBannerView />;

export const HeaderMenu = ({ extraItems }: { extraItems?: React.ReactNode }) => {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();

  return (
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
            onOpenAlert={() => openDialog('logoutConfirmation')}
            onOpenExportHub={() => dispatch(updateShowExportHub(true))}
            extraItems={extraItems}
          />
        </div>
      )}
    </Menu>
  );
};
