CREATE TABLE "rls_demo_organizations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rls_demo_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"school_id" uuid NOT NULL,
	"label" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rls_demo_schools" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "rls_demo_schools_org_id_id_uidx" ON "rls_demo_schools" USING btree ("organization_id","id");--> statement-breakpoint
ALTER TABLE "rls_demo_records" ADD CONSTRAINT "rls_demo_records_org_school_fk" FOREIGN KEY ("organization_id","school_id") REFERENCES "public"."rls_demo_schools"("organization_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rls_demo_schools" ADD CONSTRAINT "rls_demo_schools_organization_id_rls_demo_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."rls_demo_organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rls_demo_records_org_school_created_idx" ON "rls_demo_records" USING btree ("organization_id","school_id","created_at");--> statement-breakpoint
CREATE INDEX "rls_demo_schools_org_id_idx" ON "rls_demo_schools" USING btree ("organization_id");