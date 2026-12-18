import { describe, expect, test } from '@jest/globals';
import { encodeTokenReference, stringify } from './stringify.js';

describe('stringify()', () => {
  test('stringifies the root path as an empty pointer', () => {
    expect(stringify([])).toEqual('');
  });

  test('separates tokens with slashes', () => {
    expect(stringify(['foo', 'bar', 'baz'])).toEqual('/foo/bar/baz');
  });

  test('preserves empty tokens', () => {
    expect(stringify(['foo', '', 'bar', ''])).toEqual('/foo//bar/');
  });

  test('escapes slashes and tildes in tokens', () => {
    expect(stringify(['a/b', 'm~n'])).toEqual('/a~1b/m~0n');
  });
});

describe('encodeTokenReference()', () => {
  test('encodes tilde before slash', () => {
    expect(encodeTokenReference('~1')).toEqual('~01');
  });
});
