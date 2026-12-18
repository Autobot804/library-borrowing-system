export class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
  }
}

export function badRequest(message, code = 'VALIDATION_ERROR') {
  return new HttpError(400, code, message);
}

export function notFound(message = 'ไม่พบข้อมูลที่ต้องการ') {
  return new HttpError(404, 'NOT_FOUND', message);
}

export function conflict(message, code = 'CONFLICT') {
  return new HttpError(409, code, message);
}
