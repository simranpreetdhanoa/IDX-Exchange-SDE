// Request logger tests (Week 9): a pretend request and response, so no server or database is needed.
const { EventEmitter } = require('events');
const { requestLogger, SLOW_REQUEST_MS } = require('../middleware/requestLogger');

// Runs one pretend request through the logger and returns the line it printed and how
// (Week 10: 'info' for normal lines, 'warn' for slow ones).
// ms = how long the request "took"; finished = whether the answer was fully sent (false = the client left early)
function logOneRequest({ ms, status = 200, finished = true }) {
  const req = { method: 'GET', originalUrl: '/api/x' };
  const res = new EventEmitter(); // a pretend response that can fire 'close' like the real one
  res.statusCode = status;
  res.writableFinished = finished;
  const next = jest.fn();

  // A pretend clock: the 1st Date.now() (start) is 1000, the 2nd (end) is 1000 + ms
  jest.spyOn(Date, 'now').mockReturnValueOnce(1000).mockReturnValueOnce(1000 + ms);
  const info = jest.spyOn(console, 'info').mockImplementation(() => {});
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

  requestLogger(req, res, next);
  expect(next).toHaveBeenCalled(); // the request carries on to the routes
  res.emit('close'); // the connection closes: the logger should print now

  const calls = [...info.mock.calls.map((c) => ['info', c[0]]), ...warn.mock.calls.map((c) => ['warn', c[0]])];
  jest.restoreAllMocks();
  expect(calls).toHaveLength(1); // exactly one line per request
  const [level, line] = calls[0];
  return { level, line };
}

test('a normal request logs method, URL, status and ms, with no SLOW marker', () => {
  const { level, line } = logOneRequest({ ms: 120 });
  expect(level).toBe('info');
  expect(line).toMatch(/GET \/api\/x 200 - 120ms$/);
  expect(line).not.toContain('SLOW');
});

test('a request over 500 ms is marked SLOW and logged as a warning', () => {
  expect(SLOW_REQUEST_MS).toBe(500);
  const { level, line } = logOneRequest({ ms: 600 });
  expect(level).toBe('warn');
  expect(line).toMatch(/GET \/api\/x 200 - 600ms ⚠️ SLOW \(over 500ms\)$/);
});

test('exactly 500 ms is not slow (the rule is "over 500")', () => {
  const { level, line } = logOneRequest({ ms: 500 });
  expect(level).toBe('info');
  expect(line).not.toContain('SLOW');
});

test('a request the client gave up on is logged as CLOSED instead of disappearing', () => {
  expect(logOneRequest({ ms: 30, finished: false }).line).toMatch(/GET \/api\/x CLOSED - 30ms$/);
});
