import type { ErrorRequestHandler, Response } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const objectId = z
  .string()
  .regex(/^[0-9a-f]{24}$/i)
  .toLowerCase();
export const name = z.string().trim().min(1).max(150);
export const quantity = z.number().int().positive().max(1_000_000);

const pagination = z.object({
  page: z.coerce.number().int().positive().max(1_000_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export function pageOptions(query: unknown, res: Response) {
  const { page, limit } = pagination.parse(query);
  res.set({ 'X-Page': String(page), 'X-Limit': String(limit) });
  return { sort: { _id: 1 as const }, skip: (page - 1) * limit, limit };
}

export function publicRecord<T extends { _id: Types.ObjectId }>({
  _id,
  ...fields
}: T) {
  return { ...fields, id: _id.toString() };
}

export function success<T>(data: T, message = 'Success') {
  return { data, message, status: 200, success: true };
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  let status = 500;
  let message = 'Internal server error';
  if (error instanceof ApiError) {
    ({ status, message } = error);
  } else if (error instanceof z.ZodError) {
    status = 400;
    const fields = error.issues
      .map((issue) => issue.path.join('.'))
      .filter(Boolean);
    message = fields.length
      ? 'Invalid fields ' + [...new Set(fields)].join(', ')
      : 'Invalid input';
  } else if (error.code === 11000) {
    status = 409;
    message = 'Record already exists';
  } else if (
    error.type === 'entity.parse.failed' ||
    error.type === 'entity.too.large'
  ) {
    status = error.status;
    message = status === 413 ? 'Body too large' : 'Invalid JSON';
  } else {
    console.error('Request failed', error.name, error.code);
  }
  res.status(status).json({ status, message, success: false });
};
