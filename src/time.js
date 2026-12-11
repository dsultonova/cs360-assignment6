const MILLISECONDS_PER_HOUR = 3_600_000;

/**
 * Exact (fractional) number of hours from startText to endText.
 * Returns NaN when either value is not a valid date.
 */
export function elapsedHours(startText, endText) {
  const start = new Date(startText);
  const end = new Date(endText);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return Number.NaN;
  }

  return (end.getTime() - start.getTime()) / MILLISECONDS_PER_HOUR;
}

/**
 * Whole hours a request has been waiting, never negative.
 * NaN from elapsedHours propagates through Math.floor and Math.max.
 */
export function hoursSince(createdAt, nowText) {
  return Math.max(0, Math.floor(elapsedHours(createdAt, nowText)));
}
