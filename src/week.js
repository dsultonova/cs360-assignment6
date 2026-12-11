import { DONE_STATUS, OVERDUE_AFTER_HOURS } from "./policy.js";
import { elapsedHours } from "./time.js";

export function isOverdueFor(createdAt, nowText, status) {
  if (status === DONE_STATUS) {
    return false;
  }

  // NaN (invalid date) compares false, matching the old explicit check.
  return elapsedHours(createdAt, nowText) >= OVERDUE_AFTER_HOURS;
}
