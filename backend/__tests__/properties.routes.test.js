// Route tests with a MOCKED database (Week 11).
// jest.mock replaces ../db (the MySQL pool) with a fake whose query() we control, so these tests:
//   - run without Docker or MySQL (fast, and they work on any computer)
//   - can make the database "fail" on purpose to test the 500 answers
//   - can check the exact SQL and values each route sends, which proves user input only ever
//     travels as a "?" parameter and never gets pasted into the SQL text.
// The real-database tests are in __tests__/integration/ (npm run test:integration).
jest.mock('../db', () => ({ query: jest.fn() }));

const request = require('supertest');
const app = require('../app');
const pool = require('../db'); // this is the fake from jest.mock above

// pool.query returns [rows, fields]; the routes only use rows, so the fake returns [rows].
const rows = (list) => [list];
const countRows = (total) => rows([{ total }]);
const sampleHome = { id: 7, L_ListingID: '1118422731', L_City: 'Beverly Hills', L_SystemPrice: 3950000 };

// The SQL and values of the Nth query the route sent (1 = first)
const sqlOf = (n) => pool.query.mock.calls[n - 1][0];
const paramsOf = (n) => pool.query.mock.calls[n - 1][1];

beforeEach(() => {
  pool.query.mockReset();
  // Hide the request logger's lines and the routes' error logs, so the output stays readable
  jest.spyOn(console, 'info').mockImplementation(() => {});
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

// Search answers come from 2 queries: COUNT(*) first, then the page of rows
function mockSearch(total, homes) {
  pool.query.mockResolvedValueOnce(countRows(total)).mockResolvedValueOnce(rows(homes));
}

describe('GET /api/health', () => {
  test('connected: 200 when SELECT 1 works', async () => {
    pool.query.mockResolvedValueOnce(rows([{ 1: 1 }]));
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'connected' });
    expect(sqlOf(1)).toBe('SELECT 1');
  });

  test('disconnected: 500 when the database is unreachable', async () => {
    pool.query.mockRejectedValueOnce(new Error('connect ECONNREFUSED 127.0.0.1:3306'));
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({ status: 'error', database: 'disconnected' });
  });
});

describe('GET /api/properties — success, pagination, sorting', () => {
  test('no filters: total + first page, newest first, default limit 20 / offset 0', async () => {
    mockSearch(55212, [sampleHome]);
    const res = await request(app).get('/api/properties');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ total: 55212, limit: 20, offset: 0, results: [sampleHome] });
    expect(sqlOf(1)).toBe('SELECT COUNT(*) AS total FROM rets_property ');
    expect(paramsOf(1)).toEqual([]);
    expect(sqlOf(2)).toBe(
      'SELECT * FROM rets_property  ORDER BY ListingContractDate DESC, id DESC LIMIT ? OFFSET ?'
    );
    expect(paramsOf(2)).toEqual([20, 0]); // limit and offset are parameters too
  });

  test('pagination: limit and offset are passed as numbers and echoed back', async () => {
    mockSearch(55212, []);
    const res = await request(app).get('/api/properties').query({ limit: 10, offset: 40 });
    expect(res.body).toMatchObject({ limit: 10, offset: 40 });
    expect(paramsOf(2)).toEqual([10, 40]);
  });

  test('an empty result is still 200 with total 0', async () => {
    mockSearch(0, []);
    const res = await request(app).get('/api/properties').query({ city: 'Atlantis' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ total: 0, limit: 20, offset: 0, results: [] });
  });

  test.each([
    ['L_SystemPrice', 'asc', 'ORDER BY L_SystemPrice ASC, id ASC'],
    ['L_SystemPrice', 'desc', 'ORDER BY L_SystemPrice DESC, id DESC'],
    ['ListingContractDate', 'asc', 'ORDER BY ListingContractDate ASC, id ASC'],
    ['LM_Int2_3', 'DESC', 'ORDER BY LM_Int2_3 DESC, id DESC'], // upper-case order is accepted
    ['L_Keyword2', 'desc', 'ORDER BY L_Keyword2 DESC, id DESC'],
  ])('sortBy=%s sortOrder=%s → %s (tie-breaker id in the same direction)', async (sortBy, sortOrder, orderBy) => {
    mockSearch(1, [sampleHome]);
    const res = await request(app).get('/api/properties').query({ sortBy, sortOrder });
    expect(res.status).toBe(200);
    expect(sqlOf(2)).toContain(orderBy);
  });

  test('empty sortBy / sortOrder fall back to the default (newest first)', async () => {
    mockSearch(1, []);
    await request(app).get('/api/properties').query({ sortBy: '', sortOrder: '' });
    expect(sqlOf(2)).toContain('ORDER BY ListingContractDate DESC, id DESC');
  });

  test('city + price sort adds the index hint; other sorts do not', async () => {
    mockSearch(723, []);
    await request(app).get('/api/properties').query({ city: 'Irvine', sortBy: 'L_SystemPrice', sortOrder: 'asc' });
    expect(sqlOf(2)).toMatch(/^SELECT \/\*\+ INDEX\(rets_property idx_city_lower_price\) \*\/ \*/);

    mockSearch(723, []);
    await request(app).get('/api/properties').query({ city: 'Irvine' });
    expect(sqlOf(4)).not.toContain('/*+');
  });
});

