import { z } from 'zod';

const duration = z
  .string()
  .regex(/^[1-9]\d{0,5}[smhd]$/)
  .transform((value) => {
    const units: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
    return Number(value.slice(0, -1)) * units[value.slice(-1)]!;
  });

export const configSchema = z.object({
  CONNECT_STRING: z.string().regex(/^mongodb(\+srv)?:\/\/.+/),
  JWT_SECRET: z.string().trim().min(32),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  USE_CORS: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  AUTH_TOKEN_EXPIRATION: duration.prefault('30m'),
  REFRESH_TOKEN_EXPIRATION: duration.prefault('1d'),
});

export type Config = z.infer<typeof configSchema>;
