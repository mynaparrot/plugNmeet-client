import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AIAgentSessionMode } from 'plugnmeet-protocol-js';

import type { ICurrentUser, IRoomMetadata } from '../../../store/slices/interfaces/session';
import {
  buildNotepadExportFileName,
  canHandoffNotepadToWhiteboard,
  classifyNotepadImageSrc,
  fetchNotepadImageAsDataUrl,
  getNotepadExportMode,
  toNotepadExportResult,
  toNotepadHandoffResult,
  toNotepadImagePlaceholder,
} from '../helpers/notepadExport';

const LABEL = 'image not included';

const user = (userId: string, isAdmin = false, isPresenter = false): ICurrentUser =>
  ({ userId, metadata: { isAdmin, isPresenter } }) as unknown as ICurrentUser;

const normalRoom = (): IRoomMetadata => ({ isBreakoutRoom: false }) as unknown as IRoomMetadata;

const agentSessionRoom = (
  sessionMode: AIAgentSessionMode,
  allowedParticipantIds: string[] = [],
): IRoomMetadata =>
  ({
    isBreakoutRoom: true,
    roomFeatures: {
      insightsFeatures: {
        aiAgentFeatures: {
          isAllow: true,
          sessionMode,
          autoSessionConfig: { allowedParticipantIds },
        },
      },
    },
  }) as unknown as IRoomMetadata;

const controlledSessionRoom = () =>
  agentSessionRoom(AIAgentSessionMode.AI_AGENT_SESSION_MODE_CONTROLLED_USERS, ['learner-1']);

const openPerUserSessionRoom = () =>
  agentSessionRoom(AIAgentSessionMode.AI_AGENT_SESSION_MODE_OPEN_PER_USER);

describe('getNotepadExportMode', () => {
  it('lets an admin who is also the presenter export into the room chat', () => {
    expect(getNotepadExportMode(normalRoom(), user('admin-1', true, true))).toBe('room');
  });

  it('keeps Markdown only for an admin who is not the presenter', () => {
    expect(getNotepadExportMode(normalRoom(), user('admin-1', true, false))).toBe('none');
  });

  it('keeps Markdown only for a presenter who is not an admin', () => {
    expect(getNotepadExportMode(normalRoom(), user('presenter-1', false, true))).toBe('none');
  });

  it('keeps Markdown only for a plain participant or a missing user', () => {
    expect(getNotepadExportMode(normalRoom(), user('user-1'))).toBe('none');
    expect(getNotepadExportMode(normalRoom(), undefined)).toBe('none');
  });

  it('lets the participant of a 1-on-1 agent session room export', () => {
    expect(getNotepadExportMode(controlledSessionRoom(), user('learner-1'))).toBe('agentic');
    expect(getNotepadExportMode(openPerUserSessionRoom(), user('learner-1'))).toBe('agentic');
  });

  it('offers nothing to an observer of a 1-on-1 agent session room, even an admin presenter', () => {
    expect(getNotepadExportMode(controlledSessionRoom(), user('admin-1', true, true))).toBe('none');
    expect(getNotepadExportMode(openPerUserSessionRoom(), user('pnm_agent-ai_agent-1'))).toBe(
      'none',
    );
  });

  it('keeps an agent session export agentic, whatever role the participant has', () => {
    expect(getNotepadExportMode(openPerUserSessionRoom(), user('learner-1', true, true))).toBe(
      'agentic',
    );
  });

  it('treats a per-user parent room as a normal room', () => {
    const parentRoom = {
      isBreakoutRoom: false,
      roomFeatures: {
        insightsFeatures: {
          aiAgentFeatures: {
            isAllow: true,
            sessionMode: AIAgentSessionMode.AI_AGENT_SESSION_MODE_OPEN_PER_USER,
          },
        },
      },
    } as unknown as IRoomMetadata;

    expect(getNotepadExportMode(parentRoom, user('admin-1', true, true))).toBe('room');
  });
});

describe('buildNotepadExportFileName', () => {
  it('carries no extension, because the server adds it', () => {
    expect(buildNotepadExportFileName(1700000000000)).toBe('shared-notepad-1700000000000');
  });

  it('defaults to the current time', () => {
    expect(buildNotepadExportFileName()).toMatch(/^shared-notepad-1\d{12}$/);
  });
});

