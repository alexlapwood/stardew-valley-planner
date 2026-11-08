import { isRecord, migrateToV5 } from "./v5";

// A plan file of an older version changes to the version that the planner
// reads, and shows the same farm after the change. A file of another version
// stays as it is, for the read to take or refuse.
export function migratePlanFile(value: unknown): unknown {
  return isRecord(value) && value.version === 4 ? migrateToV5(value) : value;
}
