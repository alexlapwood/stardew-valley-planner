import { type Accessor, createEffect, createMemo, onCleanup } from "solid-js";

import { prismaticTime } from "../state/prismaticTime";

// A piece that is not shown keeps the time that it has, so that it does not
// draw again.
export function usePrismaticTime(isShown: Accessor<boolean>): Accessor<number> {
  createEffect(() => {
    if (isShown()) {
      onCleanup(prismaticTime.watch());
    }
  });

  return createMemo(
    (drawnTime: number) => (isShown() ? prismaticTime.time() : drawnTime),
    0,
  );
}
