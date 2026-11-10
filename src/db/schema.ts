import { sql } from "drizzle-orm";
import {
  bigint, boolean, date, doublePrecision, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().default(sql`gen_random_uuid()`);
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull(),
  role: text("role", { enum: ["admin", "dealer"] }).notNull().default("dealer"),
  passwordHash: text("password_hash").notNull(),
  company: text("company").notNull().default(""),
  contact: text("contact").notNull().default(""),
  phone: text("phone").notNull().default(""),
  address: text("address").notNull().default(""),
  active: boolean("active").notNull().default(true),
  sessionVersion: integer("session_version").notNull().default(1),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("users_email_unique").on(sql`lower(${t.email})`)]);

export const items = pgTable("items", {
  id: id(),
  type: text("type", { enum: ["bike", "event"] }).notNull(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  size: text("size").notNull().default(""),
  code: text("code").notNull(),
  serial: text("serial").notNull().default(""),
  pedals: text("pedals").notNull().default(""),
  pedalsCode: text("pedals_code").notNull().default(""),
  quantity: integer("quantity").notNull().default(1),
  qrCode: text("qr_code"),
  location: text("location").notNull().default("Proloco Kranj"),
  condition: text("condition", { enum: ["ready", "service"] }).notNull().default("ready"),
  active: boolean("active").notNull().default(true),
  unavailableReason: text("unavailable_reason").notNull().default(""),
  image: text("image").notNull().default(""),
  notes: text("notes").notNull().default(""),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("items_code_unique").on(sql`upper(${t.code})`), uniqueIndex("items_qr_unique").on(t.qrCode)]);

export const blocks = pgTable("availability_blocks", {
  id: id(),
  itemId: uuid("item_id").notNull().references(() => items.id),
  startDay: date("start_day", { mode: "string" }).notNull(),
  endDay: date("end_day", { mode: "string" }).notNull(),
  reason: text("reason").notNull().default(""),
  createdAt: createdAt(),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
}, (t) => [index("blocks_item").on(t.itemId, t.startDay)]);

export const loans = pgTable("loans", {
  id: id(),
  groupId: uuid("group_id").notNull(),
  itemId: uuid("item_id").notNull().references(() => items.id),
  quantity: integer("quantity").notNull().default(1),
  dealerId: uuid("dealer_id").references(() => users.id),
  company: text("company").notNull(),
  contact: text("contact").notNull().default(""),
  phone: text("phone").notNull().default(""),
  email: text("email").notNull().default(""),
  notes: text("notes").notNull().default(""),
  startDay: date("start_day", { mode: "string" }).notNull(),
  endDay: date("end_day", { mode: "string" }).notNull(),
  status: text("status", { enum: ["reserved", "out", "returned", "cancelled"] }).notNull().default("reserved"),
  deliveryMode: text("delivery_mode", { enum: ["pickup", "post", "self"] }).notNull().default("pickup"),
  deliveryAddress: text("delivery_address").notNull().default(""),
  shippingFeeCents: integer("shipping_fee_cents"),
  shippingReference: text("shipping_reference").notNull().default(""),
  rentalFeeCents: integer("rental_fee_cents").notNull().default(0),
  rentalFreeDays: integer("rental_free_days").notNull().default(0),
  rentalRateCents: integer("rental_rate_cents").notNull().default(0),
  cleaningFeeLimitCents: integer("cleaning_fee_limit_cents").notNull().default(0),
  penaltyRateCents: integer("penalty_rate_cents").notNull().default(0),
  termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }),
  issuedAt: timestamp("issued_at", { withTimezone: true }),
  issuedBy: text("issued_by"),
  damageSnapshot: jsonb("damage_snapshot").$type<DamageSnapshot>(),
  returnedAt: timestamp("returned_at", { withTimezone: true }),
  returnedDay: date("returned_day", { mode: "string" }),
  returnNotes: text("return_notes").notNull().default(""),
  returnedClean: boolean("returned_clean"),
  penaltyCents: integer("penalty_cents"),
  cleaningFeeCents: integer("cleaning_fee_cents").notNull().default(0),
  serviceFeeCents: integer("service_fee_cents").notNull().default(0),
  reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [index("loans_item_days").on(t.itemId, t.startDay, t.endDay), index("loans_dealer").on(t.dealerId), index("loans_group").on(t.groupId)]);

