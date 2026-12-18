import { describe, expect, test } from '@jest/globals';
import { decodeTokenReference, parse } from './parse.js';

describe('parse()', () => {
  test('parses the empty JSON pointer as the root path', () => {
    const result = parse('');

    expect(result).toEqual({ ok: true, value: [] });
  });

  test('parses a slash into an empty token', () => {
    const result = parse('/');

    expect(result).toEqual({ ok: true, value: [''] });
  });

  test('parses pointer tokens', () => {
    const result = parse('/foo/bar/baz');

    expect(result).toEqual({ ok: true, value: ['foo', 'bar', 'baz'] });
  });

  test('preserves empty tokens', () => {
    const result = parse('/foo//bar/');

    expect(result).toEqual({ ok: true, value: ['foo', '', 'bar', ''] });
  });

  test('decodes escaped slash and tilde tokens', () => {
    const result = parse('/a~1b/m~0n');

    expect(result).toEqual({ ok: true, value: ['a/b', 'm~n'] });
  });

  test('rejects pointers without a leading slash', () => {
    const result = parse('foo/bar' as `/${string}`);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toEqual('E_JSON_POINTER_INVALID');
      expect(result.error.debug).toEqual(['foo/bar']);
    }
  });

  test('rejects bad tilde sequences', () => {
    const result = parse('/foo~2bar');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toEqual('E_JSON_POINTER_BAD_TOKEN');
      expect(result.error.debug).toEqual(['foo~2bar']);
    }
  });
});

describe('decodeTokenReference()', () => {
  test('returns an unchanged token', () => {
    expect(decodeTokenReference('plain')).toEqual({
      ok: true,
      value: 'plain',
    });
  });

  test('decodes escaped slash characters', () => {
    expect(decodeTokenReference('a~1b')).toEqual({ ok: true, value: 'a/b' });
  });

  test('decodes escaped tilde characters', () => {
    expect(decodeTokenReference('m~0n')).toEqual({ ok: true, value: 'm~n' });
  });

  test('decodes sequences in RFC 6901 order', () => {
    expect(decodeTokenReference('~01')).toEqual({ ok: true, value: '~1' });
  });

  test.each(['~', '~2', 'foo~bar', 'foo~  bar'])('%j is rejected', (token) => {
    const result = decodeTokenReference(token);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toEqual('E_JSON_POINTER_BAD_TOKEN');
      expect(result.error.debug).toEqual([token]);
    }
  });
});
