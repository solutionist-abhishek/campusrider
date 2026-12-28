CREATE TYPE "public"."credit_transaction_type" AS ENUM('RECHARGE', 'ORDER_ACCEPT_DEDUCT', 'CANCELLATION_REFUND');--> statement-breakpoint
CREATE TYPE "public"."message_sender" AS ENUM('STUDENT', 'RIDER');--> statement-breakpoint
ALTER TYPE "public"."location_type" ADD VALUE 'OUTSIDE_SHOP';--> statement-breakpoint
ALTER TYPE "public"."order_type" ADD VALUE 'OUTSIDE_SHOP';--> statement-breakpoint
CREATE TABLE "credit_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"rider_id" text NOT NULL,
	"order_id" uuid,
	"type" "credit_transaction_type" NOT NULL,
	"credits_change" integer NOT NULL,
	"balance_after" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_bill_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"item_name" text NOT NULL,
	"quantity" integer NOT NULL,
	"unit_price_inr" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_bills" (
	"order_id" uuid PRIMARY KEY NOT NULL,
	"subtotal_inr" integer NOT NULL,
	"delivery_fee_inr" integer NOT NULL,
	"total_inr" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"sender" "message_sender" NOT NULL,
	"sender_id" text NOT NULL,
	"message" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rider_wallets" (
	"rider_id" text PRIMARY KEY NOT NULL,
	"credits_remaining" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "credit_transactions" ADD CONSTRAINT "credit_transactions_rider_id_rider_wallets_rider_id_fk" FOREIGN KEY ("rider_id") REFERENCES "public"."rider_wallets"("rider_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credit_transactions" ADD CONSTRAINT "credit_transactions_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_bill_items" ADD CONSTRAINT "order_bill_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_bills" ADD CONSTRAINT "order_bills_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_messages" ADD CONSTRAINT "order_messages_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;