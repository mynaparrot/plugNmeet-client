import { renderDiagramToSVG } from '@blocknote/diagram-block';

import { store } from '../../../../store';
import {
  setActiveSidePanel,
  updateIsActiveSharedNotePad,
} from '../../../../store/slices/bottomIconsActivitySlice';
import {
  getSharedNotepadPlacement,
  isWorkspaceLockConfirmed,
} from '../../../../helpers/aiAgentSession';
import {
  getNotepadController,
  type NotepadBlockSummary,
  type NotepadController,
  type NotepadExternalWriteMode,
} from '../../../shared-notepad/NotepadController';
import { beginAgentNotepadTool, endAgentNotepadTool, pushNotepadScene } from './notepadSync';
import { highlightNotepadWrite } from './notepadWriteCue';

const WRITE_MODES: NotepadExternalWriteMode[] = [
  'replace',
  'append',
  'insert_section',
  'replace_block',
];

/** The notepad is opened by the server and mounted lazily, so both wait a bit. */
const WAIT_STEP_MS = 50;
/** Long enough for the lazy BlockNote bundle plus hydration of a large pad. */
const WAIT_TIMEOUT_MS = 8000;
/** Fallback so the frame wait still resolves in a background tab. */
const FRAME_FALLBACK_MS = 50;
/** One deadline for the whole Mermaid validation of a write. */
const MERMAID_VALIDATION_TIMEOUT_MS = 8000;

const NOT_ALLOWED = 'The shared notepad is not allowed in this room.';
const NOT_OPENED = 'The shared notepad could not be opened in this room.';
const NOT_READABLE = 'The shared notepad could not be read right now.';

/**
 * The lock broadcast and the delegated tool call travel on different subjects,
 * so a write waits a moment for the lock to reach this client.
 */
const LOCK_TIMEOUT_MS = 3000;
const LOCK_POLL_MS = 100;

const NOTEPAD_LOCK_MISSING_ERROR =
  'The shared notepad is not locked for the participant yet; retry the same tool once.';

const isWriteMode = (value: unknown): value is NotepadExternalWriteMode =>
  typeof value === 'string' && (WRITE_MODES as string[]).includes(value);

