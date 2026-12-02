const express = require('express');
const router = express.Router();
const pool = require('../db'); // Connection pool created in Week 2

// (week 4) Id validation
// Listing IDs are digits only (9–10 in our data); allow up to 20 so longer future IDs still work (week 4)
function validateListingId(req, res, next) {
  const { id } = req.params;

  if (!/^\d{1,20}$/.test(id)) {
    return res.status(400).json({
      error: 'Invalid listing ID. It must contain only digits (max 20 characters).'
    });
  }

  next();
}

// (week 9) Sorting: ORDER BY can't use "?" (a "?" always becomes a VALUE like 'L_SystemPrice', not a column),
// so the column name is written into the SQL. Only names from THIS list can ever get there (no SQL injection).
const SORT_COLUMNS = ['L_SystemPrice', 'ListingContractDate', 'LM_Int2_3', 'L_Keyword2'];
const SORT_ORDERS = ['asc', 'desc'];
const DEFAULT_SORT_BY = 'ListingContractDate'; // newest first, like the frontend's "Newest"
const DEFAULT_SORT_ORDER = 'desc';

router.get('/', async (req, res) => {
  try {
    const { city, zipcode, minPrice, maxPrice, beds, baths, limit = 20, offset = 0, sortBy, sortOrder } = req.query;

    // -------------------------------------------------------------
    // 1. INPUT VALIDATION (Return 400 with helpful error messages)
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

    // Pagination bounds check
    const parsedLimit = parseInt(limit, 10);
    const parsedOffset = parseInt(offset, 10);

    if (isNaN(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
      return res.status(400).json({ error: 'limit must be an integer between 1 and 100' });
    }

    if (isNaN(parsedOffset) || parsedOffset < 0) {
      return res.status(400).json({ error: 'offset must be a non-negative integer' });
    }

    // (week 9) Sorting: empty or missing → the default; anything not on the whitelist → 400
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
    // 2. DYNAMIC QUERY BUILDING & DEBUG CHALLENGE PREVENTION
    // -------------------------------------------------------------
    const whereClauses = [];
    const filterParams = [];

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

    // RETS Mapping: beds -> L_Keyword2
    if (beds && beds !== '') {
      whereClauses.push('L_Keyword2 >= ?');
      filterParams.push(parseInt(beds, 10));
    }

    // RETS Mapping: baths -> LM_Dec_3
    if (baths && baths !== '') {
      whereClauses.push('LM_Dec_3 >= ?');
      filterParams.push(Number(baths));
    }

    const whereSQL = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    // -------------------------------------------------------------
    // 3. EXECUTE QUERIES (COUNT & RESULTS)
    // -------------------------------------------------------------

    // Query 1: Total matching records count
    const countSql = `SELECT COUNT(*) AS total FROM rets_property ${whereSQL}`;
    const [countRows] = await pool.query(countSql, filterParams);
    const total = countRows[0].total;

    // Query 2: Fetch paginated record set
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
    
    // IMPORTANT: Spread filterParams to avoid mutating original array
    const queryParams = [...filterParams, parsedLimit, parsedOffset];
    const [results] = await pool.query(dataSql, queryParams);

    // -------------------------------------------------------------
    // 4. API CONTRACT RESPONSE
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

    // 1. Make sure the property exists
    const [properties] = await pool.query(
      'SELECT L_ListingID FROM rets_property WHERE L_ListingID = ? LIMIT 1',
      [id]
    );

    if (properties.length === 0) {
      return res.status(404).json({ error: `No property found with listing ID ${id}` });
    }

    // 2. Get its open houses, earliest first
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