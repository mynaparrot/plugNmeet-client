import { lazy } from 'react';

import { defineTemplate } from '../sdk';

export default defineTemplate({
  id: 'default',
  name: 'Default',
  Layout: lazy(() => import('./Layout')),
  Loading: lazy(() => import('./screens/Loading')),
  Error: lazy(() => import('./screens/Error')),
  E2EEKey: lazy(() => import('./screens/E2EEKey')),
  Landing: lazy(() => import('./screens/Landing')),
  Waiting: lazy(() => import('./screens/Waiting')),
});
