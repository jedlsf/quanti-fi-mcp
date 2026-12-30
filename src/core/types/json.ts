/** JSON scalar accepted by the service's public wire contracts. */
export type JsonPrimitive = string | number | boolean | null;
/** Any supported JSON value, including recursively nested objects and read-only arrays. */
export type JsonValue = JsonPrimitive | JsonObject | readonly JsonValue[];

/** Read-only JSON object whose values satisfy the service's recursive JSON contract. */
export interface JsonObject {
  /** Value associated with a JSON object property name. */
  readonly [key: string]: JsonValue;
}
