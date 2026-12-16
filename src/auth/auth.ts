import bcrypt from 'bcrypt';
import { Router, type RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { model, Schema } from 'mongoose';
import { z } from 'zod';
import type { Config } from '../config.ts';
import { ApiError, name, objectId, publicRecord } from '../shared/http.ts';

export const User = model(
  'User',
  new Schema(
    {
      firstName: { type: String, required: true },
      lastName: { type: String, required: true },
      email: { type: String, required: true, unique: true },
      password: { type: String, required: true, select: false },
      phoneNumber: String,
      role: {
        type: String,
        enum: ['Client', 'Admin'],
        default: 'Client',
        required: true,
      },
    },
    { versionKey: false },
  ),
);

const credentials = z.strictObject({
  email: z.email().max(254).trim().toLowerCase(),
  password: z
    .string()
    .min(6)
    .max(64)
    .refine((value) => Buffer.byteLength(value) <= 72),
});
const registration = credentials.extend({
  firstName: name,
  lastName: name,
  phoneNumber: z.string().trim().min(9).max(15).optional(),
});
const refresh = z.strictObject({ refresh_token: z.string().min(1).max(4096) });

type Principal = { id: string; role: string };
declare module 'express-serve-static-core' {
  interface Request {
    user: Principal;
  }
}

export function createAuth(config: Config) {
  const router = Router();
  const unauthorized = () => new ApiError(401, 'Invalid or expired token');

  function tokens(user: Principal) {
    const sign = (kind: string, expiresIn: number) =>
      jwt.sign({ id: user.id, role: user.role, kind }, config.JWT_SECRET, {
        expiresIn,
        algorithm: 'HS256',
      });
    return {
      access_token: sign('access', config.AUTH_TOKEN_EXPIRATION),
      refresh_token: sign('refresh', config.REFRESH_TOKEN_EXPIRATION),
    };
  }

  async function verify(token: string, kind: 'access' | 'refresh') {
    let decoded;
    try {
      decoded = jwt.verify(token, config.JWT_SECRET, { algorithms: ['HS256'] });
    } catch {
      throw unauthorized();
    }
    if (
      typeof decoded === 'string' ||
      decoded.kind !== kind ||
      !objectId.safeParse(decoded.id).success
    ) {
      throw unauthorized();
    }
    const user = await User.findById(decoded.id).select('role').lean();
    if (!user) throw unauthorized();
    return { id: user._id.toString(), role: user.role ?? 'Client' };
  }

  const authenticated: RequestHandler = async (req, _res, next) => {
    const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) throw unauthorized();
    req.user = await verify(token, 'access');
    next();
  };

  const admin: RequestHandler = (req, _res, next) => {
    if (req.user.role !== 'Admin') throw new ApiError(403, 'Forbidden');
    next();
  };

  router.post('/register/client', async (req, res) => {
    const input = registration.parse(req.body);
    const password = await bcrypt.hash(input.password, 12);
    const user = await User.create({ ...input, password, role: 'Client' });
    res.json(tokens({ id: user._id.toString(), role: user.role }));
  });
  router.post('/login', async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw new ApiError(401, 'Invalid email or password');
    }
    res.json(tokens({ id: user._id.toString(), role: user.role }));
  });
  router.post('/token', async (req, res) => {
    const { refresh_token } = refresh.parse(req.body);
    res.json(tokens(await verify(refresh_token, 'refresh')));
  });
  router.get('/user', authenticated, async (req, res) => {
    const user = await User.findById(req.user.id)
      .select('firstName lastName email phoneNumber role')
      .lean();
    if (!user) throw unauthorized();
    res.json({
      ...publicRecord(user),
      fullName: [user.firstName, user.lastName].join(' '),
    });
  });
  router.post('/forgot', () => {
    throw new ApiError(501, 'Password recovery is not configured');
  });
  return { router, authenticated, admin };
}

export type Auth = ReturnType<typeof createAuth>;
