const initSqlJs = require('sql.js');
const fs        = require('fs');
const path      = require('path');

const DB_PATH = path.join(__dirname, 'library.db');

let db; // will be set async

// ── Persistence helpers ──────────────────────────────────────
function saveDb() {
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

// ── Schema ───────────────────────────────────────────────────
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS books (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    title       TEXT    NOT NULL,
    author      TEXT    NOT NULL,
    isbn        TEXT    UNIQUE,
    genre       TEXT,
    total_qty   INTEGER NOT NULL DEFAULT 1,
    avail_qty   INTEGER NOT NULL DEFAULT 1,
    created_at  TEXT    DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS members (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL,
    email       TEXT    UNIQUE NOT NULL,
    phone       TEXT,
    address     TEXT,
    joined_at   TEXT    DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS loans (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id     INTEGER NOT NULL REFERENCES books(id),
    member_id   INTEGER NOT NULL REFERENCES members(id),
    issued_at   TEXT    DEFAULT (datetime('now')),
    due_date    TEXT    NOT NULL,
    returned_at TEXT,
    status      TEXT    NOT NULL DEFAULT 'active'
  );
`;

// ── Seed data ────────────────────────────────────────────────
const SEED_BOOKS = [
  ['The Great Gatsby',        'F. Scott Fitzgerald', '9780743273565', 'Fiction',    3],
  ['To Kill a Mockingbird',   'Harper Lee',          '9780061935466', 'Fiction',    2],
  ['Clean Code',              'Robert C. Martin',    '9780132350884', 'Technology', 4],
  ['1984',                    'George Orwell',        '9780451524935', 'Dystopian', 5],
  ['The Pragmatic Programmer','Andrew Hunt',          '9780135957059', 'Technology', 2],
  ['Brave New World',         'Aldous Huxley',        '9780060850524', 'Dystopian', 3],
  ['Design Patterns',         'Gang of Four',         '9780201633610', 'Technology', 2],
  ["Harry Potter & the Philosopher's Stone", 'J.K. Rowling', '9780747532743', 'Fantasy', 5],
];

const SEED_MEMBERS = [
  ['Alice Johnson',  'alice@example.com',  '0771234567', '12 Maple St, Colombo'],
  ['Bob Perera',     'bob@example.com',    '0777654321', '45 Oak Ave, Kandy'],
  ['Carol Silva',    'carol@example.com',  '0769988776', '3 Palm Rd, Galle'],
  ['David Fernando', 'david@example.com',  '0712223344', '8 Lake View, Negombo'],
];

function seed() {
  const count = db.exec("SELECT COUNT(*) AS c FROM books")[0];
  if (count && count.values[0][0] > 0) return;

  SEED_BOOKS.forEach(([title, author, isbn, genre, qty]) => {
    db.run(
      'INSERT OR IGNORE INTO books (title,author,isbn,genre,total_qty,avail_qty) VALUES (?,?,?,?,?,?)',
      [title, author, isbn, genre, qty, qty]
    );
  });
  SEED_MEMBERS.forEach(([name, email, phone, address]) => {
    db.run(
      'INSERT OR IGNORE INTO members (name,email,phone,address) VALUES (?,?,?,?)',
      [name, email, phone, address]
    );
  });
  saveDb();
  console.log('[DB] Seed data inserted.');
}

// ── Public API ───────────────────────────────────────────────
// Mirrors better-sqlite3's synchronous API surface
const dbWrapper = {
  // Run a statement, return info {lastInsertRowid, changes}
  run(sql, params = []) {
    db.run(sql, params);
    const info = db.exec("SELECT last_insert_rowid() AS id, changes() AS ch")[0];
    const [lastInsertRowid, changes] = info ? info.values[0] : [null, 0];
    saveDb();
    return { lastInsertRowid, changes };
  },

  // Return single row or undefined
  get(sql, params = []) {
    const res = db.exec(this._bind(sql, params));
    if (!res.length || !res[0].values.length) return undefined;
    return this._toObj(res[0]);
  },

  // Return all rows
  all(sql, params = []) {
    const res = db.exec(this._bind(sql, params));
    if (!res.length) return [];
    const cols = res[0].columns;
    return res[0].values.map(row => {
      const obj = {};
      cols.forEach((c, i) => { obj[c] = row[i]; });
      return obj;
    });
  },

  // Execute DDL / multi-statement SQL
  exec(sql) {
    db.run(sql);
    saveDb();
  },

  _toObj(result) {
    if (!result || !result.values.length) return undefined;
    const obj = {};
    result.columns.forEach((c, i) => { obj[c] = result.values[0][i]; });
    return obj;
  },

  // Safely interpolate params into sql for sql.js exec()
  // NOTE: for simple use only — proper binding done via db.run(sql, params)
  _bind(sql, params) {
    if (!params || !params.length) return sql;
    // Use db.run + re-query trick for SELECT
    return sql; // handled differently below
  },

  // For SELECT with params, use this helper
  query(sql, params = []) {
    const stmt = db.prepare(sql);
    stmt.bind(params);
    const cols = stmt.getColumnNames();
    const rows = [];
    while (stmt.step()) {
      const row = stmt.getAsObject();
      rows.push(row);
    }
    stmt.free();
    return rows;
  },

  queryOne(sql, params = []) {
    const rows = this.query(sql, params);
    return rows[0];
  },
};

// Override get/all/run to use the query helpers properly
dbWrapper.get  = (sql, ...params) => dbWrapper.queryOne(sql, params.flat());
dbWrapper.all  = (sql, ...params) => dbWrapper.query(sql, params.flat());
dbWrapper.run  = (sql, ...params) => {
  const flat = params.flat();
  db.run(sql, flat);
  const info = dbWrapper.query("SELECT last_insert_rowid() AS id, changes() AS ch")[0];
  saveDb();
  return { lastInsertRowid: info ? info.id : null, changes: info ? info.ch : 0 };
};
dbWrapper.exec = (sql) => { db.run(sql); saveDb(); };

// ── Initialiser ──────────────────────────────────────────────
async function initDb() {
  const SQL = await initSqlJs();
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }
  db.run(SCHEMA);
  seed();
  console.log('[DB] Ready. Database:', DB_PATH);
  return dbWrapper;
}

module.exports = { initDb };
