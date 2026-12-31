// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

const h = vi.hoisted(() => ({
  state: { roomSettings: { virtualBackground: { type: 'none', url: '' } } },
  track: {
    attach: vi.fn(),
    detach: vi.fn(),
    stop: vi.fn(),
  },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('../../../../store', () => ({
  useAppSelector: (selector: (state: typeof h.state) => unknown) => selector(h.state),
}));

vi.mock('../../../../helpers/utils', () => ({
  getWebcamResolution: () => ({ width: 640, height: 480, frameRate: 24 }),
}));

vi.mock('../../../../helpers/libs/TwilioTrackProcessor', () => ({
  createVirtualBackgroundProcessor: vi.fn(),
  TwilioBackgroundProcessor: class {
    stop() {}
  },
}));

vi.mock('livekit-client', () => ({
  createLocalVideoTrack: vi.fn(async () => h.track),
}));

import WebcamPreview from '../webcam/webcamPreview';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('WebcamPreview', () => {
  let container: HTMLElement;
  let root: Root;

  beforeEach(() => {
    h.track.attach.mockClear();
    h.track.detach.mockClear();
    h.track.stop.mockClear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('renders the video with object-contain and releases the track on unmount', async () => {
    await act(async () => {
      root.render(createElement(WebcamPreview, { deviceId: 'cam-1', resolution: 'h720' }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const video = container.querySelector('video');
    expect(video).not.toBeNull();
    expect(video?.className).toContain('object-contain');
    expect(h.track.attach).toHaveBeenCalledWith(video);

    await act(async () => {
      root.unmount();
    });
    expect(h.track.detach).toHaveBeenCalled();
    expect(h.track.stop).toHaveBeenCalled();
  });
});
