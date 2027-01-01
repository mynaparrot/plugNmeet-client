import React, { useMemo, useState } from 'react';
import { MenuItem, MenuItems } from '@headlessui/react';
import { useTranslation } from 'react-i18next';

import { useAppDispatch, useAppSelector } from '../../store';
import {
  updateShowKeyboardShortcutsModal,
  updateShowRoomSettingsModal,
} from '../../store/slices/roomSettingsSlice';
import { getConnectionQualityColor } from '../../helpers/utils';
import { canLeaveBreakoutRoom, getEndActionUi } from '../breakout-room/utils/breakoutRoom';
import MenuItemHelper from '../../helpers/ui/menuItemHelper';
import { ConnectionStatusPanel } from './connectionStatus';
import { NetworkIconSVG } from '../../assets/Icons/NetworkIconSVG';
import { SettingsIconSVG } from '../../assets/Icons/SettingsIconSVG';
import { KeyboardIconSVG } from '../../assets/Icons/KeyboardIconSVG';
import { DownloadSolidIconSVG } from '../../assets/Icons/DownloadSolidIconSVG';
import { LogoutIconSVG } from '../../assets/Icons/LogoutIconSVG';

interface IHeaderMenusProps {
  onOpenAlert(task: string): void;
  onOpenExportHub(): void;
  extraItems?: React.ReactNode;
  /** Hide the in-menu leave/end item when a template shows the action directly. */
  hideLeaveItem?: boolean;
}

const HeaderMenus = ({
  onOpenAlert,
  onOpenExportHub,
  extraItems,
  hideLeaveItem = false,
}: IHeaderMenusProps) => {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();

  const metadata = useAppSelector((state) => state.session.currentRoom.metadata);
  const isBreakoutRoom = !!metadata?.isBreakoutRoom;
  const isAdmin = useAppSelector((state) => !!state.session.currentUser?.metadata?.isAdmin);
  // a learner of a 1-on-1 AI session room has no way back, so they need a way out
  const canLeaveBreakout = canLeaveBreakoutRoom(metadata, isAdmin);
  const endAction = getEndActionUi(metadata, isAdmin);
  const [showConnectionStats, setShowConnectionStats] = useState(false);
  const overallQuality = useAppSelector((state) => state.session.overallConnectionQuality);
  const overallColor = useMemo(() => {
    if (!overallQuality) return '#9ca3af';
    return getConnectionQualityColor(overallQuality);
  }, [overallQuality]);

  return (
    <MenuItems
      unmount={false}
      anchor="bottom end"
      transition
      className="HeaderSettingMenu z-50 bg-white dark:bg-dark-primary w-[244px] min-w-max shadow-dropdown-menu rounded-[15px] overflow-hidden border border-Gray-100 dark:border-Gray-700 p-2 ring-0 focus:outline-hidden focus-ring [--anchor-gap:8px] transition ease-out data-[closed]:scale-95 data-[closed]:opacity-0 data-[enter]:duration-200 data-[leave]:duration-150"
    >
      {/* Mobile-only: connection status row that expands the stats panel inline */}
      <MenuItem disabled={true}>
        <div className="md:hidden">
          <button
            type="button"
            aria-expanded={showConnectionStats}
            className="h-9 w-full cursor-pointer flex items-center hover:bg-Gray-50 dark:hover:bg-dark-secondary2 text-sm gap-2 leading-none font-medium text-Gray-950 dark:text-white px-2 md:px-3 rounded-lg transition-all duration-300 relative"
            onClick={() => setShowConnectionStats(!showConnectionStats)}
          >
            <span
              style={{ color: overallColor }}
              className="inline-flex me-2 text-primary-color dark:text-Blue2-500 transition ease-in"
            >
              <NetworkIconSVG classes="h-4 w-auto" />
            </span>
            <span className="flex-1 text-left">
              {overallQuality
                ? t(`header.connection-status.qualities.${overallQuality}`)
                : t('header.connection-status.title')}
            </span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
              className={`h-3 w-3 text-Gray-500 transition-transform duration-300 ${
                showConnectionStats ? 'rotate-180' : ''
              }`}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {showConnectionStats && (
            <>
              <div className="px-2 py-2">
                <ConnectionStatusPanel />
              </div>
              <div className="border-t border-Gray-100 dark:border-Gray-700 my-1" />
            </>
          )}
        </div>
      </MenuItem>
      <MenuItemHelper
        onClick={() => dispatch(updateShowRoomSettingsModal(true))}
        icon={<SettingsIconSVG classes="h-3.5 w-auto text-primary-color dark:text-Blue2-500" />}
        text={t('header.menus.settings')}
      />

      <MenuItemHelper
        onClick={() => dispatch(updateShowKeyboardShortcutsModal(true))}
        icon={<KeyboardIconSVG classes="h-[10px] w-auto text-primary-color dark:text-Blue2-500" />}
        text={t('header.menus.keyboard-shortcuts')}
      />

      {isAdmin && (
        <MenuItemHelper
          onClick={() => onOpenExportHub()}
          icon={
            <DownloadSolidIconSVG classes="h-3 w-auto text-primary-color dark:text-Blue2-500" />
          }
          text={t('header.menus.export')}
          customClass="whitespace-nowrap"
        />
      )}

      {extraItems}

      {!hideLeaveItem && (!isBreakoutRoom || canLeaveBreakout) && (
        <MenuItemHelper
          onClick={() => onOpenAlert('logout')}
          icon={<LogoutIconSVG classes="h-3.5 w-auto text-primary-color dark:text-Blue2-500" />}
          text={t(endAction.menuLabelKey)}
        />
      )}
    </MenuItems>
  );
};

export default HeaderMenus;
