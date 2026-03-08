import {
  pgTable, uuid, varchar, boolean, text, timestamp, index, uniqueIndex, jsonb
} from "drizzle-orm/pg-core";
import { users } from "./users";
import { events } from "./events";
import { organizations } from "./organizations";

export const questionnaires = pgTable(
  "questionnaires",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description").notNull().default(""),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

export const questionnaireSections = pgTable(
  "questionnaire_sections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    questionnaireId: uuid("questionnaire_id").notNull().references(() => questionnaires.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description").notNull().default(""),
    order: varchar("order", { length: 10 }).notNull().default("0"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

export const questions = pgTable(
  "questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sectionId: uuid("section_id").notNull().references(() => questionnaireSections.id, { onDelete: "cascade" }),
    questionType: varchar("question_type", { length: 30 }).notNull().default("text"),
    label: text("label").notNull(),
    helpText: text("help_text").notNull().default(""),
    isRequired: boolean("is_required").notNull().default(false),
    options: jsonb("options"),
    order: varchar("order", { length: 10 }).notNull().default("0"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

export const questionnaireSubmissions = pgTable(
  "questionnaire_submissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    questionnaireId: uuid("questionnaire_id").notNull().references(() => questionnaires.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    guestEmail: varchar("guest_email", { length: 254 }),
    status: varchar("status", { length: 20 }).notNull().default("submitted"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("unique_questionnaire_submission").on(t.questionnaireId, t.userId)]
);

export const answers = pgTable(
  "answers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    submissionId: uuid("submission_id").notNull().references(() => questionnaireSubmissions.id, { onDelete: "cascade" }),
    questionId: uuid("question_id").notNull().references(() => questions.id, { onDelete: "cascade" }),
    value: text("value").notNull().default(""),
    fileUrl: varchar("file_url", { length: 500 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

// Notifications
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 50 }).notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    body: text("body").notNull(),
    data: jsonb("data"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("notification_user_read_idx").on(t.userId, t.readAt),
    index("notification_created_at_idx").on(t.createdAt),
  ]
);

export const notificationPreferences = pgTable(
  "notification_preferences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }).unique(),
    emailEnabled: boolean("email_enabled").notNull().default(true),
    emailEventUpdates: boolean("email_event_updates").notNull().default(true),
    emailNewsletter: boolean("email_newsletter").notNull().default(false),
    emailTickets: boolean("email_tickets").notNull().default(true),
    emailInvitations: boolean("email_invitations").notNull().default(true),
    pushEnabled: boolean("push_enabled").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

// Site configuration
export const siteSettings = pgTable(
  "site_settings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    siteName: varchar("site_name", { length: 100 }).notNull().default("Revel"),
    maintenanceMessage: text("maintenance_message").notNull().default(""),
    maintenanceSeverity: varchar("maintenance_severity", { length: 20 }).notNull().default("info"),
    maintenanceBannerActive: boolean("maintenance_banner_active").notNull().default(false),
    maintenanceScheduledAt: timestamp("maintenance_scheduled_at", { withTimezone: true }),
    maintenanceEndsAt: timestamp("maintenance_ends_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

export const legal = pgTable(
  "legal",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    termsOfService: text("terms_of_service").notNull().default(""),
    privacyPolicy: text("privacy_policy").notNull().default(""),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

export const userSearchHistory = pgTable(
  "user_search_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    query: text("query").notNull(),
    language: varchar("language", { length: 50 }),
    cost: varchar("cost", { length: 50 }),
    time: varchar("time", { length: 50 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  }
);
