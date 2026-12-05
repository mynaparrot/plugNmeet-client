import { useCallback, useEffect, useRef, useState } from 'react';
import { Room, Track } from 'livekit-client';
import { NativeMediaSource } from 'plugnmeet-protocol-js';

import { muteNativeMedia, unmuteNativeMedia } from '../../../../helpers/nativeBridge';

const PUSH_TO_TALK_IGNORE_SELECTOR = [
  'input',
  'textarea',
  'select',
  'button',
  'a[href]',
  'summary',
  '[contenteditable="true"]',
  '[contenteditable=""]',
  '[role="textbox"]',
  '[role="searchbox"]',
  '[role="combobox"]',
  '[role="menuitem"]',
  '[role="menuitemcheckbox"]',
  '[role="menuitemradio"]',
  '[role="option"]',
  '[role="slider"]',
  '[role="spinbutton"]',
  '[role="button"]',
].join(', ');

const isInteractive = (element: Element | null | undefined): boolean => {
  if (!element) {
    return false;
  }
  if ((element as HTMLElement).isContentEditable) {
    return true;
  }
  return !!element.closest?.(PUSH_TO_TALK_IGNORE_SELECTOR);
};

export const shouldIgnorePushToTalkTarget = (
  event: Pick<KeyboardEvent, 'target' | 'composedPath'>,
): boolean => {
  // An open modal owns the keyboard; never talk behind it.
  if (document.querySelector('[role="dialog"], [aria-modal="true"]')) {
    return true;
  }
  const pathTarget = event.composedPath?.()[0] ?? event.target;
  return isInteractive(pathTarget as Element | null) || isInteractive(document.activeElement);
};

export interface PushToTalkInputs {
  currentRoom?: Room;
  isActiveMicrophone: boolean;
  isMicMuted: boolean;
  isLocked: boolean;
  isRecorder: boolean;
  isDesktop: boolean;
  hybrid: boolean;
  nativeAvailable: boolean;
}

interface PushToTalkConfig extends Omit<PushToTalkInputs, 'currentRoom'> {
  unmute: () => void;
  mute: () => void;
  onActiveChange: (active: boolean) => void;
}

/**
 * LiveKit does not serialize `setMicrophoneEnabled` calls for us: restarting a stopped
 * mic track takes 100ms+, so an in-flight unmute can resolve *after* a later mute and
 * leave the microphone open. Chaining keeps toggles in call order, so the last
 * requested state always wins.
 */
export const createMicToggleQueue = () => {
  let queue: Promise<unknown> = Promise.resolve();
  return (room: Room, enabled: boolean): Promise<void> => {
    queue = queue
      .then(() => room.localParticipant.setMicrophoneEnabled(enabled))
      .catch(() => undefined);
    return queue.then(() => undefined);
  };
};

export interface MicToggleActions {
  unmute: () => void;
  mute: () => void;
}

export const createMicToggleActions = (getRoom: () => Room | undefined): MicToggleActions => {
  const enqueue = createMicToggleQueue();

  return {
    unmute: () => {
      const room = getRoom();
      const publication = room?.localParticipant.getTrackPublication(Track.Source.Microphone);
      if (room && publication?.track) {
        void enqueue(room, true);
      }
    },
    mute: () => {
      const room = getRoom();
      const publication = room?.localParticipant.getTrackPublication(Track.Source.Microphone);
      // `publication.isMuted` is deliberately not checked here: on a quick tap the async
      // unmute has not landed yet and `isMuted` is still true. The queued mute runs after
      // that unmute settles, so the mic still ends up muted.
      if (room && publication) {
        void enqueue(room, false);
      }
    },
  };
};

/**
 * A push-to-talk hold always starts muted, so the only mute transition that can cancel it
 * is a real unmuted -> muted flip (ctrl+alt+m, MicMenu, server mute). The hold's own unmute
 * — even while it is still in flight — is a muted -> unmuted flip, so it can never be
 * mistaken for an external mute.
 */
export const isExternalMuteWhileHeld = (wasMuted: boolean, isMicMuted: boolean): boolean =>
  !wasMuted && isMicMuted;

export class PushToTalkController {
  private held = false;

  constructor(private readonly getConfig: () => PushToTalkConfig) {}

  get isHeld(): boolean {
    return this.held;
  }

  /** Returns true when the event was consumed by push-to-talk. */
  handleKeyDown(event: KeyboardEvent): boolean {
    const hasCommandModifier = event.ctrlKey || event.altKey || event.metaKey;

    // A command shortcut (ctrl+alt+m, ctrl+alt+o, ...) while Space is held takes over the
    // mic; drop the hold so the following keyup cannot fight that decision.
    if (this.held && hasCommandModifier) {
      this.cancel();
      return false;
    }

    if (
      event.code !== 'Space' ||
      this.held ||
      event.repeat ||
      hasCommandModifier ||
      event.shiftKey
    ) {
      return false;
    }

    const config = this.getConfig();
    if (
      !config.isDesktop ||
      !config.isActiveMicrophone ||
      !config.isMicMuted ||
      config.isLocked ||
      config.isRecorder ||
      (config.hybrid && !config.nativeAvailable)
    ) {
      return false;
    }

    if (shouldIgnorePushToTalkTarget(event)) {
      return false;
    }

    event.preventDefault();
    this.held = true;
    config.onActiveChange(true);
    config.unmute();
    return true;
  }

