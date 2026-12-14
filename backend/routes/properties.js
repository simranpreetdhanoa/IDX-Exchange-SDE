const express = require('express');
const router = express.Router();
const pool = require('../db'); // Connection pool created in Week 2

// ID validation (Week 4), shared by /:id and /:id/openhouses.
// WHY: listing IDs are digits only (9–10 in our data). Checking the shape first means "abc" gets a clear 400
// ("that's not an ID") instead of a misleading 404 ("no such home"), and the database is never asked a pointless
// question. It is NOT what stops SQL injection — the "?" parameters below do that — it's about clear answers.
// ^ and $ make the whole ID match, so "123abc" fails; up to 20 digits leaves room for longer future IDs.
function validateListingId(req, res, next) {
  const { id } = req.params;

  if (!/^\d{1,20}$/.test(id)) {
    return res.status(400).json({
      error: 'Invalid listing ID. It must contain only digits (max 20 characters).'
    });
  }

  next();
}

// Sort whitelist (Week 9).
// WHY a whitelist: everywhere else, user input travels as a "?" parameter. ORDER BY can't do that — a "?" always
// becomes a quoted VALUE ('L_SystemPrice'), and sorting by a constant text sorts nothing. So the column name has to
// be written into the SQL text, and the only safe way is to accept nothing but these exact names (anything else → 400).
// They are the real column names (L_SystemPrice = price, ListingContractDate = date listed, LM_Int2_3 = sqft,
// L_Keyword2 = beds); the frontend's friendly names ('price-asc'…) are translated in frontend/src/utils/sort.js.
const SORT_COLUMNS = ['L_SystemPrice', 'ListingContractDate', 'LM_Int2_3', 'L_Keyword2'];
const SORT_ORDERS = ['asc', 'desc'];
const DEFAULT_SORT_BY = 'ListingContractDate'; // newest first, like the frontend's "Newest"
const DEFAULT_SORT_ORDER = 'desc';

