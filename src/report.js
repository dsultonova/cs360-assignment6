import { formatAge } from "./format.js";
import { isOverdue } from "./overdue.js";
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

function statusLabel(status) {
  return Object.hasOwn(STATUS_LABELS, status)
    ? STATUS_LABELS[status]
    : UNKNOWN_STATUS_LABEL;
}

// --- Counting -------------------------------------------------------------

function countRequests(requests, nowText) {
  const countByStatus = Object.fromEntries(
    Object.keys(STATUS_LABELS).map((status) => [status, 0]),
  );
  let overdueCount = 0;

  for (const request of requests) {
    if (Object.hasOwn(countByStatus, request.status)) {
      countByStatus[request.status] += 1;
    }
    if (isOverdue(request.createdAt, nowText, request.status)) {
      overdueCount += 1;
    }
  }

  return { total: requests.length, countByStatus, overdueCount };
}

// --- Priority -------------------------------------------------------------

function isHighPriority(impact, ageHours) {
  return impact === "high" || ageHours >= HIGH_PRIORITY_MIN_AGE_HOURS;
}

function isMediumPriority(impact, ageHours) {
  return impact === "medium" || ageHours >= MEDIUM_PRIORITY_MIN_AGE_HOURS;
}

function priorityFor(impact, ageHours) {
  if (isHighPriority(impact, ageHours)) {
    return PRIORITY.HIGH;
  }
  if (isMediumPriority(impact, ageHours)) {
    return PRIORITY.MEDIUM;
  }
  return PRIORITY.LOW;
}

function requestAgeHours(request, nowText) {
  const ageHours = hoursSince(request.createdAt, nowText);
  if (Number.isNaN(ageHours)) {
    throw new Error(`Invalid date in request ${request.id}`);
  }
  return ageHours;
}

function toReportRow(request, nowText) {
  const ageHours = requestAgeHours(request, nowText);
  const priority = priorityFor(request.impact, ageHours);
  return {
    id: request.id,
    priority,
    priorityRank: PRIORITY_RANK[priority],
    ageHours,
    status: request.status,
    title: request.title,
  };
}

// --- Sorting --------------------------------------------------------------

/** Highest priority first, then oldest first, then earliest workflow status. */
function compareRows(left, right) {
  if (left.priorityRank !== right.priorityRank) {
    return right.priorityRank - left.priorityRank;
  }
  if (left.ageHours !== right.ageHours) {
    return right.ageHours - left.ageHours;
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
      ([status, label]) => `${label}: ${counts.countByStatus[status]}`,
    ),
    `Overdue: ${counts.overdueCount}`,
  ];
}

function formatRow(row) {
  return [
    row.id,
    row.priority,
    statusLabel(row.status),
    formatAge(row.ageHours),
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

  const reportRows = requests.map((request) => toReportRow(request, nowText));
  const counts = countRequests(requests, nowText);
  return formatReport(counts, sortRows(reportRows));
}
