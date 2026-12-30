import { escapeHtml } from "@/lib/html-escape";
import { getEmailTranslator, type EmailTranslator } from "@/lib/i18n/email-translator";
import { formatCalendarDate, formatTimeOfDay } from "@/lib/i18n/format-date";
import { htmlLang, type DateFormat, type UiLocale } from "@/lib/i18n/locales";
import { digestProgress, groupDigestTasks } from "./reminder-groups";

/** `type` and `state` are display labels, already translated for the recipient. */
export type DigestTask = {
  assignment:
    | { kind: "self"; name: string }
    | { kind: "other"; name: string }
    | { kind: "unassigned" };
  type: string;
  typeKey?: string;
  typeColor?: string;
  stateColor?: string;
  progress?: number;
  state: string;
  title: string | null;
  description: string | null;
  member: { first_name: string; last_name: string } | null;
  due_date: string | null;
  priority: string;
};

export type TaskDigest = {
  to: string;
  name: string;
  wardName: string;
  /** `YYYY-MM-DD` in the ward time zone. */
  sundayDate: string;
  /** `HH:mm` in the ward time zone. */
  meetingTime: string;
  timeZone: string;
  tasksUrl: string;
  locale: UiLocale;
  dateFormat: DateFormat;
  tasks: DigestTask[];
};
// Email clients need literal sRGB colors and inline styles rather than app CSS.
const palette = {
  background: "#f5f4f5",
  card: "#ffffff",
  foreground: "#252126",
  muted: "#726b75",
  border: "#e8e5e9",
  secondary: "#f4f4f5",
  primary: "#17658b",
};

const taskTypeIcons = new Map([
  ["todo", "📋"],
  ["calling", "💼 +"],
  ["calling_release", "💼 −"],
  ["temple_recommend", "🪪"],
  ["temple_recommend_limited", "🪪 L"],
  ["priesthood_aaronic", "📖 AP"],
  ["priesthood_melchizedek", "📖 MP"],
  ["youth_interview", "👤"],
  ["check_in", "💬"],
  ["temple_endowment_living", "⛪"],
  ["temple_sealing_living", "⛪"],
  ["patriarchal_blessing_recommend", "📜"],
  ["child_baptism", "💧"],
  ["child_naming_blessing", "👶"],
  ["member_welcome", "👋"],
  ["missionary_recommendation", "🌐"],
]);

function safeColor(value: string | undefined): string {
  return value && /^#[0-9a-f]{6}$/i.test(value) ? value : "#71717a";
}

type RenderContext = {
  t: EmailTranslator;
  date: (isoDate: string) => string;
};

function taskHeading(task: DigestTask): string {
  const name = task.member && `${task.member.first_name} ${task.member.last_name}`;
  if (name && task.typeKey === "member_welcome") return name;
  return [name, task.title].filter(Boolean).join(" — ") || task.type;
}

function taskDetails(task: DigestTask, { t, date }: RenderContext): string {
  return task.due_date ? t("emails.taskDigest.due", { date: date(task.due_date) }) : "";
}

function taskAssignment(task: DigestTask, { t }: RenderContext): string {
  if (task.assignment.kind === "self") return "";
  return task.assignment.kind === "unassigned"
    ? t("emails.taskDigest.unassigned")
    : t("emails.taskDigest.assignedTo", { name: task.assignment.name });
}

function taskIcon(task: DigestTask): string {
  return taskTypeIcons.get(task.typeKey ?? "") ?? "🏷️";
}

function renderTask(task: DigestTask, index: number, context: RenderContext): string {
  const percent = Math.round(digestProgress(task) * 100);
  const delegated = task.assignment.kind === "other";
  const foreground = delegated ? palette.muted : palette.foreground;
  const stateColor = delegated ? palette.muted : safeColor(task.stateColor);
  const typeColor = delegated ? palette.muted : safeColor(task.typeColor);
  const progress = context.t("emails.taskDigest.progress", { percent });
  const badgeStyle = `display:inline-block;padding:1px 8px;border-radius:5px;background:${palette.secondary};color:${foreground};font-size:12px;line-height:1.7;vertical-align:top;margin:2px 4px 2px 0`;
  return `<tr><td style="padding:12px 16px;${delegated ? "opacity:0.5;" : ""}${index ? `border-top:1px solid ${palette.border};` : ""}">
    <p style="margin:0 0 4px;font-size:15px;font-weight:600;color:${foreground}">${escapeHtml(taskHeading(task))}</p>
    <p style="margin:0;font-size:12px;line-height:1.7">
      <span style="${badgeStyle}"><span aria-hidden="true" style="color:${typeColor}">${taskIcon(task)}</span> ${escapeHtml(task.type)}</span>
      <span style="${badgeStyle}"><span style="color:${stateColor}">${percent === 100 ? "✓" : percent === 0 ? "◌" : "●"}</span> ${escapeHtml(task.state)} <span style="color:${palette.muted}">· ${escapeHtml(progress)}</span></span>
    </p>
    ${task.assignment.kind !== "self" ? `<p style="margin:6px 0 0;font-size:12px;color:${palette.muted}">${escapeHtml(taskAssignment(task, context))}</p>` : ""}
    ${task.description ? `<p style="margin:6px 0 0;font-size:13px;color:${palette.muted};white-space:pre-wrap">${escapeHtml(task.description)}</p>` : ""}
    ${task.due_date ? `<p style="margin:6px 0 0;font-size:12px;color:${palette.muted}">${escapeHtml(taskDetails(task, context))}</p>` : ""}
  </td></tr>`;
}

