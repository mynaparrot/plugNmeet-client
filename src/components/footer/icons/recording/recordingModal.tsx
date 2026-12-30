import React, { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { create } from '@bufbuild/protobuf';
import {
  CloudRecordingVariants,
  RecorderBotOptions,
  RecorderBotOptionsSchema,
} from 'plugnmeet-protocol-js';

import { RecordingType, SelectedRecordingType } from './IRecording';
import { store, useAppSelector } from '../../../../store';
import Modal from '../../../../helpers/ui/modal';
import ActionButton from '../../../../helpers/ui/actionButton';
import Dropdown from '../../../../helpers/ui/dropdown';
import RadioOptions, { IRadioOption } from '../../../../helpers/ui/radioOptions';
import SettingsSwitch from '../../../../helpers/ui/settingsSwitch';
import FormattedInputField from '../../../../helpers/ui/formattedInputField';
import {
  DEFAULT_TEMPLATE_ID,
  getTemplates,
  templateRegistry,
} from '../../../../templates/registry';

interface IRecordingModalProps {
  showModal: boolean;
  onCloseModal(selected: SelectedRecordingType, botOptions?: RecorderBotOptions): void;
}

const RecordingModal = ({ showModal, onCloseModal }: IRecordingModalProps) => {
  const { t } = useTranslation();

  const recordingFeatures = useAppSelector(
    (state) => state.session.currentRoom.metadata?.roomFeatures?.recordingFeatures,
  );

  const [recordingType, setRecordingType] = useState<SelectedRecordingType | undefined>(undefined);
  const [enableAutoCloseChatPanel, setEnableAutoCloseChatPanel] = useState<boolean>(
    !!recordingFeatures?.recorderBotOptions?.enableAutoCloseChatPanel,
  );
  const [durationAfterLastMessage, setDurationAfterLastMessage] = useState<number>(
    recordingFeatures?.recorderBotOptions?.durationAfterLastMessage ?? 300,
  );
  const [templateId, setTemplateId] = useState<string>(() => {
    const configured = recordingFeatures?.recorderBotOptions?.templateId;
    return configured && templateRegistry.has(configured) ? configured : DEFAULT_TEMPLATE_ID;
  });
  const templates = getTemplates();

  const isCloud = store.getState().session.isCloud;
  const e2eeFeatures =
    store.getState().session.currentRoom?.metadata?.roomFeatures?.endToEndEncryptionFeatures;

  const startRecording = useCallback(
    (e: React.SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (recordingType) {
        const botOptions: RecorderBotOptions = create(RecorderBotOptionsSchema, {
          enableAutoCloseChatPanel,
          durationAfterLastMessage,
          templateId,
        });
        onCloseModal(recordingType, botOptions);
      }
    },
    [recordingType, onCloseModal, enableAutoCloseChatPanel, durationAfterLastMessage, templateId],
  );

  const closeModal = () => {
    onCloseModal({
      type: RecordingType.RECORDING_TYPE_NONE,
    });
  };

  const radioOptions = useMemo(() => {
    const options: IRadioOption[] = [];
    if (recordingFeatures?.isAllowCloud) {
      const cloudSection = t('footer.icons.cloud-recording-group');
      options.push({
        id: 'full-screen',
        value: CloudRecordingVariants.FULL_SCREEN_CLOUD_RECORDING,
        label: t('footer.icons.cloud-recording'),
        sectionLabel: cloudSection,
        disabled: !!e2eeFeatures?.enabledSelfInsertEncryptionKey,
        description: e2eeFeatures?.enabledSelfInsertEncryptionKey
          ? t('notifications.cloud-recording-not-supported-self-key')
          : undefined,
        helpText: !e2eeFeatures?.enabledSelfInsertEncryptionKey
          ? t('footer.icons.cloud-recording-des')
          : undefined,
      });
      if (isCloud) {
        options.push({
          id: 'media-only',
          value: CloudRecordingVariants.MEDIA_ONLY_CLOUD_RECORDING,
          label: t('footer.icons.cloud-media-only-recording'),
          sectionLabel: cloudSection,
          disabled: !!e2eeFeatures?.isEnabled,
          description: e2eeFeatures?.isEnabled
            ? t('notifications.media-only-recording-not-support-e2ee')
            : undefined,
          helpText: !e2eeFeatures?.isEnabled
            ? t('footer.icons.cloud-media-only-recording-des')
            : undefined,
        });
      }
    }
    if (recordingFeatures?.isAllowLocal) {
      options.push({
        id: 'local',
        value: RecordingType.RECORDING_TYPE_LOCAL,
        label: t('footer.icons.local-recording'),
        sectionLabel: t('footer.icons.local-recording-group'),
        helpText: t('footer.icons.local-recording-des'),
      });
    }
    return options;
  }, [recordingFeatures, isCloud, e2eeFeatures, t]);

  const handleRadioChange = (value: any) => {
    if (value === RecordingType.RECORDING_TYPE_LOCAL) {
      setRecordingType({ type: RecordingType.RECORDING_TYPE_LOCAL });
    } else {
      setRecordingType({
        type: RecordingType.RECORDING_TYPE_CLOUD,
        variant: value,
      });
    }
  };

  const getCheckedValue = () => {
    if (recordingType?.type === RecordingType.RECORDING_TYPE_LOCAL) {
      return RecordingType.RECORDING_TYPE_LOCAL;
    }
    return recordingType?.variant;
  };

  return (
    <Modal
      show={showModal}
      onClose={closeModal}
      title={t('footer.icons.how-to-record')}
      renderButtons={() => (
        <ActionButton buttonType="submit" onClick={(e) => startRecording(e as any)}>
          {t('footer.icons.start-recording')}
        </ActionButton>
      )}
    >
      <form className="RecorderPop" action="#" method="POST" onSubmit={(e) => startRecording(e)}>
        <RadioOptions
          name="recording-type"
          options={radioOptions}
          checked={getCheckedValue()}
          onChange={handleRadioChange}
        />
        {recordingType?.variant === CloudRecordingVariants.FULL_SCREEN_CLOUD_RECORDING && (
          <div className="mt-2 border-t border-Gray-100 dark:border-Gray-800 pt-4">
            <Dropdown
              label={t('recorder-bot-options.template')}
              id="recorder-template"
              value={templateId}
              onChange={(e) => setTemplateId(e as string)}
              options={templates.map((template) => ({
                value: template.id,
                text: template.name,
              }))}
              direction="horizontal"
              helpText={t('recorder-bot-options.template-help')}
            />
            <SettingsSwitch
              label={t('recorder-bot-options.enable-auto-close-chat-panel')}
              enabled={enableAutoCloseChatPanel}
              onChange={setEnableAutoCloseChatPanel}
              customCss="mb-5"
            />
            {enableAutoCloseChatPanel && (
              <FormattedInputField
                label={t('recorder-bot-options.duration-after-last-message')}
                id="duration"
                value={String(durationAfterLastMessage / 60)}
                onChange={(e) => setDurationAfterLastMessage(Number(e.target.value) * 60)}
                helpText={t('recorder-bot-options.duration-after-last-message-help')}
                type="number"
              />
            )}
          </div>
        )}
      </form>
    </Modal>
  );
};

export default RecordingModal;
