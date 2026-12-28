import { Transform, Type } from "class-transformer";
import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Max, MaxLength, Min, MinLength, ValidateNested } from "class-validator";
import { IsIsoDate } from "./iso-date.js";
import { BLOCK_REASONS, BOOKING_STATES, DISCOUNT_KINDS, GUEST_GROUPS, GUEST_SORTS, LANDS, type BlockReason, type BookingState, type DiscountKind, type GuestGroup, type GuestSort, type Land } from "./types.js";

/** The dates and party a guest is searching for. */
export class TripQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  guests?: number;

  @IsOptional()
  @IsIsoDate()
  checkIn?: string;

  @IsOptional()
  @IsIsoDate()
  checkOut?: string;
}

export class ListingsQueryDto extends TripQueryDto {
  @IsOptional()
  @IsIn(LANDS)
  land?: Land;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  place?: string;

  @IsOptional()
  @IsIn(["featured", "price-low", "price-high", "rating"])
  sort?: string;
}

export class QuoteQueryDto {
  @IsIsoDate()
  checkIn!: string;

  @IsIsoDate()
  checkOut!: string;
}

export class CreateBookingDto {
  @IsString()
  @MaxLength(80)
  listing!: string;

  @IsIsoDate()
  checkIn!: string;

  @IsIsoDate()
  checkOut!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  guests!: number;

  /** The total the guest was shown. If it has changed since, they're asked again. */
  @IsOptional()
  @IsInt()
  total?: number;
}

export class SignUpDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  @Matches(/\S/)
  name!: string;

  @IsEmail()
  @MaxLength(200)
  email!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(200)
  password!: string;
}

export class LogInDto {
  @IsEmail()
  @MaxLength(200)
  email!: string;

  @IsString()
  @MaxLength(200)
  password!: string;
}

export class PhoneDto {
  @IsString()
  @MaxLength(30, { message: "Enter a 10-digit Indian mobile number." })
  phone!: string;
}

export class ConfirmPhoneDto {
  @Matches(/^\d{6}$/, { message: "Enter the six-digit code." })
  code!: string;
}

export class DashboardQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsIn([1, 7, 30])
  days?: number;
}

export class CalendarQueryDto {
  @IsOptional()
  @IsIsoDate()
  @Matches(/^20/, { message: "Pick a date between 2000 and 2099." })
  from?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(31)
  days?: number;

  @IsOptional()
  @IsIn(LANDS)
  land?: Land;

  /** Only this home. */
  @IsOptional()
  @IsString()
  @MaxLength(80)
  home?: string;
}

export class DayQueryDto {
  @IsOptional()
  @IsIsoDate()
  @Matches(/^20/, { message: "Pick a date between 2000 and 2099." })
  date?: string;

  @IsOptional()
  @IsIn(LANDS)
  land?: Land;
}

export class AdminBookingsQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  q?: string;

  @IsOptional()
  @IsIn(BOOKING_STATES)
  state?: BookingState;

  @IsOptional()
  @IsIsoDate()
  from?: string;

  @IsOptional()
  @IsIsoDate()
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100_000)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsIn([6, 20])
  size?: number;
}

const Trim = () => Transform(({ value }) => (typeof value === "string" ? value.trim() : value));

/** Dates and rooms, which every change to the calendar has. */
class NightsDto {
  @IsIsoDate()
  checkIn!: string;

  @IsIsoDate()
  checkOut!: string;

  /** Left out for the whole home. */
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty({ message: "Choose at least one room." })
  @ArrayMaxSize(20)
  @IsUUID(undefined, { each: true })
  rooms?: string[];
}

class NewEntryDto extends NightsDto {
  @IsString()
  @MaxLength(80)
  stay!: string;

  @IsOptional()
  @IsString()
  @Trim()
  @MaxLength(500, { message: "Keep the note under 500 characters." })
  note?: string;
}

const NAME = { message: ({ value }: { value: unknown }) => (typeof value === "string" && value.length > 80 ? "Keep the name under 80 characters." : "Add a name.") };
const PHONE = { message: "Keep the phone number under 30 characters." };
const REASON = { message: "Choose a reason." };
const UNTIL = { message: "Pick an end time." };
const LOCAL_TIME = /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T([01]\d|2[0-3]):[0-5]\d$/;
export const GUESTS = "Add the number of guests.";
export const TOTAL = "Add the total price in whole rupees.";

export class BlockDto extends NewEntryDto {
  @IsIn(BLOCK_REASONS, REASON)
  reason!: BlockReason;
}

export class HoldDto extends NewEntryDto {
  @Trim()
  @Length(1, 80, NAME)
  name!: string;

  @IsOptional()
  @IsString()
  @Trim()
  @MaxLength(30, PHONE)
  phone?: string;

