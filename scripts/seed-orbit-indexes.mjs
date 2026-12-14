import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import pg from 'pg';

const seedEmail = 'orbit-index-demo@example.invalid';
const seedName = 'Генератор орбит для проверки индексов';
const seedCount = 100_100;

const client = new pg.Client({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 5432),
  user: process.env.DB_USERNAME || 'orbit_user',
  password: process.env.DB_PASSWORD || 'orbit_password',
  database: process.env.DB_DATABASE || 'orbit_calculator',
});

await client.connect();
try {
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [seedEmail]);
  await client.query(
    `INSERT INTO orbit_users (orbit_user_name, orbit_user_email, orbit_user_password)
     VALUES ($1, $2, $3)
     ON CONFLICT (orbit_user_email) DO NOTHING`,
    [seedName, seedEmail, randomBytes(32).toString('hex')],
  );
  const { rows: owners } = await client.query(
    `SELECT orbit_user_id AS id
     FROM orbit_users
     WHERE orbit_user_email = $1 AND orbit_user_name = $2`,
    [seedEmail, seedName],
  );
  if (!owners.length) throw new Error('Почта генератора уже занята');

  const { rowCount } = await client.query(
    `WITH orbit_series AS (
       SELECT n, CASE
         WHEN n % 1000 = 0 THEN 300 + n / 1000
         WHEN n % 4 = 0 THEN 500 + n % 1500
         WHEN n % 4 = 1 THEN 2000 + (n * 17) % 31000
         WHEN n % 4 = 2 THEN 35786
         ELSE 36000 + (n * 17) % 4001
       END AS height
       FROM generate_series(1, $2::integer) AS series(n)
     ),
     existing_orbits AS (
       SELECT orbit_name FROM orbit_types WHERE orbit_creator_id = $1
     )
     INSERT INTO orbit_types (
       orbit_name, orbit_description, orbit_height_km,
       orbit_inclination_deg, orbit_status, orbit_creator_id, orbit_formed_at
     )
     SELECT
       'Расчётная орбита №' || n,
       'Модельная орбита спутника для сравнения планов запроса.',
       height,
       (n * 17 % 1800) / 10.0,
       'Опубликован', $1, NOW()
     FROM orbit_series
     WHERE NOT EXISTS (
       SELECT 1 FROM existing_orbits WHERE orbit_name = 'Расчётная орбита №' || n
     )`,
    [owners[0].id, seedCount],
  );
  await client.query('COMMIT');
  await client.query('ANALYZE orbit_types');
  console.log(`Добавлено расчётных орбит: ${rowCount}`);
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  await client.end();
}
