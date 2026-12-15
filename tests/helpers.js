import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const PROJECT_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const EXAMPLE_PATH = join(PROJECT_ROOT, "examples", "example_input.json");

export function leg(id, origin, destination, depart, arrive) {
  return { id, origin, destination, depart, arrive };
}

export function loadExample() {
  return JSON.parse(readFileSync(EXAMPLE_PATH, "utf8"));
}

/** Sorted copy, for comparing lists whose order does not matter. */
export function sorted(items) {
  return [...items].sort();
}