export type DamageSnapshot = { acknowledgedAt: string; damages: { id: string; location: string; description: string; severity: string; photoIds: string[] }[] };

export const inspections = pgTable("inspections", {
  id: id(),
  itemId: uuid("item_id").notNull().references(() => items.id),
  loanId: uuid("loan_id").references(() => loans.id),
  checks: jsonb("checks").$type<string[]>().notNull().default([]),
  notes: text("notes").notNull().default(""),
  technicianName: text("technician_name").notNull().default(""),
  inspector: text("inspector").notNull().default(""),
  createdAt: createdAt(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
}, (t) => [index("inspections_item").on(t.itemId)]);

export const damages = pgTable("damages", {
  id: id(),
  itemId: uuid("item_id").notNull().references(() => items.id),
  inspectionId: uuid("inspection_id").references(() => inspections.id),
  loanId: uuid("loan_id").references(() => loans.id),
  location: text("location").notNull(),
  description: text("description").notNull().default(""),
  severity: text("severity", { enum: ["cosmetic", "major"] }).notNull().default("cosmetic"),
  photoIds: jsonb("photo_ids").$type<string[]>().notNull().default([]),
  technicianName: text("technician_name").notNull().default(""),
  createdAt: createdAt(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  resolvedBy: text("resolved_by"),
}, (t) => [index("damages_item").on(t.itemId)]);

export const photos = pgTable("photos", {
  id: id(),
  itemId: uuid("item_id").notNull().references(() => items.id),
  pathname: text("pathname").notNull(),
  contentType: text("content_type").notNull(),
  size: integer("size").notNull(),
  createdBy: uuid("created_by").notNull(),
  createdAt: createdAt(),
});

export const workOrders = pgTable("work_orders", {
  id: id(),
  number: text("number").notNull(),
  loanId: uuid("loan_id").notNull().references(() => loans.id),
  itemId: uuid("item_id").notNull().references(() => items.id),
  status: text("status", { enum: ["open", "in_progress", "completed"] }).notNull().default("open"),
  receiverName: text("receiver_name").notNull(),
  receivedBy: text("received_by").notNull(),
  findings: text("findings").notNull(),
  serviceNotes: text("service_notes").notNull().default(""),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
}, (t) => [uniqueIndex("work_orders_loan").on(t.loanId), uniqueIndex("work_orders_number").on(t.number)]);

export const workOrderLines = pgTable("work_order_lines", {
  id: id(),
  orderId: uuid("order_id").notNull().references(() => workOrders.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["cleaning", "service", "parts", "other"] }).notNull(),
  label: text("label").notNull(),
  quantity: doublePrecision("quantity").notNull().default(1),
  unitPriceCents: integer("unit_price_cents").notNull(),
  amountCents: integer("amount_cents").notNull(),
});

export const settings = pgTable("settings", {
  id: text("id").primaryKey(),
  penaltyRateCents: integer("penalty_rate_cents").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const emailLog = pgTable("email_log", {
  id: id(),
  groupId: uuid("group_id"),
  kind: text("kind").notNull(),
  recipient: text("recipient").notNull(),
  subject: text("subject").notNull(),
  status: text("status", { enum: ["sent", "failed", "skipped"] }).notNull(),
  error: text("error").notNull().default(""),
  createdAt: createdAt(),
});

export const apiKeys = pgTable("api_keys", {
  id: id(),
  label: text("label").notNull(),
  keyHash: text("key_hash").notNull(),
  prefix: text("prefix").notNull(),
  createdBy: text("created_by").notNull(),
  createdAt: createdAt(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  windowStart: bigint("window_start", { mode: "number" }).notNull().default(0),
  requestCount: integer("request_count").notNull().default(0),
}, (t) => [uniqueIndex("api_keys_hash").on(t.keyHash)]);

export type User = typeof users.$inferSelect;
export type Item = typeof items.$inferSelect;
export type Loan = typeof loans.$inferSelect;
export type Block = typeof blocks.$inferSelect;
export type Damage = typeof damages.$inferSelect;
export type Inspection = typeof inspections.$inferSelect;
export type WorkOrder = typeof workOrders.$inferSelect;
export type WorkOrderLine = typeof workOrderLines.$inferSelect;
