import { afterEach, describe, expect, it, vi } from 'vitest';

// Parts of the import graph read `window` while they load.
vi.hoisted(() => {
  (globalThis as { window?: unknown }).window = {
    plugNmeetConfig: {},
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    localStorage: { getItem: () => null, setItem: () => undefined },
    navigator: { userAgent: 'node' },
  };
});

vi.mock('../i18n', () => ({ default: { t: (key: string) => key, language: 'en' } }));
vi.mock('../../store', () => ({ store: { getState: () => ({}), dispatch: vi.fn() } }));
vi.mock('../../store/slices/participantSlice', () => ({
  participantsSelector: { selectAll: () => [] },
}));

import { store } from '../../store';
import { getAudioPresetName, isEffectiveMediaLocked, isInternalParticipant } from '../utils';

describe('isInternalParticipant', () => {
  it('recognises the synthetic participants b-server creates', () => {
    for (const userId of [
      'RECORDER_BOT',
      'RTMP_BOT',
      'pnm_agent-ai_agent-1',
      'pnm_tts_agent-1',
      'pnm_agent_ai_agent-1', // legacy underscore form
    ]) {
      expect(isInternalParticipant(userId)).toBe(true);
    }
  });

  it('keeps real participants and near-miss ids', () => {
    for (const userId of ['user-1', 'pnm_agent', 'agent', 'pnm_tts_agent', '', undefined]) {
      expect(isInternalParticipant(userId)).toBe(false);
    }
  });
});

const AI_AGENT_SESSION_METADATA = {
  isBreakoutRoom: true,
  roomFeatures: { insightsFeatures: { aiAgentFeatures: { isAllow: true } } },
};

const setAudioPresetState = (audioPreset: string, aiAgentRoom = false) =>
  vi.spyOn(store, 'getState').mockReturnValue({
    roomSettings: { microphoneConfig: { audioPreset } },
    session: {
      currentRoom: {
        metadata: aiAgentRoom ? AI_AGENT_SESSION_METADATA : { isBreakoutRoom: false },
      },
    },
  } as ReturnType<typeof store.getState>);

const setWindowConfig = (config: Record<string, unknown>) => {
  (window as unknown as { plugNmeetConfig: Record<string, unknown> }).plugNmeetConfig = config;
};

describe('isEffectiveMediaLocked', () => {
  it('prefers a user lock over the room default', () => {
    expect(isEffectiveMediaLocked({ isAdmin: false, userLock: false, defaultLock: true })).toBe(
      false,
    );
    expect(isEffectiveMediaLocked({ isAdmin: false, userLock: true, defaultLock: false })).toBe(
      true,
    );
  });

  it('falls back to the room default when the user lock is unset', () => {
    expect(isEffectiveMediaLocked({ isAdmin: false, defaultLock: true })).toBe(true);
    expect(isEffectiveMediaLocked({ isAdmin: false, defaultLock: false })).toBe(false);
    expect(isEffectiveMediaLocked({ isAdmin: false })).toBe(false);
  });

  it('lets admins bypass both user and default locks', () => {
    expect(isEffectiveMediaLocked({ isAdmin: true, userLock: true, defaultLock: true })).toBe(
      false,
    );
  });
});

describe('getAudioPresetName', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    setWindowConfig({});
  });

  it('always uses speech in an AI agent session room', () => {
    setAudioPresetState('', true);
    expect(getAudioPresetName()).toBe('speech');
  });

  it('ignores a preset stored in an earlier room inside an AI agent session room', () => {
    for (const stored of ['music', 'musicHighQualityStereo', 'telephone', 'bogus']) {
      setAudioPresetState(stored, true);
      expect(getAudioPresetName()).toBe('speech');
    }
  });

  it('ignores the host default preset in an AI agent session room', () => {
    setWindowConfig({ defaultAudioPreset: 'musicHighQuality' });
    setAudioPresetState('', true);
    expect(getAudioPresetName()).toBe('speech');
  });

  it('defaults to music in a normal room', () => {
    setAudioPresetState('');
    expect(getAudioPresetName()).toBe('music');
  });

  it('keeps the preset the user picked in a normal room', () => {
    setAudioPresetState('telephone');
    expect(getAudioPresetName()).toBe('telephone');
  });

  it('keeps a host default preset over the room default in a normal room', () => {
    setWindowConfig({ defaultAudioPreset: 'musicHighQuality' });
    setAudioPresetState('');
    expect(getAudioPresetName()).toBe('musicHighQuality');
  });

  it('prefers the stored preset over the host default in a normal room', () => {
    setWindowConfig({ defaultAudioPreset: 'musicHighQuality' });
    setAudioPresetState('speech');
    expect(getAudioPresetName()).toBe('speech');
  });

  it('ignores a stored value that is not a valid preset', () => {
    setAudioPresetState('bogus');
    expect(getAudioPresetName()).toBe('music');
  });
});
