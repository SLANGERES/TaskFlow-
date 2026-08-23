import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const configSchema = z.object({
  port: z.coerce.number().default(4000),
  nodeEnv: z.enum(['development', 'production', 'test']).default('development'),
  databaseUrl: z.string(),
  redisUrl: z.string().default('redis://localhost:6379'),
  jwtSecret: z.string(),
  jwtRefreshSecret: z.string(),
  bcryptSaltRounds: z.coerce.number().default(12),
});

const parsed = configSchema.safeParse({
  port: process.env.PORT,
  nodeEnv: process.env.NODE_ENV,
  databaseUrl: process.env.DATABASE_URL,
  redisUrl: process.env.REDIS_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET,
  bcryptSaltRounds: process.env.BCRYPT_SALT_ROUNDS,
});

if (!parsed.success) {
  console.error('❌ Invalid environment configuration:', parsed.error.format());
  process.exit(1);
}

export const config = {
  port: parsed.data.port,
  nodeEnv: parsed.data.nodeEnv,
  databaseUrl: parsed.data.databaseUrl,
  redisUrl: parsed.data.redisUrl,
  jwtSecret: parsed.data.jwtSecret,
  jwtRefreshSecret: parsed.data.jwtRefreshSecret,
  bcryptSaltRounds: parsed.data.bcryptSaltRounds,
};

export default config;
