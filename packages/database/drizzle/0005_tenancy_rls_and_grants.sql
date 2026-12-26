-- Sprint 4: Enable and FORCE Row-Level Security (RLS) on all tenancy tables.
-- Uses recursion-free membership discovery via transaction-local `app.user_id`.
-- `memberships` SELECT policy never references organizations/schools/branches.
-- Missing context settings fail closed (zero rows returned on SELECT, writes rejected).

ALTER TABLE "memberships" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "memberships" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "memberships_select" ON "memberships"
  FOR SELECT
  USING (
    "user_id" = NULLIF(current_setting('app.user_id', true), '')::uuid
    OR "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
  );
--> statement-breakpoint
CREATE POLICY "memberships_insert" ON "memberships"
  FOR INSERT
  WITH CHECK ("organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid);
--> statement-breakpoint
CREATE POLICY "memberships_update" ON "memberships"
  FOR UPDATE
  USING ("organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid)
  WITH CHECK ("organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid);
--> statement-breakpoint
CREATE POLICY "memberships_delete" ON "memberships"
  FOR DELETE
  USING ("organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid);
--> statement-breakpoint
ALTER TABLE "organizations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "organizations" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "organizations_select" ON "organizations"
  FOR SELECT
  USING (
    "id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
    OR EXISTS (
      SELECT 1 FROM "memberships" m
      WHERE m."organization_id" = "organizations"."id"
        AND m."user_id" = NULLIF(current_setting('app.user_id', true), '')::uuid
        AND m."status" = 'active'
    )
  );
--> statement-breakpoint
CREATE POLICY "organizations_insert" ON "organizations"
  FOR INSERT
  WITH CHECK ("id" = NULLIF(current_setting('app.organization_id', true), '')::uuid);
--> statement-breakpoint
CREATE POLICY "organizations_update" ON "organizations"
  FOR UPDATE
  USING ("id" = NULLIF(current_setting('app.organization_id', true), '')::uuid)
  WITH CHECK ("id" = NULLIF(current_setting('app.organization_id', true), '')::uuid);
--> statement-breakpoint
CREATE POLICY "organizations_delete" ON "organizations"
  FOR DELETE
  USING ("id" = NULLIF(current_setting('app.organization_id', true), '')::uuid);
--> statement-breakpoint
ALTER TABLE "schools" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "schools" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "schools_select" ON "schools"
  FOR SELECT
  USING (
    (
      "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
      AND (
        NULLIF(current_setting('app.school_id', true), '') IS NULL
        OR "id" = NULLIF(current_setting('app.school_id', true), '')::uuid
      )
    )
    OR EXISTS (
      SELECT 1 FROM "memberships" m
      WHERE m."organization_id" = "schools"."organization_id"
        AND m."user_id" = NULLIF(current_setting('app.user_id', true), '')::uuid
        AND m."status" = 'active'
        AND (m."school_id" IS NULL OR m."school_id" = "schools"."id")
    )
  );
--> statement-breakpoint
CREATE POLICY "schools_insert" ON "schools"
  FOR INSERT
  WITH CHECK (
    "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.school_id', true), '') IS NULL
      OR "id" = NULLIF(current_setting('app.school_id', true), '')::uuid
    )
  );
--> statement-breakpoint
CREATE POLICY "schools_update" ON "schools"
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
CREATE POLICY "schools_delete" ON "schools"
  FOR DELETE
  USING (
    "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.school_id', true), '') IS NULL
      OR "id" = NULLIF(current_setting('app.school_id', true), '')::uuid
    )
  );
--> statement-breakpoint
ALTER TABLE "branches" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "branches" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "branches_select" ON "branches"
  FOR SELECT
  USING (
    (
      "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
      AND (
        NULLIF(current_setting('app.school_id', true), '') IS NULL
        OR "school_id" = NULLIF(current_setting('app.school_id', true), '')::uuid
      )
      AND (
        NULLIF(current_setting('app.branch_id', true), '') IS NULL
        OR "id" = NULLIF(current_setting('app.branch_id', true), '')::uuid
      )
    )
    OR EXISTS (
      SELECT 1 FROM "memberships" m
      WHERE m."organization_id" = "branches"."organization_id"
        AND m."user_id" = NULLIF(current_setting('app.user_id', true), '')::uuid
        AND m."status" = 'active'
        AND (m."school_id" IS NULL OR m."school_id" = "branches"."school_id")
        AND (m."branch_id" IS NULL OR m."branch_id" = "branches"."id")
    )
  );
--> statement-breakpoint
CREATE POLICY "branches_insert" ON "branches"
  FOR INSERT
  WITH CHECK (
    "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.school_id', true), '') IS NULL
      OR "school_id" = NULLIF(current_setting('app.school_id', true), '')::uuid
    )
    AND (
      NULLIF(current_setting('app.branch_id', true), '') IS NULL
      OR "id" = NULLIF(current_setting('app.branch_id', true), '')::uuid
    )
  );
--> statement-breakpoint
CREATE POLICY "branches_update" ON "branches"
  FOR UPDATE
  USING (
    "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.school_id', true), '') IS NULL
      OR "school_id" = NULLIF(current_setting('app.school_id', true), '')::uuid
    )
    AND (
      NULLIF(current_setting('app.branch_id', true), '') IS NULL
      OR "id" = NULLIF(current_setting('app.branch_id', true), '')::uuid
    )
  )
  WITH CHECK (
    "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.school_id', true), '') IS NULL
      OR "school_id" = NULLIF(current_setting('app.school_id', true), '')::uuid
    )
    AND (
      NULLIF(current_setting('app.branch_id', true), '') IS NULL
      OR "id" = NULLIF(current_setting('app.branch_id', true), '')::uuid
    )
  );
