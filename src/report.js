import { formatAge } from "./format.js";
import {
  HIGH_PRIORITY_MIN_AGE_HOURS,
  MEDIUM_PRIORITY_MIN_AGE_HOURS,
  PRIORITY,
  PRIORITY_RANK,
  STATUS_LABELS,
  STATUS_RANK,
  UNKNOWN_STATUS_LABEL,
} from "./policy.js";
import { hoursSince } from "./time.js";
import { isOverdueFor } from "./week.js";

function statusLabel(st) {
  return Object.hasOwn(STATUS_LABELS, st) ? STATUS_LABELS[st] : UNKNOWN_STATUS_LABEL;
}

// --- Counting -------------------------------------------------------------

function countRequests(requests, nowText) {
  const byStatus = Object.fromEntries(
    Object.keys(STATUS_LABELS).map((status) => [status, 0]),
  );
  let n = 0;
  let overdue = 0;

  for (const item of requests) {
    n += 1;
    if (Object.hasOwn(byStatus, item.status)) {
      byStatus[item.status] += 1;
    }
    if (isOverdueFor(item.createdAt, nowText, item.status)) {
      overdue += 1;
    }
  }

  return { total: n, byStatus, overdue };
}

// --- Priority -------------------------------------------------------------

function priorityFor(impact, age) {
  let x;
  if (impact === "high") {
    x = PRIORITY.HIGH;
  } else if (age >= HIGH_PRIORITY_MIN_AGE_HOURS) {
    x = PRIORITY.HIGH;
  } else if (impact === "medium" || age >= MEDIUM_PRIORITY_MIN_AGE_HOURS) {
    x = PRIORITY.MEDIUM;
  } else {
    x = PRIORITY.LOW;
  }
  return x;
}

function priorityRankOf(x) {
  return PRIORITY_RANK[x];
}

function requestAge(item, nowText) {
  const age = hoursSince(item.createdAt, nowText);
  if (Number.isNaN(age)) {
    throw new Error(`Invalid date in request ${item.id}`);
  }
  return age;
}

function toReportRow(item, nowText) {
  const age = requestAge(item, nowText);
  const x = priorityFor(item.impact, age);
  return {
    id: item.id,
    priority: x,
    priorityRank: priorityRankOf(x),
    age,
    status: item.status,
    title: item.title,
  };
}

// --- Sorting --------------------------------------------------------------

function compareRows(left, right) {
  if (left.priorityRank !== right.priorityRank) {
    return right.priorityRank - left.priorityRank;
  }
  if (left.age !== right.age) {
    return right.age - left.age;
  }
  return STATUS_RANK[left.status] - STATUS_RANK[right.status];
}

function sortRows(rows) {
  return [...rows].sort(compareRows);
}

// --- Formatting -----------------------------------------------------------

function formatSummary(counts) {
  return [
    `Total: ${counts.total}`,
    ...Object.entries(STATUS_LABELS).map(
      ([status, label]) => `${label}: ${counts.byStatus[status]}`,
    ),
    `Overdue: ${counts.overdue}`,
  ];
}

function formatRow(row) {
  return [
    row.id,
    row.priority,
    statusLabel(row.status),
    formatAge(row.age),
    row.title,
  ].join(" | ");
}

function formatReport(counts, rows) {
  const lines = [
    "MAINTENANCE REPORT",
    ...formatSummary(counts),
    "--",
    ...rows.map(formatRow),
  ];
  return lines.join("\n").trimEnd();
}

// --- Orchestration --------------------------------------------------------

export function buildMaintenanceReport(requests, nowText) {
  if (!Array.isArray(requests)) {
    throw new TypeError("requests must be an array");
  }

  const d = requests.map((item) => toReportRow(item, nowText));
  const counts = countRequests(requests, nowText);
  return formatReport(counts, sortRows(d));
}
