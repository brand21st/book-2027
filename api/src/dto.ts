import { Type } from "class-transformer";
import { IsEmail, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from "class-validator";
import { IsIsoDate } from "./iso-date.js";
import { BOOKING_STATES, LANDS, type BookingState, type Land } from "./types.js";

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
