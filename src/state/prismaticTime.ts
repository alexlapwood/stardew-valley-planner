import { createRoot } from "solid-js";

import { createPrismaticTime } from "../helpers/prismaticTime";
import { farmClock } from "./farmClock";

export const prismaticTime = createRoot(() => createPrismaticTime(farmClock));
