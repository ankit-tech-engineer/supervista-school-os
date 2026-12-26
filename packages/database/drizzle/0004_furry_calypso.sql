CREATE TYPE "public"."membership_status" AS ENUM('active', 'invited', 'suspended', 'revoked');--> statement-breakpoint
CREATE TYPE "public"."tenant_scope_type" AS ENUM('organization', 'school', 'branch');--> statement-breakpoint
CREATE TYPE "public"."tenant_status" AS ENUM('active', 'suspended', 'archived');--> statement-breakpoint
CREATE TABLE "branches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"school_id" uuid NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"status" "tenant_status" DEFAULT 'active' NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "branches_org_school_id_uq" UNIQUE("organization_id","school_id","id")
);
--> statement-breakpoint
CREATE TABLE "memberships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"organization_id" uuid NOT NULL,
	"school_id" uuid,
	"branch_id" uuid,
	"scope_type" "tenant_scope_type" NOT NULL,
	"status" "membership_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "memberships_scope_consistency_chk" CHECK ((
        ("memberships"."scope_type" = 'organization' AND "memberships"."school_id" IS NULL AND "memberships"."branch_id" IS NULL) OR
        ("memberships"."scope_type" = 'school' AND "memberships"."school_id" IS NOT NULL AND "memberships"."branch_id" IS NULL) OR
        ("memberships"."scope_type" = 'branch' AND "memberships"."school_id" IS NOT NULL AND "memberships"."branch_id" IS NOT NULL)
      ))
);
--> statement-breakpoint
CREATE TABLE "organizations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"legal_name" text,
	"status" "tenant_status" DEFAULT 'active' NOT NULL,
	"default_locale" text DEFAULT 'en' NOT NULL,
	"default_timezone" text DEFAULT 'Asia/Kolkata' NOT NULL,
	"default_currency" text DEFAULT 'INR' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "schools" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"status" "tenant_status" DEFAULT 'active' NOT NULL,
	"board_code" text,
	"locale" text DEFAULT 'en' NOT NULL,
	"timezone" text DEFAULT 'Asia/Kolkata' NOT NULL,
	"currency" text DEFAULT 'INR' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "schools_org_id_id_uq" UNIQUE("organization_id","id")
);
--> statement-breakpoint
CREATE TABLE "tenant_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"school_id" uuid,
	"key" text NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "refresh_sessions" ADD COLUMN "active_organization_id" uuid;--> statement-breakpoint
ALTER TABLE "refresh_sessions" ADD COLUMN "active_school_id" uuid;--> statement-breakpoint
ALTER TABLE "refresh_sessions" ADD COLUMN "active_branch_id" uuid;--> statement-breakpoint
ALTER TABLE "branches" ADD CONSTRAINT "branches_org_school_fk" FOREIGN KEY ("organization_id","school_id") REFERENCES "public"."schools"("organization_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_org_school_fk" FOREIGN KEY ("organization_id","school_id") REFERENCES "public"."schools"("organization_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_org_school_branch_fk" FOREIGN KEY ("organization_id","school_id","branch_id") REFERENCES "public"."branches"("organization_id","school_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schools" ADD CONSTRAINT "schools_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tenant_settings" ADD CONSTRAINT "tenant_settings_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tenant_settings" ADD CONSTRAINT "tenant_settings_org_school_fk" FOREIGN KEY ("organization_id","school_id") REFERENCES "public"."schools"("organization_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "branches_org_school_code_lower_uidx" ON "branches" USING btree ("organization_id","school_id",lower("code"));--> statement-breakpoint
CREATE INDEX "branches_org_school_idx" ON "branches" USING btree ("organization_id","school_id");--> statement-breakpoint
CREATE INDEX "memberships_user_status_idx" ON "memberships" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "memberships_org_user_idx" ON "memberships" USING btree ("organization_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "memberships_active_org_uidx" ON "memberships" USING btree ("user_id","organization_id") WHERE "memberships"."scope_type" = 'organization' AND "memberships"."status" = 'active';--> statement-breakpoint
CREATE UNIQUE INDEX "memberships_active_school_uidx" ON "memberships" USING btree ("user_id","organization_id","school_id") WHERE "memberships"."scope_type" = 'school' AND "memberships"."status" = 'active';--> statement-breakpoint
CREATE UNIQUE INDEX "memberships_active_branch_uidx" ON "memberships" USING btree ("user_id","organization_id","school_id","branch_id") WHERE "memberships"."scope_type" = 'branch' AND "memberships"."status" = 'active';--> statement-breakpoint
CREATE UNIQUE INDEX "organizations_slug_lower_uidx" ON "organizations" USING btree (lower("slug"));--> statement-breakpoint
CREATE UNIQUE INDEX "schools_org_code_lower_uidx" ON "schools" USING btree ("organization_id",lower("code"));--> statement-breakpoint
CREATE INDEX "schools_org_id_idx" ON "schools" USING btree ("organization_id");--> statement-breakpoint
CREATE UNIQUE INDEX "tenant_settings_org_key_uidx" ON "tenant_settings" USING btree ("organization_id","key") WHERE "tenant_settings"."school_id" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "tenant_settings_school_key_uidx" ON "tenant_settings" USING btree ("organization_id","school_id","key") WHERE "tenant_settings"."school_id" IS NOT NULL;