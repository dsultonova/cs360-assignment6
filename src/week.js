import { elapsedHours } from "./time.js";

export function isOverdueFor(createdAt, nowText, status) {
  if (status === "done") {
    return false;
  }

  // NaN (invalid date) compares false, matching the old explicit check.
  return elapsedHours(createdAt, nowText) >= 24;
}
