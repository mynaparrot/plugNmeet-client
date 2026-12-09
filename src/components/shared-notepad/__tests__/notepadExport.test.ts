import { describe, expect, it } from 'vitest';
import { AIAgentSessionMode } from 'plugnmeet-protocol-js';

import type { ICurrentUser, IRoomMetadata } from '../../../store/slices/interfaces/session';
import {
  buildNotepadExportFileName,
  canHandoffNotepadToWhiteboard,
  classifyNotepadImageSrc,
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

  it('downloads directly for the participant of a 1-on-1 agent session room', () => {
    expect(getNotepadExportMode(controlledSessionRoom(), user('learner-1'))).toBe('direct');
    expect(getNotepadExportMode(openPerUserSessionRoom(), user('learner-1'))).toBe('direct');
  });

  it('offers nothing to an observer of a 1-on-1 agent session room, even an admin presenter', () => {
    expect(getNotepadExportMode(controlledSessionRoom(), user('admin-1', true, true))).toBe('none');
    expect(getNotepadExportMode(openPerUserSessionRoom(), user('pnm_agent-ai_agent-1'))).toBe(
      'none',
    );
  });

  it('never publishes an agent session export into the room chat', () => {
    expect(getNotepadExportMode(openPerUserSessionRoom(), user('learner-1', true, true))).toBe(
      'direct',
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

  it('rejects remote and non-http images so no third party is contacted', () => {
    expect(classifyNotepadImageSrc('https://cdn.example.net/chart.png', policy)).toBe('external');
    expect(classifyNotepadImageSrc('http://server.example.com/a.png', policy)).toBe('external');
    expect(classifyNotepadImageSrc('javascript:alert(1)', policy)).toBe('external');
    expect(classifyNotepadImageSrc('', policy)).toBe('external');
  });

  it('treats the server origin as remote when none is configured', () => {
    expect(
      classifyNotepadImageSrc('https://server.example.com/download/uploadedFile/a.png', {
        pageOrigin: 'https://meet.example.com',
      }),
    ).toBe('external');
  });

  it('survives a malformed origin in the policy', () => {
    expect(classifyNotepadImageSrc('/a.png', { pageOrigin: 'not a url' })).toBe('external');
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
  const serverUrl = 'https://server.example.com';

  it('builds the download URL of the stored file', () => {
    expect(
      toNotepadExportResult({ status: true, filePath: 'room-1/shared-notepad-1.pdf' }, serverUrl),
    ).toEqual({
      ok: true,
      downloadUrl: 'https://server.example.com/download/uploadedFile/room-1%2Fshared-notepad-1.pdf',
    });
  });

  it('reports the server message key of a failed conversion', () => {
    expect(
      toNotepadExportResult({ status: false, msg: 'file.errors.too-large' }, serverUrl),
    ).toEqual({ ok: false, errorKey: 'file.errors.too-large' });
  });

  it('falls back to the generic error key when the response carries no usable data', () => {
    expect(toNotepadExportResult({ status: true }, serverUrl)).toEqual({
      ok: false,
      errorKey: 'notifications.error-occurred',
    });
    expect(toNotepadExportResult(undefined, serverUrl)).toEqual({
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

  it('hides it for the direct and markdown-only export modes', () => {
    expect(canHandoffNotepadToWhiteboard({ ...eligible, exportMode: 'direct' })).toBe(false);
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
