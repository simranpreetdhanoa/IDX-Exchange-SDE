// Request logger (Week 4, improved Week 9): one line per request with method, URL, status and time in ms.
// Week 9: requests slower than SLOW_REQUEST_MS are marked "SLOW", and requests the client gave up on
// (closed the tab, clicked away) are logged too, as "CLOSED", instead of disappearing.
const SLOW_REQUEST_MS = 500;

function requestLogger(req, res, next) {
  const start = Date.now();

  // 'close' fires for EVERY request: after the answer is sent, or when the client disconnects first.
  // ('finish' — used before — only fires when the answer was fully sent, so cancelled requests were never logged.)
  res.on('close', () => {
    const duration = Date.now() - start;
    const status = res.writableFinished ? res.statusCode : 'CLOSED'; // writableFinished = the answer was fully sent
    const isSlow = duration > SLOW_REQUEST_MS;
    const slow = isSlow ? ` ⚠️ SLOW (over ${SLOW_REQUEST_MS}ms)` : '';
    // Week 10: console.info for normal lines, console.warn for slow ones (before, every line used the same plain log),
    // so warnings stand out and can be filtered: e.g. "npm start 2>&1 >/dev/null" shows only warnings and errors.
    const log = isSlow ? console.warn : console.info;
    log(`[${new Date(start).toISOString()}] ${req.method} ${req.originalUrl} ${status} - ${duration}ms${slow}`);
  });

  next();
}

module.exports = { requestLogger, SLOW_REQUEST_MS };
