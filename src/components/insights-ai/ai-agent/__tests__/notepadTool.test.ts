import { beforeEach, describe, expect, it, vi } from 'vitest';

/*
 * `notepad_write` / `notepad_read` run in the delegate's browser: for a write the
 * server has already activated the notepad, but the metadata broadcast and the
 * lazily mounted editor both arrive later. A read may also run while the pad is
 * still inactive. Only the store, the controller and the scene push are stubbed.
 */

const hoisted = vi.hoisted(() => ({
  roomState: { current: {} as Record<string, unknown> },
  dispatch: vi.fn(),
  pushScene: vi.fn(() => true),
  beginTool: vi.fn(),
  endTool: vi.fn(),
  highlightWrite: vi.fn(),
  renderDiagram: vi.fn(
    async (): Promise<
      { image: { data: string; width: number; height: number } } | { error: string }
    > => ({
      image: { data: '', width: 1, height: 1 },
    }),
  ),
  controller: {
    sync: vi.fn(async () => undefined),
    isReadyForExternalWrite: vi.fn(() => true),
    isReadyForExternalRead: vi.fn(() => true),
    applyExternalWrite: vi.fn(
      (): { ok: boolean; length: number; error?: string; blockIds?: string[] } => ({
        ok: true,
        length: 12,
      }),
    ),
    readContent: vi.fn((): unknown => null),
  },
}));

const {
  roomState,
  dispatch,
  controller,
  pushScene,
  beginTool,
  endTool,
  highlightWrite,
  renderDiagram,
} = hoisted;

type NotepadFeatures = { isAllow: boolean; isActive: boolean };

const setNotepadFeatures = (
  features: NotepadFeatures,
  activity?: Record<string, unknown>,
  roomMetadata?: Record<string, unknown>,
) => {
  const roomFeatures = (roomMetadata?.roomFeatures ?? {}) as Record<string, unknown>;
  roomState.current = {
    session: {
      currentRoom: {
        metadata: {
          // The agent locked the pad before dispatching: the delegate's own
          // client sees the lock on the room default and on its user.
          defaultLockSettings: { lockSharedNotepad: true },
          ...roomMetadata,
          roomFeatures: { ...roomFeatures, sharedNotePadFeatures: features },
        },
      },
    },
    participants: { ids: [], entities: {} },
    ...(activity ? { bottomIconsActivity: activity } : {}),
  };
};

/** Flips the room default pad lock, as the lock broadcast does. */
const setNotepadLock = (locked: boolean) => {
  const state = roomState.current as {
    session: {
      currentRoom: { metadata: { defaultLockSettings: { lockSharedNotepad: boolean } } };
    };
  };
  state.session.currentRoom.metadata.defaultLockSettings.lockSharedNotepad = locked;
};

const centralWorkspaceMetadata = {
  isBreakoutRoom: true,
  roomFeatures: {
    whiteboardFeatures: { isAllow: false },
    insightsFeatures: { aiAgentFeatures: { isAllow: true } },
  },
};

const features = (): NotepadFeatures =>
  (
    roomState.current as {
      session: {
        currentRoom: { metadata: { roomFeatures: { sharedNotePadFeatures: NotepadFeatures } } };
      };
    }
  ).session.currentRoom.metadata.roomFeatures.sharedNotePadFeatures;

const block = (over: Record<string, unknown>) => ({
  id: 'b1',
  type: 'paragraph',
  text: 'text',
  markdown: 'text',
  author: 'participant',
  ...over,
});

const snapshot = {
  markdown: '# Notes',
  blocks: [
    block({ id: 'b1', text: '1. I ___ (go)', author: 'external' }),
    block({ id: 'b2', text: '1. I went', author: 'participant', originalText: '1. I ___ (go)' }),
  ],
  externalBlocks: [block({ id: 'b1', text: '1. I ___ (go)', author: 'external' })],
  participantBlocks: [
    block({ id: 'b2', text: '1. I went', author: 'participant', originalText: '1. I ___ (go)' }),
  ],
};

