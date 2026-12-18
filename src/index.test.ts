import { describe, expect, test } from '@jest/globals';
import * as module from './index.js';

describe('index.js', () => {
  test('should export all tools', () => {
    expect(Object.keys(module)).toMatchInlineSnapshot(`
     [
       "decodeTokenReference",
       "encodeTokenReference",
       "get",
       "getQuery",
       "parse",
       "remove",
       "removeQuery",
       "set",
       "setQuery",
       "stringify",
     ]
    `);
  });
});
