import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Room } from 'livekit-client';

vi.mock('../../../../../helpers/nativeBridge', () => ({
  muteNativeMedia: vi.fn(),
  unmuteNativeMedia: vi.fn(),
}));

import {
  bindPushToTalkListeners,
  createMicToggleActions,
  isExternalMuteWhileHeld,
  PushToTalkController,
  shouldIgnorePushToTalkTarget,
} from '../usePushToTalk';
import type { PushToTalkInputs } from '../usePushToTalk';

const flushMicrotasks = async () => {
  for (let i = 0; i < 5; i += 1) {
    await Promise.resolve();
  }
};

const createFakeTarget = () => {
  const listeners = new Map<string, ((event: unknown) => void)[]>();
  const options = new Map<string, unknown>();
  return {
    addEventListener: (type: string, handler: (event: unknown) => void, opts?: unknown) => {
      listeners.set(type, [...(listeners.get(type) ?? []), handler]);
      options.set(type, opts);
    },
    removeEventListener: (type: string, handler: (event: unknown) => void) => {
      listeners.set(
        type,
        (listeners.get(type) ?? []).filter((item) => item !== handler),
      );
    },
    listenerOptions: (type: string) => options.get(type),
    emit: (type: string, event: unknown = {}) => {
      for (const handler of listeners.get(type) ?? []) {
        handler(event);
      }
    },
    listenerCount: (type: string) => (listeners.get(type) ?? []).length,
  };
};

const fakeElement = ({ inside = false, editable = false } = {}): Element =>
  ({
    isContentEditable: editable,
    closest: () => (inside ? ({} as Element) : null),
  }) as unknown as Element;

const stubDocument = ({
  modal = false,
  activeElement = null,
}: { modal?: boolean; activeElement?: Element | null } = {}) => {
  vi.stubGlobal('document', {
    querySelector: () => (modal ? {} : null),
    activeElement,
    hidden: false,
  });
};

const createKeyDown = (overrides: Record<string, unknown> = {}) => {
  const preventDefault = vi.fn();
  const stopPropagation = vi.fn();
  const target = fakeElement();
  const event = {
    code: 'Space',
    repeat: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    shiftKey: false,
    target,
    composedPath: () => [target],
    preventDefault,
    stopPropagation,
    ...overrides,
  } as unknown as KeyboardEvent;
  return { event, preventDefault, stopPropagation };
};

const setup = (overrides: Partial<PushToTalkInputs> = {}) => {
  const unmute = vi.fn();
  const mute = vi.fn();
  const onActiveChange = vi.fn();
  const controller = new PushToTalkController(() => ({
    isDesktop: true,
    isActiveMicrophone: true,
    isMicMuted: true,
    isLocked: false,
    isRecorder: false,
    hybrid: false,
    nativeAvailable: true,
    ...overrides,
    unmute,
    mute,
    onActiveChange,
  }));
  return { controller, unmute, mute, onActiveChange };
};

/**
 * Room whose `setMicrophoneEnabled(true)` resolves only when the test says so, mirroring
 * LiveKit restarting a stopped mic track (100ms+ with `stopMicTrackOnMute`).
 */
const createSlowUnmuteRoom = () => {
  const calls: boolean[] = [];
  let muted = true;
  let releaseUnmute: (() => void) | undefined;

  const room = {
    localParticipant: {
      getTrackPublication: () => ({
        get isMuted() {
          return muted;
        },
        track: {},
      }),
      setMicrophoneEnabled: (enabled: boolean) => {
        calls.push(enabled);
        if (!enabled) {
          muted = true;
          return Promise.resolve();
        }
        return new Promise<void>((resolve) => {
          releaseUnmute = () => {
            muted = false;
            resolve();
          };
        });
      },
    },
  } as unknown as Room;

  return {
    room,
    calls,
    isMuted: () => muted,
    // Completes the in-flight unmute, exactly like a slow LiveKit track restart would.
    finishUnmute: async () => {
      await flushMicrotasks(); // let the queued `setMicrophoneEnabled(true)` start
      releaseUnmute?.();
      await flushMicrotasks();
    },
  };
};

const createControllerWithMic = (
  getRoom: () => Room | undefined,
  overrides: Partial<PushToTalkInputs> = {},
) => {
  const mic = createMicToggleActions(getRoom);
  const onActiveChange = vi.fn();
  const controller = new PushToTalkController(() => ({
    isDesktop: true,
    isActiveMicrophone: true,
    isMicMuted: true,
    isLocked: false,
    isRecorder: false,
    hybrid: false,
    nativeAvailable: true,
    ...overrides,
    unmute: mic.unmute,
    mute: mic.mute,
    onActiveChange,
  }));
  return { controller, onActiveChange };
};

