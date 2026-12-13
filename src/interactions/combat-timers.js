// A delayed hit belongs to the world where it started. A new snapshot can
// reuse the same numeric IDs for different beasts.
export function createCombatTimers(now = () => performance.now()) {
  const pending = new Set();
  let nextHit = 0;

  function after(delay, action) {
    const timer = setTimeout(() => {
      pending.delete(timer);
      action();
    }, delay);
    pending.add(timer);
  }

  function serverHit(send) {
    // The server accepts one hit per 0.7 seconds. Leave a small margin.
    const time = now();
    const at = Math.max(time, nextHit);
    nextHit = at + 750;
    after(at - time, send);
  }

  function cancel() {
    for (const timer of pending) clearTimeout(timer);
    pending.clear();
    nextHit = 0;
  }

  return {after, serverHit, cancel};
}
