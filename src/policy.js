// Business policy for the maintenance report.
// Change a rule here; the report code reads these values and has no numbers or labels of its own.

/** A request still not done after this many hours counts as overdue. */
export const OVERDUE_AFTER_HOURS = 24;

/** Any request at least this old is HIGH priority, whatever its impact. */
export const HIGH_PRIORITY_MIN_AGE_HOURS = 72;

/** Any request at least this old is at least MEDIUM priority. */
export const MEDIUM_PRIORITY_MIN_AGE_HOURS = 24;

/** The status that closes a request (it can no longer be overdue). */
export const DONE_STATUS = "done";

export const PRIORITY = Object.freeze({
  HIGH: "HIGH",
  MEDIUM: "MEDIUM",
  LOW: "LOW",
});

/** Higher rank is listed first in the report. */
export const PRIORITY_RANK = Object.freeze({
  [PRIORITY.HIGH]: 3,
  [PRIORITY.MEDIUM]: 2,
  [PRIORITY.LOW]: 1,
});

/** Workflow order; used to break ties (lower rank is listed first). */
export const STATUS_RANK = Object.freeze({
  open: 1,
  "in-progress": 2,
  blocked: 3,
  review: 4,
  done: 5,
});

/** Display labels, in the order the summary lists them. */
export const STATUS_LABELS = Object.freeze({
  open: "Open",
  "in-progress": "In progress",
  blocked: "Blocked",
  review: "Review",
  done: "Done",
});

/** Label shown for a status that is not in STATUS_LABELS. */
export const UNKNOWN_STATUS_LABEL = STATUS_LABELS.open;
