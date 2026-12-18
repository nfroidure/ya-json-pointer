import { type JsonPath, type JsonPointer } from '../libs/types.js';

export function stringify(path: JsonPath): JsonPointer {
  return path.length ? `/${path.map(encodeTokenReference).join('/')}` : '';
}

export function encodeTokenReference(token: string) {
  return token.replaceAll('~', '~0').replaceAll('/', '~1');
}
