import { lazy } from 'react';

import { defineTemplate } from '../sdk';
import LoadingScreen from './screens/Loading';

export default defineTemplate({
  id: 'stage',
  name: 'Stage',
  Layout: lazy(() => import('./Layout')),
  // Synchronous and lightweight: no default Suspense fallback, and it is reused while
  // the template's lazy room/landing/waiting chunks load.
  Loading: LoadingScreen,
  Error: lazy(() => import('./screens/Error')),
  Landing: lazy(() => import('./screens/Landing')),
  Waiting: lazy(() => import('./screens/Waiting')),
});
