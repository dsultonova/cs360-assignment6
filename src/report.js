import { formatAge } from "./format.js";
import { hoursSince } from "./time.js";
import { isOverdueFor } from "./week.js";

const statusRank = {
  open: 1,
  "in-progress": 2,
  blocked: 3,
  review: 4,
  done: 5,
};

function statusLabel(st) {
  if (st === "in-progress") {
    return "In progress";
  }
  if (st === "blocked") {
    return "Blocked";
  }
  if (st === "review") {
    return "Review";
  }
  if (st === "done") {
    return "Done";
  }
  return "Open";
}

// --- Counting -------------------------------------------------------------

function countRequests(requests, nowText) {
  const byStatus = { open: 0, "in-progress": 0, blocked: 0, review: 0, done: 0 };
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
    x = "HIGH";
  } else if (age >= 72) {
    x = "HIGH";
  } else if (impact === "medium" || age >= 24) {
    x = "MEDIUM";
  } else {
    x = "LOW";
  }
  return x;
}

function priorityRankOf(x) {
  return x === "HIGH" ? 3 : x === "MEDIUM" ? 2 : 1;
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
  return statusRank[left.status] - statusRank[right.status];
}

function sortRows(rows) {
  return [...rows].sort(compareRows);
}

// --- Formatting -----------------------------------------------------------

function formatSummary(counts) {
  return [
    `Total: ${counts.total}`,
    `Open: ${counts.byStatus.open}`,
    `In progress: ${counts.byStatus["in-progress"]}`,
    `Blocked: ${counts.byStatus.blocked}`,
    `Review: ${counts.byStatus.review}`,
    `Done: ${counts.byStatus.done}`,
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
