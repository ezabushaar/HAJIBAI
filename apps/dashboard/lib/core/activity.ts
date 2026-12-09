// Plain words for each line of a customer's activity log.

const LABELS: Record<string, string> = {
  "organization.created": "Created the account",
  "organization.deletion_requested": "Asked to delete the account",
  "organization.deletion_canceled": "Canceled the account deletion",
  "receptionist.published": "Approved the receptionist and went live",
  "receptionist.unpublished": "Took the receptionist offline",
  "settings.changed": "Changed receptionist settings",
  "hours.changed": "Changed opening hours",
  "menu.changed": "Changed the service menu",
  "knowledge.added": "Added an answer",
  "knowledge.approved": "Approved an answer",
  "knowledge.edited": "Edited an answer",
  "knowledge.removed": "Removed an answer",
  "contact.edited": "Edited a contact",
  "contact.removed": "Removed a contact",
  "data.retention_changed": "Changed how long calls and messages are kept",
  "admin.trial_extended": "Hajib staff extended the trial",
  "admin.plan_changed": "Hajib staff changed the plan",
  "admin.organization_suspended": "Hajib staff paused the account",
  "admin.organization_reactivated": "Hajib staff turned the account back on",
  "admin.features_changed": "Hajib staff changed which features are on",
  "support.settings_viewed": "Hajib staff viewed your settings to help with support",
};

// Settings fields as people know them.
const FIELDS: Record<string, string> = {
  greeting: "greeting",
  display_name: "business name",
  timezone: "time zone",
  voice: "voice",
  persona: "personality",
  speed: "speaking speed",
  webhook_url: "webhook",
  after_hours_greeting: "after-hours greeting",
  transcripts: "transcripts",
  max_call_seconds: "call length limit",
  silence_seconds: "silence limit",
  goodbye: "goodbye",
};

export function activityLabel(action: string, detail: Record<string, unknown> | null | undefined): string {
  const base = LABELS[action] ?? action.replace(/[._]/g, " ");
  if (action === "settings.changed" && Array.isArray(detail?.fields) && detail.fields.length) {
    const names = (detail.fields as unknown[]).map((f) => FIELDS[String(f)] ?? String(f).replace(/_/g, " "));
    return `${base}: ${[...new Set(names)].join(", ")}`;
  }
  if (action === "data.retention_changed") {
    const days = detail?.days;
    return typeof days === "number" ? `${base}: ${days} days` : `${base}: keep everything`;
  }
  return base;
}
