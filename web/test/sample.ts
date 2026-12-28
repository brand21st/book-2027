import type { Offer } from "../../api/src/types.ts";

/** Two nights at ₹5,000, with no free weekend. */
export const offer: Offer = { checkIn: null, checkOut: null, nights: 2, nightly: 5000, subtotal: 10000, cleaning: 500, service: 800, total: 11300 };
