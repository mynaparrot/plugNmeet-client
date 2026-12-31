// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';

const h = vi.hoisted(() => ({
  state: {
    bottomIconsActivity: { showVideoShareModal: true, isActiveWebcam: false },
    roomSettings: { virtualBackground: { type: 'none', url: '' } },
  },
  dispatch: vi.fn(),
  isSupported: true,
  modalProps: null as null | Record<string, unknown>,
  getInputMediaDevices: vi.fn(async () => ({ video: [] as Array<{ id: string; label: string }> })),
}));

vi.mock('../../../../store', () => ({
  useAppDispatch: () => h.dispatch,
  useAppSelector: (selector: (state: typeof h.state) => unknown) => selector(h.state),
}));

vi.mock('../../../../store/slices/bottomIconsActivitySlice', () => ({
  updateShowVideoShareModal: (value: boolean) => ({ type: 'test/showWebcamModal', payload: value }),
}));

vi.mock('../../../../store/slices/roomSettingsSlice', () => ({
  addVideoDevices: (payload: unknown) => ({ type: 'test/addVideoDevices', payload }),
  updateSelectedWebcamResolution: (payload: unknown) => ({
    type: 'test/updateSelectedWebcamResolution',
    payload,
  }),
  updateVirtualBackground: (payload: unknown) => ({
    type: 'test/updateVirtualBackground',
    payload,
  }),
}));

vi.mock('../../../../helpers/utils', () => ({
  getInputMediaDevices: h.getInputMediaDevices,
  getWebcamResolutionName: () => 'h720',
  getCappedResolutions: () => ['h720'],
  getConfigValue: () => 'h720',
  WEBCAM_RESOLUTION_KEYS: ['h720'],
}));

vi.mock('@twilio/video-processors', () => ({
  get isSupported() {
    return h.isSupported;
  },
}));

