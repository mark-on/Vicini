import type { ApiErrorCode } from "../contracts/errors";

export class ApiError extends Error {
  constructor(public readonly code: ApiErrorCode, message: string) {
    super(message);
  }
}
