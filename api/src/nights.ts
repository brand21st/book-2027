/** SQL for "this booking takes up nights right now". A hold stops counting the moment it ends, whether or not it has been marked yet. */
export const takesNights = (b: string) =>
  `(${b}.status IN ('confirmed', 'blocked') OR (${b}.status = 'held' AND (${b}.held_until IS NULL OR ${b}.held_until > clock_timestamp())))`;
