/**
 * Runs `task` one at a time. Calls made during a run trigger a single extra run, so that the last state is always loaded.
 *
 * @param {() => Promise<void>} task
 * @returns {() => Promise<void>}
 */
export function coalesce(task) {
  let running = null;
  let shouldRunAgain = false;

  return function run() {
    if (running) {
      shouldRunAgain = true;
      return running;
    }

    running = (async () => {
      try {
        do {
          shouldRunAgain = false;
          await task();
        } while (shouldRunAgain);
      } finally {
        running = null;
      }
    })();
    return running;
  };
}