describe('GET /api/properties — each filter becomes a parameterized WHERE condition', () => {
  test.each([
    ['city', { city: '  Irvine ' }, 'LOWER(TRIM(L_City)) = LOWER(TRIM(?))', 'Irvine'],
    ['zipcode', { zipcode: '92618' }, 'L_Zip = ?', '92618'],
    ['minPrice', { minPrice: '500000' }, 'L_SystemPrice >= ?', 500000],
    ['maxPrice', { maxPrice: '1500000' }, 'L_SystemPrice <= ?', 1500000],
    ['beds', { beds: '3' }, 'L_Keyword2 >= ?', 3],
    ['baths', { baths: '2.5' }, 'LM_Dec_3 >= ?', 2.5],
  ])('%s', async (_name, query, condition, value) => {
    mockSearch(5, [sampleHome]);
    const res = await request(app).get('/api/properties').query(query);

    expect(res.status).toBe(200);
    expect(sqlOf(1)).toBe(`SELECT COUNT(*) AS total FROM rets_property WHERE ${condition}`);
    expect(paramsOf(1)).toEqual([value]);
    expect(sqlOf(2)).toContain(`WHERE ${condition} ORDER BY`);
    expect(paramsOf(2)).toEqual([value, 20, 0]); // same filter value, then limit and offset
  });

  test('all filters together: joined with AND, values in the same order as the "?"s', async () => {
    mockSearch(143, []);
    await request(app).get('/api/properties').query({
      city: 'Irvine', zipcode: '92618', minPrice: 500000, maxPrice: 2000000, beds: 3, baths: 2, limit: 5, offset: 10,
    });
    expect(sqlOf(1)).toBe(
      'SELECT COUNT(*) AS total FROM rets_property WHERE LOWER(TRIM(L_City)) = LOWER(TRIM(?)) AND L_Zip = ? ' +
        'AND L_SystemPrice >= ? AND L_SystemPrice <= ? AND L_Keyword2 >= ? AND LM_Dec_3 >= ?'
    );
    expect(paramsOf(1)).toEqual(['Irvine', '92618', 500000, 2000000, 3, 2]);
    expect(paramsOf(2)).toEqual(['Irvine', '92618', 500000, 2000000, 3, 2, 5, 10]);
  });

  test('empty or blank filters are ignored (no WHERE)', async () => {
    mockSearch(55212, []);
    await request(app).get('/api/properties').query({ city: '   ', zipcode: '', minPrice: '', maxPrice: '', beds: '', baths: '' });
    expect(sqlOf(1)).toBe('SELECT COUNT(*) AS total FROM rets_property ');
    expect(paramsOf(1)).toEqual([]);
  });

  test('SQL injection attempt stays a harmless value, never part of the SQL text', async () => {
    const attack = "x' OR 1=1; DROP TABLE rets_property; --";
    mockSearch(0, []);
    await request(app).get('/api/properties').query({ city: attack });
    expect(sqlOf(1)).not.toContain('DROP');
    expect(sqlOf(2)).not.toContain('DROP');
    expect(paramsOf(1)).toEqual([attack]);
  });
});

