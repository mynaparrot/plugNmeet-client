import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('side panel transitions', () => {
  it('keeps slide enter/leave properties alongside the height transition', () => {
    const source = read('../sidePanel.tsx');

    expect(source).toContain('transition-[height,transform,translate]');
    expect(source).not.toContain('transition-[height] duration-200');
  });
});
