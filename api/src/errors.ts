export class HttpError extends Error {
  statusCode: number;
  /** Sent along with the message, such as the bookings that are in the way. */
  extra?: object;
  constructor(statusCode: number, message: string, extra?: object) {
    super(message);
    this.statusCode = statusCode;
    this.extra = extra;
  }
}
