// A version 7 file has no clothes, so only the version changes, so that an
// older planner, which does not know the clothes slots, refuses the file.
export function migrateToV8(file: Record<string, unknown>) {
  return { ...file, version: 8 };
}
