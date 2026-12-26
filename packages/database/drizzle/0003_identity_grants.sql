-- Sprint 3: Least-privilege grants for global identity-plane tables.
-- These tables are intentionally NOT organization_id-scoped because a single user
-- identity can hold memberships across multiple schools/organizations (Sprint 4).
-- Platform admin identities (`platform_users`) will live in separate tables (Sprint 5).

REVOKE ALL ON TABLE
  "users",
  "user_profiles",
  "user_credentials",
  "refresh_sessions",
  "otp_challenges"
FROM PUBLIC;
--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supervista_app') THEN
    RAISE EXCEPTION 'Required runtime role "supervista_app" does not exist. Run role bootstrap SQL before migrations.';
  END IF;

  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
    "users",
    "user_profiles",
    "user_credentials",
    "refresh_sessions",
    "otp_challenges"
  TO "supervista_app";
END $$;
