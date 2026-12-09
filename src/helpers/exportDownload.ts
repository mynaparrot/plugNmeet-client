/**
 * Delivery helpers for exports handed straight to the browser (AI agent
 * sessions), where the server also sends the chat message to that user only.
 */

/** Absolute download URL for a b-server uploaded file; same convention as chat. */
export const buildUploadedFileDownloadUrl = (serverUrl: string, filePath: string): string =>
  `${serverUrl}/download/uploadedFile/${encodeURIComponent(filePath)}`;

/** Hidden iframe lifetime: long enough for the browser to start the download. */
const IFRAME_CLEANUP_DELAY_MS = 60_000;

/**
 * Opens the blank tab that a later download navigates. Must run inside the click
 * handler so browsers treat it as user initiated; returns null when blocked.
 */
export const openPendingDownloadTab = (): Window | null => {
  try {
    const tab = window.open('', '_blank');
    if (tab) {
      // The download target has no business reaching back into the meeting tab.
      tab.opener = null;
    }
    return tab;
  } catch {
    // Some environments throw instead of returning null; the caller's iframe
    // fallback still delivers the file.
    return null;
  }
};

export const closePendingDownloadTab = (tab: Window | null) => {
  try {
    tab?.close();
  } catch {
    // A tab we no longer own; nothing to clean up.
  }
};

const downloadWithoutTab = (url: string) => {
  const iframe = document.createElement('iframe');
  iframe.style.display = 'none';
  iframe.setAttribute('aria-hidden', 'true');
  iframe.src = url;
  document.body.appendChild(iframe);
  setTimeout(() => iframe.remove(), IFRAME_CLEANUP_DELAY_MS);
};

/**
 * Sends the exported file to the pre-opened tab, or to a hidden iframe when the
 * popup was blocked. A missing URL means the export failed: clean up and stay.
 */
export const deliverDownloadToTab = (tab: Window | null, url: string | null) => {
  if (!url) {
    closePendingDownloadTab(tab);
    return;
  }
  if (tab) {
    try {
      tab.location.href = url;
      return;
    } catch {
      closePendingDownloadTab(tab);
    }
  }
  downloadWithoutTab(url);
};
