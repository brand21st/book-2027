import type { DateRange } from "../../api/src/types.ts";
import { addDays } from "./format.ts";

/** Whether someone else has any of these nights. Without a check-out it looks at the first night. */
export const datesGone = (booked: DateRange[], checkIn: string, checkOut: string) =>
  checkIn !== "" && booked.some((b) => b.checkIn < (checkOut || addDays(checkIn, 1)) && b.checkOut > checkIn);
