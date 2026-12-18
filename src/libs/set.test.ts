import { describe, expect, test } from '@jest/globals';
import { type JsonValue } from 'type-fest';
import { parse } from './parse.js';
import { set, setQuery } from './set.js';
import { unwrap } from 'zresult';

describe('set()', () => {
  test('replaces the root data for an empty pointer', () => {
    const data = { foo: 'bar' };

    expect(set(data, '', { replacement: true })).toEqual({
      ok: true,
      value: { replacement: true },
    });
  });

  test('sets an object property', () => {
    const data = { foo: 'bar', keep: true };

    expect(set(data, '/foo', 'updated')).toEqual({ ok: true, value: data });
    expect(data).toEqual({ foo: 'updated', keep: true });
  });

  test('sets a nested object property', () => {
    const data = { foo: { bar: { baz: 'value', keep: true } } };

    expect(set(data, '/foo/bar/baz', 'updated')).toEqual({
      ok: true,
      value: data,
    });
    expect(data).toEqual({ foo: { bar: { baz: 'updated', keep: true } } });
  });

  test('decodes escaped slash and tilde tokens', () => {
    const data = { 'a/b': { 'm~n': 'before', keep: true } };

    expect(set(data, '/a~1b/m~0n', 'after')).toEqual({
      ok: true,
      value: data,
    });
    expect(data).toEqual({ 'a/b': { 'm~n': 'after', keep: true } });
  });

  test('supports setting empty object keys', () => {
    const data = { '': { '': 'before', keep: true } };

    expect(set(data, '//', 'after')).toEqual({ ok: true, value: data });
    expect(data).toEqual({ '': { '': 'after', keep: true } });
  });

  test('sets an array element', () => {
    const data = { items: ['first', 'second', 'third'] };

    expect(set(data, '/items/1', 'updated')).toEqual({
      ok: true,
      value: data,
    });
    expect(data).toEqual({ items: ['first', 'updated', 'third'] });
  });

  test('appends an array element for the dash token', () => {
    const data = { items: ['first', 'second'] };

    expect(set(data, '/items/-', 'third')).toEqual({ ok: true, value: data });
    expect(data).toEqual({ items: ['first', 'second', 'third'] });
  });

  test('uses object property names rather than array index rules for objects', () => {
    const data = { '01': 'before', keep: true };

    expect(set(data, '/01', 'after')).toEqual({ ok: true, value: data });
    expect(data).toEqual({ '01': 'after', keep: true });
  });

  test('supports dash as an object property name', () => {
    const data = { '-': 'before' };

    expect(set(data, '/-', 'after')).toEqual({ ok: true, value: data });
    expect(data).toEqual({ '-': 'after' });
  });

  test('rejects invalid pointers', () => {
    const data = { foo: 'bar' };
    const result = set(data, 'foo' as `/${string}`, 'updated');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_INVALID');
      expect(result.error.debug).toEqual(['foo']);
    }
  });

  test('rejects pointers with invalid escape sequences', () => {
    const data = { foo: 'bar' };
    const result = set(data, '/foo~2bar', 'updated');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_BAD_TOKEN');
      expect(result.error.debug).toEqual(['foo~2bar']);
    }
  });

  test('reports missing object properties', () => {
    const data = { foo: 'bar' };
    const result = set(data, '/missing', 'updated');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_QUERY_FAILURE');
      expect(result.error.debug).toEqual([['missing'], 'missing', data]);
    }
  });

  test('does not set inherited object properties', () => {
    const data = Object.create({ inherited: 'value' }) as JsonValue;

    const result = set(data, '/inherited', 'updated');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_QUERY_FAILURE');
    }
  });

  test('does not set properties whose value is undefined', () => {
    const data = { foo: undefined } as unknown as JsonValue;

    const result = set(data, '/foo', 'updated');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_QUERY_FAILURE');
      expect(result.error.debug).toEqual([['foo'], 'foo', data]);
    }
  });

  test('reports traversal through primitive values', () => {
    const data = { foo: 'bar' };

    for (const pointer of ['/foo/baz', '/foo/0'] as const) {
      const result = set(data, pointer, 'updated');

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
    const result = set(data, '/foo/bar', 'updated');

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
      const result = set(data, pointer, 'updated');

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
    const result = set(data, '/2', 'updated');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_QUERY_FAILURE');
      expect(result.error.debug).toEqual([['2'], '2', data]);
    }
  });

  test('rejects unsafe array index values', () => {
    const data = ['first'];
    const pointer = '/9007199254740992';
    const result = set(data, pointer, 'updated');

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
    const result = set(data, '/1', 'updated');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_QUERY_FAILURE');
      expect(result.error.debug).toEqual([['1'], '1', data]);
    }
  });
});

describe('setQuery()', () => {
  test('sets an object property by path', () => {
    const data = { foo: { bar: 'before', keep: true } };

    expect(setQuery(data, ['foo', 'bar'], 'after')).toEqual({
      ok: true,
      value: data,
    });
    expect(data).toEqual({ foo: { bar: 'after', keep: true } });
  });

  test('sets an array element by path', () => {
    const data = { items: ['first', 'second'] };

    expect(setQuery(data, ['items', '0'], 'updated')).toEqual({
      ok: true,
      value: data,
    });
    expect(data).toEqual({ items: ['updated', 'second'] });
  });

  test('appends an array element by path', () => {
    const data = { items: ['first'] };

    expect(setQuery(data, ['items', '-'], 'second')).toEqual({
      ok: true,
      value: data,
    });
    expect(data).toEqual({ items: ['first', 'second'] });
  });

  test('replaces the root data for an empty path', () => {
    expect(setQuery({ foo: 'bar' }, [], { replacement: true })).toEqual({
      ok: true,
      value: { replacement: true },
    });
  });

  test('reports query failures', () => {
    const data = { foo: 'bar' };
    const result = setQuery(data, ['foo', 'missing'], 'updated');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('E_JSON_POINTER_QUERY_FAILURE');
      expect(result.error.debug).toEqual([
        ['foo', 'missing'],
        'missing',
        data,
      ]);
    }
  });
});
