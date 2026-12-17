import './notepadWriteCue.css';

/*
 * Local-only cue for a successful `notepad_write`: the blocks that write
 * produced get a short settle-in and a temporary accent, then it fades away.
 * Nothing here is synced or persisted, so only the browser that ran the tool
 * sees it.
 */

const CONTAINER_SELECTOR = '.bn-container.notepad-editor';
const CUE_CLASS = 'notepad-agent-write-cue';
const FADE_CLASS = 'notepad-agent-write-cue-fading';
/** The accent holds this long, then fades out over the shorter window. */
const CUE_HOLD_MS = 2000;
const CUE_FADE_MS = 400;
/** Fallback so the frame wait still resolves in a background tab. */
const FRAME_FALLBACK_MS = 50;

let activeCleanup: (() => void) | null = null;

/** Cancels the cue on screen, if any. Idempotent. */
export const clearNotepadWriteCue = () => {
  const cleanup = activeCleanup;
  activeCleanup = null;
  cleanup?.();
};

/**
 * A block's own content element. BlockNote nests child blocks inside their
 * parent, so a deeper `.bn-block-content` belongs to another block: only the
 * one whose nearest `[data-id]` ancestor is this block counts.
 */
const ownContent = (block: Element, id: string): HTMLElement | null =>
  Array.from(block.querySelectorAll<HTMLElement>('.bn-block-content')).find(
    (content) => content.closest('[data-id]')?.getAttribute('data-id') === id,
  ) ?? null;

/** Matches ids by attribute value, so no CSS selector escaping is needed. */
const findCueTargets = (blockIds: string[]): HTMLElement[] => {
  const container = document.querySelector(CONTAINER_SELECTOR);
  if (!container) {
    return [];
  }
  const blocks = Array.from(container.querySelectorAll<HTMLElement>('[data-id]'));
  const targets: HTMLElement[] = [];
  for (const id of blockIds) {
    let content: HTMLElement | null = null;
    for (const block of blocks) {
      if (block.getAttribute('data-id') !== id) {
        continue;
      }
      content = ownContent(block, id);
      if (content) {
        break;
      }
    }
    if (content && !targets.includes(content)) {
      targets.push(content);
    }
  }
  return targets;
};

/**
 * Highlights the blocks a successful write just produced, replacing any cue
 * still showing from an earlier write. Ids are the editor's block ids.
 */
export const highlightNotepadWrite = (blockIds: string[]) => {
  clearNotepadWriteCue();
  if (typeof document === 'undefined' || blockIds.length === 0) {
    return;
  }

  const reducedMotion =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  let frame = 0;
  let elements: HTMLElement[] = [];
  let applied = false;
  let disposed = false;
  const timers: ReturnType<typeof setTimeout>[] = [];

  const cleanup = () => {
    if (disposed) {
      return;
    }
    disposed = true;
    if (activeCleanup === cleanup) {
      activeCleanup = null;
    }
    if (frame && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(frame);
    }
    timers.forEach((timer) => clearTimeout(timer));
    elements.forEach((element) => element.classList.remove(CUE_CLASS, FADE_CLASS));
    elements = [];
  };
  activeCleanup = cleanup;

  // The blocks are rendered by the write that just committed, so the cue waits
  // one frame before looking them up.
  const apply = () => {
    if (applied || disposed) {
      return;
    }
    applied = true;
    if (frame && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(frame);
    }
    elements = findCueTargets(blockIds);
    if (elements.length === 0) {
      cleanup();
      return;
    }
    elements[0].scrollIntoView?.({
      block: 'nearest',
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
    elements.forEach((element) => element.classList.add(CUE_CLASS));
    timers.push(
      setTimeout(() => {
        elements.forEach((element) => element.classList.add(FADE_CLASS));
        timers.push(setTimeout(cleanup, CUE_FADE_MS));
      }, CUE_HOLD_MS),
    );
  };

  if (typeof requestAnimationFrame === 'function') {
    frame = requestAnimationFrame(apply);
    // A hidden tab throttles frames, so the cue must not depend on one.
    timers.push(setTimeout(apply, FRAME_FALLBACK_MS));
  } else {
    apply();
  }
};
