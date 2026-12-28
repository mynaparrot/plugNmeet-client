import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import DefaultLayout from '../videos/layouts/defaultLayout';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('media block classes', () => {
  it('renders block-owned classes on the grid webcam root', () => {
    const html = renderToStaticMarkup(
      createElement(DefaultLayout, {
        participantsToRender: [],
        totalNumWebcams: 0,
        webcamPerPage: 24,
        currentPage: 0,
      }),
    );

    expect(html).toContain('pnm-webcams');
    expect(html).toContain('all-webcam-wrapper');
  });

  it('adds block classes at the existing media roots', () => {
    expect(read('../videos/layouts/verticalLayout.tsx')).toContain(
      'pnm-webcams pnm-webcams-vertical',
    );
    expect(read('../screenshare/videoElm.tsx')).toContain('pnm-screenshare');
    expect(read('../screenshare/videoElm.tsx')).toContain('pnm-screenshare-with-webcams');
    expect(read('../../external-media-player/index.tsx')).toContain('pnm-external-media');
    expect(read('../../display-external-link/index.tsx')).toContain('pnm-external-link');
  });

  it('decouples media styles from the default main-area selector', () => {
    const media = read('../../../styles/media.css');
    const blocks = read('../../../styles/media-blocks.css');
    const index = read('../../../styles/index.css');

    expect(media).not.toContain('#main-area.fullWidthMainArea');
    expect(media).not.toContain('.fullWidthMainArea');
    expect(blocks).toContain('.pnm-webcams');
    expect(blocks).toContain('.pnm-screenshare');
    expect(blocks).toContain('.pnm-screenshare-with-webcams');
    expect(blocks).toContain('.pnm-external-media');
    expect(blocks).toContain('.pnm-external-media-with-webcams');
    expect(blocks).toContain('.pnm-external-link');
    expect(index).toContain("@import './media-blocks.css' layer(components);");
    expect(index).toContain("@import './media.css' layer(utilities);");
  });
});
