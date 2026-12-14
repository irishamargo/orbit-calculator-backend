-- Выполнять целиком в локальной БД: ROLLBACK восстановит исходные индексы.
BEGIN;
ANALYZE orbit_types;

DROP INDEX IF EXISTS idx_orbit_types_status_height_id;

SELECT 'Без индекса' AS этап;
EXPLAIN (ANALYZE, BUFFERS)
SELECT *
FROM orbit_types
WHERE orbit_status = 'Опубликован' AND orbit_height_km <= 400
ORDER BY orbit_height_km ASC, orbit_type_id ASC
LIMIT 10 OFFSET 10;

CREATE INDEX idx_orbit_types_status_height_id
ON orbit_types (orbit_status, orbit_height_km, orbit_type_id);

SELECT 'С индексом' AS этап;
EXPLAIN (ANALYZE, BUFFERS)
SELECT *
FROM orbit_types
WHERE orbit_status = 'Опубликован' AND orbit_height_km <= 400
ORDER BY orbit_height_km ASC, orbit_type_id ASC
LIMIT 10 OFFSET 10;

ROLLBACK;
