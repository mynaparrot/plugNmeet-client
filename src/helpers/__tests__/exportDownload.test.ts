import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  buildUploadedFileDownloadUrl,
  closePendingDownloadTab,
  deliverDownloadToTab,
  openPendingDownloadTab,
} from '../exportDownload';

const serverUrl = 'https://meet.example.com';

type FakeTab = { location: { href: string }; close: ReturnType<typeof vi.fn> };

const fakeTab = (): FakeTab => ({ location: { href: 'about:blank' }, close: vi.fn() });

const asTab = (tab: FakeTab) => tab as unknown as Window;

const fakeDocument = () => {
  const appended: { src: string; remove: ReturnType<typeof vi.fn> }[] = [];
  const createElement = vi.fn(() => ({
    style: {} as CSSStyleDeclaration,
    src: '',
    setAttribute: vi.fn(),
    remove: vi.fn(),
  }));
  const appendChild = vi.fn((el: { src: string; remove: ReturnType<typeof vi.fn> }) => {
    appended.push(el);
  });
  return { doc: { createElement, body: { appendChild } }, appended, createElement };
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('buildUploadedFileDownloadUrl', () => {
  it('builds the b-server download URL with the path encoded as one segment', () => {
    expect(buildUploadedFileDownloadUrl(serverUrl, 'room-1/my export #1.pdf')).toBe(
      'https://meet.example.com/download/uploadedFile/room-1%2Fmy%20export%20%231.pdf',
    );
  });

  it('encodes unicode and reserved characters', () => {
    expect(buildUploadedFileDownloadUrl(serverUrl, 'room-1/ünïcode & file+name.pdf')).toBe(
      'https://meet.example.com/download/uploadedFile/room-1%2F%C3%BCn%C3%AFcode%20%26%20file%2Bname.pdf',
    );
  });
});

describe('openPendingDownloadTab', () => {
  it('opens a blank tab and drops the opener reference', () => {
    const tab = fakeTab();
    const open = vi.fn(() => tab);
    vi.stubGlobal('window', { open });

    expect(openPendingDownloadTab()).toBe(tab);
    expect(open).toHaveBeenCalledWith('', '_blank');
    expect((tab as unknown as { opener: unknown }).opener).toBeNull();
  });

  it('returns null when the popup is blocked', () => {
    vi.stubGlobal('window', { open: vi.fn(() => null) });

    expect(openPendingDownloadTab()).toBeNull();
  });

  it('returns null when window.open throws', () => {
    vi.stubGlobal('window', {
      open: vi.fn(() => {
        throw new Error('popup blocked by policy');
      }),
    });

    expect(openPendingDownloadTab()).toBeNull();
  });
});

describe('deliverDownloadToTab', () => {
  it('navigates the pre-opened tab to the download URL', () => {
    const { doc, appended } = fakeDocument();
    vi.stubGlobal('document', doc);
    const tab = fakeTab();

    deliverDownloadToTab(asTab(tab), 'https://meet.example.com/download/uploadedFile/a.pdf');

    expect(tab.location.href).toBe('https://meet.example.com/download/uploadedFile/a.pdf');
    expect(tab.close).not.toHaveBeenCalled();
    expect(appended).toHaveLength(0);
  });

  it('closes the tab when the export produced no URL', () => {
    const { doc, appended } = fakeDocument();
    vi.stubGlobal('document', doc);
    const tab = fakeTab();

    deliverDownloadToTab(asTab(tab), null);

    expect(tab.location.href).toBe('about:blank');
    expect(tab.close).toHaveBeenCalledOnce();
    expect(appended).toHaveLength(0);
  });

  it('falls back to a hidden iframe when the popup was blocked', () => {
    const { doc, appended } = fakeDocument();
    vi.stubGlobal('document', doc);
    vi.useFakeTimers();

    deliverDownloadToTab(null, 'https://meet.example.com/download/uploadedFile/a.pdf');

    expect(appended).toHaveLength(1);
    expect(appended[0].src).toBe('https://meet.example.com/download/uploadedFile/a.pdf');
    expect(doc.body.appendChild).toHaveBeenCalledOnce();

    vi.runAllTimers();
    expect(appended[0].remove).toHaveBeenCalledOnce();
  });

  it('does nothing when both the tab and the URL are missing', () => {
    const { doc, appended } = fakeDocument();
    vi.stubGlobal('document', doc);

    deliverDownloadToTab(null, null);

    expect(appended).toHaveLength(0);
  });

  it('closes the tab and falls back to an iframe when navigation throws', () => {
    const { doc, appended } = fakeDocument();
    vi.stubGlobal('document', doc);
    vi.useFakeTimers();
    const tab = fakeTab();
    Object.defineProperty(tab, 'location', {
      get() {
        throw new Error('blocked');
      },
    });

    deliverDownloadToTab(asTab(tab), 'https://meet.example.com/download/uploadedFile/a.pdf');

    expect(tab.close).toHaveBeenCalledOnce();
    expect(appended).toHaveLength(1);
  });
});

describe('closePendingDownloadTab', () => {
  it('ignores a missing tab and a tab that refuses to close', () => {
    expect(() => closePendingDownloadTab(null)).not.toThrow();

    const tab = {
      close: vi.fn(() => {
        throw new Error('gone');
      }),
    };
    expect(() => closePendingDownloadTab(tab as unknown as Window)).not.toThrow();
  });
});
