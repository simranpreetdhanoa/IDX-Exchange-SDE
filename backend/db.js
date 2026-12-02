const mysql = require('mysql2/promise');
require('dotenv').config({ quiet: true }); // Week 9: dotenv 17+ prints "injected env (N) from .env" each time; quiet turns that off

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'rets',
  port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 5000 // Timeout after 5 seconds instead of hanging
});

module.exports = pool;