describe('classifyNotepadImageSrc', () => {
  const policy = {
    pageOrigin: 'https://meet.example.com',
    serverUrl: 'https://server.example.com',
  };

  it('keeps an already embedded image untouched', () => {
    expect(classifyNotepadImageSrc('data:image/png;base64,iVBORw0KGgo=', policy)).toBe('embedded');
  });

  it('rejects data images of an unsupported type', () => {
    expect(classifyNotepadImageSrc('data:image/svg+xml;base64,PHN2Zz4=', policy)).toBe('external');
    expect(classifyNotepadImageSrc('data:text/html;base64,PGI+', policy)).toBe('external');
  });

  it('reads blob and same-origin room images into a data URL', () => {
    expect(classifyNotepadImageSrc('blob:https://meet.example.com/a8f0-1', policy)).toBe(
      'fetchable',
    );
    expect(
      classifyNotepadImageSrc(
        'https://meet.example.com/download/uploadedFile/room-1/a.png',
        policy,
      ),
    ).toBe('fetchable');
  });

  it('accepts the plugNmeet server origin when it differs from the UI origin', () => {
    expect(
      classifyNotepadImageSrc(
        'https://server.example.com/download/uploadedFile/room-1/a.png',
        policy,
      ),
    ).toBe('fetchable');
    expect(
      classifyNotepadImageSrc(
        'https://server.example.com:8443/download/uploadedFile/room-1/a.png',
        { ...policy, serverUrl: 'https://server.example.com:8443' },
      ),
    ).toBe('fetchable');
  });

  it('resolves relative room images against the UI origin', () => {
    expect(classifyNotepadImageSrc('/download/uploadedFile/room-1/a.png', policy)).toBe(
      'fetchable',
    );
    expect(classifyNotepadImageSrc('download/uploadedFile/room-1/a.png', policy)).toBe('fetchable');
  });

  it('offers any remote http(s) image to the browser, whatever its origin', () => {
    expect(classifyNotepadImageSrc('https://cdn.example.net/chart.png', policy)).toBe('fetchable');
    expect(classifyNotepadImageSrc('http://server.example.com/a.png', policy)).toBe('fetchable');
  });

  it('offers a server image even when no server origin is configured', () => {
    expect(
      classifyNotepadImageSrc('https://server.example.com/download/uploadedFile/a.png', {
        pageOrigin: 'https://meet.example.com',
      }),
    ).toBe('fetchable');
  });

  it('rejects empty and non-http sources', () => {
    expect(classifyNotepadImageSrc('javascript:alert(1)', policy)).toBe('external');
    expect(classifyNotepadImageSrc('', policy)).toBe('external');
  });

  it('survives a malformed origin in the policy', () => {
    expect(classifyNotepadImageSrc('/a.png', { pageOrigin: 'not a url' })).toBe('external');
  });
});

/** The test environment has no FileReader; only its data URL result matters here. */
class FakeFileReader {
  onload: (() => void) | null = null;
  onerror: ((error: unknown) => void) | null = null;
  result: string | null = null;

  readAsDataURL() {
    this.result = 'data:image/png;base64,AA==';
    queueMicrotask(() => this.onload?.());
  }
}

