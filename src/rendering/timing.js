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

const FRAME_PAUSE = 250;

// Return elapsed simulation seconds, or null when the browser callback is
// too early. The first frame still renders with zero elapsed time.
export function createFrameClock({renderScale, deviceRatio, setPixelRatio}) {
  let last;
  let lastCap;
  let nextFrame = 0;
  let sampleTime = 0;
  let sampledFrames = 0;
  let scale = renderScale();
  let ratio = scale || Math.min(deviceRatio(), 1.5);
  setPixelRatio(ratio);

  function resetSample() {
    sampleTime = 0;
    sampledFrames = 0;
  }

  // Lower automatic resolution only after 90 frames of sustained load.
  function updateScale(ms, cap, running) {
    const choice = renderScale();
    if (choice !== scale) {
      scale = choice;
      resetSample();
      ratio = choice || Math.min(deviceRatio(), 1.5);
      setPixelRatio(ratio);
      return;
    }
    if (!running || choice || ratio <= 0.75 || ms > FRAME_PAUSE) {
      return;
    }
    sampleTime += ms;
    sampledFrames++;
    if (sampledFrames < 90) {
      return;
    }
    if (sampleTime / sampledFrames > 1300 / (cap || 60)) {
      ratio = Math.max(0.75, ratio - 0.25);
      setPixelRatio(ratio);
    }
    resetSample();
  }

  return function frameTime(now, cap, running) {
    const ms = now - (last ?? now);
    // Start a new cadence when the cap changes or the browser resumes.
    if (cap !== lastCap || ms > FRAME_PAUSE) {
      nextFrame = now;
      lastCap = cap;
      resetSample();
    }
    if (cap && now + FRAME_SLACK < nextFrame) {
      return null;
    }
    if (cap) {
      nextFrame = advanceDeadline(now, nextFrame, 1000 / cap);
    }
    updateScale(ms, cap, running);
    last = now;
    return Math.min(0.05, ms / 1000);
  };
}
