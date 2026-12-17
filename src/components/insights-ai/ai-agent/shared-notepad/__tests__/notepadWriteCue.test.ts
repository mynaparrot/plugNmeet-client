// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearNotepadWriteCue, highlightNotepadWrite } from '../notepadWriteCue';

/*
 * The cue is local decoration on the BlockNote DOM the write already rendered,
 * so these tests build the real wrapper structure (`data-id` on the outer and
 * the block container, children nested inside their parent) and check the
 * classes and timers it applies.
 */

const CUE = 'notepad-agent-write-cue';
const FADE = 'notepad-agent-write-cue-fading';

const makeBlock = (id: string, nestedId?: string): HTMLElement => {
  const outer = document.createElement('div');
  outer.className = 'bn-block-outer';
  outer.setAttribute('data-node-type', 'blockOuter');
  outer.setAttribute('data-id', id);

  const block = document.createElement('div');
  block.className = 'bn-block';
  block.setAttribute('data-node-type', 'blockContainer');
  block.setAttribute('data-id', id);

  const content = document.createElement('div');
  content.className = 'bn-block-content';
  content.setAttribute('data-content-type', 'paragraph');
  block.appendChild(content);

  const group = document.createElement('div');
  group.className = 'bn-block-group';
  block.appendChild(group);
  outer.appendChild(block);

  if (nestedId) {
    group.appendChild(makeBlock(nestedId));
  }
  return outer;
};

let container: HTMLElement;

const contentOf = (id: string): HTMLElement => {
  const found = Array.from(container.querySelectorAll<HTMLElement>('.bn-block-content')).find(
    (element) => element.closest('[data-id]')?.getAttribute('data-id') === id,
  );
  if (!found) {
    throw new Error(`no content element for block ${id}`);
  }
  return found;
};

beforeEach(() => {
  vi.useFakeTimers();
  container = document.createElement('div');
  container.className = 'bn-root bn-container notepad-editor';
  container.setAttribute('data-color-scheme', 'light');
  container.appendChild(makeBlock('a'));
  container.appendChild(makeBlock('b', 'c'));
  document.body.appendChild(container);
});

afterEach(() => {
  clearNotepadWriteCue();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('highlightNotepadWrite', () => {
  it('cues only the blocks the write produced, once they are rendered', async () => {
    highlightNotepadWrite(['b']);

    // The blocks land in the DOM on the next frame, never before it.
    expect(contentOf('b').classList.contains(CUE)).toBe(false);

    await vi.advanceTimersByTimeAsync(100);

    expect(contentOf('b').classList.contains(CUE)).toBe(true);
    expect(contentOf('a').classList.contains(CUE)).toBe(false);
    // The nested block belongs to another block, so it is not part of the cue.
    expect(contentOf('c').classList.contains(CUE)).toBe(false);
  });

  it('holds the accent, fades it out, then removes the classes', async () => {
    highlightNotepadWrite(['b']);
    await vi.advanceTimersByTimeAsync(100);
    const content = contentOf('b');
    expect(content.classList.contains(CUE)).toBe(true);

    await vi.advanceTimersByTimeAsync(1000);
    expect(content.classList.contains(CUE)).toBe(true);
    expect(content.classList.contains(FADE)).toBe(false);

    await vi.advanceTimersByTimeAsync(1000);
    expect(content.classList.contains(FADE)).toBe(true);

    await vi.advanceTimersByTimeAsync(500);
    expect(content.classList.contains(CUE)).toBe(false);
    expect(content.classList.contains(FADE)).toBe(false);
  });

  it('cancels the previous cue when a later write arrives', async () => {
    highlightNotepadWrite(['a']);
    await vi.advanceTimersByTimeAsync(100);
    expect(contentOf('a').classList.contains(CUE)).toBe(true);

    highlightNotepadWrite(['b']);
    // The old cue goes away at once, not when its own timer fires.
    expect(contentOf('a').classList.contains(CUE)).toBe(false);

    await vi.advanceTimersByTimeAsync(100);
    expect(contentOf('b').classList.contains(CUE)).toBe(true);

    // Past the first cue's own timers: nothing comes back on the old block.
    await vi.advanceTimersByTimeAsync(1900);
    expect(contentOf('a').classList.contains(CUE)).toBe(false);
    expect(contentOf('a').classList.contains(FADE)).toBe(false);
    expect(contentOf('b').classList.contains(CUE)).toBe(true);
  });

  it('cleans up safely when the blocks were unmounted', async () => {
    highlightNotepadWrite(['b']);
    await vi.advanceTimersByTimeAsync(100);
    const content = contentOf('b');

    container.remove();
    expect(() => clearNotepadWriteCue()).not.toThrow();
    expect(() => clearNotepadWriteCue()).not.toThrow();
    expect(content.classList.contains(CUE)).toBe(false);

    await vi.advanceTimersByTimeAsync(4000);
    expect(content.classList.contains(CUE)).toBe(false);
  });

  it('does nothing while the notepad is not mounted or has no ids', async () => {
    // Same block structure, but outside the notepad container it belongs to.
    const orphan = makeBlock('b');
    document.body.appendChild(orphan);
    container.remove();

    expect(() => highlightNotepadWrite(['b'])).not.toThrow();
    expect(() => highlightNotepadWrite([])).not.toThrow();
    await vi.advanceTimersByTimeAsync(100);

    expect(orphan.querySelector('.bn-block-content')?.classList.contains(CUE) ?? false).toBe(false);
  });

  it('skips the entrance and smooth scrolling under reduced motion', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const scrollIntoView = vi.fn();
    contentOf('b').scrollIntoView = scrollIntoView;

    highlightNotepadWrite(['b']);
    await vi.advanceTimersByTimeAsync(100);

    expect(contentOf('b').classList.contains(CUE)).toBe(true);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest', behavior: 'auto' });
  });

  it('reveals the first written block with a smooth scroll by default', async () => {
    const scrollIntoView = vi.fn();
    contentOf('b').scrollIntoView = scrollIntoView;
    contentOf('a').scrollIntoView = vi.fn();

    highlightNotepadWrite(['b', 'a']);
    await vi.advanceTimersByTimeAsync(100);

    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest', behavior: 'smooth' });
    expect(contentOf('a').classList.contains(CUE)).toBe(true);
  });
});