  /** Date and time in India. */
  @IsOptional()
  @Matches(LOCAL_TIME, UNTIL)
  until?: string;
}

export class VersionDto {
  @IsString()
  @MaxLength(40)
  version!: string;
}

export class ConfirmDto extends VersionDto {
  @IsInt({ message: GUESTS })
  @Min(1, { message: GUESTS })
  @Max(50, { message: GUESTS })
  guests!: number;

  @IsInt({ message: TOTAL })
  @Min(0, { message: TOTAL })
  @Max(100_000_000, { message: TOTAL })
  total!: number;
}

/** Everything any kind of entry can have. The store asks for what this one needs. */
export class EditEntryDto extends NightsDto {
  @IsString()
  @MaxLength(40)
  version!: string;

  @IsOptional()
  @IsString()
  @Trim()
  @MaxLength(500, { message: "Keep the note under 500 characters." })
  note?: string;

  @IsOptional()
  @IsIn(BLOCK_REASONS, REASON)
  reason?: BlockReason;

  @IsOptional()
  @Trim()
  @Length(1, 80, NAME)
  name?: string;

  @IsOptional()
  @IsString()
  @Trim()
  @MaxLength(30, PHONE)
  phone?: string;

  @IsOptional()
  @Matches(LOCAL_TIME, UNTIL)
  until?: string;

  @IsOptional()
  @IsInt({ message: GUESTS })
  @Min(1, { message: GUESTS })
  @Max(50, { message: GUESTS })
  guests?: number;

  @IsOptional()
  @IsInt({ message: TOTAL })
  @Min(0, { message: TOTAL })
  @Max(100_000_000, { message: TOTAL })
  total?: number;
}

export class ClashesQueryDto {
  @IsString()
  @MaxLength(80)
  stay!: string;

  @IsIsoDate()
  checkIn!: string;

  @IsIsoDate()
  checkOut!: string;

  /** Ids with commas between them. */
  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.split(",") : value))
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID(undefined, { each: true })
  rooms?: string[];

  /** The entry being moved, which can't be in its own way. */
  @IsOptional()
  @IsString()
  @MaxLength(80)
  except?: string;
}

const SLEEPS = { message: "Say how many each room sleeps." };

class RoomDto {
  /** Left out for a new room. */
  @IsOptional()
  @IsUUID()
  id?: string;

  @Trim()
  @Length(1, 80, NAME)
  name!: string;

  @IsInt(SLEEPS)
  @Min(1, SLEEPS)
  @Max(50, SLEEPS)
  sleeps!: number;
}

export class SaveRoomsDto extends VersionDto {
  @IsArray()
  @ArrayNotEmpty({ message: "A home needs at least one room." })
  @ArrayMaxSize(20, { message: "A home can have up to 20 rooms." })
  @ValidateNested({ each: true })
  @Type(() => RoomDto)
  rooms!: RoomDto[];
}

export class AdminGuestsQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  q?: string;

  @IsOptional()
  @IsIn(GUEST_GROUPS)
  group?: GuestGroup;

  @IsOptional()
  @IsIn(GUEST_SORTS)
  sort?: GuestSort;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100_000)
  page?: number;
}

const VALUE = { message: "Say how much to take off, in whole numbers." };

export class GiveDiscountDto {
  @IsIn(DISCOUNT_KINDS)
  kind!: DiscountKind;

  @IsInt(VALUE)
  @Min(1, VALUE)
  @Max(1_000_000, { message: "Keep the discount under \u20b910,00,000." })
  value!: number;

  /** The guest sees this. */
  @IsOptional()
  @IsString()
  @Trim()
  @MaxLength(60, { message: "Keep the wording under 60 characters." })
  label?: string;

  @IsOptional()
  @IsIsoDate()
  @Matches(/^20/, { message: "Pick a last day before 2100." })
  expiresOn?: string;
}

const STAYS = { message: "Each level needs between 1 and 1,000 completed stays." };
const PERCENT = { message: "Each level can take off between 1% and 50%." };

class LoyaltyTierDto {
  @Trim()
  @Length(1, 30, { message: "Give each level a name of up to 30 characters." })
  name!: string;

  @IsInt(STAYS)
  @Min(1, STAYS)
  @Max(1000, STAYS)
  stays!: number;

  @IsInt(PERCENT)
  @Min(1, PERCENT)
  @Max(50, PERCENT)
  percent!: number;
}

export class SaveLoyaltyDto extends VersionDto {
  @IsBoolean()
  on!: boolean;

  @IsArray()
  @ArrayNotEmpty({ message: "Keep at least one level, or switch loyalty off." })
  @ArrayMaxSize(5, { message: "There can be up to 5 levels." })
  @ValidateNested({ each: true })
  @Type(() => LoyaltyTierDto)
  tiers!: LoyaltyTierDto[];
}
