# CS360 Assignment 6: Refactoring notes

**Student:** Dilnavoz Sultonova (ID 240445)
**Repository:** https://github.com/dsultonova/cs360-assignment6
**Pull request:** https://github.com/dsultonova/cs360-assignment6/pull/1
**Branch:** `refactor/code-improvement` (base: `main` = unmodified starter)

## Result at a glance

| Check | Before (starter) | After (RF-04) |
|---|---|---|
| `npm run lint` | 9 warnings | 0 warnings |
| `npm test` | 4 / 4 pass | 14 / 14 pass (4 starter + 10 characterization) |
| `npm start` output | baseline | **byte-for-byte identical** (`evidence/cli-diff.txt`) |
| Longest function | `buildMaintenanceReport`: 81 lines, complexity 17, 44 statements | every function within 40 lines, complexity ≤ 6, ≤ 18 statements |

`evidence/per-commit-checks.txt` shows that the tests passed and the CLI output stayed unchanged **at every commit**, not only at the end.

## Process

1. **Baseline.** I imported the starter on `main` and created `refactor/code-improvement`. I saved `npm run lint`, `npm test` and `npm start` output to `evidence/before-*.txt`.
2. **Safety net.** Before changing any code, I added `test/characterization.test.js`. These 10 tests pass on the *unmodified* starter. They pin down behavior that the sample report does not cover: the exact 72h/24h priority boundaries, the 24h overdue boundary (24h00 vs. 23h59), future `createdAt` values (age is clamped to 0h), unknown statuses, tie-breaking by workflow status, an empty list, and invalid input. The starter test file is unchanged.
3. **Refactoring.** I made one structural change per commit (RF-01 to RF-04) and ran `npm test`, `npm run lint` and a CLI diff against the baseline after each commit.
4. **Verification.** I saved `evidence/after-*.txt` and `evidence/cli-diff.txt`, then pushed the branch to GitHub and opened a pull request (screenshots in `evidence/github/`).

## Static-analysis evidence (ESLint, starter code)

| Location (starter) | ESLint warning | Smell |
|---|---|---|
| `src/report.js:28:8` | `max-lines-per-function`: too many lines (81), max 40 | Long function |
| `src/report.js:28:8` | `max-statements`: too many statements (44), max 18 | Long function |
| `src/report.js:28:8` | `complexity`: 17, max 6 | Long function |
| `src/report.js:68:23` | `no-magic-numbers`: 72 | Hard-coded policy |
| `src/report.js:70:51` | `no-magic-numbers`: 24 | Hard-coded policy |
| `src/report.js:79:36` | `no-magic-numbers`: 3 | Hard-coded policy |
| `src/format.js:9:68` | `no-magic-numbers`: 3600000 | Duplicated logic (same constant twice) |
| `src/week.js:13:40` | `no-magic-numbers`: 3600000 | Duplicated logic (same constant twice) |
| `src/week.js:13:51` | `no-magic-numbers`: 24 | Hard-coded policy |

ESLint gave the first evidence. Reading the code found the rest: the duplicated block around each `3600000`, and the unclear names, which ESLint does not check.

## Smells, refactors and benefits

### RF-01: Duplicated date logic → one shared helper
**Smell (starter lines):** `src/format.js:2-9` and `src/week.js:6-13` repeat the same steps: parse two dates, check both with `Number.isNaN(...getTime())`, subtract, then divide by the magic number `3600000`.

**Refactor:** I added `src/time.js` with `elapsedHours(start, end)`, which returns exact hours or `NaN` for an invalid date. `MILLISECONDS_PER_HOUR` is named once. `hoursSince` (floor, never negative) now lives in `time.js` and is built on `elapsedHours`, and `isOverdue` uses it too. `format.js` keeps only `formatAge`.

**Behavior note:** overdue still compares *exact* hours (`>= 24`) while the displayed age is floored. For the `>= 24` test these agree anyway (`floor(h) >= 24` ⇔ `h >= 24`). An invalid date still gives "not overdue", because `NaN >= 24` is `false`.

**Benefit:** date parsing and validation exist in one place, so a fix (e.g. for time zones) is made once. The conversion constant has a name.

### RF-02: Long function → counting, priority, sorting and formatting steps
**Smell (starter lines):** `src/report.js:28-118`. `buildMaintenanceReport` was 81 lines long with complexity 17. It validated input, counted statuses (`48-59`), counted overdue requests (`61-63`), assigned priority (`65-74`), built rows (`76-83`), sorted (`86-94`) and formatted (`96-117`), all in one loop and one function.

