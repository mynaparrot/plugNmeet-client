import { describe, expect, it, vi } from 'vitest';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';

/*
 * Page geometry resolution: real page content decides the frame; the local A4
 * guide is fallback chrome and array order must not let a stale portrait guide
 * override a landscape office page.
 */

vi.mock('@excalidraw/excalidraw', () => ({
  convertToExcalidrawElements: (elements: unknown[]) => elements,
  hashElementsVersion: () => 0,
}));
vi.mock('../helpers/handleFiles', () => ({
  ensureImageDataIsLoaded: () => [],
}));
vi.mock('../../../helpers/utils', () => ({
  getConfigValue: (_key: string, fallback: unknown) => fallback,
}));

import {
  A4_BOUNDARY_GUIDE_ID,
  getA4WidthBasedZoom,
  getPageBoundaryMetrics,
  resolvePageInfoFromElements,
} from '../helpers/utils';
import { pageSizeFromMetaPixels } from '../export-pdf/utils';

const stamped = (id: string, customData?: Record<string, unknown>) =>
  ({ id, type: 'image', customData }) as unknown as ExcalidrawElement;

const portraitGuide = () =>
  stamped(A4_BOUNDARY_GUIDE_ID, {
    pageOrientation: 'portrait',
    pageWidth: 1240,
    pageHeight: 1754,
  });

const landscapeImage = (pageWidth = 1754, pageHeight = 987) =>
  stamped('slide-page', {
    pageOrientation: 'landscape',
    pageWidth,
    pageHeight,
  });

const landscapeInfo = { orientation: 'landscape', pageWidth: 1754, pageHeight: 987 };

describe('resolvePageInfoFromElements', () => {
  it.each([
    ['guide first', () => [portraitGuide(), landscapeImage()]],
    ['image first', () => [landscapeImage(), portraitGuide()]],
  ])('prefers stamped landscape page content over the portrait guide (%s)', (_label, elements) => {
    expect(resolvePageInfoFromElements(elements())).toEqual(landscapeInfo);
  });

  it('falls back to the guide metadata and then default portrait', () => {
    expect(resolvePageInfoFromElements([portraitGuide()])).toEqual({
      orientation: 'portrait',
      pageWidth: 1240,
      pageHeight: 1754,
    });
    expect(resolvePageInfoFromElements([])).toEqual({ orientation: 'portrait' });
  });

  it('fits the corrected 3000x1688 landscape geometry and width zoom', () => {
    const size = pageSizeFromMetaPixels(3000, 1688)!;
    expect(size).toEqual({ width: 1754, height: 987 });

    const pageInfo = resolvePageInfoFromElements([
      portraitGuide(),
      landscapeImage(size.width, size.height),
    ]);
    const metrics = getPageBoundaryMetrics(
      pageInfo.orientation,
      pageInfo.pageWidth,
      pageInfo.pageHeight,
    );

    expect(metrics.width).toBe(1714);
    expect(getA4WidthBasedZoom(880, metrics.width)).toBeCloseTo(840 / 1714, 5);
  });
});
