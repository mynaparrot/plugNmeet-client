import { describe, expect, it } from 'vitest';

import {
  canControlWhiteboard,
  reconcileWhiteboardVisibility,
  shouldSendWhiteboardVisibilityRequest,
} from '../helpers/whiteboardVisibility';

describe('canControlWhiteboard', () => {
  it('allows an admin presenter only outside an AI-controlled workspace', () => {
    expect(
      canControlWhiteboard({
        isAiWorkspaceControlled: false,
        isAdmin: true,
        isPresenter: true,
        isRecorder: false,
      }),
    ).toBe(true);
    expect(
      canControlWhiteboard({
        isAiWorkspaceControlled: true,
        isAdmin: true,
        isPresenter: true,
        isRecorder: false,
      }),
    ).toBe(false);
    expect(
      canControlWhiteboard({
        isAiWorkspaceControlled: false,
        isAdmin: false,
        isPresenter: true,
        isRecorder: false,
      }),
    ).toBe(false);
    expect(
      canControlWhiteboard({
        isAiWorkspaceControlled: false,
        isAdmin: true,
        isPresenter: false,
        isRecorder: false,
      }),
    ).toBe(false);
    expect(
      canControlWhiteboard({
        isAiWorkspaceControlled: false,
        isAdmin: true,
        isPresenter: true,
        isRecorder: true,
      }),
    ).toBe(false);
  });
});

describe('reconcileWhiteboardVisibility', () => {
  it('leaves local state untouched when the whiteboard is not allowed', () => {
    expect(
      reconcileWhiteboardVisibility({
        allowedWhiteboard: false,
        pendingValue: null,
        isVisible: true,
      }),
    ).toEqual({ active: null });
    expect(
      reconcileWhiteboardVisibility({
        allowedWhiteboard: false,
        pendingValue: true,
        isVisible: true,
      }),
    ).toEqual({ active: null });
  });

  it('ignores only the matching echo of our own in-flight request', () => {
    expect(
      reconcileWhiteboardVisibility({
        allowedWhiteboard: true,
        pendingValue: true,
        isVisible: true,
      }),
    ).toEqual({ active: null });
    expect(
      reconcileWhiteboardVisibility({
        allowedWhiteboard: true,
        pendingValue: false,
        isVisible: false,
      }),
    ).toEqual({ active: null });
  });

  it('applies remote visibility when there is no matching pending echo', () => {
    expect(
      reconcileWhiteboardVisibility({
        allowedWhiteboard: true,
        pendingValue: null,
        isVisible: true,
      }),
    ).toEqual({ active: true });
    expect(
      reconcileWhiteboardVisibility({
        allowedWhiteboard: true,
        pendingValue: null,
        isVisible: false,
      }),
    ).toEqual({ active: false });
    expect(
      reconcileWhiteboardVisibility({
        allowedWhiteboard: true,
        pendingValue: null,
        isVisible: undefined,
      }),
    ).toEqual({ active: false });
    expect(
      reconcileWhiteboardVisibility({
        allowedWhiteboard: true,
        pendingValue: true,
        isVisible: false,
      }),
    ).toEqual({ active: false });
    expect(
      reconcileWhiteboardVisibility({
        allowedWhiteboard: true,
        pendingValue: false,
        isVisible: true,
      }),
    ).toEqual({ active: true });
  });
});

describe('shouldSendWhiteboardVisibilityRequest', () => {
  it('never sends when the whiteboard is not allowed', () => {
    expect(
      shouldSendWhiteboardVisibilityRequest({
        allowedWhiteboard: false,
        canControl: true,
        isActive: true,
        isVisible: false,
      }),
    ).toBe(false);
    expect(
      shouldSendWhiteboardVisibilityRequest({
        allowedWhiteboard: undefined,
        canControl: true,
        isActive: false,
        isVisible: true,
      }),
    ).toBe(false);
  });

  it('never sends for a participant who cannot control room visibility', () => {
    expect(
      shouldSendWhiteboardVisibilityRequest({
        allowedWhiteboard: true,
        canControl: false,
        isActive: true,
        isVisible: false,
      }),
    ).toBe(false);
    expect(
      shouldSendWhiteboardVisibilityRequest({
        allowedWhiteboard: true,
        canControl: false,
        isActive: false,
        isVisible: true,
      }),
    ).toBe(false);
  });

  it('skips when local and room visibility already match', () => {
    expect(
      shouldSendWhiteboardVisibilityRequest({
        allowedWhiteboard: true,
        canControl: true,
        isActive: true,
        isVisible: true,
      }),
    ).toBe(false);
    expect(
      shouldSendWhiteboardVisibilityRequest({
        allowedWhiteboard: true,
        canControl: true,
        isActive: false,
        isVisible: false,
      }),
    ).toBe(false);
  });

  it('sends when allowed and the local state differs from room visibility', () => {
    expect(
      shouldSendWhiteboardVisibilityRequest({
        allowedWhiteboard: true,
        canControl: true,
        isActive: true,
        isVisible: false,
      }),
    ).toBe(true);
    expect(
      shouldSendWhiteboardVisibilityRequest({
        allowedWhiteboard: true,
        canControl: true,
        isActive: false,
        isVisible: true,
      }),
    ).toBe(true);
  });
});
