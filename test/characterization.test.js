// Characterization tests: written against the starter code BEFORE refactoring,
// so they pin down existing behavior at the policy boundaries.
import assert from "node:assert/strict";
import test from "node:test";
import { buildMaintenanceReport } from "../src/report.js";

const now = "2026-11-24T12:00:00Z";

function request(overrides) {
  return {
    id: "T-1",
    title: "Test request",
    createdAt: now,
    status: "open",
    impact: "low",
    ...overrides,
  };
}

function rowFor(overrides) {
  const lines = buildMaintenanceReport([request(overrides)], now).split("\n");
  return lines.at(-1);
}

test("a low-impact request becomes HIGH at exactly 72 hours", () => {
  assert.equal(
    rowFor({ createdAt: "2026-11-21T12:00:00Z" }),
    "T-1 | HIGH | Open | 72h | Test request",
  );
  assert.equal(
    rowFor({ createdAt: "2026-11-21T13:00:00Z" }),
    "T-1 | MEDIUM | Open | 71h | Test request",
  );
});

test("a low-impact request becomes MEDIUM at exactly 24 hours", () => {
  assert.equal(
    rowFor({ createdAt: "2026-11-23T12:00:00Z" }),
    "T-1 | MEDIUM | Open | 24h | Test request",
  );
  assert.equal(
    rowFor({ createdAt: "2026-11-23T13:00:00Z" }),
    "T-1 | LOW | Open | 23h | Test request",
  );
});

test("a medium-impact request is MEDIUM even when it is new", () => {
  assert.equal(
    rowFor({ impact: "medium" }),
    "T-1 | MEDIUM | Open | 0h | Test request",
  );
});

test("overdue starts at exactly 24 hours, not one minute earlier", () => {
  const atLimit = buildMaintenanceReport(
    [request({ createdAt: "2026-11-23T12:00:00Z" })],
    now,
  );
  const justBefore = buildMaintenanceReport(
    [request({ createdAt: "2026-11-23T12:01:00Z" })],
    now,
  );
  assert.match(atLimit, /Overdue: 1/);
  assert.match(justBefore, /Overdue: 0/);
});

test("a request created in the future has age 0h", () => {
  assert.equal(
    rowFor({ createdAt: "2026-11-25T12:00:00Z" }),
    "T-1 | LOW | Open | 0h | Test request",
  );
});

test("an unknown status is labelled Open but counted only in the total", () => {
  const report = buildMaintenanceReport(
    [request({ status: "archived", createdAt: "2026-11-20T12:00:00Z" })],
    now,
  );
  assert.equal(
    report,
    [
      "MAINTENANCE REPORT",
      "Total: 1",
      "Open: 0",
      "In progress: 0",
      "Blocked: 0",
      "Review: 0",
      "Done: 0",
      "Overdue: 1",
      "--",
      "T-1 | HIGH | Open | 96h | Test request",
    ].join("\n"),
  );
});

test("ties on priority and age are broken by workflow status order", () => {
  const statuses = ["done", "review", "blocked", "in-progress", "open"];
  const report = buildMaintenanceReport(
    statuses.map((status) => request({ id: status, status })),
    now,
  );
  const ids = report
    .split("\n")
    .slice(-statuses.length)
    .map((line) => line.split(" | ")[0]);
  assert.deepEqual(ids, ["open", "in-progress", "blocked", "review", "done"]);
});

test("an empty list produces a report with zero counts", () => {
  assert.equal(
    buildMaintenanceReport([], now),
    [
      "MAINTENANCE REPORT",
      "Total: 0",
      "Open: 0",
      "In progress: 0",
      "Blocked: 0",
      "Review: 0",
      "Done: 0",
      "Overdue: 0",
      "--",
    ].join("\n"),
  );
});

test("a non-array input is rejected", () => {
  assert.throws(() => buildMaintenanceReport({}, now), TypeError);
});

test("an invalid 'now' value is reported against the first request", () => {
  assert.throws(
    () => buildMaintenanceReport([request({ id: "MR-9" })], "not-a-date"),
    /Invalid date in request MR-9/,
  );
});