describe('fetchNotepadImageAsDataUrl', () => {
  const pngBlob = () => new Blob([new Uint8Array([1])], { type: 'image/png' });

  const fetchLike = (impl: () => Promise<unknown>) => {
    const mock = vi.fn(impl);
    return { mock, fetchImpl: mock as unknown as typeof fetch };
  };

  beforeEach(() => {
    vi.stubGlobal('FileReader', FakeFileReader);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fetches a remote image without credentials or referrer and inlines it', async () => {
    const { mock, fetchImpl } = fetchLike(async () => ({ ok: true, blob: async () => pngBlob() }));

    expect(await fetchNotepadImageAsDataUrl('https://cdn.example.net/chart.png', fetchImpl)).toBe(
      'data:image/png;base64,AA==',
    );
    expect(mock).toHaveBeenCalledWith('https://cdn.example.net/chart.png', {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
  });

  it('gives up on a failed request, a refused CORS read, or a non-image body', async () => {
    const notOk = fetchLike(async () => ({ ok: false, blob: async () => pngBlob() }));
    const blocked = fetchLike(async () => {
      throw new TypeError('Failed to fetch');
    });
    const wrongMime = fetchLike(async () => ({
      ok: true,
      blob: async () => new Blob(['<b>x</b>'], { type: 'text/html' }),
    }));
    const unsupportedImage = fetchLike(async () => ({
      ok: true,
      blob: async () => new Blob(['<svg/>'], { type: 'image/svg+xml' }),
    }));

    expect(await fetchNotepadImageAsDataUrl('https://x.test/a.png', notOk.fetchImpl)).toBeNull();
    expect(await fetchNotepadImageAsDataUrl('https://x.test/a.png', blocked.fetchImpl)).toBeNull();
    expect(
      await fetchNotepadImageAsDataUrl('https://x.test/a.png', wrongMime.fetchImpl),
    ).toBeNull();
    expect(
      await fetchNotepadImageAsDataUrl('https://x.test/a.svg', unsupportedImage.fetchImpl),
    ).toBeNull();
  });
});

describe('toNotepadImagePlaceholder', () => {
  it('keeps the alternative text visible when there is one', () => {
    expect(toNotepadImagePlaceholder('quarterly chart', LABEL)).toBe(
      '[image not included: quarterly chart]',
    );
  });

  it('falls back to the bare label', () => {
    expect(toNotepadImagePlaceholder(null, LABEL)).toBe('[image not included]');
    expect(toNotepadImagePlaceholder('   ', LABEL)).toBe('[image not included]');
  });
});

describe('toNotepadExportResult', () => {
  it('reports a successful export without any download URL', () => {
    expect(toNotepadExportResult({ status: true })).toEqual({ ok: true });
  });

  it('reports the server message key of a failed conversion', () => {
    expect(toNotepadExportResult({ status: false, msg: 'file.errors.too-large' })).toEqual({
      ok: false,
      errorKey: 'file.errors.too-large',
    });
  });

  it('falls back to the generic error key when the response carries no usable data', () => {
    expect(toNotepadExportResult({ status: false })).toEqual({
      ok: false,
      errorKey: 'notifications.error-occurred',
    });
    expect(toNotepadExportResult(undefined)).toEqual({
      ok: false,
      errorKey: 'notifications.error-occurred',
    });
  });
});

describe('canHandoffNotepadToWhiteboard', () => {
  const eligible = {
    exportMode: 'room' as const,
    whiteboardAllowed: true,
    workspaceControlledByAIAgent: false,
  };

  it('offers the action to an admin presenter of a room with a whiteboard', () => {
    expect(canHandoffNotepadToWhiteboard(eligible)).toBe(true);
  });

  it('hides it when the room does not allow the whiteboard', () => {
    expect(canHandoffNotepadToWhiteboard({ ...eligible, whiteboardAllowed: false })).toBe(false);
  });

  it('hides it while an AI agent controls the workspace', () => {
    expect(canHandoffNotepadToWhiteboard({ ...eligible, workspaceControlledByAIAgent: true })).toBe(
      false,
    );
  });

  it('never hands an agent session notepad over, even with a whiteboard', () => {
    expect(canHandoffNotepadToWhiteboard({ ...eligible, exportMode: 'agentic' })).toBe(false);
    expect(
      canHandoffNotepadToWhiteboard({
        exportMode: getNotepadExportMode(openPerUserSessionRoom(), user('learner-1')),
        whiteboardAllowed: true,
        workspaceControlledByAIAgent: false,
      }),
    ).toBe(false);
  });

  it('hides it for the markdown-only export mode', () => {
    expect(canHandoffNotepadToWhiteboard({ ...eligible, exportMode: 'none' })).toBe(false);
  });
});

describe('toNotepadHandoffResult', () => {
  it('keeps the file identity of a conversion that finished in time', () => {
    expect(
      toNotepadHandoffResult({
        status: true,
        msg: 'success',
        fileName: 'shared-notepad-1.pdf',
        fileId: 'file-1',
        filePath: 'room-1/file-1',
        totalPages: 3,
      }),
    ).toEqual({
      ok: true,
      status: 'added',
      file: {
        status: true,
        msg: 'success',
        fileName: 'shared-notepad-1.pdf',
        fileId: 'file-1',
        filePath: 'room-1/file-1',
        totalPages: 3,
      },
    });
  });

  it('reports a started background conversion when no file identity is returned', () => {
    expect(
      toNotepadHandoffResult({
        status: true,
        msg: 'file.notifications.conversion-started',
        fileName: '',
        fileId: '',
        filePath: '',
        totalPages: 0,
      }),
    ).toEqual({ ok: true, status: 'converting' });
  });

  it('treats a page-less response as a background conversion too', () => {
    expect(
      toNotepadHandoffResult({ status: true, fileId: 'file-1', filePath: 'room-1/file-1' }),
    ).toEqual({ ok: true, status: 'converting' });
  });

  it('reports the server message key of a failure', () => {
    expect(
      toNotepadHandoffResult({ status: false, msg: 'file.errors.notepad-export-not-allowed' }),
    ).toEqual({ ok: false, errorKey: 'file.errors.notepad-export-not-allowed' });
  });

  it('falls back to the generic error key for an empty body', () => {
    expect(toNotepadHandoffResult(undefined)).toEqual({
      ok: false,
      errorKey: 'notifications.error-occurred',
    });
  });
});
