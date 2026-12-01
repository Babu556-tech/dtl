const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

/**
 * DatabaseConnection - Manages SQLite database connection and WAL configuration
 */
class DatabaseConnection {
  constructor(dbPath) {
    const dataDir = path.resolve(__dirname, '../../../../data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    const defaultPath = path.join(dataDir, 'platform.db');
    this.db = new DatabaseSync(dbPath || defaultPath);

    // High performance and referential integrity pragmas
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA journal_mode = WAL;');
  }

  all(sql, params = []) {
    const stmt = this.db.prepare(sql);
    return stmt.all(...params);
  }

  get(sql, params = []) {
    const stmt = this.db.prepare(sql);
    return stmt.get(...params);
  }

  run(sql, params = []) {
    const stmt = this.db.prepare(sql);
    return stmt.run(...params);
  }

  exec(sql) {
    return this.db.exec(sql);
  }

  transaction(fn) {
    this.db.exec('BEGIN TRANSACTION;');
    try {
      const result = fn();
      this.db.exec('COMMIT;');
      return result;
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }
  }
}

// Singleton database instance
const dbInstance = new DatabaseConnection();

module.exports = dbInstance;
