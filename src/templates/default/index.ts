import { lazy } from 'react';

import { defineTemplate } from '../sdk';

export default defineTemplate({
  id: 'default',
  name: 'Default',
  Layout: lazy(() => import('./Layout')),
});
