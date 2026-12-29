import { describe, expect, it } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';

import reducer, {
  setActiveSidePanel,
  updateIsActiveScreenshare,
  updateIsActiveWhiteboard,
} from '../bottomIconsActivitySlice';

const createTestStore = () => configureStore({ reducer: { bottomIconsActivity: reducer } });

describe('screen share stage state', () => {
  it('closes the local side panel without mutating whiteboard stage state', () => {
    const store = createTestStore();
    store.dispatch(updateIsActiveWhiteboard(true));
    store.dispatch(setActiveSidePanel('CHAT'));

    store.dispatch(updateIsActiveScreenshare(true));

    expect(store.getState().bottomIconsActivity.isActiveScreenshare).toBe(true);
    expect(store.getState().bottomIconsActivity.activeSidePanel).toBeNull();
    expect(store.getState().bottomIconsActivity.isActiveWhiteboard).toBe(true);
  });

  it('leaves whiteboard state unchanged when a screen share is stopped', () => {
    const store = createTestStore();
    store.dispatch(updateIsActiveWhiteboard(true));
    store.dispatch(updateIsActiveScreenshare(true));

    store.dispatch(updateIsActiveScreenshare(false));

    expect(store.getState().bottomIconsActivity.isActiveScreenshare).toBe(false);
    expect(store.getState().bottomIconsActivity.isActiveWhiteboard).toBe(true);
  });
});
