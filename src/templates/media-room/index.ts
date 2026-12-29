import { lazy } from 'react';

import { defineTemplate } from '../sdk';

export default defineTemplate({
  id: 'media-room',
  name: 'Media Room',
  Layout: lazy(() => import('./Layout')),
});
