import { beforeEach, describe, expect, it, vi } from 'vitest';
import { create, toBinary, toJsonString } from '@bufbuild/protobuf';
import {
  NatsMsgServerToClientEvents,
  NatsMsgServerToClientSchema,
  SessionDataHeaderSchema,
  SessionDataType,
  type NatsMsgServerToClient,
} from 'plugnmeet-protocol-js';

/*
 * The room-events consumer is a single sequential loop. One slow event handler
 * therefore blocks every later event on the same consumer, so handlers for
 * long-running work (AI tool calls) must not be awaited.
 */

const { aiAgent, whiteboardController, notepadController } = vi.hoisted(() => ({
  aiAgent: { handleToolCall: vi.fn(), handleState: vi.fn() },
  whiteboardController: { handleSessionDataResponse: vi.fn() },
  notepadController: { handleSessionDataResponse: vi.fn() },
}));

vi.mock('../../../helpers/i18n', () => ({ default: { t: (key: string) => key } }));
vi.mock('../../utils', () => ({ formatNatsError: (e: unknown) => String(e) }));
vi.mock('../../../store', () => ({ store: { getState: () => ({}), dispatch: vi.fn() } }));
vi.mock('../../../store/slices/roomSettingsSlice', () => ({ setAllUserNotifications: vi.fn() }));
vi.mock('../../../store/slices/chatMessagesSlice', () => ({ addAllChatMessages: vi.fn() }));
vi.mock('../../../store/slices/speechServicesSlice', () => ({
  setSpeechToTextLastFinalTexts: vi.fn(),
}));
vi.mock('../../../store/slices/sessionSlice', () => ({ addToken: vi.fn() }));
vi.mock('../../libs/idb', () => ({
  DB_STORE_NAMES: {},
  idbGet: vi.fn(),
  idbGetAll: vi.fn(),
  initIDB: vi.fn(),
}));
vi.mock('../../../components/whiteboard/collab', () => ({
  getWhiteboardController: () => whiteboardController,
}));
vi.mock('../../../components/shared-notepad/NotepadController', () => ({
  getNotepadController: () => notepadController,
}));
vi.mock('livekit-client', () => ({ isE2EESupported: () => false }));

// The sibling handlers bring browser-only modules; the transport is all we test.
vi.mock('../HandleRoomData', () => ({ default: vi.fn() }));
vi.mock('../HandleChat', () => ({ default: vi.fn() }));
vi.mock('../HandleSystemData', () => ({ default: vi.fn() }));
vi.mock('../HandleParticipants', () => ({ default: vi.fn() }));
vi.mock('../HandleDataMessage', () => ({ default: vi.fn() }));
vi.mock('../HandleWhiteboard', () => ({ default: vi.fn() }));
vi.mock('../HandleAIAgent', () => ({
  default: class {
    handleToolCall = aiAgent.handleToolCall;
    handleState = aiAgent.handleState;
  },
}));

import SubscriptionHandler from '../SubscriptionHandler';

const encode = (
  event: NatsMsgServerToClientEvents,
  init: { msg?: string; binMsg?: Uint8Array } = {},
) =>
  toBinary(
    NatsMsgServerToClientSchema,
    create(NatsMsgServerToClientSchema, {
      event,
      msg: init.msg ?? '',
      binMsg: init.binMsg ?? new Uint8Array(),
    }),
  );

const sessionDataResponse = (binMsg: Uint8Array) =>
  encode(NatsMsgServerToClientEvents.SESSION_DATA_FETCH_RESPONSE, {
    msg: toJsonString(
      SessionDataHeaderSchema,
      create(SessionDataHeaderSchema, { dataType: SessionDataType.WHITEBOARD, last: true }),
    ),
    binMsg,
  });

const natsFor = (frames: Uint8Array[]) => {
  const sub = {
    async *[Symbol.asyncIterator]() {
      for (const frame of frames) {
        yield { data: frame };
      }
      // A live subscription never ends; keep the loop parked like the real one.
      await new Promise(() => {});
    },
  };
  const subscribe = vi.fn(() => sub);
  const flush = vi.fn(async () => {});
  const connectNats = {
    roomId: 'room1',
    userId: 'user1',
    nc: { subscribe, flush },
  };
  return { connectNats, subscribe, flush };
};