describe('shouldIgnorePushToTalkTarget', () => {
  beforeEach(() => stubDocument());
  afterEach(() => vi.unstubAllGlobals());

  it('ignores the event when a dialog is open', () => {
    stubDocument({ modal: true });
    const { event } = createKeyDown();
    expect(shouldIgnorePushToTalkTarget(event)).toBe(true);
  });

  it('prefers the first composed path entry over the event target', () => {
    const { event } = createKeyDown({
      target: fakeElement(),
      composedPath: () => [fakeElement({ inside: true })],
    });
    expect(shouldIgnorePushToTalkTarget(event)).toBe(true);
  });

  it.each([
    ['input', fakeElement({ inside: true })],
    ['textarea', fakeElement({ inside: true })],
    ['contenteditable', fakeElement({ editable: true })],
    ['button', fakeElement({ inside: true })],
  ])('ignores the event when the target is inside %s', (_name, target) => {
    const { event } = createKeyDown({ target, composedPath: () => [target] });
    expect(shouldIgnorePushToTalkTarget(event)).toBe(true);
  });

  it('ignores the event when the focused element is interactive', () => {
    stubDocument({ activeElement: fakeElement({ inside: true }) });
    const { event } = createKeyDown();
    expect(shouldIgnorePushToTalkTarget(event)).toBe(true);
  });

  it('allows Space from a non-interactive target', () => {
    const { event } = createKeyDown();
    expect(shouldIgnorePushToTalkTarget(event)).toBe(false);
  });
});

