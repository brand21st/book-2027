import { Type } from "class-transformer";
import { IsEmail, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from "class-validator";
import { IsIsoDate } from "./iso-date.js";
import { LANDS, type Land } from "./types.js";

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
