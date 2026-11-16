import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { Redis } from 'ioredis';

const script = await readFile(
  new URL('../src/orbit-api/lua/active-session-logins.lua', import.meta.url),
  'utf8',
);
const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT || 6379),
  lazyConnect: true,
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
});

try {
  await redis.connect();
  const result = await redis.eval(
    script,
    0,
    'orbit:session:*:login',
    '100',
  );
  const sessions = Array.isArray(result)
    ? result.map(([sessionId, userId, login, ttlSeconds]) => ({
        sessionId: String(sessionId).slice(0, 8) + '…',
        userId: Number(userId),
        login: String(login),
        ttlSeconds: Number(ttlSeconds),
      }))
    : [];

  console.log('Активные сессии и пользователи:', sessions);
} finally {
  redis.disconnect();
}