vi.mock('../../../../store', () => ({
  store: { getState: () => hoisted.roomState.current, dispatch: hoisted.dispatch },
}));

// Mermaid needs a browser to render; the tool only asks it whether the source
// parses, so the diagram renderer is stubbed.
vi.mock('@blocknote/diagram-block', () => ({
  renderDiagramToSVG: hoisted.renderDiagram,
}));

vi.mock('../../../../store/slices/bottomIconsActivitySlice', () => ({
  updateIsActiveSharedNotePad: (payload: boolean) => ({ type: 'notepad-active', payload }),
  setActiveSidePanel: (payload: string) => ({ type: 'side-panel', payload }),
}));

vi.mock('../../../shared-notepad/NotepadController', () => ({
  getNotepadController: () => hoisted.controller,
}));

vi.mock('../shared-notepad/notepadSync', () => ({
  pushNotepadScene: hoisted.pushScene,
  beginAgentNotepadTool: hoisted.beginTool,
  endAgentNotepadTool: hoisted.endTool,
}));

vi.mock('../shared-notepad/notepadWriteCue', () => ({
  highlightNotepadWrite: hoisted.highlightWrite,
}));

import { executeNotepadReadTool, executeNotepadWriteTool } from '../shared-notepad/notepadTool';

beforeEach(() => {
  vi.clearAllMocks();
  renderDiagram.mockResolvedValue({ image: { data: '', width: 1, height: 1 } });
  controller.isReadyForExternalWrite.mockReturnValue(true);
  controller.isReadyForExternalRead.mockReturnValue(true);
  controller.applyExternalWrite.mockReturnValue({ ok: true, length: 12 });
  controller.readContent.mockReturnValue(null);
});