--> statement-breakpoint
CREATE POLICY "branches_delete" ON "branches"
  FOR DELETE
  USING (
    "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.school_id', true), '') IS NULL
      OR "school_id" = NULLIF(current_setting('app.school_id', true), '')::uuid
    )
    AND (
      NULLIF(current_setting('app.branch_id', true), '') IS NULL
      OR "id" = NULLIF(current_setting('app.branch_id', true), '')::uuid
    )
  );
--> statement-breakpoint
ALTER TABLE "tenant_settings" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "tenant_settings" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "tenant_settings_select" ON "tenant_settings"
  FOR SELECT
  USING (
    "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
    AND (
      "school_id" IS NULL
      OR NULLIF(current_setting('app.school_id', true), '') IS NULL
      OR "school_id" = NULLIF(current_setting('app.school_id', true), '')::uuid
    )
  );
--> statement-breakpoint
CREATE POLICY "tenant_settings_insert" ON "tenant_settings"
  FOR INSERT
  WITH CHECK (
    "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
    AND (
      "school_id" IS NULL
      OR NULLIF(current_setting('app.school_id', true), '') IS NULL
      OR "school_id" = NULLIF(current_setting('app.school_id', true), '')::uuid
    )
  );
--> statement-breakpoint
CREATE POLICY "tenant_settings_update" ON "tenant_settings"
  FOR UPDATE
  USING (
    "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
    AND (
      "school_id" IS NULL
      OR NULLIF(current_setting('app.school_id', true), '') IS NULL
      OR "school_id" = NULLIF(current_setting('app.school_id', true), '')::uuid
    )
  )
  WITH CHECK (
    "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
    AND (
      "school_id" IS NULL
      OR NULLIF(current_setting('app.school_id', true), '') IS NULL
      OR "school_id" = NULLIF(current_setting('app.school_id', true), '')::uuid
    )
  );
--> statement-breakpoint
CREATE POLICY "tenant_settings_delete" ON "tenant_settings"
  FOR DELETE
  USING (
    "organization_id" = NULLIF(current_setting('app.organization_id', true), '')::uuid
    AND (
      "school_id" IS NULL
      OR NULLIF(current_setting('app.school_id', true), '') IS NULL
      OR "school_id" = NULLIF(current_setting('app.school_id', true), '')::uuid
    )
  );
--> statement-breakpoint
REVOKE ALL ON TABLE
  "organizations",
  "schools",
  "branches",
  "memberships",
  "tenant_settings"
FROM PUBLIC;
--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supervista_app') THEN
    RAISE EXCEPTION 'Required runtime role "supervista_app" does not exist. Run role bootstrap SQL before migrations.';
  END IF;

  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
    "organizations",
    "schools",
    "branches",
    "memberships",
    "tenant_settings"
  TO "supervista_app";
END $$;
