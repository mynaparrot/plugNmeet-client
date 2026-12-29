import React from 'react';
import { useTranslation } from 'react-i18next';

import languages, { resolveAvailableLanguageCode } from '../../../helpers/languages';
import { useAppDispatch, useAppSelector } from '../../../store';
import {
  updateAllowPlayAudioNotification,
  updateFocusActiveSpeakerWebcam,
  updateTheme,
} from '../../../store/slices/roomSettingsSlice';
import SettingsSwitch from '../../../helpers/ui/settingsSwitch';
import Dropdown from '../../../helpers/ui/dropdown';
import {
  DEFAULT_TEMPLATE_ID,
  resolveRoomTemplateId,
  templateRegistry,
} from '../../../templates/registry';
import { switchTemplate } from '../../../templates/sdk';

const ApplicationSettings = () => {
  const { t, i18n } = useTranslation();
  const dispatch = useAppDispatch();

  const theme = useAppSelector((state) => state.roomSettings.theme);
  const focusActiveSpeakerWebcam = useAppSelector(
    (state) => state.roomSettings.focusActiveSpeakerWebcam,
  );
  const allowPlayAudioNotification = useAppSelector(
    (state) => state.roomSettings.allowPlayAudioNotification,
  );
  const userSelectedTemplateId = useAppSelector(
    (state) => state.roomSettings.userSelectedTemplateId,
  );
  const discoveredTemplates = Array.from(templateRegistry.values());
  const templates = [
    ...discoveredTemplates.filter((template) => template.id === DEFAULT_TEMPLATE_ID),
    ...discoveredTemplates.filter((template) => template.id !== DEFAULT_TEMPLATE_ID),
  ];
  const requestedTemplateId = resolveRoomTemplateId(templateRegistry, userSelectedTemplateId);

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
      {templates.length > 1 && (
        <Dropdown
          label={t('header.room-settings.template')}
          id="template"
          value={requestedTemplateId}
          onChange={(e) => void switchTemplate(e as string)}
          options={templates.map((template) => ({
            value: template.id,
            text: template.name,
          }))}
          direction="horizontal"
        />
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
