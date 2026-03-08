"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.userSearchHistory = exports.legal = exports.siteSettings = exports.notificationPreferences = exports.notifications = exports.answers = exports.questionnaireSubmissions = exports.questions = exports.questionnaireSections = exports.questionnaires = void 0;
const pg_core_1 = require("drizzle-orm/pg-core");
const users_1 = require("./users");
const events_1 = require("./events");
exports.questionnaires = (0, pg_core_1.pgTable)("questionnaires", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    eventId: (0, pg_core_1.uuid)("event_id").notNull().references(() => events_1.events.id, { onDelete: "cascade" }),
    title: (0, pg_core_1.varchar)("title", { length: 255 }).notNull(),
    description: (0, pg_core_1.text)("description").notNull().default(""),
    isActive: (0, pg_core_1.boolean)("is_active").notNull().default(true),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
exports.questionnaireSections = (0, pg_core_1.pgTable)("questionnaire_sections", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    questionnaireId: (0, pg_core_1.uuid)("questionnaire_id").notNull().references(() => exports.questionnaires.id, { onDelete: "cascade" }),
    title: (0, pg_core_1.varchar)("title", { length: 255 }).notNull(),
    description: (0, pg_core_1.text)("description").notNull().default(""),
    order: (0, pg_core_1.varchar)("order", { length: 10 }).notNull().default("0"),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
});
exports.questions = (0, pg_core_1.pgTable)("questions", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    sectionId: (0, pg_core_1.uuid)("section_id").notNull().references(() => exports.questionnaireSections.id, { onDelete: "cascade" }),
    questionType: (0, pg_core_1.varchar)("question_type", { length: 30 }).notNull().default("text"),
    label: (0, pg_core_1.text)("label").notNull(),
    helpText: (0, pg_core_1.text)("help_text").notNull().default(""),
    isRequired: (0, pg_core_1.boolean)("is_required").notNull().default(false),
    options: (0, pg_core_1.jsonb)("options"),
    order: (0, pg_core_1.varchar)("order", { length: 10 }).notNull().default("0"),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
});
exports.questionnaireSubmissions = (0, pg_core_1.pgTable)("questionnaire_submissions", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    questionnaireId: (0, pg_core_1.uuid)("questionnaire_id").notNull().references(() => exports.questionnaires.id, { onDelete: "cascade" }),
    userId: (0, pg_core_1.uuid)("user_id").references(() => users_1.users.id, { onDelete: "set null" }),
    guestEmail: (0, pg_core_1.varchar)("guest_email", { length: 254 }),
    status: (0, pg_core_1.varchar)("status", { length: 20 }).notNull().default("submitted"),
    submittedAt: (0, pg_core_1.timestamp)("submitted_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [(0, pg_core_1.uniqueIndex)("unique_questionnaire_submission").on(t.questionnaireId, t.userId)]);
exports.answers = (0, pg_core_1.pgTable)("answers", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    submissionId: (0, pg_core_1.uuid)("submission_id").notNull().references(() => exports.questionnaireSubmissions.id, { onDelete: "cascade" }),
    questionId: (0, pg_core_1.uuid)("question_id").notNull().references(() => exports.questions.id, { onDelete: "cascade" }),
    value: (0, pg_core_1.text)("value").notNull().default(""),
    fileUrl: (0, pg_core_1.varchar)("file_url", { length: 500 }),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
});
// Notifications
exports.notifications = (0, pg_core_1.pgTable)("notifications", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    userId: (0, pg_core_1.uuid)("user_id").notNull().references(() => users_1.users.id, { onDelete: "cascade" }),
    type: (0, pg_core_1.varchar)("type", { length: 50 }).notNull(),
    title: (0, pg_core_1.varchar)("title", { length: 255 }).notNull(),
    body: (0, pg_core_1.text)("body").notNull(),
    data: (0, pg_core_1.jsonb)("data"),
    readAt: (0, pg_core_1.timestamp)("read_at", { withTimezone: true }),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
    (0, pg_core_1.index)("notification_user_read_idx").on(t.userId, t.readAt),
    (0, pg_core_1.index)("notification_created_at_idx").on(t.createdAt),
]);
exports.notificationPreferences = (0, pg_core_1.pgTable)("notification_preferences", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    userId: (0, pg_core_1.uuid)("user_id").notNull().references(() => users_1.users.id, { onDelete: "cascade" }).unique(),
    emailEnabled: (0, pg_core_1.boolean)("email_enabled").notNull().default(true),
    emailEventUpdates: (0, pg_core_1.boolean)("email_event_updates").notNull().default(true),
    emailNewsletter: (0, pg_core_1.boolean)("email_newsletter").notNull().default(false),
    emailTickets: (0, pg_core_1.boolean)("email_tickets").notNull().default(true),
    emailInvitations: (0, pg_core_1.boolean)("email_invitations").notNull().default(true),
    pushEnabled: (0, pg_core_1.boolean)("push_enabled").notNull().default(true),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
// Site configuration
exports.siteSettings = (0, pg_core_1.pgTable)("site_settings", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    siteName: (0, pg_core_1.varchar)("site_name", { length: 100 }).notNull().default("Revel"),
    maintenanceMessage: (0, pg_core_1.text)("maintenance_message").notNull().default(""),
    maintenanceSeverity: (0, pg_core_1.varchar)("maintenance_severity", { length: 20 }).notNull().default("info"),
    maintenanceBannerActive: (0, pg_core_1.boolean)("maintenance_banner_active").notNull().default(false),
    maintenanceScheduledAt: (0, pg_core_1.timestamp)("maintenance_scheduled_at", { withTimezone: true }),
    maintenanceEndsAt: (0, pg_core_1.timestamp)("maintenance_ends_at", { withTimezone: true }),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
exports.legal = (0, pg_core_1.pgTable)("legal", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    termsOfService: (0, pg_core_1.text)("terms_of_service").notNull().default(""),
    privacyPolicy: (0, pg_core_1.text)("privacy_policy").notNull().default(""),
    updatedAt: (0, pg_core_1.timestamp)("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
exports.userSearchHistory = (0, pg_core_1.pgTable)("user_search_history", {
    id: (0, pg_core_1.uuid)("id").primaryKey().defaultRandom(),
    userId: (0, pg_core_1.uuid)("user_id").references(() => users_1.users.id, { onDelete: "cascade" }),
    query: (0, pg_core_1.text)("query").notNull(),
    language: (0, pg_core_1.varchar)("language", { length: 50 }),
    cost: (0, pg_core_1.varchar)("cost", { length: 50 }),
    time: (0, pg_core_1.varchar)("time", { length: 50 }),
    createdAt: (0, pg_core_1.timestamp)("created_at", { withTimezone: true }).notNull().defaultNow(),
});
//# sourceMappingURL=misc.js.map