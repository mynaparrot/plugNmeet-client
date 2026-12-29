import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import languages, { resolveAvailableLanguageCode } from '../../../helpers/languages';
import { store, useAppDispatch, useAppSelector } from '../../../store';
import {
  updateAllowPlayAudioNotification,
  updateFocusActiveSpeakerWebcam,
  updateTheme,
} from '../../../store/slices/roomSettingsSlice';
import SettingsSwitch from '../../../helpers/ui/settingsSwitch';
import Dropdown from '../../../helpers/ui/dropdown';
import { ChatSyncIconSVG } from '../../../assets/Icons/ChatSyncIconSVG';
import { getTemplates, resolveRoomTemplateId, templateRegistry } from '../../../templates/registry';
import { switchTemplate, updateRoomTemplate } from '../../../templates/sdk';

const ApplicationSettings = () => {
  const { t, i18n } = useTranslation();
  const dispatch = useAppDispatch();

  const { isAdmin, isRecorder } = useMemo(() => {
    const currentUser = store.getState().session.currentUser;
    return {
      isAdmin: !!currentUser?.metadata?.isAdmin,
      isRecorder: !!currentUser?.isRecorder,
    };
  }, []);

  const theme = useAppSelector((state) => state.roomSettings.theme);
  const focusActiveSpeakerWebcam = useAppSelector(
    (state) => state.roomSettings.focusActiveSpeakerWebcam,
  );
  const allowPlayAudioNotification = useAppSelector(
    (state) => state.roomSettings.allowPlayAudioNotification,
  );
  const selectedTemplateId = useAppSelector((state) => state.roomSettings.selectedTemplateId);
  const templateFeatures = useAppSelector(
    (state) => state.session.currentRoom?.metadata?.roomFeatures?.templateFeatures,
  );

  const [isSyncing, setIsSyncing] = useState(false);
  const templates = getTemplates();

  const requestedTemplateId = resolveRoomTemplateId(templateRegistry, {
    selectedTemplateId,
    isRecorder,
  });

  const showTemplateSelector =
    templates.length > 1 &&
    !templateFeatures?.disableRuntimeChange &&
    (isAdmin || !templateFeatures?.lockForUsers);
  const showTemplateSync =
    templates.length > 1 && isAdmin && !!templateFeatures && !templateFeatures.disableRuntimeChange;

  const syncTemplate = async () => {
    if (isSyncing) {
      return;
    }
    setIsSyncing(true);
    try {
      const res = await updateRoomTemplate(requestedTemplateId);
      if (res) {
        toast(res.status ? t('header.room-settings.template-applied') : t(res.msg), {
          type: res.status ? 'success' : 'error',
        });
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const toggleTheme = () => {
    dispatch(updateTheme(theme === 'light' ? 'dark' : 'light'));
  };

  const toggleAudioNotification = () => {
    dispatch(updateAllowPlayAudioNotification(!allowPlayAudioNotification));
  };

  return (
    <div className="s">
      <Dropdown
        label={t('header.room-settings.language')}
        id="language"
        value={resolveAvailableLanguageCode(i18n.languages[0] ?? i18n.language)}
        onChange={(e) => i18n.changeLanguage(e as string)}
        options={languages.map((l) => {
          return {
            value: l.code,
            text: l.text,
          };
        })}
        direction="horizontal"
      />
      {showTemplateSelector && (
        <div>
          <div className="flex flex-wrap items-center justify-between">
            <label
              htmlFor="template"
              className="pb-2 sm:pb-0 sm:pe-4 flex-1 text-sm text-Gray-950 text-start dark:text-white"
            >
              {t('header.room-settings.template')}
            </label>
            <div className="flex w-full max-w-full sm:max-w-[300px] items-center gap-2">
              <div className="flex-1 min-w-0">
                <Dropdown
                  id="template"
                  value={requestedTemplateId}
                  onChange={(e) => void switchTemplate(e as string)}
                  options={templates.map((template) => ({
                    value: template.id,
                    text: template.name,
                  }))}
                  direction="horizontal"
                />
              </div>
              {showTemplateSync && (
                <button
                  type="button"
                  title={t('header.room-settings.template-sync')}
                  aria-label={t('header.room-settings.template-sync')}
                  onClick={() => void syncTemplate()}
                  disabled={isSyncing}
                  className="w-10 h-10 shrink-0 mb-2 flex items-center justify-center cursor-pointer rounded-[8px] border border-Gray-300 dark:border-Gray-800 bg-white dark:bg-transparent shadow-input text-Gray-950 dark:text-white outline-hidden focus-ring focus:border-Blue focus:shadow-input-focus hover:border-Blue hover:bg-Blue2-50 dark:hover:bg-dark-secondary2 hover:text-Blue2-500 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChatSyncIconSVG spinning={isSyncing} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      <SettingsSwitch
        label={t('header.room-settings.enable-dark-theme')}
        enabled={theme === 'dark'}
        onChange={toggleTheme}
        customCss="my-4"
      />
      <SettingsSwitch
        label={t('header.room-settings.focus-active-speaker-webcam')}
        enabled={!!focusActiveSpeakerWebcam}
        customCss="my-4"
        onChange={() => dispatch(updateFocusActiveSpeakerWebcam(!focusActiveSpeakerWebcam))}
      />
      <SettingsSwitch
        label={t('header.room-settings.allow-audio-notification')}
        enabled={allowPlayAudioNotification}
        onChange={toggleAudioNotification}
        customCss="my-4"
      />
    </div>
  );
};

export default ApplicationSettings;
