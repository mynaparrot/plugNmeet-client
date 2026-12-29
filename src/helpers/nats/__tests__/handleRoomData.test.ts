// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { create, toJsonString } from '@bufbuild/protobuf';
import {
  RoomCreateFeaturesSchema,
  RoomMetadataSchema,
  TemplateFeaturesSchema,
} from 'plugnmeet-protocol-js';

const hoisted = vi.hoisted(() => ({
  state: { current: {} as Record<string, any> },
  dispatch: vi.fn(),
}));

vi.mock('../../../store', () => ({
  store: {
    getState: () => hoisted.state.current,
    dispatch: hoisted.dispatch,
  },
}));
vi.mock('../../../store/slices/sessionSlice', () => ({
  addCurrentRoom: (payload: unknown) => ({ type: 'test/addCurrentRoom', payload }),
  updateCurrentRoomMetadata: (payload: unknown) => ({
    type: 'test/updateCurrentRoomMetadata',
    payload,
  }),
}));
vi.mock('../../../store/slices/whiteboard', () => ({
  addWhiteboardUploadedOfficeFile: (payload: unknown) => ({
    type: 'test/addWhiteboardUploadedOfficeFile',
    payload,
  }),
  updateCurrentWhiteboardOfficeFileId: (payload: unknown) => ({
    type: 'test/updateCurrentWhiteboardOfficeFileId',
    payload,
  }),
}));
vi.mock('../../../store/slices/chatMessagesSlice', () => ({
  addChatMessage: (payload: unknown) => ({ type: 'test/addChatMessage', payload }),
  WELCOME_MESSAGE_ID: 'welcome',
}));
vi.mock('../../../store/slices/roomSettingsSlice', () => ({
  addUserNotification: (payload: unknown) => ({ type: 'test/addUserNotification', payload }),
  updateSelectedTemplateId: (payload: string | null) => ({
    type: 'test/updateSelectedTemplateId',
    payload,
  }),
}));
vi.mock('../../i18n', () => ({ default: { t: (key: string) => key } }));
vi.mock('../../utils', () => ({ sleep: vi.fn(async () => {}) }));
vi.mock('react-toastify', () => ({ toast: { dismiss: vi.fn(), loading: vi.fn() } }));

import HandleRoomData from '../HandleRoomData';

type TemplateFeaturesInput = Partial<{
  templateId: string;
  revision: string;
  disableRuntimeChange: boolean;
  lockForUsers: boolean;
}>;

const setPreviousState = (features?: TemplateFeaturesInput, isAdmin = false) => {
  hoisted.state.current = {
    session: {
      currentUser: { metadata: { isAdmin, isPresenter: false } },
      isActiveRecording: false,
      isActiveRtmpBroadcasting: false,
      currentRoom: {
        metadata: features ? { roomFeatures: { templateFeatures: features } } : undefined,
      },
    },
  };
};

const metadataJson = ({
  metadataId = '1',
  roomTitle = 'Room',
  features,
}: {
  metadataId?: string;
  roomTitle?: string;
  features?: TemplateFeaturesInput;
} = {}) =>
  toJsonString(
    RoomMetadataSchema,
    create(RoomMetadataSchema, {
      metadataId,
      roomTitle,
      roomFeatures: create(RoomCreateFeaturesSchema, {
        templateFeatures: features ? create(TemplateFeaturesSchema, features) : undefined,
      }),
    }),
  );

const applyMetadata = async (metadata: string) => {
  const handler = new HandleRoomData('room-1', 'user-1');
  await handler.updateRoomMetadata(metadata);
};

const selectionDispatches = () =>
  hoisted.dispatch.mock.calls.filter(([action]) => action.type === 'test/updateSelectedTemplateId');

beforeEach(() => {
  vi.clearAllMocks();
  hoisted.dispatch.mockReset();
  setPreviousState();
});

describe('HandleRoomData template selection sync', () => {
  it('updates the selected template when the metadata template id changes', async () => {
    setPreviousState({ templateId: 'default', revision: '1' });

    await applyMetadata(metadataJson({ features: { templateId: 'acme', revision: '1' } }));

    expect(selectionDispatches()).toEqual([
      [{ type: 'test/updateSelectedTemplateId', payload: 'acme' }],
    ]);
  });

  it('updates the selected template when the revision changes for the same template id', async () => {
    setPreviousState({ templateId: 'acme', revision: '1' });

    await applyMetadata(metadataJson({ features: { templateId: 'acme', revision: '2' } }));

    expect(selectionDispatches()).toEqual([
      [{ type: 'test/updateSelectedTemplateId', payload: 'acme' }],
    ]);
  });

  it('preserves the selection on unrelated metadata updates', async () => {
    setPreviousState({ templateId: 'acme', revision: '1' });

    await applyMetadata(
      metadataJson({
        metadataId: '2',
        roomTitle: 'Renamed room',
        features: { templateId: 'acme', revision: '1' },
      }),
    );

    expect(selectionDispatches()).toHaveLength(0);
    expect(hoisted.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'test/updateCurrentRoomMetadata' }),
    );
  });

  it('updates the selection when runtime changes are disabled', async () => {
    setPreviousState({ templateId: 'acme', revision: '1' }, true);

    await applyMetadata(
      metadataJson({
        features: { templateId: 'acme', revision: '1', disableRuntimeChange: true },
      }),
    );

    expect(selectionDispatches()).toEqual([
      [{ type: 'test/updateSelectedTemplateId', payload: 'acme' }],
    ]);
  });

  it('updates the selection for locked non-admins but not locked admins', async () => {
    setPreviousState({ templateId: 'acme', revision: '1' }, false);

    await applyMetadata(
      metadataJson({
        features: { templateId: 'acme', revision: '1', lockForUsers: true },
      }),
    );
    expect(selectionDispatches()).toEqual([
      [{ type: 'test/updateSelectedTemplateId', payload: 'acme' }],
    ]);

    hoisted.dispatch.mockClear();
    setPreviousState({ templateId: 'acme', revision: '1' }, true);

    await applyMetadata(
      metadataJson({
        features: { templateId: 'acme', revision: '1', lockForUsers: true },
      }),
    );
    expect(selectionDispatches()).toHaveLength(0);
  });

  it('preserves the selection for old servers without TemplateFeatures', async () => {
    setPreviousState();

    await applyMetadata(metadataJson({ roomTitle: 'Old server room' }));

    expect(selectionDispatches()).toHaveLength(0);
    expect(hoisted.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'test/updateCurrentRoomMetadata' }),
    );
  });
});
