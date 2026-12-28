// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../../helpers/ui/actionButton', () => ({ default: 'ActionButton' }));
vi.mock('../../../helpers/ui/checkbox', () => ({ default: 'Checkbox' }));
vi.mock('../../../helpers/ui/confirmationModal', () => ({ default: 'ConfirmationModal' }));
vi.mock('../../../helpers/ui/dropdown', () => ({ default: 'Dropdown' }));
vi.mock('../../../helpers/ui/formattedInputField', () => ({ default: 'FormattedInputField' }));
vi.mock('../../../helpers/ui/modal', () => ({ default: 'Modal' }));
vi.mock('../../../helpers/ui/radioOptions', () => ({ default: 'RadioOptions' }));
vi.mock('../../../helpers/ui/rangeSlider', () => ({ default: 'RangeSlider' }));
vi.mock('../../../helpers/ui/settingsSwitch', () => ({ default: 'SettingsSwitch' }));
vi.mock('../../../helpers/ui/tabs', () => ({ default: 'Tabs' }));
vi.mock('../../../helpers/ui/tooltip', () => ({ default: 'Tooltip' }));
vi.mock('../../../helpers/i18n', () => ({ default: { t: (key: string) => key } }));

import * as sdk from '../index';
import * as ui from '../ui';

describe('SDK UI exports', () => {
  it('re-exports the stable UI primitives from the ui subpath', () => {
    const expected = {
      ActionButton: 'ActionButton',
      Checkbox: 'Checkbox',
      ConfirmationModal: 'ConfirmationModal',
      Dropdown: 'Dropdown',
      FormattedInputField: 'FormattedInputField',
      Modal: 'Modal',
      RadioOptions: 'RadioOptions',
      RangeSlider: 'RangeSlider',
      SettingsSwitch: 'SettingsSwitch',
      Tabs: 'Tabs',
      Tooltip: 'Tooltip',
    };

    for (const [name, value] of Object.entries(expected)) {
      expect(ui[name as keyof typeof ui]).toBe(value);
    }
  });

  it('keeps UI primitives out of the main SDK barrel', () => {
    for (const name of Object.keys(ui)) {
      expect(sdk).not.toHaveProperty(name);
    }
    expect(sdk.openDialog).toBeTypeOf('function');
  });

  it('exports useTemplate without exposing its provider context', () => {
    expect(sdk.useTemplate).toBeTypeOf('function');
    expect(sdk).not.toHaveProperty('TemplateIdContext');
  });
});
