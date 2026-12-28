import { ValidationPipe, type Type } from "@nestjs/common";
import type { ValidationError } from "class-validator";
import { HttpError } from "./errors.js";

const firstMessage = (errors: ValidationError[]): string => {
  for (const error of errors) {
    if (error.constraints) return Object.values(error.constraints)[0]!;
    if (error.children?.length) {
      const nested = firstMessage(error.children);
      if (nested) return nested;
    }
  }
  return "Invalid request.";
};

export const dtoPipe = (expectedType: Type<object>) =>
  new ValidationPipe({
    expectedType,
    transform: true,
    whitelist: true,
    exceptionFactory: (errors) => new HttpError(400, firstMessage(errors)),
  });
