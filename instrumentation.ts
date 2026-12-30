function schedulersAllowed() {
  return (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NEXT_PHASE !== "phase-production-build" &&
    process.env.LOCAL_AUTH_BYPASS !== "true"
  );
}

function enabledByDefaultInProduction(flag: string | undefined) {
  if (flag === "false") return false;
  return process.env.NODE_ENV === "production" || flag === "true";
}

export async function register() {
  if (!schedulersAllowed()) return;

  if (enabledByDefaultInProduction(process.env.TASK_REMINDERS_ENABLED)) {
    const { startTaskReminderScheduler } =
      await import("./lib/tasks/reminder-scheduler");
    startTaskReminderScheduler();
  }

  if (enabledByDefaultInProduction(process.env.BACKUP_SCHEDULER_ENABLED)) {
    const { startBackupScheduler } = await import("./lib/backup/scheduler");
    startBackupScheduler();
  }
}
