import { describe, expect, it } from 'vitest';

import {
  canControlSharedNotepad,
  isSharedNotepadFeatureActive,
  reconcileSharedNotepadVisibility,
  shouldSendSharedNotepadVisibilityRequest,
} from '../helpers/sharedNotepadVisibility';

describe('isSharedNotepadFeatureActive', () => {
  it('requires the notepad to be both allowed and active', () => {
    expect(isSharedNotepadFeatureActive({ isAllow: true, isActive: true })).toBe(true);
    expect(isSharedNotepadFeatureActive({ isAllow: false, isActive: true })).toBe(false);
    expect(isSharedNotepadFeatureActive({ isAllow: true, isActive: false })).toBe(false);
    expect(isSharedNotepadFeatureActive({ isAllow: true })).toBe(false);
    expect(isSharedNotepadFeatureActive(undefined)).toBe(false);
  });
});

describe('canControlSharedNotepad', () => {
  it('allows the presenter only outside an AI-controlled workspace', () => {
    expect(
      canControlSharedNotepad({
        isAiWorkspaceControlled: false,
        isPresenter: true,
        isRecorder: false,
      }),
    ).toBe(true);
    expect(
      canControlSharedNotepad({
        isAiWorkspaceControlled: true,
        isPresenter: true,
        isRecorder: false,
      }),
    ).toBe(false);
    expect(
      canControlSharedNotepad({
        isAiWorkspaceControlled: false,
        isPresenter: false,
        isRecorder: false,
      }),
    ).toBe(false);
    expect(
      canControlSharedNotepad({
        isAiWorkspaceControlled: false,
        isPresenter: true,
        isRecorder: true,
      }),
    ).toBe(false);
  });
});

describe('reconcileSharedNotepadVisibility', () => {
  it('leaves local state untouched while the notepad is disabled', () => {
    expect(
      reconcileSharedNotepadVisibility({
        isNotepadEnabled: false,
        isNotepadVisibleByPresenter: true,
        pendingValue: null,
      }),
    ).toEqual({ active: null });
    expect(
      reconcileSharedNotepadVisibility({
        isNotepadEnabled: false,
        isNotepadVisibleByPresenter: true,
        pendingValue: false,
      }),
    ).toEqual({ active: null });
  });

  it('ignores only the matching echo of our own in-flight request', () => {
    expect(
      reconcileSharedNotepadVisibility({
        isNotepadEnabled: true,
        isNotepadVisibleByPresenter: true,
        pendingValue: true,
      }),
    ).toEqual({ active: null });
    expect(
      reconcileSharedNotepadVisibility({
        isNotepadEnabled: true,
        isNotepadVisibleByPresenter: false,
        pendingValue: false,
      }),
    ).toEqual({ active: null });
  });

  it('applies remote visibility when there is no matching pending echo', () => {
    expect(
      reconcileSharedNotepadVisibility({
        isNotepadEnabled: true,
        isNotepadVisibleByPresenter: true,
        pendingValue: null,
      }),
    ).toEqual({ active: true });
    expect(
      reconcileSharedNotepadVisibility({
        isNotepadEnabled: true,
        isNotepadVisibleByPresenter: false,
        pendingValue: null,
      }),
    ).toEqual({ active: false });
    expect(
      reconcileSharedNotepadVisibility({
        isNotepadEnabled: true,
        isNotepadVisibleByPresenter: true,
        pendingValue: false,
      }),
    ).toEqual({ active: true });
    expect(
      reconcileSharedNotepadVisibility({
        isNotepadEnabled: true,
        isNotepadVisibleByPresenter: false,
        pendingValue: true,
      }),
    ).toEqual({ active: false });
  });
});

describe('shouldSendSharedNotepadVisibilityRequest', () => {
  const activeState = {
    isNotepadActive: true,
    canControl: true,
    isActiveSharedNotePad: true,
    isVisibleByPresenter: false,
  };

  it('never sends while the feature is inactive', () => {
    expect(
      shouldSendSharedNotepadVisibilityRequest({ ...activeState, isNotepadActive: false }),
    ).toBe(false);
  });

  it('never sends for a user who cannot control the notepad', () => {
    expect(shouldSendSharedNotepadVisibilityRequest({ ...activeState, canControl: false })).toBe(
      false,
    );
  });

  it('sends only when the local state differs from room visibility', () => {
    expect(shouldSendSharedNotepadVisibilityRequest(activeState)).toBe(true);
    expect(
      shouldSendSharedNotepadVisibilityRequest({
        ...activeState,
        isActiveSharedNotePad: false,
        isVisibleByPresenter: true,
      }),
    ).toBe(true);
    expect(
      shouldSendSharedNotepadVisibilityRequest({
        ...activeState,
        isActiveSharedNotePad: false,
        isVisibleByPresenter: false,
      }),
    ).toBe(false);
    expect(
      shouldSendSharedNotepadVisibilityRequest({
        ...activeState,
        isActiveSharedNotePad: true,
        isVisibleByPresenter: true,
      }),
    ).toBe(false);
  });
});
