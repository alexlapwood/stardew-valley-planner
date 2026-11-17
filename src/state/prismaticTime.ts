import { createPrismaticTime } from "../helpers/prismaticTime";
import { farmClock } from "./farmClock";

export const prismaticTime = createPrismaticTime(farmClock);
