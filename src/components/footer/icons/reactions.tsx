import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Popover, PopoverButton, PopoverPanel } from '@headlessui/react';
import {
  AnalyticsEvents,
  AnalyticsEventType,
  DataMsgBodyType,
  NatsMsgClientToServerEvents,
  NatsMsgClientToServerSchema,
} from 'plugnmeet-protocol-js';
import { create } from '@bufbuild/protobuf';
import clsx from 'clsx';

import { store, useAppDispatch, useAppSelector } from '../../../store';
import { getNatsConn } from '../../../helpers/nats';
import { addReaction, REACTION_EMOJIS } from '../../../store/slices/reactionsSlice';
import { ReactionsIconSVG } from '../../../assets/Icons/ReactionsIconSVG';
import { HandsIconSVG } from '../../../assets/Icons/HandsIconSVG';

interface IReactionsIconProps {
  placement?: 'top' | 'bottom';
}

const ReactionsIcon = ({ placement = 'top' }: IReactionsIconProps = {}) => {
  const { t } = useTranslation();
  const conn = getNatsConn();
  const dispatch = useAppDispatch();

  const { allowReactions, allowRaiseHand, showTooltip, currentUser } = useMemo(() => {
    const session = store.getState().session;
    return {
      allowReactions: session.currentRoom.metadata?.roomFeatures?.allowReactions !== false,
      allowRaiseHand: session.currentRoom.metadata?.roomFeatures?.allowRaiseHand !== false,
      showTooltip: session.userDeviceType === 'desktop',
      currentUser: session.currentUser,
    };
  }, []);

  const canReact = useAppSelector(
    (state) => allowReactions && !state.session.currentUser?.metadata?.lockSettings?.lockReactions,
  );
  const isActiveRaisehand = useAppSelector((state) => state.bottomIconsActivity.isActiveRaisehand);

  const sendReaction = useCallback(
    (emoji: string) => {
      const conn = getNatsConn();
      if (!conn) {
        return;
      }
      const msg = {
        id: `${currentUser?.userId}-${Date.now()}`,
        emoji,
        fromUserId: currentUser?.userId ?? '',
        fromName: currentUser?.name ?? '',
        createdAt: Date.now(),
      };

      void conn.sendDataMessage(DataMsgBodyType.REACTION, JSON.stringify(msg));
      dispatch(addReaction(msg));

      conn.sendAnalyticsData(
        AnalyticsEvents.ANALYTICS_EVENT_USER_REACTION,
        AnalyticsEventType.USER,
        undefined,
        undefined,
        '1',
      );
    },
    [dispatch, currentUser],
  );

  const toggleRaiseHand = useCallback(() => {
    const data = create(NatsMsgClientToServerSchema, {});
    if (!isActiveRaisehand) {
      data.event = NatsMsgClientToServerEvents.REQ_RAISE_HAND;
      data.msg = t('footer.notice.has-raised-hand', {
        user: conn.userName,
      }).toString();
    } else {
      data.event = NatsMsgClientToServerEvents.REQ_LOWER_HAND;
    }
    conn.sendMessageToSystemWorker(data);
  }, [isActiveRaisehand, conn, t]);

  if (!canReact && !allowRaiseHand) {
    return null;
  }

  const tooltipText = isActiveRaisehand
    ? t('footer.icons.lower-hand')
    : t('footer.icons.raise-hand');

  // classic raise-hand button: alone at all widths when reactions are
  // unavailable, or shown at md+ next to the reactions popover otherwise
  const raiseHandButton = (extraClasses?: string) => (
    <button
      type="button"
      className={clsx(
        'raise-hand relative footer-icon cursor-pointer w-10 md:w-11 3xl:w-[52px] h-10 md:h-11 3xl:h-[52px] rounded-[15px] 3xl:rounded-[18px] border-[3px] 3xl:border-4 focus-ring',
        extraClasses,
        isActiveRaisehand ? 'border-focus-ring dark:border-Gray-800' : 'border-transparent',
      )}
      onClick={toggleRaiseHand}
      aria-label={tooltipText.toString()}
    >
      <div
        className={clsx(
          'footer-icon-bg h-full w-full flex items-center justify-center rounded-[12px] 3xl:rounded-[15px] border border-Gray-300 dark:border-Gray-700 shadow transition-all duration-300 hover:bg-gray-100 dark:hover:bg-Gray-700 text-Gray-950 dark:text-white',
          {
            'has-tooltip': showTooltip,
            'bg-gray-100 dark:bg-Gray-700': isActiveRaisehand,
            'bg-white dark:bg-Gray-800': !isActiveRaisehand,
          },
        )}
      >
        <span className="tooltip">{tooltipText}</span>
        <HandsIconSVG classes={'h-[18px] 3xl:h-[22px] w-auto'} />
      </div>
    </button>
  );

  if (!canReact) {
    return raiseHandButton();
  }

  const innerDivClasses = clsx(
    'footer-icon-bg h-full w-full flex items-center justify-center rounded-[12px] 3xl:rounded-[15px] border shadow transition-all duration-300 hover:bg-gray-100 dark:hover:bg-Gray-700 text-Gray-950 dark:text-white bg-white dark:bg-Gray-800 border-Gray-300 dark:border-Gray-700',
    {
      'has-tooltip': showTooltip,
      // raised-hand tint only in the mobile combined control; at md+ the
      // standalone raise-hand button is the sole active indicator
      'max-md:bg-gray-100 max-md:dark:bg-Gray-700': isActiveRaisehand,
    },
  );

  return (
    <>
      <Popover className="reactions relative footer-icon">
        {({ open }) => (
          <>
            <PopoverButton
              className={clsx(
                'w-10 md:w-11 3xl:w-[52px] h-10 md:h-11 3xl:h-[52px] rounded-[15px] 3xl:rounded-[18px] border-[3px] 3xl:border-4 cursor-pointer outline-none focus-ring',
                open
                  ? 'border-focus-ring dark:border-Gray-800'
                  : isActiveRaisehand
                    ? 'border-transparent max-md:border-focus-ring max-md:dark:border-Gray-800'
                    : 'border-transparent',
              )}
              aria-label={t('footer.icons.reactions').toString()}
            >
              <div
                className={clsx(innerDivClasses, {
                  'bg-gray-100 dark:bg-Gray-700': open,
                })}
              >
                <span className="tooltip">{t('footer.icons.reactions')}</span>
                <ReactionsIconSVG classes={'h-[18px] 3xl:h-[22px] w-auto'} />
              </div>
            </PopoverButton>

            <PopoverPanel
              transition
              className={
                placement === 'bottom'
                  ? 'absolute top-full start-1/2 ltr:-translate-x-1/2 rtl:translate-x-1/2 mt-3 z-50 transition ease-out data-[closed]:scale-95 data-[closed]:opacity-0 data-[enter]:duration-200 data-[leave]:duration-150'
                  : 'absolute bottom-full start-1/2 ltr:-translate-x-1/2 rtl:translate-x-1/2 mb-3 z-50 transition ease-out data-[closed]:scale-95 data-[closed]:opacity-0 data-[enter]:duration-200 data-[leave]:duration-150'
              }
            >
              <div className="flex flex-col gap-2 p-2 rounded-2xl bg-white dark:bg-dark-primary border border-Gray-100 dark:border-Gray-700 shadow-lg">
                {canReact && (
                  <div className="flex items-center gap-1">
                    {REACTION_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        aria-label={emoji}
                        className="w-9 h-9 3xl:w-10 3xl:h-10 flex items-center justify-center text-xl 3xl:text-2xl rounded-full hover:bg-Gray-50 dark:hover:bg-dark-secondary2 transition-transform duration-150 hover:scale-125 cursor-pointer focus-ring"
                        onClick={() => sendReaction(emoji)}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}

                {allowRaiseHand && (
                  <button
                    type="button"
                    onClick={toggleRaiseHand}
                    className={clsx(
                      'w-full flex items-center justify-center gap-2 h-9 3xl:h-10 px-3 rounded-xl border text-sm font-medium whitespace-nowrap cursor-pointer transition-colors duration-150 focus-ring md:hidden',
                      isActiveRaisehand
                        ? 'bg-Blue2-50 dark:bg-dark-secondary2 border-Blue2-500 text-Blue2-700 dark:text-dark-text'
                        : 'bg-white dark:bg-dark-primary border-Gray-200 dark:border-dark-secondary2 text-Gray-950 dark:text-dark-text hover:bg-Gray-50 dark:hover:bg-dark-secondary2',
                    )}
                  >
                    <span aria-hidden>✋</span>
                    {isActiveRaisehand
                      ? t('footer.icons.lower-hand')
                      : t('footer.icons.raise-hand')}
                  </button>
                )}
              </div>
            </PopoverPanel>
          </>
        )}
      </Popover>

      {allowRaiseHand && raiseHandButton('hidden md:block')}
    </>
  );
};

export default ReactionsIcon;
