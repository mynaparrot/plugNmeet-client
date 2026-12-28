// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { DataMsgBodyType } from 'plugnmeet-protocol-js';

interface FakeMediaElement {
  currentTime: number;
  playbackRate: number;
  paused: boolean;
  ended: boolean;
  readyState: number;
  play: () => Promise<void>;
  pause: () => void;
}

interface PlayerProps {
  ref?: (elm: FakeMediaElement) => void;
  onPlay: () => void;
  onPause: () => void;
  onEnded: () => void;
  onSeeking: () => void;
  onSeeked: () => void;
  onRateChange: () => void;
  onLoadedMetadata: () => void;
  onCanPlay: () => void;
}

const h = vi.hoisted(() => ({
  state: { current: {} as Record<string, unknown> },
  dispatch: vi.fn(),
  sendDataMessage: vi.fn(async (..._args: unknown[]) => undefined),
  playerProps: null as PlayerProps | null,
  playerElement: null as FakeMediaElement | null,
}));

vi.mock('react-player', async () => {
  const React = await import('react');
  const MockReactPlayer = (props: PlayerProps) => {
    h.playerProps = props;
    React.useLayoutEffect(() => {
      if (h.playerElement) {
        props.ref?.(h.playerElement);
      }
    });
    return React.createElement('div', { 'data-testid': 'player' });
  };
  return { default: MockReactPlayer };
});

vi.mock('../../../store', () => ({
  useAppDispatch: () => h.dispatch,
  useAppSelector: (selector: (state: Record<string, unknown>) => unknown) =>
    selector(h.state.current),
  store: { getState: () => h.state.current, dispatch: h.dispatch },
}));

vi.mock('../../../helpers/nats', () => ({
  getNatsConn: () => ({ sendDataMessage: h.sendDataMessage }),
}));

import ExternalMediaPlayer from '../index';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const createPlayerElement = (): FakeMediaElement => {
  const elm: FakeMediaElement = {
    currentTime: 0,
    playbackRate: 1,
    paused: true,
    ended: false,
    readyState: 0,
    play: () => Promise.resolve(),
    pause: () => undefined,
  };
  elm.play = vi.fn(async () => {
    elm.paused = false;
  });
  elm.pause = vi.fn(() => {
    elm.paused = true;
  });
  return elm;
};

const makeState = ({
  isPresenter = false,
  isActive = true,
  url = 'https://example.com/video.mp4',
  event = {},
}: {
  isPresenter?: boolean;
  isActive?: boolean;
  url?: string;
  event?: Record<string, unknown>;
} = {}) => ({
  session: {
    currentUser: { metadata: { isPresenter } },
    currentRoom: {
      metadata: {
        roomFeatures: {
          externalMediaPlayerFeatures: { isActive, url },
        },
      },
    },
  },
  externalMediaPlayer: {
    action: '',
    seekTo: -1,
    playbackRate: 1,
    ...event,
  },
  bottomIconsActivity: { screenHeight: 720, screenWidth: 1280 },
});

const element = () => {
  if (!h.playerElement) {
    throw new Error('player element is not attached');
  }
  return h.playerElement;
};

const props = () => {
  if (!h.playerProps) {
    throw new Error('player props are not captured');
  }
  return h.playerProps;
};

const resetCallCount = () =>
  h.dispatch.mock.calls.filter(
    ([action]) =>
      (action as { type?: string } | undefined)?.type ===
      'externalMediaPlayer/resetExternalMediaPlayer',
  ).length;

let container: HTMLDivElement;
let root: Root | null = null;

const renderView = async () => {
  await act(async () => {
    root = createRoot(container);
    root.render(createElement(ExternalMediaPlayer));
  });
};

beforeEach(() => {
  h.state.current = makeState();
  h.dispatch.mockReset();
  h.sendDataMessage.mockClear();
  h.playerProps = null;
  h.playerElement = createPlayerElement();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = null;
});

afterEach(async () => {
  await act(async () => {
    root?.unmount();
  });
  root = null;
  container.remove();
  vi.useRealTimers();
});

describe('ExternalMediaPlayer remount safety', () => {
  it('restores presenter state and blocks broadcast until metadata is ready', async () => {
    vi.useFakeTimers();
    h.state.current = makeState({
      isPresenter: true,
      event: { action: 'play', isPlaying: true, seekTo: 42, playbackRate: 1.5 },
    });

    await renderView();

    const elm = element();
    expect(elm.playbackRate).toBe(1.5);
    expect(elm.currentTime).toBe(42);
    expect(elm.play).toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(4000);
    });
    expect(h.sendDataMessage).not.toHaveBeenCalled();
    expect(h.dispatch).not.toHaveBeenCalled();

    elm.readyState = 1;
    await act(async () => {
      props().onLoadedMetadata();
      vi.advanceTimersByTime(4000);
    });

    expect(h.sendDataMessage).toHaveBeenCalledTimes(1);
    const [type, raw] = h.sendDataMessage.mock.calls[0] as [number, string];
    expect(type).toBe(DataMsgBodyType.EXTERNAL_MEDIA_PLAYER_EVENTS);
    const message = JSON.parse(raw) as Record<string, unknown>;
    expect(message).toMatchObject({
      action: 'sync',
      isPlaying: true,
      seekTo: 42,
      playbackRate: 1.5,
    });
    expect(message.updatedAt).toEqual(expect.any(Number));
    expect(h.dispatch).toHaveBeenCalledTimes(1);
    expect(h.dispatch.mock.calls[0][0]).toMatchObject({
      type: 'externalMediaPlayer/addExternalMediaPlayerEvent',
      payload: {
        action: 'sync',
        isPlaying: true,
        seekTo: 42,
        playbackRate: 1.5,
      },
    });
  });

  it('restores follower state without originating broadcasts', async () => {
    h.state.current = makeState({
      isPresenter: false,
      event: { action: 'pause', isPlaying: false, seekTo: 33, playbackRate: 1.25 },
    });

    await renderView();

    const elm = element();
    expect(elm.playbackRate).toBe(1.25);
    expect(elm.currentTime).toBe(33);
    expect(elm.play).not.toHaveBeenCalled();

    elm.readyState = 1;
    await act(async () => {
      props().onLoadedMetadata();
      props().onRateChange();
      props().onPause();
    });

    expect(h.sendDataMessage).not.toHaveBeenCalled();
    expect(h.dispatch).not.toHaveBeenCalled();
  });

  it('keeps state across view remounts and resets only on url change or playback end', async () => {
    const url = 'https://example.com/first.mp4';
    h.state.current = makeState({ url });
    await renderView();

    await act(async () => {
      root?.unmount();
    });
    root = null;
    expect(resetCallCount()).toBe(0);

    container.remove();
    container = document.createElement('div');
    document.body.appendChild(container);
    h.state.current = makeState({ url });
    await renderView();

    h.state.current = makeState({ url: 'https://example.com/second.mp4' });
    await act(async () => {
      root?.render(createElement(ExternalMediaPlayer));
    });
    expect(resetCallCount()).toBe(1);

    h.state.current = makeState({ isActive: false, url: 'https://example.com/second.mp4' });
    await act(async () => {
      root?.unmount();
    });
    root = null;
    expect(resetCallCount()).toBe(2);
  });
});