describe('notepad_write', () => {
  it('refuses the write when the room does not allow the notepad', async () => {
    setNotepadFeatures({ isAllow: false, isActive: false });

    const res = await executeNotepadWriteTool({ mode: 'append', markdown: '- item' });

    expect(res).toMatchObject({
      ok: false,
      error: 'The shared notepad is not allowed in this room.',
    });
    expect(controller.sync).not.toHaveBeenCalled();
    expect(controller.applyExternalWrite).not.toHaveBeenCalled();
  });

  it('waits for the server activation, opens the pad and writes', async () => {
    vi.useFakeTimers();
    setNotepadFeatures({ isAllow: true, isActive: false });

    const pending = executeNotepadWriteTool({ mode: 'append', markdown: '# Notes' });
    await vi.advanceTimersByTimeAsync(100);
    // The metadata broadcast from the server activation is still in flight.
    expect(controller.applyExternalWrite).not.toHaveBeenCalled();

    features().isActive = true;
    await vi.advanceTimersByTimeAsync(100);
    const res = await pending;

    expect(dispatch).toHaveBeenCalledWith({ type: 'notepad-active', payload: true });
    expect(controller.sync).toHaveBeenCalled();
    expect(controller.applyExternalWrite).toHaveBeenCalledWith(
      'append',
      '# Notes',
      undefined,
      undefined,
    );
    expect(res).toMatchObject({ ok: true, length: 12, mode: 'append' });
    vi.useRealTimers();
  });

  it('waits for the notepad lock before writing', async () => {
    vi.useFakeTimers();
    setNotepadFeatures({ isAllow: true, isActive: true }, undefined, {
      defaultLockSettings: { lockSharedNotepad: false },
    });

    const pending = executeNotepadWriteTool({ mode: 'append', markdown: '# Notes' });
    await vi.advanceTimersByTimeAsync(200);
    // The lock broadcast from the server has not reached this client yet.
    expect(controller.applyExternalWrite).not.toHaveBeenCalled();

    setNotepadLock(true);
    await vi.advanceTimersByTimeAsync(200);
    const res = await pending;

    expect(controller.applyExternalWrite).toHaveBeenCalledWith(
      'append',
      '# Notes',
      undefined,
      undefined,
    );
    expect(res).toMatchObject({ ok: true, length: 12, mode: 'append' });
    vi.useRealTimers();
  });

  it('refuses to write while the notepad lock never confirms', async () => {
    vi.useFakeTimers();
    setNotepadFeatures({ isAllow: true, isActive: true }, undefined, {
      defaultLockSettings: { lockSharedNotepad: false },
    });

    const pending = executeNotepadWriteTool({ mode: 'append', markdown: '# Notes' });
    await vi.advanceTimersByTimeAsync(3500);
    const res = await pending;
    vi.useRealTimers();

    expect(res).toMatchObject({ ok: false });
    expect(String(res.error)).toContain('not locked');
    expect(String(res.error)).toContain('retry the same tool');
    expect(controller.applyExternalWrite).not.toHaveBeenCalled();
    expect(beginTool).not.toHaveBeenCalled();
  });

  it('defaults mode to append when the model omits it', async () => {
    setNotepadFeatures({ isAllow: true, isActive: true });

    const res = await executeNotepadWriteTool({ markdown: '### Quick Review' });

    expect(controller.applyExternalWrite).toHaveBeenCalledWith(
      'append',
      '### Quick Review',
      undefined,
      undefined,
    );
    expect(res).toMatchObject({ ok: true, length: 12, mode: 'append' });
  });

  it('cues the written blocks locally without exposing their ids to the model', async () => {
    setNotepadFeatures({ isAllow: true, isActive: true });
    controller.applyExternalWrite.mockReturnValue({
      ok: true,
      length: 12,
      blockIds: ['b1', 'b2'],
    });

    const res = await executeNotepadWriteTool({ mode: 'append', markdown: '# Notes' });

    expect(highlightWrite).toHaveBeenCalledWith(['b1', 'b2']);
    expect(res).not.toHaveProperty('blockIds');
  });

  it('cues nothing when the write fails', async () => {
    setNotepadFeatures({ isAllow: true, isActive: true });
    controller.applyExternalWrite.mockReturnValue({ ok: false, length: 0, error: 'nope' });

    const res = await executeNotepadWriteTool({ mode: 'append', markdown: '# Notes' });

    expect(res).toMatchObject({ ok: false, error: 'nope' });
    expect(highlightWrite).not.toHaveBeenCalled();
  });

  it('reopens a docked pad that another side panel had replaced', async () => {
    setNotepadFeatures(
      { isAllow: true, isActive: true },
      {
        isSharedNotepadDocked: true,
        activeSidePanel: 'PARTICIPANTS',
      },
    );

    await executeNotepadWriteTool({ mode: 'append', markdown: '# Notes' });

    expect(dispatch).toHaveBeenCalledWith({ type: 'side-panel', payload: 'SHARED_NOTEPAD' });
  });

  it('leaves an already open pad panel alone, because the reducer would toggle it off', async () => {
    setNotepadFeatures(
      { isAllow: true, isActive: true },
      {
        isSharedNotepadDocked: true,
        activeSidePanel: 'SHARED_NOTEPAD',
      },
    );

    await executeNotepadWriteTool({ mode: 'append', markdown: '# Notes' });

    expect(dispatch).not.toHaveBeenCalledWith({ type: 'side-panel', payload: 'SHARED_NOTEPAD' });
  });

  it('does not take the side-panel slot when the central notepad workspace opens', async () => {
    setNotepadFeatures(
      { isAllow: true, isActive: true },
      { isSharedNotepadDocked: false, activeSidePanel: 'CHAT' },
      centralWorkspaceMetadata,
    );

    await executeNotepadWriteTool({ mode: 'append', markdown: '# Notes' });

    expect(dispatch).toHaveBeenCalledWith({ type: 'notepad-active', payload: true });
    expect(dispatch).not.toHaveBeenCalledWith({ type: 'side-panel', payload: 'SHARED_NOTEPAD' });
  });

  it('reopens a manually chosen side panel inside the notepad-only AI workspace', async () => {
    setNotepadFeatures(
      { isAllow: true, isActive: true },
      { isSharedNotepadDocked: true, activeSidePanel: 'PARTICIPANTS' },
      centralWorkspaceMetadata,
    );

    await executeNotepadWriteTool({ mode: 'append', markdown: '# Notes' });

    expect(dispatch).toHaveBeenCalledWith({ type: 'side-panel', payload: 'SHARED_NOTEPAD' });
  });

  it('waits for the lazily mounted editor to register its applier', async () => {
    vi.useFakeTimers();
    setNotepadFeatures({ isAllow: true, isActive: true });
    controller.isReadyForExternalWrite.mockReturnValue(false);

    const pending = executeNotepadWriteTool({
      mode: 'replace',
      markdown: '# Notes',
      heading: 'Recap',
    });
    await vi.advanceTimersByTimeAsync(200);
    expect(controller.applyExternalWrite).not.toHaveBeenCalled();

    controller.isReadyForExternalWrite.mockReturnValue(true);
    await vi.advanceTimersByTimeAsync(200);
    await pending;

    expect(controller.applyExternalWrite).toHaveBeenCalledWith(
      'replace',
      '# Notes',
      'Recap',
      undefined,
    );
    vi.useRealTimers();
  });

  it('rewrites one block in place when mode is replace_block', async () => {
    setNotepadFeatures({ isAllow: true, isActive: true });

    const res = await executeNotepadWriteTool({
      mode: 'replace_block',
      block_id: 'b2',
      markdown: 'I <u>went</u> to school',
    });

    expect(controller.applyExternalWrite).toHaveBeenCalledWith(
      'replace_block',
      'I <u>went</u> to school',
      undefined,
      'b2',
    );
    expect(res).toMatchObject({ ok: true, mode: 'replace_block' });
  });

  it('requires a block_id for replace_block', async () => {
    setNotepadFeatures({ isAllow: true, isActive: true });

    const res = await executeNotepadWriteTool({ mode: 'replace_block', markdown: 'oops' });

    expect(res).toMatchObject({
      ok: false,
      error: 'block_id is required when mode is replace_block.',
    });
    expect(controller.applyExternalWrite).not.toHaveBeenCalled();
  });

  it('refuses a diagram Mermaid cannot parse and never touches the notepad', async () => {
    setNotepadFeatures({ isAllow: true, isActive: true });
    renderDiagram.mockResolvedValue({ error: 'Parse error on line 2' });

    const res = await executeNotepadWriteTool({
      mode: 'append',
      markdown: '# Chart\n\n```mermaid\nxychart-beta\n  y-axis "y" [0, 1, 4]\n```',
    });

    expect(res).toMatchObject({ ok: false, length: 0, mode: 'append' });
    expect(String(res.error)).toContain(
      'Mermaid parse error in the diagram: Parse error on line 2',
    );
    expect(String(res.error)).toContain('call notepad_write again');
    expect(renderDiagram).toHaveBeenCalledWith('xychart-beta\n  y-axis "y" [0, 1, 4]');
    // The pad is neither opened nor written when the source does not parse.
    expect(controller.sync).not.toHaveBeenCalled();
    expect(controller.applyExternalWrite).not.toHaveBeenCalled();
    expect(beginTool).not.toHaveBeenCalled();
  });

  it('writes the diagram when Mermaid validation never answers', async () => {
    vi.useFakeTimers();
    setNotepadFeatures({ isAllow: true, isActive: true });
    renderDiagram.mockImplementation(() => new Promise<never>(() => {}));
    const markdown = '```mermaid\ngraph TD\n  A --> B\n```';

    const pending = executeNotepadWriteTool({ mode: 'append', markdown });
    // The validation is given one deadline for the whole call, then skipped.
    await vi.advanceTimersByTimeAsync(8000);
    const res = await pending;
    vi.useRealTimers();

    expect(controller.applyExternalWrite).toHaveBeenCalledWith(
      'append',
      markdown,
      undefined,
      undefined,
    );
    expect(res).toMatchObject({ ok: true, length: 12, mode: 'append' });
  });

  it('writes a diagram Mermaid parses like any other markdown', async () => {
    setNotepadFeatures({ isAllow: true, isActive: true });
    const markdown = '```mermaid\ngraph TD\n  A --> B\n```';

    const res = await executeNotepadWriteTool({ mode: 'append', markdown });

    expect(renderDiagram).toHaveBeenCalledWith('graph TD\n  A --> B');
    expect(controller.applyExternalWrite).toHaveBeenCalledWith(
      'append',
      markdown,
      undefined,
      undefined,
    );
    expect(res).toMatchObject({ ok: true, length: 12, mode: 'append' });
  });

  it('does not validate markdown without a mermaid fence', async () => {
    setNotepadFeatures({ isAllow: true, isActive: true });

    const res = await executeNotepadWriteTool({ mode: 'append', markdown: '# Notes\n\n- item' });

    expect(renderDiagram).not.toHaveBeenCalled();
    expect(res).toMatchObject({ ok: true, length: 12, mode: 'append' });
  });

  it('ignores a mermaid fence inside another code block', async () => {
    setNotepadFeatures({ isAllow: true, isActive: true });
    const markdown = ['````markdown', '```mermaid', 'xychart-beta', '```', '````'].join('\n');

    const res = await executeNotepadWriteTool({ mode: 'append', markdown });

    expect(renderDiagram).not.toHaveBeenCalled();
    expect(res).toMatchObject({ ok: true, length: 12 });
  });

  it('fails instead of writing into an editor that never opened', async () => {
    vi.useFakeTimers();
    setNotepadFeatures({ isAllow: true, isActive: true });
    controller.isReadyForExternalWrite.mockReturnValue(false);

    const pending = executeNotepadWriteTool({ mode: 'append', markdown: '# Notes' });
    await vi.advanceTimersByTimeAsync(9000);
    const res = await pending;

    expect(res).toMatchObject({
      ok: false,
      error: 'The shared notepad could not be opened in this room.',
    });
    expect(controller.applyExternalWrite).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('reports the authorship counts of the note it just wrote into', async () => {
    setNotepadFeatures({ isAllow: true, isActive: true });
    controller.readContent.mockReturnValue(snapshot);

    const res = await executeNotepadWriteTool({ mode: 'append', markdown: '# Notes' });

    expect(res).toMatchObject({ ok: true, participant_count: 1, agent_count: 1 });
  });

  it('keeps the participant sync loop silenced for the whole write', async () => {
    setNotepadFeatures({ isAllow: true, isActive: true });
    controller.readContent.mockReturnValue(snapshot);

    await executeNotepadWriteTool({ mode: 'append', markdown: '# Notes' });

    expect(beginTool).toHaveBeenCalledTimes(1);
    expect(endTool).toHaveBeenCalledTimes(1);
    // Mounting and hydrating the pad happens between the two, and both look
    // like participant edits to the sync loop.
    const writeAt = controller.applyExternalWrite.mock.invocationCallOrder[0];
    expect(beginTool.mock.invocationCallOrder[0]).toBeLessThan(writeAt);
    expect(endTool.mock.invocationCallOrder[0]).toBeGreaterThan(writeAt);
  });

  it('releases the guard even when the pad never opens', async () => {
    vi.useFakeTimers();
    setNotepadFeatures({ isAllow: true, isActive: true });
    controller.isReadyForExternalWrite.mockReturnValue(false);

    const pending = executeNotepadWriteTool({ mode: 'append', markdown: '# Notes' });
    await vi.advanceTimersByTimeAsync(9000);
    const res = await pending;
    vi.useRealTimers();

    expect(res).toMatchObject({ ok: false });
    expect(controller.applyExternalWrite).not.toHaveBeenCalled();
    expect(endTool).toHaveBeenCalledTimes(1);
  });
});

describe('notepad_read', () => {
  it('refuses the read when the room does not allow the notepad', async () => {
    setNotepadFeatures({ isAllow: false, isActive: false });

    const res = await executeNotepadReadTool({});

    expect(res).toMatchObject({
      ok: false,
      error: 'The shared notepad is not allowed in this room.',
    });
    expect(controller.sync).not.toHaveBeenCalled();
  });

  it('returns an empty read instead of waiting when the pad is inactive', async () => {
    vi.useFakeTimers();
    setNotepadFeatures({ isAllow: true, isActive: false });
    controller.readContent.mockReturnValue(snapshot);

    // No timer is advanced: an inactive pad must not make the read wait.
    const res = await executeNotepadReadTool({});

    expect(res).toEqual({
      ok: true,
      markdown: '',
      total_blocks: 0,
      participant_count: 0,
      agent_count: 0,
      participant_blocks: [],
      agent_blocks: [],
    });
    expect(controller.sync).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
    expect(pushScene).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('reads without waiting for the notepad lock', async () => {
    setNotepadFeatures({ isAllow: true, isActive: true }, undefined, {
      defaultLockSettings: { lockSharedNotepad: false },
    });
    controller.readContent.mockReturnValue(snapshot);

    const res = await executeNotepadReadTool({});

    expect(res).toMatchObject({ ok: true, markdown: '# Notes', participant_count: 1 });
    expect(String(res.error ?? '')).not.toContain('not locked');
  });

  it('returns the blocks split by author without opening the pad', async () => {
    setNotepadFeatures({ isAllow: true, isActive: true });
    controller.readContent.mockReturnValue(snapshot);

    const res = await executeNotepadReadTool({});

    // Reading in the background must not pop the pad open for the participant.
    expect(dispatch).not.toHaveBeenCalled();
    expect(controller.sync).toHaveBeenCalled();
    expect(pushScene).toHaveBeenCalledWith('notepad_read');
    expect(res).toMatchObject({
      ok: true,
      markdown: '# Notes',
      total_blocks: 2,
      participant_count: 1,
      agent_count: 1,
    });
    expect(res.participant_blocks).toEqual([
      {
        id: 'b2',
        type: 'paragraph',
        text: '1. I went',
        markdown: 'text',
        author: 'participant',
        original_agent_text: '1. I ___ (go)',
      },
    ]);
    expect(res.agent_blocks).toEqual([
      { id: 'b1', type: 'paragraph', text: '1. I ___ (go)', markdown: 'text', author: 'agent' },
    ]);
  });

  it('waits for the editor to become readable', async () => {
    vi.useFakeTimers();
    setNotepadFeatures({ isAllow: true, isActive: true });
    controller.isReadyForExternalRead.mockReturnValue(false);
    controller.readContent.mockReturnValue(snapshot);

    const pending = executeNotepadReadTool({});
    await vi.advanceTimersByTimeAsync(200);
    expect(pushScene).not.toHaveBeenCalled();

    controller.isReadyForExternalRead.mockReturnValue(true);
    await vi.advanceTimersByTimeAsync(200);
    const res = await pending;

    expect(res).toMatchObject({ ok: true, participant_count: 1 });
    expect(dispatch).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('fails when the notepad never becomes readable', async () => {
    vi.useFakeTimers();
    setNotepadFeatures({ isAllow: true, isActive: true });
    controller.readContent.mockReturnValue(null);

    const pending = executeNotepadReadTool({});
    await vi.advanceTimersByTimeAsync(4000);
    const res = await pending;

    expect(res).toMatchObject({
      ok: false,
      error: 'The shared notepad could not be read right now.',
    });
    expect(pushScene).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});
