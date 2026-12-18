import { describe, expect, test } from '@jest/globals';
import { type JsonValue } from 'type-fest';
import { get } from './get.js';
import { parse } from './parse.js';
import { unwrap } from 'zresult';

describe('get()', () => {
  test('returns the root data for an empty pointer', () => {
    const data = { foo: 'bar' };

    expect(get(data, '')).toEqual({ ok: true, value: data });
  });

  test('resolves nested object properties', () => {
    const data = {
      foo: {
        bar: {
          baz: 'value',
        },
      },
    };

    expect(get(data, '/foo/bar/baz')).toEqual({
      ok: true,
      value: 'value',
    });
  });

  test('resolves array elements', () => {
    const data = { items: ['first', 'second', 'third'] };

    expect(get(data, '/items/1')).toEqual({ ok: true, value: 'second' });
  });

  test('decodes escaped slash and tilde tokens', () => {
    const data = {
      'a/b': {
        'm~n': true,
      },
    };

    expect(get(data, '/a~1b/m~0n')).toEqual({ ok: true, value: true });
  });

  test('supports empty object keys', () => {
    const data = { '': { '': 'value' } };

    expect(get(data, '//')).toEqual({ ok: true, value: 'value' });
  });

  test('returns false, zero, and null values', () => {
    const data = {
      false: false,
      zero: 0,
      null: null,
    };

    expect(get(data, '/false')).toEqual({ ok: true, value: false });
    expect(get(data, '/zero')).toEqual({ ok: true, value: 0 });
    expect(get(data, '/null')).toEqual({ ok: true, value: null });
  });

  test('rejects invalid pointers', () => {
    const data = { foo: 'bar' };
    const result = get(data, 'foo' as `/${string}`);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_INVALID');
      expect(result.error.debug).toEqual(['foo']);
    }
  });

  test('rejects pointers with invalid escape sequences', () => {
    const data = { foo: 'bar' };
    const result = get(data, '/foo~2bar');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_BAD_TOKEN');
      expect(result.error.debug).toEqual(['foo~2bar']);
    }
  });

  test('reports missing object properties', () => {
    const data = { foo: 'bar' };
    const result = get(data, '/missing');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_QUERY_FAILURE');
      expect(result.error.debug).toEqual([['missing'], 'missing', data]);
    }
  });

  test('does not treat inherited object properties as present', () => {
    const data = Object.create({ inherited: 'value' }) as JsonValue;

    const result = get(data, '/inherited');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_QUERY_FAILURE');
    }
  });

  test('does not return properties whose value is undefined', () => {
    const data = { foo: undefined } as unknown as JsonValue;

    const result = get(data, '/foo');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_QUERY_FAILURE');
      expect(result.error.debug).toEqual([['foo'], 'foo', data]);
    }
  });

  test('reports traversal through primitive values', () => {
    const data = { foo: 'bar' };

    for (const pointer of ['/foo/baz', '/foo/0'] as const) {
      const result = get(data, pointer);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('E_JSON_POINTER_QUERY_FAILURE');
        expect(result.error.debug).toEqual([
          unwrap(parse(pointer)),
          pointer === '/foo/baz' ? 'baz' : '0',
          data,
        ]);
      }
    }
  });

  test('reports traversal through null', () => {
    const data = { foo: null };
    const result = get(data, '/foo/bar');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_QUERY_FAILURE');
      expect(result.error.debug).toEqual([['foo', 'bar'], 'bar', data]);
    }
  });

  test.each(['-', '01', '1.0', '-1', '+1', ''])(
    'rejects invalid array index %j',
    (token) => {
      const data = ['first', 'second'];
      const pointer = `/${token}` as `/${string}`;
      const result = get(data, pointer);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.code).toBe('E_JSON_POINTER_QUERY_FAILURE');
        expect(result.error.debug).toEqual([
          unwrap(parse(pointer)),
          token,
          data,
        ]);
      }
    },
  );

  test('rejects array indexes outside the array', () => {
    const data = ['first', 'second'];
    const result = get(data, '/2');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_QUERY_FAILURE');
      expect(result.error.debug).toEqual([['2'], '2', data]);
    }
  });

  test('rejects unsafe array index values', () => {
    const data = ['first'];
    const pointer = '/9007199254740992';
    const result = get(data, pointer);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_QUERY_FAILURE');
      expect(result.error.debug).toEqual([
        unwrap(parse(pointer)),
        '9007199254740992',
        data,
      ]);
    }
  });

  test('rejects sparse array elements', () => {
    const data = new Array(2) as unknown as JsonValue;
    const result = get(data, '/1');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_QUERY_FAILURE');
      expect(result.error.debug).toEqual([['1'], '1', data]);
    }
  });

  test('uses object property names rather than array index rules for objects', () => {
    const data = { '01': 'object property' };

    expect(get(data, '/01')).toEqual({
      ok: true,
      value: 'object property',
    });
  });
});
