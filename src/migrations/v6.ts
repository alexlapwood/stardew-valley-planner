// Version 6 adds the slot of a thing in a holder, such as an object on a
// table, an item on a sign, a hat on Rarecrow #126 or a mannequin, a part or
// a torch on a sprinkler, or a torch on a fence, the text of a Text Sign, and
// the mannequins with their turns. A version 5 file has no held things, no
// sign text and no mannequins, so it shows the same farm as it is. The
// version changes so that an older planner, which would put a held piece of
// furniture on the ground and drop the text, refuses a version 6 file.
export function migrateToV6(file: Record<string, unknown>) {
  return { ...file, version: 6 };
}
