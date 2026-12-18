import { type JsonValue } from 'type-fest';
import { type JsonPath, type JsonPointer } from './types.js';
import { parse } from './parse.js';
import { ok, fail } from 'zresult';

export function get(data: JsonValue, pointer: JsonPointer) {
  const result = parse(pointer);

  if (!result.ok) {
    return result;
  }

  return getQuery(data, result.value);
}

export function getQuery(data: JsonValue, path: JsonPath) {
  let resolved = data;

  for (const token of path) {
    if (typeof resolved !== 'object' || resolved === null) {
      return fail('E_JSON_POINTER_QUERY_FAILURE', [path, token, data]);
    }

    if (resolved instanceof Array) {
      if (token === '-') {
        return fail('E_JSON_POINTER_QUERY_FAILURE', [path, token, data]);
      }

      const index = Number(token);

      if (
        !/^(0|[1-9]\d*)$/.test(token) ||
        !Number.isSafeInteger(index) ||
        !Object.hasOwn(resolved, index)
      ) {
        return fail('E_JSON_POINTER_QUERY_FAILURE', [path, token, data]);
      }

      resolved = resolved[index];
      continue;
    }

    if (
      !Object.hasOwn(resolved, token) ||
      typeof resolved[token] === 'undefined'
    ) {
      return fail('E_JSON_POINTER_QUERY_FAILURE', [path, token, data]);
    }

    resolved = resolved[token];
  }

  return ok(resolved);
}
