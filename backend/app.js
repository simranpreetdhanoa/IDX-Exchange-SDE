require('dotenv').config({ quiet: true }); // Week 9: dotenv 17+ prints "injected env (N) from .env" each time; quiet turns that off
const express = require('express');
const cors = require('cors');
const pool = require('./db');
const propertiesRouter = require('./routes/properties'); // Where the route lives week 3
const { requestLogger } = require('./middleware/requestLogger');

const app = express();

// Request logger (Week 4, moved to middleware/ in Week 9): method, URL, status, ms, SLOW marker
app.use(requestLogger);

app.use(cors());
app.use(express.json());

// Health check: SELECT 1 is the cheapest possible query, so a 200 proves the database is reachable without
// loading any data. A 500 tells you the API is up but MySQL isn't (e.g. the Docker container is stopped).
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({ status: 'ok', database: 'connected' });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      database: 'disconnected',
      message: error.message
    });
  }
});

// Properties routes (Week 3)
app.use('/api/properties', propertiesRouter); //Router with all /api/properties endpoints (search, detail, open houses)


// 404 for any other address. It must come AFTER all routes: Express tries handlers in order, so this only runs
// when nothing above matched.
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`
  });
});

// Global error handler (Week 4): last safety net for any error a route didn't catch.
// Express only treats a function as an error handler if it has 4 parameters, so _next must stay
// even though it's unused (the "_" tells the linter that's on purpose).
app.use((err, req, res, _next) => {
  const status = err.status || 500;   // use the error's own status (e.g. 400), otherwise 500
  console.error(`Unhandled error on ${req.method} ${req.originalUrl}:`, err);
  res.status(status).json({ error: status === 500 ? 'Internal Server Error' : 'Bad request' });
});

module.exports = app;
