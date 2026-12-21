import { type JsonValue } from 'type-fest';
import { type JsonPath, type JsonPointer } from './types.js';
import { parse } from './parse.js';
import { ok, fail, type Result } from 'zresult';
import { getQuery } from './get.js';
import { YError } from 'yerror';

export function set(
  data: JsonValue,
  pointer: JsonPointer,
  value: JsonValue,
): Result<
  JsonValue,
  | YError<'E_JSON_POINTER_QUERY_FAILURE'>
  | YError<'E_JSON_POINTER_INVALID'>
  | YError<'E_JSON_POINTER_BAD_TOKEN'>
> {
  const result = parse(pointer);

  if (!result.ok) {
    return result;
  }

  return setQuery(data, result.value, value);
}

export function setQuery(
  data: JsonValue,
  path: JsonPath,
  value: JsonValue,
): Result<JsonValue, YError<'E_JSON_POINTER_QUERY_FAILURE'>> {
  if (path.length === 0) {
    return ok(value);
  }

  const token = path[path.length - 1];
  const result = getQuery(data, path.slice(0, -1));

  if (!result.ok) {
    return result;
  }

  const resolved = result.value;

  if (typeof resolved !== 'object' || resolved === null) {
    return fail('E_JSON_POINTER_QUERY_FAILURE', [path, token, data]);
  }

  if (resolved instanceof Array) {
    if (token === '-') {
      (resolved as JsonValue[]).push(value);
      return ok(data);
    }

    const index = Number(token);

    if (
      !/^(0|[1-9]\d*)$/.test(token) ||
      !Number.isSafeInteger(index) ||
      !Object.hasOwn(resolved, index)
    ) {
      return fail('E_JSON_POINTER_QUERY_FAILURE', [path, token, data]);
    }

    (resolved as JsonValue[])[index] = value;

    return ok(data);
  }

  if (
    !Object.hasOwn(resolved, token) ||
    typeof resolved[token] === 'undefined'
  ) {
    return fail('E_JSON_POINTER_QUERY_FAILURE', [path, token, data]);
  }

  resolved[token] = value;

  return ok(data);
}
