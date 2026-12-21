import { describe, expect, it } from 'vitest';
import { safeExternalUrl } from './safeExternalUrl';

describe('safeExternalUrl', () => {
  it('keeps quotes in the hash fragment', () => {
    const url =
      "https://example.com/#/?_a=(columns:!('serviceName','k8s@pod'))";
    expect(safeExternalUrl(url)).toBe(url);
  });

  it.each(['https://example.com/', 'http://example.com/'])(
    'keeps "%s"',
    (url) => {
      expect(safeExternalUrl(url)).toBe(url);
    },
  );

  it.each([
    'javascript:alert(1)',
    ' javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'java\tscript:alert(1)',
    'data:text/html,test',
    'mailto:someone@example.com',
    'example.com',
    '',
  ])('returns an empty string for "%s"', (url) => {
    expect(safeExternalUrl(url)).toBe('');
  });
});