vi.mock('../../../../helpers/libs/TwilioTrackProcessor', () => ({
  createVirtualBackgroundProcessor: vi.fn(),
  TwilioBackgroundProcessor: class {
    stop() {}
  },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('../../../../helpers/ui/modal', async () => {
  const React = await import('react');
  return {
    default: (props: {
      children: ReactNode;
      renderButtons?: () => ReactNode;
      title?: ReactNode;
      maxWidth?: string;
      customClass?: string;
      customBodyClass?: string;
    }) => {
      if (h.modalProps) {
        h.modalProps = {
          title: props.title,
          maxWidth: props.maxWidth,
          customClass: props.customClass,
          customBodyClass: props.customBodyClass,
          hasRenderButtons: typeof props.renderButtons === 'function',
        };
      }
      return React.createElement(
        'div',
        { 'data-testid': 'modal' },
        props.title,
        props.children,
        props.renderButtons?.(),
      );
    },
  };
});

vi.mock('../../../../helpers/ui/dropdown', async () => {
  const React = await import('react');
  return {
    default: ({ id }: { id: string }) => React.createElement('div', { 'data-testid': `dd-${id}` }),
  };
});

vi.mock('../../../../helpers/ui/actionButton', async () => {
  const React = await import('react');
  return {
    default: ({
      onClick,
      disabled,
      children,
    }: {
      onClick?: () => void;
      disabled?: boolean;
      children?: ReactNode;
    }) =>
      React.createElement(
        'button',
        { type: 'button', 'data-share-btn': true, disabled, onClick },
        children,
      ),
  };
});

vi.mock('../webcam/webcamPreview', async () => {
  const React = await import('react');
  return {
    default: ({ deviceId }: { deviceId: string }) =>
      React.createElement('div', { 'data-testid': 'webcam-preview', 'data-device': deviceId }),
  };
});

vi.mock('../webcam/backgroundItems', async () => {
  const React = await import('react');
  return {
    default: () => React.createElement('div', { 'data-testid': 'background-items' }),
  };
});

import ShareWebcamModal from '../webcam';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const renderModal = async (root: Root, props: Record<string, unknown> = {}) => {
  await act(async () => {
    root.render(
      createElement(ShareWebcamModal, {
        displayWebcamSelection: true,
        selectedDeviceId: 'cam-1',
        initialDevices: [{ id: 'cam-1', label: 'Cam 1' }],
        onSelectedDevice: vi.fn(),
        ...props,
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

describe('ShareWebcamModal responsive shell', () => {
  let container: HTMLElement;
  let root: Root;

  beforeEach(() => {
    h.isSupported = true;
    h.modalProps = {};
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('passes the flex-column scroll shell props to Modal', async () => {
    await renderModal(root);

    expect(h.modalProps?.maxWidth).toBe('max-w-lg md:max-w-3xl');
    const customClass = String(h.modalProps?.customClass);
    expect(customClass).toContain('flex');
    expect(customClass).toContain('flex-col');
    expect(customClass).toContain('max-h-[calc(100dvh-2rem)]');
    expect(customClass).toContain('overflow-hidden');
    expect(h.modalProps?.customBodyClass).toBe('min-h-0 flex-1 overflow-y-auto');
    expect(h.modalProps?.hasRenderButtons).toBe(true);
  });

  it('renders exactly one WebcamPreview with backgrounds supported', async () => {
    await renderModal(root);

    expect(container.querySelectorAll('[data-testid="webcam-preview"]')).toHaveLength(1);
    expect(container.querySelector('[data-testid="background-items"]')).not.toBeNull();
  });

  it('puts the camera controls and the preview column in the same two-column grid', async () => {
    await renderModal(root);

    const controlsCell = container
      .querySelector('[data-testid="dd-webcam"]')
      ?.closest('div.min-w-0');
    const previewCell = container
      .querySelector('[data-testid="webcam-preview"]')
      ?.closest('div.min-w-0');

    expect(controlsCell).not.toBeNull();
    expect(previewCell).not.toBeNull();
    expect(controlsCell).not.toBe(previewCell);
    // both cells are direct children of one grid container
    expect(controlsCell?.parentElement).toBe(previewCell?.parentElement);
    expect(controlsCell?.parentElement?.className).toContain('md:grid-cols-2');
    expect(controlsCell?.parentElement?.className).toContain('landscape:grid-cols-2');
    // controls stay together in the left cell (quality dropdown lives there too)
    expect(controlsCell?.querySelector('[data-testid="dd-webcam-resolution"]')).not.toBeNull();
    // backgrounds no longer live inside the preview column
    expect(previewCell?.querySelector('[data-testid="background-items"]')).toBeNull();

    // the supported background section spans the full width below both top columns
    const bgSection = container
      .querySelector('[data-testid="background-items"]')
      ?.closest('.col-span-full');
    expect(bgSection).not.toBeNull();
    expect(bgSection).not.toBe(previewCell);
    expect(bgSection?.parentElement).toBe(previewCell?.parentElement);
    expect(bgSection?.parentElement?.className).toContain('md:grid-cols-2');
    expect(bgSection?.querySelector('[data-testid="webcam-preview"]')).toBeNull();
  });

  it('omits the background UI when backgrounds are unsupported', async () => {
    h.isSupported = false;
    await renderModal(root);

    const preview = container.querySelector('[data-testid="webcam-preview"]');
    expect(preview).not.toBeNull();
    expect(container.querySelectorAll('[data-testid="webcam-preview"]')).toHaveLength(1);
    expect(container.querySelector('[data-testid="background-items"]')).toBeNull();
    expect(container.querySelector('.col-span-full')).toBeNull();
  });

  it('disables Share when no camera is available', async () => {
    await renderModal(root, {
      selectedDeviceId: '',
      initialDevices: [],
    });

    const shareBtn = container.querySelector('[data-share-btn]') as HTMLButtonElement | null;
    expect(shareBtn).not.toBeNull();
    expect(shareBtn?.disabled).toBe(true);
  });
});
