import { speechLangsMap } from './supportedLangs';

export interface IValidationResult {
  isValid: boolean;
  message?: string;
}

export interface IValidationParams {
  selectedSpeechUsers: string[];
  selectedSpeechLangs: string[];
  enableTranslation: boolean;
  selectedTransLangs: string[];
  enabledTransSynthesis: boolean;
}

export interface IAllowedTransLangsParams {
  selectedSpeechLangs: string[];
  selectedTransLangs: string[];
  enableTranslation: boolean;
}

const resolveLocales = (codes: string[]): string[] => {
  const locales: string[] = [];
  for (const code of codes) {
    // unknown codes are kept as-is instead of guessing a primary subtag
    const locale = speechLangsMap.get(code)?.locale ?? code;
    if (!locales.includes(locale)) {
      locales.push(locale);
    }
  }
  return locales;
};

export const resolveSpokenLocales = (selectedSpeechLangs: string[]): string[] =>
  resolveLocales(selectedSpeechLangs);

// Room-level target list: manual targets first, then automatic cross-translation
// targets for every spoken locale when more than one locale is in use.
export const buildAllowedTransLangs = ({
  selectedSpeechLangs,
  selectedTransLangs,
  enableTranslation,
}: IAllowedTransLangsParams): string[] => {
  if (!enableTranslation) {
    return [];
  }
  const transLangs = resolveLocales(selectedTransLangs);
  const spokenLocales = resolveSpokenLocales(selectedSpeechLangs);
  if (spokenLocales.length > 1) {
    for (const locale of spokenLocales) {
      if (!transLangs.includes(locale)) {
        transLangs.push(locale);
      }
    }
  }
  return transLangs;
};

export const validateSettings = ({
  selectedSpeechUsers,
  selectedSpeechLangs,
  enableTranslation,
  selectedTransLangs,
  enabledTransSynthesis,
}: IValidationParams): IValidationResult => {
  if (selectedSpeechUsers.length === 0) {
    return { isValid: false, message: 'speech-services.speech-user-required' };
  }
  if (selectedSpeechLangs.length === 0) {
    return { isValid: false, message: 'speech-services.speech-lang-required' };
  }

  const uniqueSpokenLocales = resolveSpokenLocales(selectedSpeechLangs);
  if (!enableTranslation && uniqueSpokenLocales.length > 1) {
    return {
      isValid: false,
      message: 'speech-services.enable-translation-warning',
    };
  }
  if (enableTranslation && uniqueSpokenLocales.length === 1 && selectedTransLangs.length === 0) {
    return {
      isValid: false,
      message: 'speech-services.translation-lang-required',
    };
  }
  if (enabledTransSynthesis && selectedTransLangs.length === 0) {
    return {
      isValid: false,
      message: 'speech-services.translation-lang-required',
    };
  }
  return { isValid: true };
};