describe('PushToTalkController', () => {
  beforeEach(() => stubDocument());
  afterEach(() => vi.unstubAllGlobals());

  it('unmutes on Space keydown and mutes again on release', () => {
    const { controller, unmute, mute, onActiveChange } = setup();
    const { event, preventDefault } = createKeyDown();

    controller.handleKeyDown(event);

    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(unmute).toHaveBeenCalledTimes(1);
    expect(onActiveChange).toHaveBeenCalledWith(true);
    expect(controller.isHeld).toBe(true);

    controller.release();

    expect(mute).toHaveBeenCalledTimes(1);
    expect(onActiveChange).toHaveBeenLastCalledWith(false);
    expect(controller.isHeld).toBe(false);
  });

  it('ignores auto-repeat, modifiers and non-Space keys', () => {
    const { controller, unmute } = setup();
    const events = [
      createKeyDown({ repeat: true }),
      createKeyDown({ ctrlKey: true }),
      createKeyDown({ altKey: true }),
      createKeyDown({ metaKey: true }),
      createKeyDown({ shiftKey: true }),
      createKeyDown({ code: 'KeyA' }),
    ];

    for (const { event, preventDefault } of events) {
      controller.handleKeyDown(event);
      expect(preventDefault).not.toHaveBeenCalled();
    }
    expect(unmute).not.toHaveBeenCalled();
    expect(controller.isHeld).toBe(false);
  });

  it('only handles one keydown while Space is held', () => {
    const { controller, unmute } = setup();
    controller.handleKeyDown(createKeyDown().event);
    controller.handleKeyDown(createKeyDown().event);
    expect(unmute).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['microphone already unmuted', { isMicMuted: false }],
    ['microphone inactive', { isActiveMicrophone: false }],
    ['locked microphone', { isLocked: true }],
    ['recorder', { isRecorder: true }],
    ['mobile/touch', { isDesktop: false }],
    ['hybrid without native publisher', { hybrid: true, nativeAvailable: false }],
  ])('does nothing when %s', (_name, overrides) => {
    const { controller, unmute } = setup(overrides);
    const { event, preventDefault } = createKeyDown();

    controller.handleKeyDown(event);

    expect(preventDefault).not.toHaveBeenCalled();
    expect(unmute).not.toHaveBeenCalled();
    expect(controller.isHeld).toBe(false);
  });

  it('does nothing when the target is an input, button or contenteditable', () => {
    const { controller, unmute } = setup();
    for (const inside of [fakeElement({ inside: true }), fakeElement({ editable: true })]) {
      controller.handleKeyDown(
        createKeyDown({ target: inside, composedPath: () => [inside] }).event,
      );
    }
    expect(unmute).not.toHaveBeenCalled();
  });

  it('unmutes on keydown and re-mutes on keyup through the bound listeners', () => {
    const { controller, unmute, mute } = setup();
    const fakeWindow = createFakeTarget();
    const fakeDocument = { ...createFakeTarget(), hidden: false };
    bindPushToTalkListeners(
      controller,
      fakeWindow as unknown as Window,
      fakeDocument as unknown as Document,
    );

    fakeWindow.emit('keydown', createKeyDown().event);
    expect(unmute).toHaveBeenCalledTimes(1);

    fakeWindow.emit('keyup', { code: 'Space' });
    expect(mute).toHaveBeenCalledTimes(1);
    expect(controller.isHeld).toBe(false);
  });

  it('listens in the capture phase and stops the event only when it takes the press', () => {
    const { controller, unmute } = setup();
    const fakeWindow = createFakeTarget();
    const fakeDocument = { ...createFakeTarget(), hidden: false };
    bindPushToTalkListeners(
      controller,
      fakeWindow as unknown as Window,
      fakeDocument as unknown as Document,
    );

    expect(fakeWindow.listenerOptions('keydown')).toEqual({ capture: true });

    const taken = createKeyDown();
    fakeWindow.emit('keydown', taken.event);
    expect(unmute).toHaveBeenCalledTimes(1);
    expect(taken.stopPropagation).toHaveBeenCalledTimes(1);

    // A press push-to-talk ignores must keep bubbling to the editor underneath.
    const ignored = createKeyDown({ target: fakeElement({ inside: true }) });
    fakeWindow.emit('keydown', ignored.event);
    expect(ignored.stopPropagation).not.toHaveBeenCalled();
  });

  it('takes Space while the whiteboard canvas is focused', () => {
    const { controller, unmute, mute } = setup();
    const fakeWindow = createFakeTarget();
    const fakeDocument = { ...createFakeTarget(), hidden: false };
    bindPushToTalkListeners(
      controller,
      fakeWindow as unknown as Window,
      fakeDocument as unknown as Document,
    );

    // The canvas element itself is not interactive, so it no longer opts out.
    const canvas = fakeElement();
    fakeWindow.emit(
      'keydown',
      createKeyDown({ target: canvas, composedPath: () => [canvas] }).event,
    );
    expect(unmute).toHaveBeenCalledTimes(1);

    fakeWindow.emit('keyup', { code: 'Space' });
    expect(mute).toHaveBeenCalledTimes(1);
  });

  it('re-mutes on window blur and on a hidden document so the mic cannot stay open', () => {
    const { controller, mute } = setup();
    const fakeWindow = createFakeTarget();
    const fakeDocument = { ...createFakeTarget(), hidden: false };
    bindPushToTalkListeners(
      controller,
      fakeWindow as unknown as Window,
      fakeDocument as unknown as Document,
    );

    fakeWindow.emit('keydown', createKeyDown().event);
    fakeWindow.emit('blur');
    expect(mute).toHaveBeenCalledTimes(1);

    fakeWindow.emit('keydown', createKeyDown().event);
    fakeDocument.hidden = true;
    fakeDocument.emit('visibilitychange');
    expect(mute).toHaveBeenCalledTimes(2);

    fakeWindow.emit('keydown', createKeyDown().event);
    fakeDocument.hidden = false;
    fakeDocument.emit('visibilitychange');
    expect(mute).toHaveBeenCalledTimes(2);
    expect(controller.isHeld).toBe(true);
  });

  it('removes the listeners on cleanup', () => {
    const { controller } = setup();
    const fakeWindow = createFakeTarget();
    const fakeDocument = { ...createFakeTarget(), hidden: false };
    const cleanup = bindPushToTalkListeners(
      controller,
      fakeWindow as unknown as Window,
      fakeDocument as unknown as Document,
    );

    cleanup();

    expect(fakeWindow.listenerCount('keydown')).toBe(0);
    expect(fakeWindow.listenerCount('keyup')).toBe(0);
    expect(fakeWindow.listenerCount('blur')).toBe(0);
    expect(fakeDocument.listenerCount('visibilitychange')).toBe(0);
  });

  it('does not re-mute after cancel when a manual mic click takes over', () => {
    const { controller, mute, onActiveChange } = setup();

    controller.handleKeyDown(createKeyDown().event);
    controller.cancel();
    controller.release();

    expect(onActiveChange).toHaveBeenLastCalledWith(false);
    expect(mute).not.toHaveBeenCalled();
    expect(controller.isHeld).toBe(false);
  });

  it('ignores a release when Space was never held', () => {
    const { controller, mute, onActiveChange } = setup();
    controller.release();
    expect(mute).not.toHaveBeenCalled();
    expect(onActiveChange).not.toHaveBeenCalled();
  });

  it('ignores a cancel after a normal release', () => {
    const { controller, mute, onActiveChange } = setup();
    controller.handleKeyDown(createKeyDown().event);
    controller.release();
    const callsAfterRelease = onActiveChange.mock.calls.length;

    // A mute transition that lands after the release must not touch the finished hold.
    controller.cancel();

    expect(onActiveChange).toHaveBeenCalledTimes(callsAfterRelease);
    expect(mute).toHaveBeenCalledTimes(1);
  });

  it('drops the hold when a command shortcut arrives while Space is held', () => {
    const { controller, unmute, mute, onActiveChange } = setup();

    controller.handleKeyDown(createKeyDown().event);
    expect(controller.isHeld).toBe(true);

    // ctrl+alt+m while Space is held: the shortcut now owns the mic.
    controller.handleKeyDown(createKeyDown({ code: 'KeyM', ctrlKey: true, altKey: true }).event);

    expect(controller.isHeld).toBe(false);
    expect(onActiveChange).toHaveBeenLastCalledWith(false);

    controller.release();
    expect(unmute).toHaveBeenCalledTimes(1);
    expect(mute).not.toHaveBeenCalled();
  });

  it('keeps the hold for an unmodified key press', () => {
    const { controller, onActiveChange } = setup();

    controller.handleKeyDown(createKeyDown().event);
    controller.handleKeyDown(createKeyDown({ code: 'KeyA' }).event);
    controller.handleKeyDown(createKeyDown({ code: 'KeyA', shiftKey: true }).event);

    expect(controller.isHeld).toBe(true);
    expect(onActiveChange).toHaveBeenCalledTimes(1);
  });
});

