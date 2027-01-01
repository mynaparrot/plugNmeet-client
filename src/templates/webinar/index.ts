import { lazy } from 'react';

import { defineTemplate } from '../sdk';

export default defineTemplate({
  id: 'webinar',
  name: 'Webinar',
  Room: lazy(() => import('./Room')),
  Loading: lazy(() => import('./screens/Loading')),
  Error: lazy(() => import('./screens/Error')),
  Landing: lazy(() => import('./screens/Landing')),
});
