import { type JsonValue } from 'type-fest';

export type JsonPointer = '' | `/${string}`;
export type JsonPath = string[];

declare module 'yerror' {
  interface YErrorRegistry {
    /** Thrown when the JSON pointer is invalid */
    E_JSON_POINTER_INVALID: [pointer: string];

    /** Thrown when a token reference of the JSON pointer is invalid */
    E_JSON_POINTER_BAD_TOKEN: [tokenReference: string];

    /** Thrown when a token reference of the JSON pointer is invalid */
    E_JSON_POINTER_QUERY_FAILURE: [
      path: JsonPath,
      token: string,
      data: JsonValue,
    ];
  }
}
