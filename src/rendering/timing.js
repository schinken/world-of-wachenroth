// Allow for small variations in the browser's frame timestamps.
export const FRAME_SLACK = 1;

/**
 * Advances a due deadline, keeping its cadence even if some frames were skipped.
 * @param {number} now
 * @param {number} deadline
 * @param {number} period
 * @return {number}
 */
export function advanceDeadline(now, deadline, period) {
  return deadline + (1 + Math.floor((now + FRAME_SLACK - deadline) / period)) * period;
}