/** A code fence line: the fence run plus an optional info string. */
const FENCE_LINE = /^ {0,3}(`{3,}|~{3,})[ \t]*(.*)$/;

/**
 * The Mermaid source of every `mermaid` fenced block in the agent's markdown.
 * A fence inside another code block is content, not a diagram, and a fence the
 * model never closed still becomes a diagram block in the editor.
 */
const mermaidSources = (markdown: string): string[] => {
  const sources: string[] = [];
  let open: { fence: string; mermaid: boolean; lines: string[] } | null = null;

  for (const line of markdown.split('\n')) {
    const fence = FENCE_LINE.exec(line);
    const run = fence?.[1] ?? '';
    const info = fence?.[2]?.trim() ?? '';
    if (open) {
      // A closing fence repeats the opening character, is at least as long and
      // carries no info string.
      if (run.startsWith(open.fence[0]) && run.length >= open.fence.length && !info) {
        if (open.mermaid) {
          sources.push(open.lines.join('\n'));
        }
        open = null;
      } else {
        open.lines.push(line);
      }
      continue;
    }
    if (fence) {
      open = {
        fence: run,
        mermaid: info.split(/\s+/)[0].toLowerCase() === 'mermaid',
        lines: [],
      };
    }
  }
  if (open?.mermaid) {
    sources.push(open.lines.join('\n'));
  }
  return sources;
};

/**
 * Mermaid's own parse error for one diagram source, or null when it parses.
 * `renderDiagramToSVG` validates the source without rasterizing it; anything it
 * throws is an environment failure, so the write is not blocked on it.
 */
const mermaidParseError = async (source: string): Promise<string | null> => {
  try {
    return (await renderDiagramToSVG(source)).error ?? null;
  } catch {
    return null;
  }
};

/** Validates every diagram source in order; the first parse error ends the run. */
const mermaidParseErrorIn = async (sources: string[]): Promise<string | null> => {
  for (const source of sources) {
    const parseError = await mermaidParseError(source);
    if (parseError) {
      return parseError;
    }
  }
  return null;
};

/**
 * Validates the diagram sources under one overall deadline, so a hung or very
 * slow renderer cannot stall the tool call: a validation that runs out of time
 * is skipped and the write proceeds, as it does on an environment failure.
 */
const validateMermaidSources = async (sources: string[]): Promise<string | null> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), MERMAID_VALIDATION_TIMEOUT_MS);
  });
  try {
    return await Promise.race([mermaidParseErrorIn(sources), timeout]);
  } finally {
    clearTimeout(timer);
  }
};

const notepadFeatures = () =>
  store.getState().session.currentRoom.metadata?.roomFeatures?.sharedNotePadFeatures;

const waitUntil = async (done: () => boolean): Promise<boolean> => {
  const deadline = Date.now() + WAIT_TIMEOUT_MS;
  while (!done()) {
    if (Date.now() >= deadline) {
      return false;
    }
    await new Promise((resolve) => setTimeout(resolve, WAIT_STEP_MS));
  }
  return true;
};

/** Lets the freshly mounted BlockNote view flush its first render. */
const nextFrame = (): Promise<void> => {
  if (typeof requestAnimationFrame !== 'function') {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, FRAME_FALLBACK_MS);
    requestAnimationFrame(() => {
      clearTimeout(timer);
      resolve();
    });
  });
};

/** Syncs the lazily mounted editor and waits until it is usable. */
const prepareController = async (
  controller: NotepadController,
  ready: (controller: NotepadController) => boolean,
): Promise<boolean> => {
  await controller.sync();
  if (!(await waitUntil(() => ready(controller)))) {
    return false;
  }
  // The editor registers its reader/applier before its DOM view has painted;
  // the call must not land on an empty view.
  await nextFrame();
  return true;
};

/**
 * Waits (bounded) until the notepad lock is confirmed on this client. Returns
 * the reason a write must not start, or null once the pad is locked for the
 * participants; an already locked pad passes on the first check.
 */
const waitForNotepadLock = async (): Promise<string | null> => {
  const deadline = Date.now() + LOCK_TIMEOUT_MS;
  while (!isWorkspaceLockConfirmed(store.getState(), 'lockSharedNotepad')) {
    if (Date.now() >= deadline) {
      return NOTEPAD_LOCK_MISSING_ERROR;
    }
    await new Promise((resolve) => setTimeout(resolve, LOCK_POLL_MS));
  }
  return null;
};

/** Activates the pad for this client and waits until it can be written. */
const openNotepad = async (
  ready: (controller: NotepadController) => boolean,
): Promise<{ controller: NotepadController; error?: string }> => {
  const controller = getNotepadController();
  if (!notepadFeatures()?.isAllow) {
    return { controller, error: NOT_ALLOWED };
  }

  // b-server activates the notepad before dispatching the call, so the metadata
  // broadcast that announces it may still be in flight.
  if (!(await waitUntil(() => notepadFeatures()?.isActive === true))) {
    return { controller, error: NOT_OPENED };
  }

  store.dispatch(updateIsActiveSharedNotePad(true));

  // A side-docked pad lives in the side panel slot, so a participant who switched
  // to participants/polls must see it come back instead of just turning active.
  // The central pad must never steal that slot.
  const state = store.getState();
  if (
    getSharedNotepadPlacement(state) === 'side' &&
    state.bottomIconsActivity?.activeSidePanel !== 'SHARED_NOTEPAD'
  ) {
    store.dispatch(setActiveSidePanel('SHARED_NOTEPAD'));
  }

  if (!(await prepareController(controller, ready))) {
    return { controller, error: NOT_OPENED };
  }
  return { controller };
};

const blockSummary = (block: NotepadBlockSummary, author: 'agent' | 'participant') => {
  const summary: Record<string, unknown> = {
    id: block.id,
    type: block.type,
    text: block.text,
    markdown: block.markdown,
    author,
  };
  // The prompt line the participant replaced, so the agent can compare.
  if (author === 'participant' && block.originalText) {
    summary.original_agent_text = block.originalText;
  }
  return summary;
};

/**
 * `notepad_write` client tool: writes markdown into the shared notepad of the
 * delegate client. Arguments come straight from the model, so everything is
 * validated before touching the document.
 */
export const executeNotepadWriteTool = async (
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> => {
  const { markdown, heading, block_id } = args;
  // The model often omits `mode`; appending is the safe, expected default.
  const mode = args.mode === undefined || args.mode === '' ? 'append' : args.mode;

  if (!isWriteMode(mode)) {
    return {
      ok: false,
      length: 0,
      error: 'mode must be one of: replace, append, insert_section, replace_block.',
    };
  }
  if (typeof markdown !== 'string' || markdown.trim().length === 0) {
    return { ok: false, length: 0, mode, error: 'markdown must be a non-empty string.' };
  }
  if (heading !== undefined && typeof heading !== 'string') {
    return { ok: false, length: 0, mode, error: 'heading must be a string.' };
  }
  // In-place marking only makes sense on a block the agent has read.
  const blockId = typeof block_id === 'string' ? block_id.trim() : '';
  if (mode === 'replace_block' && !blockId) {
    return {
      ok: false,
      length: 0,
      mode,
      error: 'block_id is required when mode is replace_block.',
    };
  }

  // The model cannot see the rendered diagram, so a syntax error would only
  // show up in the participant's UI: check every Mermaid block before writing.
  const parseError = await validateMermaidSources(mermaidSources(markdown));
  if (parseError) {
    return {
      ok: false,
      length: 0,
      mode,
      error: `Mermaid parse error in the diagram: ${parseError}. Fix the diagram syntax and call notepad_write again.`,
    };
  }

  // b-server locks the pad before dispatching this call, but the lock broadcast
  // may still be in flight: writing first would race the participant's editor.
  const lockError = await waitForNotepadLock();
  if (lockError) {
    return { ok: false, length: 0, mode, error: lockError };
  }

  // Opening the pad mounts and hydrates it, which looks like a participant edit
  // to the sync loop: keep the tool's own write out of the model's input.
  beginAgentNotepadTool();
  try {
    const { controller, error } = await openNotepad((c) => c.isReadyForExternalWrite());
    if (error) {
      return { ok: false, length: 0, mode, error };
    }

    const res = controller.applyExternalWrite(
      mode,
      markdown,
      typeof heading === 'string' && heading.trim() ? heading : undefined,
      mode === 'replace_block' ? blockId : undefined,
    );
    // Local-only cue; the block ids stay out of the model-facing result.
    if (res.ok) {
      highlightNotepadWrite(res.blockIds ?? []);
    }
    const content = res.ok ? controller.readContent() : null;

    return {
      ok: res.ok,
      length: res.length,
      mode,
      ...(content
        ? {
            participant_count: content.participantBlocks.length,
            agent_count: content.externalBlocks.length,
          }
        : {}),
      ...(res.error ? { error: res.error } : {}),
    };
  } finally {
    endAgentNotepadTool();
  }
};

/**
 * `notepad_read` client tool: reports the notepad split by author, so the agent
 * can review what the participant wrote or changed against its own prompts.
 * Reading runs in the background, so it never opens or activates the pad.
 */
export const executeNotepadReadTool = async (
  _args: Record<string, unknown>,
): Promise<Record<string, unknown>> => {
  const features = notepadFeatures();
  if (!features?.isAllow) {
    return { ok: false, error: NOT_ALLOWED };
  }
  // Nothing to read before the server activates the pad, and waiting for it
  // would block the turn.
  if (!features.isActive) {
    return {
      ok: true,
      markdown: '',
      total_blocks: 0,
      participant_count: 0,
      agent_count: 0,
      participant_blocks: [],
      agent_blocks: [],
    };
  }

  const controller = getNotepadController();
  if (!(await prepareController(controller, (c) => c.isReadyForExternalRead()))) {
    return { ok: false, error: NOT_READABLE };
  }

  const content = controller.readContent();
  if (!content) {
    return { ok: false, error: NOT_READABLE };
  }

  // The server frames this as untrusted notepad data for the current turn.
  pushNotepadScene('notepad_read');

  return {
    ok: true,
    markdown: content.markdown,
    total_blocks: content.blocks.length,
    participant_count: content.participantBlocks.length,
    agent_count: content.externalBlocks.length,
    participant_blocks: content.participantBlocks.map((block) =>
      blockSummary(block, 'participant'),
    ),
    agent_blocks: content.externalBlocks.map((block) => blockSummary(block, 'agent')),
  };
};