describe('isExternalMuteWhileHeld', () => {
  it('does not treat the hold itself as an external mute', () => {
    // Space pressed while muted: the first render after keydown still sees `isMicMuted`.
    expect(isExternalMuteWhileHeld(true, true)).toBe(false);
    // The hold's own unmute settles: muted -> unmuted, in both Web and Hybrid mode.
    expect(isExternalMuteWhileHeld(true, false)).toBe(false);
    // Nothing changed on a re-render.
    expect(isExternalMuteWhileHeld(false, false)).toBe(false);
  });

  it('detects an external mute while the hold is talking', () => {
    expect(isExternalMuteWhileHeld(false, true)).toBe(true);
  });
});

describe('createMicToggleActions', () => {
  beforeEach(() => stubDocument());
  afterEach(() => vi.unstubAllGlobals());

  it('keeps the mic muted when a slow unmute resolves after a quick Space tap', async () => {
    const fakeRoom = createSlowUnmuteRoom();
    const { controller } = createControllerWithMic(() => fakeRoom.room);

    controller.handleKeyDown(createKeyDown().event);
    await flushMicrotasks();
    expect(fakeRoom.calls).toEqual([true]);
    // The slow unmute is still in flight, so the publication still reports muted.
    expect(fakeRoom.isMuted()).toBe(true);

    // Quick tap: keyup lands long before the unmute settles.
    controller.release();
    expect(controller.isHeld).toBe(false);
    await flushMicrotasks();
    // Nothing reached LiveKit yet: the mute is chained behind the pending unmute.
    expect(fakeRoom.calls).toEqual([true]);

    await fakeRoom.finishUnmute();

    // The queued mute ran after the unmute, so the mic did not stay open.
    expect(fakeRoom.calls).toEqual([true, false]);
    expect(fakeRoom.isMuted()).toBe(true);
  });

  it('mutes without waiting for the publication to report unmuted', async () => {
    const fakeRoom = createSlowUnmuteRoom();
    const mic = createMicToggleActions(() => fakeRoom.room);

    mic.unmute();
    mic.mute();
    await fakeRoom.finishUnmute();

    expect(fakeRoom.calls).toEqual([true, false]);
    expect(fakeRoom.isMuted()).toBe(true);
  });

  it('unmutes once the slow unmute settles', async () => {
    const fakeRoom = createSlowUnmuteRoom();
    const mic = createMicToggleActions(() => fakeRoom.room);

    mic.unmute();
    await fakeRoom.finishUnmute();

    expect(fakeRoom.calls).toEqual([true]);
    expect(fakeRoom.isMuted()).toBe(false);
  });

  it('does nothing without a room or microphone publication', () => {
    const setMicrophoneEnabled = vi.fn(() => Promise.resolve());
    const roomWithoutPublication = {
      localParticipant: { getTrackPublication: () => undefined, setMicrophoneEnabled },
    } as unknown as Room;

    const withoutRoom = createMicToggleActions(() => undefined);
    withoutRoom.unmute();
    withoutRoom.mute();

    const withoutPublication = createMicToggleActions(() => roomWithoutPublication);
    withoutPublication.unmute();
    withoutPublication.mute();

    expect(setMicrophoneEnabled).not.toHaveBeenCalled();
  });

  it('does not request an unmute when the publication has no track', async () => {
    const setMicrophoneEnabled = vi.fn(() => Promise.resolve());
    const room = {
      localParticipant: {
        getTrackPublication: () => ({ isMuted: true, track: undefined }),
        setMicrophoneEnabled,
      },
    } as unknown as Room;

    const mic = createMicToggleActions(() => room);
    mic.unmute();
    await flushMicrotasks();

    expect(setMicrophoneEnabled).not.toHaveBeenCalled();
  });
});
