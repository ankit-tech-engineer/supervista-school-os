#!/bin/sh
set -eu

# Bootstrap least-privilege roles for local development PostgreSQL.
# supervista_migrator: owns schema & runs migrations (one-off CLI job only).
# supervista_app: runtime role with NOBYPASSRLS (never owns protected tables).

psql -v ON_ERROR_STOP=1 \
  --username "$POSTGRES_USER" \
  --dbname "$POSTGRES_DB" \
  -v db_name="$POSTGRES_DB" \
  -v migrator_password="$MIGRATOR_PASSWORD" \
  -v app_password="$APP_PASSWORD" <<'EOSQL'
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supervista_migrator') THEN
    CREATE ROLE supervista_migrator
      LOGIN
      NOSUPERUSER
      NOCREATEDB
      NOCREATEROLE
      NOINHERIT
      NOBYPASSRLS;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supervista_app') THEN
    CREATE ROLE supervista_app
      LOGIN
      NOSUPERUSER
      NOCREATEDB
      NOCREATEROLE
      NOINHERIT
      NOBYPASSRLS;
  END IF;
END $$;

ALTER ROLE supervista_migrator WITH PASSWORD :'migrator_password';
ALTER ROLE supervista_app WITH PASSWORD :'app_password';

GRANT CREATE ON DATABASE :"db_name" TO supervista_migrator;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO supervista_migrator;
GRANT USAGE ON SCHEMA public TO supervista_app;
EOSQL