**Refactor:** `buildMaintenanceReport` is now a 9-line orchestrator:
```js
const reportRows = requests.map((request) => toReportRow(request, nowText)); // priority
const counts = countRequests(requests, nowText);                             // counting
return formatReport(counts, sortRows(reportRows));                           // sorting + formatting
```
- **Counting:** `countRequests` gives the total, counts per status, and the overdue count.
- **Priority:** `toReportRow` uses `requestAgeHours` (validates the date and keeps the original error message) and `priorityFor`.
- **Sorting:** `sortRows` / `compareRows` (priority desc, age desc, status rank asc).
- **Formatting:** `formatReport` / `formatSummary` / `formatRow`.

Rows are built (and dates validated) before counting, so the first invalid request still raises `Invalid date in request <id>`, and an invalid `--now` is still reported against the first request.

**Benefit:** each step can be read, tested and changed alone. Changing the report layout no longer means touching the priority rules. All complexity and length warnings are gone.

### RF-03: Hard-coded policy values → `src/policy.js`
**Smell (starter lines):**
- Priority thresholds: `src/report.js:68` (`age >= 72`) and `:70` (`age >= 24`)
- Overdue threshold: `src/week.js:13` (`>= 24`). This is the same number as `report.js:70` but a different rule.
- Priority ranks: `src/report.js:79` (`HIGH ? 3 : MEDIUM ? 2 : 1`)
- Status ranks: `src/report.js:4-10`
- Status labels: `src/report.js:12-26`, and repeated as summary text in `:97-103`
- Closed status: `src/week.js:2` (`"done"`)

**Refactor:** `src/policy.js` now holds `OVERDUE_AFTER_HOURS`, `HIGH_PRIORITY_MIN_AGE_HOURS`, `MEDIUM_PRIORITY_MIN_AGE_HOURS`, `DONE_STATUS`, `PRIORITY`, `PRIORITY_RANK`, `STATUS_RANK`, `STATUS_LABELS` and `UNKNOWN_STATUS_LABEL`. Each has a comment explaining the rule. The objects are frozen. The summary lines are generated from `STATUS_LABELS` (insertion order = output order), so labels are no longer written twice. `statusLabel` became a lookup with an explicit fallback, which replaced the if-chain.

**Benefit:** a policy change (e.g. "overdue after 48h") is a one-line edit in one file. The three different "24"s and the "72" are now distinguishable by name. All `no-magic-numbers` warnings are gone.

### RF-04: Unclear names and branching → domain names and named predicates
**Smell (starter lines):**
- `src/report.js:33`: `const d = []` (the report rows)
- `src/report.js:34`: `let n = 0` (the total count)
- `src/report.js:65-74`: `let x` plus a 4-branch if/else-if chain that assigns `"HIGH"` in two separate branches
- `src/report.js:12`: `statusLabel(st)`
- `src/week.js:6-7`: `a`, `b` (already removed by RF-01)
- `src/week.js`: the file name says "week", but it contains overdue logic; `isOverdueFor` has an unexplained "For"

**Refactor:**
- `d` → `reportRows`, `x` → `priority`, `st` → `status`, `item` → `request`, row field `age` → `ageHours`.
- `n` was dropped: the total is now `requests.length`, which counts the same items.
- The priority chain became two named predicates and early returns:
  ```js
  function isHighPriority(impact, ageHours)   { return impact === "high"   || ageHours >= HIGH_PRIORITY_MIN_AGE_HOURS; }
  function isMediumPriority(impact, ageHours) { return impact === "medium" || ageHours >= MEDIUM_PRIORITY_MIN_AGE_HOURS; }
  ```
- `src/week.js` → `src/overdue.js` (via `git mv`, so history is kept) and `isOverdueFor` → `isOverdue`.

**Benefit:** the code now states the business rule ("high impact *or* at least 72h old is HIGH") instead of making the reader rebuild it from a branch chain and one-letter variables.

## Behavior intentionally preserved

Refactoring must not change observable behavior, so I kept the following starter behaviors as they are. They are possible follow-up issues, not bugs I fixed:
- **Done requests still get a priority** (sample: `MR-103 | HIGH | Done | 76h`), because priority depends on age even after the request is closed.
- **Unknown statuses** are labelled "Open" but count only towards `Total`, not `Open`. The characterization test pins this down.
- **Priority age floors, overdue age does not.** As shown under RF-01, this does not change any result at the 24h threshold.

## How to run
```bash
npm install
npm run lint    # 0 warnings
npm test        # 14 tests pass
npm start       # prints the unchanged sample report
```

## Evidence folder
| File | Contents |
|---|---|
| `evidence/before-lint.txt`, `before-test.txt`, `before-cli.txt` | Baseline on the unmodified starter |
| `evidence/after-lint.txt`, `after-test.txt`, `after-cli.txt` | Final state |
| `evidence/cli-diff.txt` | `diff` of before vs. after CLI output (no differences) |
| `evidence/per-commit-checks.txt` | Tests / lint warnings / CLI comparison at every commit |
| `evidence/git-log.txt` | Commit history of the refactor branch |
| `evidence/github/` | Screenshots: repository, commit list and pull request |
