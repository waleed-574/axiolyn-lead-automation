'use strict';
/**
 * Keeps one badly behaved website from killing a whole pipeline run.
 *
 * Some servers send a reply that trips an internal assertion in Node's
 * built-in fetch (undici): `assert(!this.paused)` in Parser.finish. It is
 * thrown from a socket event, outside any promise, so the try/catch around
 * fetch() never sees it and the process dies before the batch is written.
 * The next run takes the same backlog, reaches the same site and dies again:
 * the US/UK pipeline failed this way on every run from 30 Nov 2026.
 *
 * Errors raised inside undici are logged and ignored. The affected request
 * is still bounded by its AbortSignal timeout, so that site is simply
 * recorded as unreachable. Every other uncaught error stays fatal.
 */
function installFetchCrashGuard() {
  process.on('uncaughtException', (err) => {
    const stack = (err && err.stack) || String(err);
    if (/undici/.test(stack)) {
      const first = String((err && err.message) || err).split('\n').find((l) => l.trim()) || 'unknown';
      console.error(`      (ignored a crash inside fetch: ${first.trim()})`);
      return;
    }
    console.error('FATAL:', stack);
    process.exit(1);
  });
}

module.exports = { installFetchCrashGuard };