router.get('/', async (req, res) => {
  try {
    const { city, zipcode, minPrice, maxPrice, beds, baths, limit = 20, offset = 0, sortBy, sortOrder } = req.query;

    // -------------------------------------------------------------
    // 1. INPUT VALIDATION
    // WHY first: a bad value gets a clear 400 that names the problem, instead of a confusing empty result or a 500
    // from MySQL. Query-string values are always text, so each one is converted and checked here.
    // An empty string counts as "not set" (the frontend may send "" for "any"), which is why every check skips ''.
    // -------------------------------------------------------------
    if (minPrice !== undefined && minPrice !== '') {
      const parsedMin = Number(minPrice);
      if (isNaN(parsedMin) || parsedMin < 0) {
        return res.status(400).json({ error: 'minPrice must be a valid non-negative number' });
      }
    }

    if (maxPrice !== undefined && maxPrice !== '') {
      const parsedMax = Number(maxPrice);
      if (isNaN(parsedMax) || parsedMax < 0) {
        return res.status(400).json({ error: 'maxPrice must be a valid non-negative number' });
      }
    }

    // Both numbers are valid by now; a min above the max can never match anything, so say so instead of returning 0 homes
    if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) {
      return res.status(400).json({ error: 'minPrice cannot be greater than maxPrice' });
    }

    if (beds !== undefined && beds !== '') {
      const parsedBeds = Number(beds);
      if (isNaN(parsedBeds) || !Number.isInteger(parsedBeds) || parsedBeds < 0) {
        return res.status(400).json({ error: 'beds must be a valid non-negative integer' });
      }
    }

    if (baths !== undefined && baths !== '') {
      const parsedBaths = Number(baths);
      if (isNaN(parsedBaths) || parsedBaths < 0) {
        return res.status(400).json({ error: 'baths must be a valid non-negative number' });
      }
    }

    // Pagination: limit = homes per page, offset = how many homes to skip (the frontend sends (page − 1) × limit).
    // WHY a maximum of 100: without it, one request could ask for all 55,000 rows at once (slow, huge response).
    const parsedLimit = parseInt(limit, 10);
    const parsedOffset = parseInt(offset, 10);

    if (isNaN(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
      return res.status(400).json({ error: 'limit must be an integer between 1 and 100' });
    }

    if (isNaN(parsedOffset) || parsedOffset < 0) {
      return res.status(400).json({ error: 'offset must be a non-negative integer' });
    }

    // Empty or missing sort → the default (newest first), so results always have a stable order; not on the whitelist → 400
    const sortColumn = sortBy === undefined || sortBy === '' ? DEFAULT_SORT_BY : sortBy;
    if (!SORT_COLUMNS.includes(sortColumn)) {
      return res.status(400).json({ error: `sortBy must be one of: ${SORT_COLUMNS.join(', ')}` });
    }

    const sortDirection =
      sortOrder === undefined || sortOrder === '' ? DEFAULT_SORT_ORDER : String(sortOrder).toLowerCase();
    if (!SORT_ORDERS.includes(sortDirection)) {
      return res.status(400).json({ error: 'sortOrder must be asc or desc' });
    }

    // -------------------------------------------------------------
    // 2. WHERE CLAUSE BUILDER
    // WHY two lists: each filter the user actually set adds one condition with a "?" to whereClauses, and its value to
    // filterParams, at the same moment. mysql2 fills the "?"s left to right from the list, so the two must stay in the
    // same order. The values never become part of the SQL text, so input like "x' OR 1=1" is just a city name that
    // matches nothing (this is what prevents SQL injection). Filters that weren't set add nothing.
    // -------------------------------------------------------------
    const whereClauses = [];
    const filterParams = [];

    // LOWER(TRIM(...)) on both sides: "irvine", "IRVINE " and "Irvine" all match, whatever the user typed or the data
    // stored. (Week 9: idx_city_lower indexes exactly this expression, so it's still fast.)
    if (city && city.trim() !== '') {
      whereClauses.push('LOWER(TRIM(L_City)) = LOWER(TRIM(?))');
      filterParams.push(city.trim());
    }

    if (zipcode && zipcode.trim() !== '') {
      whereClauses.push('L_Zip = ?');
      filterParams.push(zipcode.trim());
    }

    if (minPrice && minPrice !== '') {
      whereClauses.push('L_SystemPrice >= ?');
      filterParams.push(Number(minPrice));
    }

    if (maxPrice && maxPrice !== '') {
      whereClauses.push('L_SystemPrice <= ?');
      filterParams.push(Number(maxPrice));
    }

    // The RETS data uses generic column names: beds are in L_Keyword2, baths in LM_Dec_3.
    // ">=" because the filter means "at least 3 beds", not "exactly 3".
    if (beds && beds !== '') {
      whereClauses.push('L_Keyword2 >= ?');
      filterParams.push(parseInt(beds, 10));
    }

    if (baths && baths !== '') {
      whereClauses.push('LM_Dec_3 >= ?');
      filterParams.push(Number(baths));
    }

    // No filters → no WHERE at all ("WHERE" followed by nothing would be a syntax error). AND = every filter must match.
    const whereSQL = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    // -------------------------------------------------------------
    // 3. TWO QUERIES
    // WHY two: the page needs "Showing 41–60 of 723", and the 723 counts ALL matching homes, while the data query
    // only returns one page (LIMIT). Both use the same WHERE and the same values, so they always agree.
    // -------------------------------------------------------------
    const countSql = `SELECT COUNT(*) AS total FROM rets_property ${whereSQL}`;
    const [countRows] = await pool.query(countSql, filterParams);
    const total = countRows[0].total;

    // Safe: sortColumn and sortDirection can only be values from the whitelists above.
    // ", id" = tie-breaker: homes with the same value always come in the same order, so pages never repeat or skip.
    // It goes in the SAME direction as the sort, so an index on (column, id) can be read forwards or backwards
    // (Week 9 Step 7: with "id ASC" always, Price ↓ ignored idx_price and scanned the whole table).
    const direction = sortDirection.toUpperCase();

    // Week 9: with a city filter and a price sort, tell MySQL to use idx_city_lower_price (the city's homes already
    // in price order). Left alone, it sometimes walked idx_price through ~35,000 homes in other cities (~5 s) for small pages.
    // An optimizer hint (/*+ … */) is only advice: if the index doesn't exist, MySQL ignores it instead of failing.
    const usesCity = Boolean(city && city.trim() !== '');
    const indexHint = usesCity && sortColumn === 'L_SystemPrice' ? '/*+ INDEX(rets_property idx_city_lower_price) */ ' : '';

    const dataSql = `SELECT ${indexHint}* FROM rets_property ${whereSQL} ORDER BY ${sortColumn} ${direction}, id ${direction} LIMIT ? OFFSET ?`;
    
    // LIMIT ? OFFSET ? are parameters too, so they go after the filter values, in the order their "?"s appear.
    // [...filterParams, …] makes a NEW list: filterParams was already used for the count, and stays unchanged.
    const queryParams = [...filterParams, parsedLimit, parsedOffset];
    const [results] = await pool.query(dataSql, queryParams);

    // -------------------------------------------------------------
    // 4. RESPONSE: limit and offset are sent back (as numbers) so the frontend can work out the page range it shows
    // -------------------------------------------------------------
    return res.status(200).json({
      total,
      limit: parsedLimit,
      offset: parsedOffset,
      results
    });

  } catch (error) {
    console.error('Property endpoint error:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/properties/:id/openhouses — open houses for one property (Week 4)
// Registered before /:id (step 4) — see week-4.md "route order"
router.get('/:id/openhouses', validateListingId, async (req, res) => {
  try {
    const { id } = req.params;

    // WHY check the property first: without it, an unknown ID and a real home with no open houses would both
    // return [] — this lets us answer 404 for the first and [] for the second.
    const [properties] = await pool.query(
      'SELECT L_ListingID FROM rets_property WHERE L_ListingID = ? LIMIT 1',
      [id]
    );

    if (properties.length === 0) {
      return res.status(404).json({ error: `No property found with listing ID ${id}` });
    }

    // Earliest first: by date, then by start time for two open houses on the same day
    const [openHouses] = await pool.query(
      'SELECT * FROM rets_openhouse WHERE L_ListingID = ? ORDER BY OH_StartDate, OH_StartTime',
      [id]
    );

    return res.status(200).json(openHouses);

  } catch (error) {
    console.error('Open houses endpoint error:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/properties/:id — one full property (Week 4)
router.get('/:id', validateListingId, async (req, res) => {
  try {
    const { id } = req.params;

    // LIMIT 1: three listing IDs appear twice in rets_property (identical copies)
    const [rows] = await pool.query(
      'SELECT * FROM rets_property WHERE L_ListingID = ? LIMIT 1',
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        error: `No property found with listing ID ${id}. Check the ID and try again.`
      });
    }

    return res.status(200).json(rows[0]);

  } catch (error) {
    console.error('Property detail endpoint error:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
});

module.exports = router;