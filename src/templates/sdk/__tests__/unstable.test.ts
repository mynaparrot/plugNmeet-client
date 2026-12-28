import { readFileSync } from 'node:fs';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  store: { getState: vi.fn(), dispatch: vi.fn() },
  useAppSelector: vi.fn(),
  useAppDispatch: vi.fn(),
  sendAPIRequest: vi.fn(),
  getPnmApiError: vi.fn(),
  isPnmApiError: vi.fn(),
  toPnmApiError: vi.fn(),
  wrapPnmApiErrorBytes: vi.fn(),
  getMediaServerConn: vi.fn(),
  getMediaServerConnRoom: vi.fn(),
  createLivekitConnection: vi.fn(),
  getNatsConn: vi.fn(),
  startNatsConn: vi.fn(),
}));

vi.mock('../../../store', () => ({
  store: h.store,
  useAppSelector: h.useAppSelector,
  useAppDispatch: h.useAppDispatch,
}));
vi.mock('../../../helpers/api/plugNmeetAPI', () => ({ default: h.sendAPIRequest }));
vi.mock('../../../helpers/api/apiError', () => ({
  getPnmApiError: h.getPnmApiError,
  isPnmApiError: h.isPnmApiError,
  toPnmApiError: h.toPnmApiError,
  wrapPnmApiErrorBytes: h.wrapPnmApiErrorBytes,
}));
vi.mock('../../../helpers/livekit/utils', () => ({
  getMediaServerConn: h.getMediaServerConn,
  getMediaServerConnRoom: h.getMediaServerConnRoom,
  createLivekitConnection: h.createLivekitConnection,
}));
vi.mock('../../../helpers/nats', () => ({
  getNatsConn: h.getNatsConn,
  startNatsConn: h.startNatsConn,
}));

import * as unstable from '../unstable';
import type {
  AppDispatch,
  ConnectNats,
  IConnectLivekit,
  PnmApiError,
  RootState,
} from '../unstable';

describe('SDK unstable exports', () => {
  it('re-exports the existing shared helpers by identity', () => {
    expect(unstable.store).toBe(h.store);
    expect(unstable.useAppSelector).toBe(h.useAppSelector);
    expect(unstable.useAppDispatch).toBe(h.useAppDispatch);

    expect(unstable.sendAPIRequest).toBe(h.sendAPIRequest);
    expect(unstable.getPnmApiError).toBe(h.getPnmApiError);
    expect(unstable.isPnmApiError).toBe(h.isPnmApiError);
    expect(unstable.toPnmApiError).toBe(h.toPnmApiError);
    expect(unstable.wrapPnmApiErrorBytes).toBe(h.wrapPnmApiErrorBytes);

    expect(unstable.getMediaServerConn).toBe(h.getMediaServerConn);
    expect(unstable.getMediaServerConnRoom).toBe(h.getMediaServerConnRoom);
    expect(unstable.getNatsConn).toBe(h.getNatsConn);
  });

  it('exposes the expected TypeScript-only types', () => {
    expectTypeOf<RootState>().not.toBeNever();
    expectTypeOf<AppDispatch>().not.toBeNever();
    expectTypeOf<PnmApiError>().not.toBeNever();
    expectTypeOf<IConnectLivekit>().not.toBeNever();
    expectTypeOf<ConnectNats>().not.toBeNever();
  });

  it('does not expose connection lifecycle or factory APIs', () => {
    for (const name of [
      'startNatsConn',
      'createLivekitConnection',
      'ConnectLivekit',
      'ConnectNats',
      'openConn',
      'wsconnect',
    ]) {
      expect(unstable).not.toHaveProperty(name);
    }
  });

  it('does not create connections, subscriptions, or requests at import', () => {
    expect(h.store.getState).not.toHaveBeenCalled();
    expect(h.store.dispatch).not.toHaveBeenCalled();
    expect(h.useAppSelector).not.toHaveBeenCalled();
    expect(h.useAppDispatch).not.toHaveBeenCalled();
    expect(h.sendAPIRequest).not.toHaveBeenCalled();
    expect(h.getMediaServerConn).not.toHaveBeenCalled();
    expect(h.getMediaServerConnRoom).not.toHaveBeenCalled();
    expect(h.createLivekitConnection).not.toHaveBeenCalled();
    expect(h.getNatsConn).not.toHaveBeenCalled();
    expect(h.startNatsConn).not.toHaveBeenCalled();
  });

  it('keeps unstable exports out of the main and UI SDK barrels', () => {
    for (const file of ['../index.ts', '../ui.ts']) {
      const source = readFileSync(new URL(file, import.meta.url), 'utf8');
      expect(source).not.toMatch(/unstable/i);
    }
  });
});