const handlerFor = (connectNats: unknown) =>
  new SubscriptionHandler(connectNats as ConstructorParameters<typeof SubscriptionHandler>[0]);

const sinkFor = (connectNats: unknown) =>
  handlerFor(connectNats) as unknown as Record<string, (...args: any[]) => Promise<void>>;

const until = async (predicate: () => boolean) => {
  for (let i = 0; i < 100 && !predicate(); i++) {
    await new Promise((r) => setTimeout(r, 5));
  }
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('room-event subscription', () => {
  it('subscribes to the fixed push subject and dispatches messages', async () => {
    const { connectNats, subscribe, flush } = natsFor([
      sessionDataResponse(new Uint8Array()),
      sessionDataResponse(new Uint8Array()),
    ]);

    await sinkFor(connectNats).subscribeToRoomEvents();
    await until(() => whiteboardController.handleSessionDataResponse.mock.calls.length === 2);

    expect(subscribe).toHaveBeenCalledWith('_INBOX.room1.user1.events');
    expect(flush).toHaveBeenCalledTimes(1);
    expect(whiteboardController.handleSessionDataResponse).toHaveBeenCalledTimes(2);
  });

  it('keeps consuming while an AI tool call is still running', async () => {
    aiAgent.handleToolCall.mockReturnValue(new Promise(() => {}));
    const { connectNats } = natsFor([
      encode(NatsMsgServerToClientEvents.AI_AGENT_TOOL_CALL, { msg: '{"toolName":"wb"}' }),
      sessionDataResponse(new Uint8Array()),
    ]);

    await sinkFor(connectNats).subscribeToRoomEvents();
    await until(() => whiteboardController.handleSessionDataResponse.mock.calls.length > 0);

    expect(aiAgent.handleToolCall).toHaveBeenCalledTimes(1);
    expect(whiteboardController.handleSessionDataResponse).toHaveBeenCalledTimes(1);
  });

  it('does not await a tool call inside the event handler', async () => {
    aiAgent.handleToolCall.mockReturnValue(new Promise(() => {}));
    const handler = handlerFor(natsFor([]).connectNats) as unknown as Record<
      string,
      (p: NatsMsgServerToClient) => Promise<void>
    >;

    const payload = create(NatsMsgServerToClientSchema, {
      event: NatsMsgServerToClientEvents.AI_AGENT_TOOL_CALL,
      msg: '{"toolName":"wb"}',
    });

    await expect(handler['handleSystemEvents'](payload)).resolves.toBeUndefined();
    expect(aiAgent.handleToolCall).toHaveBeenCalledWith('{"toolName":"wb"}');
  });
});

describe('handleSessionDataFetchResponse', () => {
  const call = async (binMsg: Uint8Array) => {
    const handler = handlerFor(natsFor([]).connectNats) as unknown as Record<
      string,
      (p: NatsMsgServerToClient) => Promise<void>
    >;
    await handler['handleSessionDataFetchResponse'](
      create(NatsMsgServerToClientSchema, {
        event: NatsMsgServerToClientEvents.SESSION_DATA_FETCH_RESPONSE,
        msg: toJsonString(
          SessionDataHeaderSchema,
          create(SessionDataHeaderSchema, { dataType: SessionDataType.WHITEBOARD, last: true }),
        ),
        binMsg,
      }),
    );
  };

  it('passes an empty payload through instead of dropping it', async () => {
    const warn = vi.spyOn(console, 'warn');
    await call(new Uint8Array());

    expect(warn).not.toHaveBeenCalled();
    const [, value] = whiteboardController.handleSessionDataResponse.mock.calls[0];
    expect(value).toBeInstanceOf(Uint8Array);
    expect(value.length).toBe(0);
    warn.mockRestore();
  });
});
