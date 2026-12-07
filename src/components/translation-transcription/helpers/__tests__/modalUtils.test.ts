import { create } from '@bufbuild/protobuf';
import { InsightsSupportedLangInfoSchema } from 'plugnmeet-protocol-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// supportedLangs pulls in the store, i18n and the API layer, which need a browser.
vi.mock('../../../../store', () => ({ store: { getState: () => ({}), dispatch: () => {} } }));
vi.mock('../../../../helpers/i18n', () => ({ default: { t: (key: string) => key } }));
vi.mock('../apiConnections', () => ({ getSupportedLanguages: vi.fn() }));

import { buildAllowedTransLangs, resolveSpokenLocales, validateSettings } from '../modalUtils';
import { speechLangsMap } from '../supportedLangs';

// Mirrors the provider data: spoken codes are BCP-47, locales are short codes.
const testLangs: Record<string, string> = {
  'en-US': 'en',
  'en-GB': 'en',
  'es-ES': 'es',
  'cmn-Hans-CN': 'cmn',
};

const baseParams = {
  selectedSpeechUsers: ['user-1'],
  selectedSpeechLangs: ['en-US'],
  enableTranslation: false,
  selectedTransLangs: [],
  enabledTransSynthesis: false,
};

beforeEach(() => {
  Object.entries(testLangs).forEach(([code, locale]) => {
    speechLangsMap.set(code, create(InsightsSupportedLangInfoSchema, { code, name: code, locale }));
  });
});

afterEach(() => {
  Object.keys(testLangs).forEach((code) => speechLangsMap.delete(code));
});

describe('resolveSpokenLocales', () => {
  it('maps codes to locales and dedupes', () => {
    expect(resolveSpokenLocales(['en-US', 'en-GB', 'es-ES'])).toEqual(['en', 'es']);
  });

  it('keeps unknown codes as-is', () => {
    expect(resolveSpokenLocales(['xx-YY'])).toEqual(['xx-YY']);
  });
});

describe('validateSettings', () => {
  it('accepts regional variants of one locale without translation', () => {
    expect(
      validateSettings({ ...baseParams, selectedSpeechLangs: ['en-US', 'en-GB'] }).isValid,
    ).toBe(true);
  });

  it('warns about distinct locales when translation is disabled', () => {
    const result = validateSettings({ ...baseParams, selectedSpeechLangs: ['en-US', 'es-ES'] });
    expect(result).toEqual({
      isValid: false,
      message: 'speech-services.enable-translation-warning',
    });
  });

  it('accepts distinct locales with translation enabled and no manual targets', () => {
    expect(
      validateSettings({
        ...baseParams,
        selectedSpeechLangs: ['en-US', 'es-ES'],
        enableTranslation: true,
      }).isValid,
    ).toBe(true);
  });

  it('keeps requiring a target for a single language with translation enabled', () => {
    expect(
      validateSettings({ ...baseParams, selectedSpeechLangs: ['en-US'], enableTranslation: true }),
    ).toEqual({
      isValid: false,
      message: 'speech-services.translation-lang-required',
    });
  });

  it('keeps the speech user and speech language requirements', () => {
    expect(validateSettings({ ...baseParams, selectedSpeechUsers: [] }).message).toBe(
      'speech-services.speech-user-required',
    );
    expect(validateSettings({ ...baseParams, selectedSpeechLangs: [] }).message).toBe(
      'speech-services.speech-lang-required',
    );
  });

  it('keeps the synthesis target requirement', () => {
    expect(validateSettings({ ...baseParams, enabledTransSynthesis: true })).toEqual({
      isValid: false,
      message: 'speech-services.translation-lang-required',
    });
  });
});

describe('buildAllowedTransLangs', () => {
  it('returns no targets when translation is disabled', () => {
    expect(
      buildAllowedTransLangs({
        selectedSpeechLangs: ['en-US', 'es-ES'],
        selectedTransLangs: ['fr-FR'],
        enableTranslation: false,
      }),
    ).toEqual([]);
  });

  it('adds every spoken locale as an automatic target', () => {
    expect(
      buildAllowedTransLangs({
        selectedSpeechLangs: ['en-US', 'es-ES', 'cmn-Hans-CN'],
        selectedTransLangs: [],
        enableTranslation: true,
      }),
    ).toEqual(['en', 'es', 'cmn']);
  });

  it('merges manual targets first and dedupes deterministically', () => {
    expect(
      buildAllowedTransLangs({
        selectedSpeechLangs: ['en-US', 'es-ES', 'cmn-Hans-CN'],
        selectedTransLangs: ['fr', 'es', 'fr'],
        enableTranslation: true,
      }),
    ).toEqual(['fr', 'es', 'en', 'cmn']);
  });

  it('does not add automatic targets for a single language', () => {
    expect(
      buildAllowedTransLangs({
        selectedSpeechLangs: ['en-US', 'en-GB'],
        selectedTransLangs: ['fr'],
        enableTranslation: true,
      }),
    ).toEqual(['fr']);
  });

  it('keeps unknown spoken codes as targets', () => {
    expect(
      buildAllowedTransLangs({
        selectedSpeechLangs: ['en-US', 'xx-YY'],
        selectedTransLangs: [],
        enableTranslation: true,
      }),
    ).toEqual(['en', 'xx-YY']);
  });
});
