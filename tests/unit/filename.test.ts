import { describe, expect, it } from 'vitest';
import {
  MAX_BASENAME_LENGTH,
  buildFilename,
  conventionalJpegName,
  filenameFromContentDisposition,
  filenameFromUrl,
  sanitizeBaseName,
} from '../../src/downloads/filename';

const now = new Date(2026, 11, 7, 9, 5, 3);

describe('Content-Disposition', () => {
  it('prefers RFC 5987 filename*', () => {
    expect(
      filenameFromContentDisposition(
        `attachment; filename="fallback.jpg"; filename*=UTF-8''caf%C3%A9%20photo.jpg`,
      ),
    ).toBe('café photo.jpg');
  });
  it('reads quoted and bare filename', () => {
    expect(filenameFromContentDisposition('inline; filename="a b.png"')).toBe('a b.png');
    expect(filenameFromContentDisposition('inline; filename=c.gif')).toBe('c.gif');
    expect(filenameFromContentDisposition('inline')).toBeUndefined();
    expect(filenameFromContentDisposition(null)).toBeUndefined();
  });
});

describe('filenameFromUrl', () => {
  it('decodes the last path segment and ignores the query', () => {
    expect(filenameFromUrl('https://x.test/img/Sunset%20Beach.jpg?w=800')).toBe('Sunset Beach.jpg');
    expect(filenameFromUrl('https://x.test/')).toBeUndefined();
    expect(filenameFromUrl('data:image/png;base64,AA')).toBeUndefined();
  });
});

describe('sanitizeBaseName', () => {
  it('removes characters invalid on Windows/macOS/Linux', () => {
    expect(sanitizeBaseName('a<b>c:d"e/f\\g|h?i*j')).toBe('a_b_c_d_e_f_g_h_i_j');
    expect(sanitizeBaseName('bad\u0000name\u001f')).toBe('bad_name_');
  });
  it('avoids hidden files, trailing dots and reserved device names', () => {
    expect(sanitizeBaseName('...hidden')).toBe('hidden');
    expect(sanitizeBaseName('name. . ')).toBe('name');
    expect(sanitizeBaseName('CON')).toBe('_CON');
    expect(sanitizeBaseName('lpt1')).toBe('_lpt1');
  });
  it('limits length without splitting characters', () => {
    const result = sanitizeBaseName('🙂'.repeat(200));
    expect(Array.from(result)).toHaveLength(MAX_BASENAME_LENGTH);
  });
});

describe('buildFilename', () => {
  it('replaces a misleading extension with the detected one', () => {
    expect(buildFilename({ srcUrl: 'https://x.test/photo.jpg?fmt=webp' }, 'webp', { now })).toBe(
      'photo.webp',
    );
  });
  it('uses Content-Disposition before the URL', () => {
    expect(
      buildFilename(
        {
          srcUrl: 'https://x.test/download?id=1',
          contentDisposition: 'inline; filename="cat.png"',
        },
        'png',
        { now },
      ),
    ).toBe('cat.png');
  });
  it('falls back to a timestamped name for data:, blob: and extensionless roots', () => {
    expect(buildFilename({ srcUrl: 'data:image/png;base64,AA' }, 'png', { now })).toBe(
      'image-20261207-090503.png',
    );
    expect(buildFilename({ srcUrl: 'blob:https://x.test/uuid' }, 'gif', { now })).toBe(
      'image-20261207-090503.gif',
    );
  });
  it('uses the redirect target name when the clicked URL has none', () => {
    expect(
      buildFilename(
        { srcUrl: 'https://x.test/', finalUrl: 'https://cdn.x.test/real-name.png' },
        'png',
        { now },
      ),
    ).toBe('real-name.png');
  });
  it('appends a suffix', () => {
    expect(buildFilename({ srcUrl: 'https://x.test/a.png' }, 'jpg', { suffix: '-pixlance' })).toBe(
      'a-pixlance.jpg',
    );
  });
});

describe('browser-chosen JPEG names', () => {
  it('turns system JPEG extensions into .jpg', () => {
    expect(conventionalJpegName('photo.jfif', 'image/jpeg')).toBe('photo.jpg');
    expect(conventionalJpegName('photo.JPE', 'image/jpeg')).toBe('photo.jpg');
    expect(conventionalJpegName('a.b.pjpeg', 'image/pjpeg')).toBe('a.b.jpg');
  });

  it('leaves correct names and other formats alone', () => {
    expect(conventionalJpegName('photo.jpg', 'image/jpeg')).toBeUndefined();
    expect(conventionalJpegName('photo.jpeg', 'image/jpeg')).toBeUndefined();
    expect(conventionalJpegName('photo.jfif', 'image/png')).toBeUndefined();
    expect(conventionalJpegName('photo.jfif', undefined)).toBeUndefined();
    expect(conventionalJpegName('page.html', 'image/jpeg')).toBeUndefined();
  });
});
