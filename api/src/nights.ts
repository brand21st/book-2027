// SQL shared by everything that reads bookings. b, s and p are the booking, its stay and its guest.

/** "This booking takes up nights right now". A hold stops counting the moment it ends, whether or not it has been marked yet. */
export const takesNights = (b: string) =>
  `(${b}.status IN ('confirmed', 'blocked') OR (${b}.status = 'held' AND (${b}.held_until IS NULL OR ${b}.held_until > clock_timestamp())))`;

/** Takes today's date as $1. */
export const STATE = `CASE WHEN b.status IN ('released', 'expired') THEN 'cancelled' WHEN b.status <> 'confirmed' THEN b.status WHEN b.check_in > $1::date THEN 'upcoming' WHEN b.check_out > $1::date THEN 'staying' ELSE 'past' END`;
/** An EntryKind. Anything linked to a guest's account is theirs, whatever its status. */
export const KIND = `CASE WHEN b.status = 'blocked' OR b.block_reason IS NOT NULL THEN 'block' WHEN b.profile_id IS NOT NULL THEN 'guest'
  WHEN b.made_by_owner THEN 'own' WHEN b.status IN ('held', 'expired', 'released') THEN 'hold' ELSE 'guest' END`;
export const WHO = "coalesce(p.name, b.contact_name)";
/** The rooms a booking takes, archived ones too. Null for the whole home. */
export const ROOMS = `CASE WHEN b.whole_home THEN NULL ELSE (
  SELECT jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'sleeps', r.sleeps) ORDER BY r.position, r.name)
  FROM app.booking_rooms x JOIN app.rooms r ON r.id = x.room_id WHERE x.booking_id = b.id) END`;
/** A moment as India's date and time, 2026-12-28T14:05. */
export const indiaTime = (column: string) => `to_char(${column} AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD"T"HH24:MI')`;
/** A Clash. */
export const CLASH = `b.reference, ${KIND} AS kind, ${WHO} AS guest, b.check_in::text AS "checkIn", b.check_out::text AS "checkOut", ${ROOMS} AS rooms, b.block_reason AS reason`;
/** A CalendarEntry. Takes today's date as $1. */
export const ENTRY = `b.reference, ${KIND} AS kind, ${STATE} AS state, ${WHO} AS guest, b.check_in::text AS "checkIn", b.check_out::text AS "checkOut", ${ROOMS} AS rooms,
  ${indiaTime("b.held_until")} AS until, b.block_reason AS reason`;