function renderTaskText(task: DigestTask, context: RenderContext): string {
  const { t } = context;
  const percent = Math.round(digestProgress(task) * 100);
  return [
    taskHeading(task),
    taskAssignment(task, context),
    t("emails.taskDigest.type", { type: `${taskIcon(task)} ${task.type}` }),
    t("emails.taskDigest.status", {
      state: task.state,
      progress: t("emails.taskDigest.progress", { percent }),
    }),
    taskDetails(task, context),
    task.description,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Renders the digest in `digest.locale`. Every translated string is HTML-escaped
 * together with its interpolated values, so names cannot inject markup.
 */
export async function renderTaskDigest(digest: TaskDigest) {
  const { locale, dateFormat } = digest;
  const t = await getEmailTranslator(locale);
  const context: RenderContext = {
    t,
    date: (isoDate) => formatCalendarDate(isoDate, { locale, dateFormat }),
  };
  const sunday = context.date(digest.sundayDate);
  const time = formatTimeOfDay(digest.meetingTime, { locale, dateFormat });
  const groups = groupDigestTasks(digest.tasks).map((group) => ({
    ...group,
    name: t(`emails.taskDigest.groups.${group.key}`),
  }));
  const greeting = t("emails.taskDigest.greeting", { name: digest.name });
  const summary = t("emails.taskDigest.summary", { count: digest.tasks.length });
  const heading = t("emails.taskDigest.heading");
  const viewTasks = t("emails.taskDigest.viewTasks");
  const schedule = t("emails.taskDigest.schedule", { date: sunday, time, timeZone: digest.timeZone });
  const meetingStart = t("emails.taskDigest.meetingStart", { time });
  const cards = groups
    .map(
      (
        group,
      ) => `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:20px;background:${palette.card};border:1px solid ${palette.border};border-radius:8px;table-layout:fixed">
    <tr><td style="padding:14px 20px;border-bottom:1px solid ${palette.border};background:${palette.secondary};border-radius:8px 8px 0 0">
      <h2 style="margin:0;font-size:16px;font-weight:600;color:${palette.foreground}">${escapeHtml(group.name)} <span style="font-size:13px;font-weight:400;color:${palette.muted}">(${group.tasks.length})</span></h2>
    </td></tr>${group.tasks.map((task, index) => renderTask(task, index, context)).join("")}</table>`,
    )
    .join("");
  return {
    subject: t("emails.taskDigest.subject", { ward: digest.wardName, date: sunday }),
    text: [
      greeting,
      t("emails.taskDigest.intro", { ward: digest.wardName, date: sunday, time, timeZone: digest.timeZone }),
      summary,
      ...groups.map((group) =>
        [
          `${group.name} (${group.tasks.length})`,
          ...group.tasks.map((task) => renderTaskText(task, context)),
        ].join("\n\n"),
      ),
      t("emails.taskDigest.viewTasksText", { url: digest.tasksUrl }),
    ].join("\n\n"),
    html: `<!doctype html><html lang="${htmlLang(locale)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
    <body style="margin:0;padding:0;background:${palette.background};font-family:Arial,Helvetica,sans-serif;line-height:1.5;color:${palette.foreground};overflow-wrap:anywhere;word-break:break-word">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td style="padding:24px 12px">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" align="center" style="max-width:640px;table-layout:fixed"><tr><td>
          <p style="margin:0 0 6px;font-size:12px;font-weight:600;letter-spacing:1px;color:${palette.primary}">WARDLY · ${escapeHtml(digest.wardName)}</p>
          <h1 style="margin:0 0 8px;font-size:28px;line-height:1.2">${escapeHtml(heading)}</h1>
          <p style="margin:0 0 18px;font-size:13px;color:${palette.muted}">${escapeHtml(schedule)}</p>
          <p style="margin:0 0 4px">${escapeHtml(greeting)}</p>
          <p style="margin:0 0 18px;font-size:14px;color:${palette.muted}">${escapeHtml(`${summary} ${meetingStart}`)}</p>
          <p style="margin:0 0 24px"><a href="${escapeHtml(digest.tasksUrl)}" style="display:inline-block;background:${palette.primary};color:#ffffff;padding:10px 18px;border-radius:6px;font-size:14px;font-weight:600;text-decoration:none">${escapeHtml(viewTasks)}</a></p>
          ${cards}
          <p style="margin:0;font-size:12px;color:${palette.muted}">${escapeHtml(t("emails.taskDigest.footer"))}</p>
        </td></tr></table>
      </td></tr></table>
    </body></html>`,
  };
}