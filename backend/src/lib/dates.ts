// Deadlines are whole days stored as midnight UTC, so they are compared with the start of today, not with the current time.
export function startOfToday(): Date {
  return new Date(new Date().toISOString().slice(0, 10));
}
