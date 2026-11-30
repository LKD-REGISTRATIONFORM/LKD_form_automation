import { randomUUID } from "expo-crypto";

/**
 * A new customer id, made on the phone so it works offline. The server
 * accepts it as the record's id, and sending the same id twice never creates
 * a duplicate (see docs/api-contract.md).
 */
export function newCustomerId(): string {
  return randomUUID();
}
