import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  PORT: z.string().default('3001').transform(Number),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  GEMINI_API_KEY: z.string().optional(),
  LOG_LEVEL: z.enum(['info', 'debug', 'error', 'warn']).default('info'),
  MASTER_ENCRYPTION_KEY: z.string().min(32, "Master encryption key must be at least 32 characters long"),
});

export const config = envSchema.parse(process.env);