  release(): void {
    if (!this.held) {
      return;
    }
    this.held = false;
    const config = this.getConfig();
    config.onActiveChange(false);
    config.mute();
  }

  cancel(): void {
    if (!this.held) {
      return;
    }
    this.held = false;
    this.getConfig().onActiveChange(false);
  }
}

export const bindPushToTalkListeners = (
  controller: PushToTalkController,
  targetWindow: Window = window,
  targetDocument: Document = document,
): (() => void) => {
  const onKeyDown = (event: KeyboardEvent) => {
    if (!controller.handleKeyDown(event)) {
      return;
    }
    // The listener runs in the capture phase, so stopping the event here keeps the
    // editor's own Space shortcuts (Excalidraw's pan) from also acting on the press
    // that push-to-talk just took over.
    event.stopPropagation();
  };
  const onKeyUp = (event: KeyboardEvent) => {
    if (event.code === 'Space') {
      controller.release();
    }
  };
  const onRelease = () => controller.release();
  const onVisibilityChange = () => {
    if (targetDocument.hidden) {
      controller.release();
    }
  };

  // Capture phase: the editor underneath may bind its own keydown handlers, and Space
  // must reach push-to-talk before those can start their own interaction.
  targetWindow.addEventListener('keydown', onKeyDown, { capture: true });
  targetWindow.addEventListener('keyup', onKeyUp);
  targetWindow.addEventListener('blur', onRelease);
  targetDocument.addEventListener('visibilitychange', onVisibilityChange);

  return () => {
    targetWindow.removeEventListener('keydown', onKeyDown, { capture: true });
    targetWindow.removeEventListener('keyup', onKeyUp);
    targetWindow.removeEventListener('blur', onRelease);
    targetDocument.removeEventListener('visibilitychange', onVisibilityChange);
    controller.cancel();
  };
};

export const usePushToTalk = ({
  currentRoom,
  isActiveMicrophone,
  isMicMuted,
  isLocked,
  isRecorder,
  isDesktop,
  hybrid,
  nativeAvailable,
}: PushToTalkInputs) => {
  const [isPushToTalkActive, setIsPushToTalkActive] = useState(false);

  const roomRef = useRef(currentRoom);
  roomRef.current = currentRoom;

  // One serialized mic queue per hook so a quick tap cannot outrun its own unmute.
  const [micToggle] = useState(() => createMicToggleActions(() => roomRef.current));

  const unmute = useCallback(() => {
    if (hybrid) {
      unmuteNativeMedia(NativeMediaSource.MIC);
      return;
    }
    micToggle.unmute();
  }, [hybrid, micToggle]);

  const mute = useCallback(() => {
    if (hybrid) {
      muteNativeMedia(NativeMediaSource.MIC);
      return;
    }
    micToggle.mute();
  }, [hybrid, micToggle]);

  const configRef = useRef<PushToTalkConfig | undefined>(undefined);
  configRef.current = {
    isActiveMicrophone,
    isMicMuted,
    isLocked,
    isRecorder,
    isDesktop,
    hybrid,
    nativeAvailable,
    unmute,
    mute,
    onActiveChange: setIsPushToTalkActive,
  };

  const controllerRef = useRef<PushToTalkController | undefined>(undefined);
  controllerRef.current ??= new PushToTalkController(() => configRef.current!);

  const cancelPushToTalk = useCallback(() => controllerRef.current?.cancel(), []);

  useEffect(() => {
    const controller = controllerRef.current;
    return controller ? bindPushToTalkListeners(controller) : undefined;
  }, []);

  // Losing the mic (or the lock) mid-hold must not leave a stale "talking" state.
  useEffect(() => {
    if (!isActiveMicrophone || isLocked) {
      controllerRef.current?.cancel();
    }
  }, [isActiveMicrophone, isLocked]);

  // Muted again while Space is held (ctrl+alt+m, MicMenu, server mute): drop the hold so
  // releasing Space cannot fight that decision. Only an unmuted -> muted flip counts, so
  // the hold's own (possibly still pending) unmute is never treated as an external mute.
  const prevIsMicMutedRef = useRef(isMicMuted);
  useEffect(() => {
    const wasMuted = prevIsMicMutedRef.current;
    prevIsMicMutedRef.current = isMicMuted;
    if (isExternalMuteWhileHeld(wasMuted, isMicMuted)) {
      controllerRef.current?.cancel();
    }
  }, [isMicMuted]);

  return { isPushToTalkActive, cancelPushToTalk };
};
