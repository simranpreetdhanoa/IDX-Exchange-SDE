-- ============================================================
-- rets_property indexes — Week 3, rewritten in Week 9
-- Safe to run any number of times, on a fresh or an existing database.
--
-- Why not "CREATE INDEX IF NOT EXISTS"? MySQL 8 doesn't support it (it's a MariaDB feature),
-- so each index first checks MySQL's own list of indexes (information_schema.STATISTICS)
-- and is only created if it's missing.
--
-- Each index uses the same 3 lines:
--   1. @missing := 1 if no index with that name exists yet
--   2. @sql     := the CREATE INDEX command if missing, otherwise a harmless "already exists" message
--   3. PREPARE / EXECUTE / DEALLOCATE: run the command stored in @sql
--
-- Run from the project folder (uses the password stored in the container):
--   docker exec -i idx-mysql-local sh -c 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" rets' < backend/sql/indexes.sql
-- ============================================================

-- Old column defaults in the imported table break ALTER/CREATE INDEX in strict mode (Error 1067)
SET SESSION sql_mode = '';

-- ---------- Week 3: filters ----------

-- City, plain column (also the start of idx_city_price)
SET @missing := (SELECT COUNT(*) = 0 FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rets_property' AND INDEX_NAME = 'idx_city');
SET @sql := IF(@missing, 'CREATE INDEX idx_city ON rets_property (L_City)',
  'SELECT ''idx_city already exists'' AS note');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- City, as the API compares it: WHERE LOWER(TRIM(L_City)) = LOWER(TRIM(?))
-- A functional index: without it, wrapping the column in a function means idx_city can't be used.
SET @missing := (SELECT COUNT(*) = 0 FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rets_property' AND INDEX_NAME = 'idx_city_lower');
SET @sql := IF(@missing, 'CREATE INDEX idx_city_lower ON rets_property ((LOWER(TRIM(L_City))))',
  'SELECT ''idx_city_lower already exists'' AS note');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ZIP code: WHERE L_Zip = ?
SET @missing := (SELECT COUNT(*) = 0 FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rets_property' AND INDEX_NAME = 'idx_zip');
SET @sql := IF(@missing, 'CREATE INDEX idx_zip ON rets_property (L_Zip)',
  'SELECT ''idx_zip already exists'' AS note');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Price: WHERE L_SystemPrice >= ? AND L_SystemPrice <= ?  (also serves "Price ↑ / ↓" sorting)
SET @missing := (SELECT COUNT(*) = 0 FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rets_property' AND INDEX_NAME = 'idx_price');
SET @sql := IF(@missing, 'CREATE INDEX idx_price ON rets_property (L_SystemPrice)',
  'SELECT ''idx_price already exists'' AS note');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Beds (L_Keyword2): WHERE L_Keyword2 >= ?  (also serves "Most beds" sorting)
SET @missing := (SELECT COUNT(*) = 0 FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rets_property' AND INDEX_NAME = 'idx_beds');
SET @sql := IF(@missing, 'CREATE INDEX idx_beds ON rets_property (L_Keyword2)',
  'SELECT ''idx_beds already exists'' AS note');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Baths (LM_Dec_3): WHERE LM_Dec_3 >= ?
SET @missing := (SELECT COUNT(*) = 0 FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rets_property' AND INDEX_NAME = 'idx_baths');
SET @sql := IF(@missing, 'CREATE INDEX idx_baths ON rets_property (LM_Dec_3)',
  'SELECT ''idx_baths already exists'' AS note');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- City + price (composite): city first (equality), then price (range)
SET @missing := (SELECT COUNT(*) = 0 FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rets_property' AND INDEX_NAME = 'idx_city_price');
SET @sql := IF(@missing, 'CREATE INDEX idx_city_price ON rets_property (L_City, L_SystemPrice)',
  'SELECT ''idx_city_price already exists'' AS note');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ---------- Week 9: counting ----------
-- Price + beds + baths (a COVERING index): every search also runs SELECT COUNT(*) with the same filters.
-- With only idx_price, "3+ beds, $500k–$1M" fetched 22,837 full rows just to check beds (~500–600 ms).
-- With all three number filters in one index, MySQL checks them inside the index and fetches no rows.
SET @missing := (SELECT COUNT(*) = 0 FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rets_property' AND INDEX_NAME = 'idx_price_beds_baths');
SET @sql := IF(@missing, 'CREATE INDEX idx_price_beds_baths ON rets_property (L_SystemPrice, L_Keyword2, LM_Dec_3)',
  'SELECT ''idx_price_beds_baths already exists'' AS note');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ---------- Week 9: sorting ----------
-- The API sorts with "ORDER BY <column> <dir>, id <dir>". An index on (column, id) stores rows already in that
-- order, so MySQL reads the first 20 entries and stops: no full table scan, no "Using filesort".
-- (Price and beds don't need new ones: idx_price and idx_beds already end with id behind the scenes.)

-- Newest: ORDER BY ListingContractDate DESC, id DESC — the home page default (was ~2 s)
SET @missing := (SELECT COUNT(*) = 0 FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rets_property' AND INDEX_NAME = 'idx_sort_newest');
SET @sql := IF(@missing, 'CREATE INDEX idx_sort_newest ON rets_property (ListingContractDate, id)',
  'SELECT ''idx_sort_newest already exists'' AS note');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- City + price sort: WHERE LOWER(TRIM(L_City)) = ? ORDER BY L_SystemPrice <dir>, id <dir>
-- Each city's homes are stored already in price order, so MySQL jumps to the city and reads the first 20.
-- Without it, "Irvine + 3+ beds, Price ↑, 10 per page" walked idx_price through 34,886 cheaper homes
-- elsewhere (~5 s), because MySQL guessed it would find 10 Irvine matches after ~500 rows.
SET @missing := (SELECT COUNT(*) = 0 FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rets_property' AND INDEX_NAME = 'idx_city_lower_price');
SET @sql := IF(@missing, 'CREATE INDEX idx_city_lower_price ON rets_property ((LOWER(TRIM(L_City))), L_SystemPrice, id)',
  'SELECT ''idx_city_lower_price already exists'' AS note');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Largest sqft: ORDER BY LM_Int2_3 DESC, id DESC (was ~2 s)
SET @missing := (SELECT COUNT(*) = 0 FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'rets_property' AND INDEX_NAME = 'idx_sort_sqft');
SET @sql := IF(@missing, 'CREATE INDEX idx_sort_sqft ON rets_property (LM_Int2_3, id)',
  'SELECT ''idx_sort_sqft already exists'' AS note');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