describe('GET /api/properties — invalid input (400) and database error (500)', () => {
  test.each([
    [{ minPrice: 'abc' }, 'minPrice must be a valid non-negative number'],
    [{ minPrice: '-1' }, 'minPrice must be a valid non-negative number'],
    [{ maxPrice: 'lots' }, 'maxPrice must be a valid non-negative number'],
    [{ minPrice: '900000', maxPrice: '100000' }, 'minPrice cannot be greater than maxPrice'],
    [{ beds: '2.5' }, 'beds must be a valid non-negative integer'],
    [{ beds: 'two' }, 'beds must be a valid non-negative integer'],
    [{ baths: '-2' }, 'baths must be a valid non-negative number'],
    [{ limit: '0' }, 'limit must be an integer between 1 and 100'],
    [{ limit: '500' }, 'limit must be an integer between 1 and 100'],
    [{ limit: 'ten' }, 'limit must be an integer between 1 and 100'],
    [{ offset: '-5' }, 'offset must be a non-negative integer'],
    [{ sortBy: 'ListPrice' }, 'sortBy must be one of: L_SystemPrice, ListingContractDate, LM_Int2_3, L_Keyword2'],
    [{ sortBy: 'id; DROP TABLE x' }, 'sortBy must be one of: L_SystemPrice, ListingContractDate, LM_Int2_3, L_Keyword2'],
    [{ sortOrder: 'up' }, 'sortOrder must be asc or desc'],
  ])('%o → 400', async (query, error) => {
    const res = await request(app).get('/api/properties').query(query);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error });
    expect(pool.query).not.toHaveBeenCalled(); // bad input never reaches the database
  });

  test('database error → 500 with a generic message (details only in the server log)', async () => {
    pool.query.mockRejectedValueOnce(new Error('Table rets_property is locked'));
    const res = await request(app).get('/api/properties');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Internal Server Error' });
    expect(JSON.stringify(res.body)).not.toContain('locked'); // internal details stay hidden
    expect(console.error).toHaveBeenCalled();
  });
});

describe('GET /api/properties/:id', () => {
  test('success: 200 with the property, ID sent as a parameter', async () => {
    pool.query.mockResolvedValueOnce(rows([sampleHome]));
    const res = await request(app).get('/api/properties/1118422731');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(sampleHome);
    expect(sqlOf(1)).toBe('SELECT * FROM rets_property WHERE L_ListingID = ? LIMIT 1');
    expect(paramsOf(1)).toEqual(['1118422731']);
  });

  test('unknown ID: 404', async () => {
    pool.query.mockResolvedValueOnce(rows([]));
    const res = await request(app).get('/api/properties/1234567890');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'No property found with listing ID 1234567890. Check the ID and try again.' });
  });

  test.each(['abc', '12a34', '123456789012345678901'])('invalid ID "%s": 400, database not called', async (id) => {
    const res = await request(app).get(`/api/properties/${id}`);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Invalid listing ID. It must contain only digits (max 20 characters).' });
    expect(pool.query).not.toHaveBeenCalled();
  });

  test('database error: 500', async () => {
    pool.query.mockRejectedValueOnce(new Error('Connection lost'));
    const res = await request(app).get('/api/properties/1118422731');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Internal Server Error' });
  });
});

describe('GET /api/properties/:id/openhouses', () => {
  const openHouse = { L_ListingID: '1118381441', OH_StartDate: '2026-12-20', OH_StartTime: '13:00:00' };

  test('success: checks the property exists, then returns its open houses earliest first', async () => {
    pool.query.mockResolvedValueOnce(rows([{ L_ListingID: '1118381441' }])).mockResolvedValueOnce(rows([openHouse]));
    const res = await request(app).get('/api/properties/1118381441/openhouses');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([openHouse]);
    expect(sqlOf(1)).toBe('SELECT L_ListingID FROM rets_property WHERE L_ListingID = ? LIMIT 1');
    expect(sqlOf(2)).toBe('SELECT * FROM rets_openhouse WHERE L_ListingID = ? ORDER BY OH_StartDate, OH_StartTime');
    expect(paramsOf(1)).toEqual(['1118381441']);
    expect(paramsOf(2)).toEqual(['1118381441']);
  });

  test('property exists but has no open houses: 200 with an empty array', async () => {
    pool.query.mockResolvedValueOnce(rows([{ L_ListingID: '1118422731' }])).mockResolvedValueOnce(rows([]));
    const res = await request(app).get('/api/properties/1118422731/openhouses');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test('unknown property: 404, open houses never queried', async () => {
    pool.query.mockResolvedValueOnce(rows([]));
    const res = await request(app).get('/api/properties/1234567890/openhouses');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'No property found with listing ID 1234567890' });
    expect(pool.query).toHaveBeenCalledTimes(1);
  });

  test('invalid ID: 400, database not called', async () => {
    const res = await request(app).get('/api/properties/abc/openhouses');
    expect(res.status).toBe(400);
    expect(pool.query).not.toHaveBeenCalled();
  });

  test('database error: 500', async () => {
    pool.query.mockRejectedValueOnce(new Error('Connection lost'));
    const res = await request(app).get('/api/properties/1118381441/openhouses');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Internal Server Error' });
  });
});

describe('app-level handlers', () => {
  test('unknown route: 404 JSON', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, message: 'Route /api/nope not found' });
  });

  test('broken JSON body: the global error handler answers 400 "Bad request"', async () => {
    const res = await request(app).post('/api/properties').set('Content-Type', 'application/json').send('{"bad json');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Bad request' });
  });
});
