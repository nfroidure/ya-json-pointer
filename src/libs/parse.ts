import { type JsonPath, type JsonPointer } from './types.js';
import { ok, fail, type Result } from 'zresult';
import { type YError } from 'yerror';

export function parse(
  pointer: JsonPointer,
): Result<
  JsonPath,
  YError<'E_JSON_POINTER_INVALID'> | YError<'E_JSON_POINTER_BAD_TOKEN'>
> {
  if (pointer === '') {
    return ok([]);
  }
  if (typeof pointer !== 'string' || !pointer.startsWith('/')) {
    return fail('E_JSON_POINTER_INVALID', [pointer]);
  }

  const tokenReferences = pointer.slice(1).split('/');
  const decodedTokenReferences: JsonPath = [];

  for (const tokenReference of tokenReferences) {
    const result = decodeTokenReference(tokenReference);

    if (!result.ok) {
      return result;
    }
    decodedTokenReferences.push(result.value);
  }

  return ok(decodedTokenReferences);
}

export function decodeTokenReference(
  tokenReference: string,
): Result<string, YError<'E_JSON_POINTER_BAD_TOKEN'>> {
  if (/~(?![01])/.test(tokenReference)) {
    return fail('E_JSON_POINTER_BAD_TOKEN', [tokenReference]);
  }
  return ok(tokenReference.replaceAll('~1', '/').replaceAll('~0', '~'));
}
