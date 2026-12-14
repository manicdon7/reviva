/** An error with an HTTP status and a message that is safe to show to people. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export const badRequest = (message: string, code = 'bad_request') => new HttpError(400, code, message);
export const unauthorized = (message = 'Sign in again to continue.') => new HttpError(401, 'unauthorized', message);
export const forbidden = (message: string) => new HttpError(403, 'forbidden', message);
export const notFound = (what = 'This') => new HttpError(404, 'not_found', `${what} is not available.`);
export const conflict = (message: string, code = 'conflict') => new HttpError(409, code, message);
export const gone = (message: string) => new HttpError(410, 'gone', message);
