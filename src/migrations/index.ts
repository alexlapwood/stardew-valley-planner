import { isRecord, migrateToV5 } from "./v5";
import { migrateToV6 } from "./v6";

const isVersion = (value: unknown, version: number) =>
  isRecord(value) && value.version === version;

// A plan file of an older version changes, 1 version at a time, to the
// version that the planner reads, and shows the same farm after the change. A
// file of another version stays as it is, for the read to take or refuse.
export function migratePlanFile(value: unknown): unknown {
  const v5 =
    isRecord(value) && isVersion(value, 4) ? migrateToV5(value) : value;

  return isRecord(v5) && isVersion(v5, 5) ? migrateToV6(v5) : v5;
}
