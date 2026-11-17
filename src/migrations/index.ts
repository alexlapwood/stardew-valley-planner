import { isRecord, migrateToV5 } from "./v5";
import { migrateToV6 } from "./v6";
import { migrateToV8 } from "./v8";

const isVersion = (value: unknown, version: number) =>
  isRecord(value) && value.version === version;

// A plan file of an older version changes, 1 version at a time, to version
// 6, and shows the same farm after the change. The step to version 7 needs
// the farm map, so it runs when the plan loads (v7). A version 7 file
// changes to version 8. A file of another version stays as it is, for the
// read to take or refuse.
export function migratePlanFile(value: unknown): unknown {
  const v5 =
    isRecord(value) && isVersion(value, 4) ? migrateToV5(value) : value;
  const v6 = isRecord(v5) && isVersion(v5, 5) ? migrateToV6(v5) : v5;

  return isRecord(v6) && isVersion(v6, 7) ? migrateToV8(v6) : v6;
}
