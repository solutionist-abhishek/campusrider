CREATE TYPE "public"."location_type" AS ENUM('GATE', 'EATERY', 'HOSTEL');--> statement-breakpoint
CREATE TYPE "public"."order_status" AS ENUM('PENDING', 'ACCEPTED', 'PICKED_UP', 'DELIVERED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."order_type" AS ENUM('PARCEL', 'CANTEEN', 'HOSTEL_TO_HOSTEL');--> statement-breakpoint
CREATE TABLE "locations" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"type" "location_type" NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_type" "order_type" NOT NULL,
	"pickup_id" text NOT NULL,
	"drop_id" text NOT NULL,
	"items_count" integer NOT NULL,
	"notes" text,
	"quoted_fare_inr" integer NOT NULL,
	"status" "order_status" DEFAULT 'PENDING' NOT NULL,
	"handoff_otp" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pricing_rules" (
	"pickup_id" text NOT NULL,
	"drop_id" text NOT NULL,
	"base_fare_inr" integer NOT NULL,
	CONSTRAINT "pricing_rules_pickup_id_drop_id_pk" PRIMARY KEY("pickup_id","drop_id")
);
--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_pickup_id_locations_id_fk" FOREIGN KEY ("pickup_id") REFERENCES "public"."locations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_drop_id_locations_id_fk" FOREIGN KEY ("drop_id") REFERENCES "public"."locations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pricing_rules" ADD CONSTRAINT "pricing_rules_pickup_id_locations_id_fk" FOREIGN KEY ("pickup_id") REFERENCES "public"."locations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pricing_rules" ADD CONSTRAINT "pricing_rules_drop_id_locations_id_fk" FOREIGN KEY ("drop_id") REFERENCES "public"."locations"("id") ON DELETE no action ON UPDATE no action;