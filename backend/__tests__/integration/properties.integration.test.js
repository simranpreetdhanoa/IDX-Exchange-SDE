// INTEGRATION tests (Week 5, moved here in Week 11): Supertest requests against the REAL database.
// Needs MySQL (Docker) running with the rets data, so they are NOT part of `npm test`.
// Run them with: npm run test:integration
// (`npm test` runs ../properties.routes.test.js instead, with a mocked database.)
const request = require('supertest');
const app = require('../../app');
const pool = require('../../db');

// Hide the request logger's lines (console.info, and console.warn for slow ones) so the test output stays readable
beforeAll(() => {
  jest.spyOn(console, 'info').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

// Close the database connections at the end, or Jest keeps waiting for them
afterAll(async () => {
  console.info.mockRestore();
  console.warn.mockRestore();
  await pool.end();
});

describe('GET /api/health', () => {
  test('says the database is connected', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'connected' });
  });
});

describe('GET /api/properties/:id', () => {
  test('returns one full property', async () => {
    const res = await request(app).get('/api/properties/1118381441');
    expect(res.status).toBe(200);
    expect(res.body.L_ListingID).toBe('1118381441');
    expect(res.body.L_Address).toBe('349 E Gobind Blvd');
  });

  test('returns 404 with a helpful message for an unknown ID', async () => {
    const res = await request(app).get('/api/properties/999999999');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/No property found with listing ID 999999999/);
  });

  test.each(['abc123', '-5', '12.5', '123456789012345678901'])('returns 400 for a bad ID: %s', async (id) => {
    const res = await request(app).get(`/api/properties/${id}`);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Invalid listing ID/);
  });
});

describe('GET /api/properties/:id/openhouses', () => {
  test('returns the open houses as an array', async () => {
    const res = await request(app).get('/api/properties/1118381441/openhouses');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
    res.body.forEach((openHouse) => expect(openHouse.L_ListingID).toBe('1118381441'));
  });

  test('returns [] (not an error) when there are no open houses', async () => {
    const res = await request(app).get('/api/properties/1118422731/openhouses');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test('returns 404 for an orphan open house (its property is missing)', async () => {
    const res = await request(app).get('/api/properties/1021795007/openhouses');
    expect(res.status).toBe(404);
  });
});

describe('GET /api/properties (search)', () => {
  test('every result matches the filters', async () => {
    const res = await request(app)
      .get('/api/properties')
      .query({ city: 'Los Angeles', minPrice: 300000, beds: 3 });
    expect(res.status).toBe(200);
    expect(res.body.total).toBeGreaterThan(0);
    expect(res.body.results.length).toBeLessThanOrEqual(20);
    res.body.results.forEach((p) => {
      expect(p.L_City.trim().toLowerCase()).toBe('los angeles');
      expect(p.L_SystemPrice).toBeGreaterThanOrEqual(300000);
      expect(p.L_Keyword2).toBeGreaterThanOrEqual(3);
    });
  });

  test('rejects limit=500 with 400', async () => {
    const res = await request(app).get('/api/properties').query({ limit: 500 });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('limit must be an integer between 1 and 100');
  });

  test('rejects minPrice greater than maxPrice with 400', async () => {
    const res = await request(app).get('/api/properties').query({ minPrice: 900000, maxPrice: 100000 });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('minPrice cannot be greater than maxPrice');
  });
});

describe('unknown routes', () => {
  test('return 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
  });
});

describe('GET /api/properties (sorting, week 9)', () => {
  // Checks the numbers are in order: they must equal a sorted copy of themselves (asc = low → high, desc = high → low).
  // (Week 10: one check instead of an if/else around expect, which the linter flags because a branch could be skipped.)
  function expectSorted(values, order) {
    const sorted = [...values].sort((a, b) => (order === 'asc' ? a - b : b - a));
    expect(values).toEqual(sorted);
  }
  const prices = (res) => res.body.results.map((p) => p.L_SystemPrice);
  const dates = (res) => res.body.results.map((p) => new Date(p.ListingContractDate).getTime());
  const ids = (res) => res.body.results.map((p) => p.L_ListingID);

  test('sortBy=L_SystemPrice&sortOrder=asc → cheapest first', async () => {
    const res = await request(app).get('/api/properties').query({ sortBy: 'L_SystemPrice', sortOrder: 'asc', limit: 50 });
    expect(res.status).toBe(200);
    expectSorted(prices(res), 'asc');
  });

  test('sortBy=L_SystemPrice&sortOrder=desc → most expensive first', async () => {
    const res = await request(app).get('/api/properties').query({ sortBy: 'L_SystemPrice', sortOrder: 'desc', limit: 50 });
    expect(res.status).toBe(200);
    expectSorted(prices(res), 'desc');
  });

  test('sortBy=ListingContractDate&sortOrder=desc → newest first, and it is the default', async () => {
    const sorted = await request(app).get('/api/properties').query({ sortBy: 'ListingContractDate', sortOrder: 'desc', limit: 50 });
    expect(sorted.status).toBe(200);
    expectSorted(dates(sorted), 'desc');

    const noSort = await request(app).get('/api/properties').query({ limit: 50 });
    expect(ids(noSort)).toEqual(ids(sorted)); // no sortBy → same homes in the same order
  });

  test('rejects a sortBy that is not on the whitelist with 400 (incl. an injection attempt)', async () => {
    for (const sortBy of ['price', 'L_City', '(SELECT SLEEP(10))']) {
      const res = await request(app).get('/api/properties').query({ sortBy });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('sortBy must be one of: L_SystemPrice, ListingContractDate, LM_Int2_3, L_Keyword2');
    }
  });

  test('rejects a sortOrder that is not asc or desc with 400', async () => {
    for (const sortOrder of ['up', 'asc;DROP TABLE rets_property']) {
      const res = await request(app).get('/api/properties').query({ sortBy: 'L_SystemPrice', sortOrder });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('sortOrder must be asc or desc');
    }
  });

  test('sort + filters + pagination together: pages 1 and 2 match, stay in order and never overlap', async () => {
    const query = { city: 'Irvine', beds: 3, sortBy: 'L_SystemPrice', sortOrder: 'asc', limit: 10 };
    const page1 = await request(app).get('/api/properties').query({ ...query, offset: 0 });
    const page2 = await request(app).get('/api/properties').query({ ...query, offset: 10 });
    expect(page1.status).toBe(200);
    expect(page2.status).toBe(200);
    expect(page2.body.total).toBe(page1.body.total); // sorting doesn't change how many match

    const both = [...page1.body.results, ...page2.body.results];
    both.forEach((p) => {
      expect(p.L_City.trim().toLowerCase()).toBe('irvine');
      expect(p.L_Keyword2).toBeGreaterThanOrEqual(3);
    });
    expectSorted(both.map((p) => p.L_SystemPrice), 'asc'); // still in order ACROSS the page break
    expect(new Set(ids(page1)).size + new Set(ids(page2)).size).toBe(new Set(both.map((p) => p.L_ListingID)).size);
  });

  test('tie-breaker: many homes share the same beds, yet 5 pages have no repeats', async () => {
    const seen = [];
    for (let offset = 0; offset < 100; offset += 20) {
      const res = await request(app).get('/api/properties').query({ city: 'Irvine', sortBy: 'L_Keyword2', sortOrder: 'desc', limit: 20, offset });
      seen.push(...ids(res));
    }
    expect(seen).toHaveLength(100);
    expect(new Set(seen).size).toBe(100); // a Set keeps only unique values: 100 → no home appeared twice
  });
});
