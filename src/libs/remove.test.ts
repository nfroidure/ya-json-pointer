import { describe, expect, test } from '@jest/globals';
import { type JsonValue } from 'type-fest';
import { parse } from './parse.js';
import { remove, removeQuery } from './remove.js';
import { unwrap } from 'zresult';

describe('remove()', () => {
  test('removes an object property', () => {
    const data = { foo: 'bar', keep: true };

    expect(remove(data, '/foo')).toEqual({ ok: true, value: data });
    expect(data).toEqual({ keep: true });
  });

  test('removes a nested object property', () => {
    const data = { foo: { bar: { baz: 'value', keep: true } } };

    expect(remove(data, '/foo/bar/baz')).toEqual({ ok: true, value: data });
    expect(data).toEqual({ foo: { bar: { keep: true } } });
  });

  test('decodes escaped slash and tilde tokens', () => {
    const data = { 'a/b': { 'm~n': 'value', keep: true } };

    expect(remove(data, '/a~1b/m~0n')).toEqual({ ok: true, value: data });
    expect(data).toEqual({ 'a/b': { keep: true } });
  });

  test('supports removing empty object keys', () => {
    const data = { '': { '': 'value', keep: true } };

    expect(remove(data, '//')).toEqual({ ok: true, value: data });
    expect(data).toEqual({ '': { keep: true } });
  });

  test('removes an array element and shifts subsequent elements', () => {
    const data = { items: ['first', 'second', 'third'] };

    expect(remove(data, '/items/1')).toEqual({ ok: true, value: data });
    expect(data).toEqual({ items: ['first', 'third'] });
  });

  test('uses object property names rather than array index rules for objects', () => {
    const data = { '01': 'object property', keep: true };

    expect(remove(data, '/01')).toEqual({ ok: true, value: data });
    expect(data).toEqual({ keep: true });
  });

  test('leaves data unchanged for an array dash token', () => {
    const data = ['first', 'second'];

    expect(remove(data, '/-')).toEqual({ ok: true, value: data });
    expect(data).toEqual(['first', 'second']);
  });

  test('returns undefined for the root pointer', () => {
    expect(remove({ foo: 'bar' }, '')).toEqual({
      ok: true,
      value: undefined,
    });
  });

  test('rejects invalid pointers', () => {
    const data = { foo: 'bar' };
    const result = remove(data, 'foo' as `/${string}`);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_INVALID');
      expect(result.error.debug).toEqual(['foo']);
    }
  });

  test('rejects pointers with invalid escape sequences', () => {
    const data = { foo: 'bar' };
    const result = remove(data, '/foo~2bar');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_BAD_TOKEN');
      expect(result.error.debug).toEqual(['foo~2bar']);
    }
  });

  test('reports missing object properties', () => {
    const data = { foo: 'bar' };
    const result = remove(data, '/missing');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_QUERY_FAILURE');
      expect(result.error.debug).toEqual([['missing'], 'missing', data]);
    }
  });

  test('does not treat inherited object properties as present', () => {
    const data = Object.create({ inherited: 'value' }) as JsonValue;

    const result = remove(data, '/inherited');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_QUERY_FAILURE');
    }
  });

  test('does not remove properties whose value is undefined', () => {
    const data = { foo: undefined } as unknown as JsonValue;

    const result = remove(data, '/foo');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_QUERY_FAILURE');
      expect(result.error.debug).toEqual([['foo'], 'foo', data]);
    }
  });

  test('reports traversal through primitive values', () => {
    const data = { foo: 'bar' };

    for (const pointer of ['/foo/baz', '/foo/0'] as const) {
      const result = remove(data, pointer);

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
    const result = remove(data, '/foo/bar');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_QUERY_FAILURE');
      expect(result.error.debug).toEqual([['foo', 'bar'], 'bar', data]);
    }
  });

  test.each(['01', '1.0', '-1', '+1', ''])(
    'rejects invalid array index %j',
    (token) => {
      const data = ['first', 'second'];
      const pointer = `/${token}` as `/${string}`;
      const result = remove(data, pointer);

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
    const result = remove(data, '/2');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_QUERY_FAILURE');
      expect(result.error.debug).toEqual([['2'], '2', data]);
    }
  });

  test('rejects unsafe array index values', () => {
    const data = ['first'];
    const pointer = '/9007199254740992';
    const result = remove(data, pointer);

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
    const result = remove(data, '/1');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_QUERY_FAILURE');
      expect(result.error.debug).toEqual([['1'], '1', data]);
    }
  });
});

describe('removeQuery()', () => {
  test('removes an object property by path', () => {
    const data = { foo: { bar: true, keep: true } };

    expect(removeQuery(data, ['foo', 'bar'])).toEqual({
      ok: true,
      value: data,
    });
    expect(data).toEqual({ foo: { keep: true } });
  });

  test('removes an array element by path', () => {
    const data = { items: ['first', 'second'] };

    expect(removeQuery(data, ['items', '0'])).toEqual({
      ok: true,
      value: data,
    });
    expect(data).toEqual({ items: ['second'] });
  });

  test('returns undefined for an empty path', () => {
    expect(removeQuery({ foo: 'bar' }, [])).toEqual({
      ok: true,
      value: undefined,
    });
  });

  test('reports query failures', () => {
    const data = { foo: 'bar' };
    const result = removeQuery(data, ['foo', 'missing']);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_QUERY_FAILURE');
      expect(result.error.debug).toEqual([['foo', 'missing'], 'missing', data]);
    }
  });
});
