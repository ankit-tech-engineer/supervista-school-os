-- Sprint 2: Enable and FORCE Row-Level Security (RLS) on all tenant-owned tables.
-- Policies fail closed whenever transaction-local context settings are absent or empty.

ALTER TABLE "rls_demo_organizations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "rls_demo_organizations" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "rls_demo_organizations_select" ON "rls_demo_organizations"
  FOR SELECT
  USING ("id" = NULLIF(current_setting('app.organization_id', true), '')::uuid);
--> statement-breakpoint
CREATE POLICY "rls_demo_organizations_insert" ON "rls_demo_organizations"
  FOR INSERT
  WITH CHECK ("id" = NULLIF(current_setting('app.organization_id', true), '')::uuid);
--> statement-breakpoint
CREATE POLICY "rls_demo_organizations_update" ON "rls_demo_organizations"
  FOR UPDATE
  USING ("id" = NULLIF(current_setting('app.organization_id', true), '')::uuid)
  WITH CHECK ("id" = NULLIF(current_setting('app.organization_id', true), '')::uuid);
--> statement-breakpoint
CREATE POLICY "rls_demo_organizations_delete" ON "rls_demo_organizations"
  FOR DELETE
  USING ("id" = NULLIF(current_setting('app.organization_id', true), '')::uuid);
--> statement-breakpoint
ALTER TABLE "rls_demo_schools" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "rls_demo_schools" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "rls_demo_schools_select" ON "rls_demo_schools"
  FOR SELECT
  USING (
    "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.school_id', true), '') IS NULL
      OR "id" = NULLIF(current_setting('app.school_id', true), '')::uuid
    )
  );
--> statement-breakpoint
CREATE POLICY "rls_demo_schools_insert" ON "rls_demo_schools"
  FOR INSERT
  WITH CHECK (
    "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.school_id', true), '') IS NULL
      OR "id" = NULLIF(current_setting('app.school_id', true), '')::uuid
    )
  );
--> statement-breakpoint
CREATE POLICY "rls_demo_schools_update" ON "rls_demo_schools"
  FOR UPDATE
  USING (
    "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.school_id', true), '') IS NULL
      OR "id" = NULLIF(current_setting('app.school_id', true), '')::uuid
    )
  )
  WITH CHECK (
    "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.school_id', true), '') IS NULL
      OR "id" = NULLIF(current_setting('app.school_id', true), '')::uuid
    )
  );
--> statement-breakpoint
CREATE POLICY "rls_demo_schools_delete" ON "rls_demo_schools"
  FOR DELETE
  USING (
    "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.school_id', true), '') IS NULL
      OR "id" = NULLIF(current_setting('app.school_id', true), '')::uuid
    )
  );
--> statement-breakpoint
ALTER TABLE "rls_demo_records" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "rls_demo_records" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "rls_demo_records_select" ON "rls_demo_records"
  FOR SELECT
  USING (
    "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
    AND "school_id" = NULLIF(current_setting('app.school_id', true), '')::uuid
  );
--> statement-breakpoint
CREATE POLICY "rls_demo_records_insert" ON "rls_demo_records"
  FOR INSERT
  WITH CHECK (
    "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
    AND "school_id" = NULLIF(current_setting('app.school_id', true), '')::uuid
  );
--> statement-breakpoint
CREATE POLICY "rls_demo_records_update" ON "rls_demo_records"
  FOR UPDATE
  USING (
    "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
    AND "school_id" = NULLIF(current_setting('app.school_id', true), '')::uuid
  )
  WITH CHECK (
    "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
    AND "school_id" = NULLIF(current_setting('app.school_id', true), '')::uuid
  );
--> statement-breakpoint
CREATE POLICY "rls_demo_records_delete" ON "rls_demo_records"
  FOR DELETE
  USING (
    "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
    AND "school_id" = NULLIF(current_setting('app.school_id', true), '')::uuid
  );
--> statement-breakpoint
REVOKE ALL ON TABLE "rls_demo_organizations", "rls_demo_schools", "rls_demo_records" FROM PUBLIC;
--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supervista_app') THEN
    RAISE EXCEPTION 'Required runtime role "supervista_app" does not exist. Run role bootstrap SQL before migrations.';
  END IF;

  GRANT SELECT, INSERT, UPDATE, DELETE
    ON TABLE "rls_demo_organizations", "rls_demo_schools", "rls_demo_records"
    TO "supervista_app";
END $$;
