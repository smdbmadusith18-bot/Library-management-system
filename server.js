const express = require('express');
const cors    = require('cors');
const path    = require('path');
const { initDb } = require('./database');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── Boot: initialise DB first, then define routes ────────────
initDb().then(db => {

  // ── Overdue refresh helper ──────────────────────────────
  function refreshOverdue() {
    db.run(`
      UPDATE loans
      SET status = 'overdue'
      WHERE status = 'active'
        AND due_date < datetime('now')
    `);
  }

  // ═══════════════════════════════════════════════════════
  //  DASHBOARD
  // ═══════════════════════════════════════════════════════
  app.get('/api/dashboard', (req, res) => {
    refreshOverdue();
    const totalBooks   = db.get('SELECT COUNT(*) AS c FROM books').c;
    const totalMembers = db.get('SELECT COUNT(*) AS c FROM members').c;
    const activeLoans  = db.get("SELECT COUNT(*) AS c FROM loans WHERE status = 'active'").c;
    const overdueLoans = db.get("SELECT COUNT(*) AS c FROM loans WHERE status = 'overdue'").c;

    const recentLoans = db.all(`
      SELECT l.id, b.title, m.name AS member, l.issued_at, l.due_date, l.status
      FROM loans l
      JOIN books   b ON b.id = l.book_id
      JOIN members m ON m.id = l.member_id
      ORDER BY l.issued_at DESC
      LIMIT 5
    `);

    res.json({ totalBooks, totalMembers, activeLoans, overdueLoans, recentLoans });
  });

  // ═══════════════════════════════════════════════════════
  //  BOOKS CRUD
  // ═══════════════════════════════════════════════════════

  app.get('/api/books', (req, res) => {
    const { q } = req.query;
    let rows;
    if (q) {
      const like = `%${q}%`;
      rows = db.all(
        'SELECT * FROM books WHERE title LIKE ? OR author LIKE ? OR isbn LIKE ? OR genre LIKE ? ORDER BY title',
        like, like, like, like
      );
    } else {
      rows = db.all('SELECT * FROM books ORDER BY title');
    }
    res.json(rows);
  });

  app.get('/api/books/:id', (req, res) => {
    const row = db.get('SELECT * FROM books WHERE id = ?', req.params.id);
    if (!row) return res.status(404).json({ error: 'Book not found' });
    res.json(row);
  });

  app.post('/api/books', (req, res) => {
    const { title, author, isbn, genre, total_qty } = req.body;
    if (!title || !author) return res.status(400).json({ error: 'title and author are required' });
    const qty = parseInt(total_qty) || 1;
    try {
      const info = db.run(
        'INSERT INTO books (title,author,isbn,genre,total_qty,avail_qty) VALUES (?,?,?,?,?,?)',
        title, author, isbn || null, genre || null, qty, qty
      );
      res.status(201).json(db.get('SELECT * FROM books WHERE id = ?', info.lastInsertRowid));
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  });

  app.put('/api/books/:id', (req, res) => {
    const existing = db.get('SELECT * FROM books WHERE id = ?', req.params.id);
    if (!existing) return res.status(404).json({ error: 'Book not found' });

    const { title, author, isbn, genre, total_qty } = req.body;
    const newTotal = parseInt(total_qty) || existing.total_qty;
    const diff     = newTotal - existing.total_qty;
    const newAvail = Math.max(0, existing.avail_qty + diff);

    try {
      db.run(
        'UPDATE books SET title=?,author=?,isbn=?,genre=?,total_qty=?,avail_qty=? WHERE id=?',
        title  || existing.title,
        author || existing.author,
        isbn   !== undefined ? (isbn   || null) : existing.isbn,
        genre  !== undefined ? (genre  || null) : existing.genre,
        newTotal, newAvail,
        req.params.id
      );
      res.json(db.get('SELECT * FROM books WHERE id = ?', req.params.id));
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  });

  app.delete('/api/books/:id', (req, res) => {
    const activeCheck = db.get(
      "SELECT COUNT(*) AS c FROM loans WHERE book_id = ? AND status IN ('active','overdue')",
      req.params.id
    );
    if (activeCheck.c > 0)
      return res.status(400).json({ error: 'Cannot delete: book has active loans.' });

    const info = db.run('DELETE FROM books WHERE id = ?', req.params.id);
    if (info.changes === 0) return res.status(404).json({ error: 'Book not found' });
    res.json({ message: 'Book deleted' });
  });

  // ═══════════════════════════════════════════════════════
  //  MEMBERS CRUD
  // ═══════════════════════════════════════════════════════

  app.get('/api/members', (req, res) => {
    const { q } = req.query;
    let rows;
    if (q) {
      const like = `%${q}%`;
      rows = db.all(
        'SELECT * FROM members WHERE name LIKE ? OR email LIKE ? OR phone LIKE ? ORDER BY name',
        like, like, like
      );
    } else {
      rows = db.all('SELECT * FROM members ORDER BY name');
    }
    res.json(rows);
  });

  app.get('/api/members/:id', (req, res) => {
    const row = db.get('SELECT * FROM members WHERE id = ?', req.params.id);
    if (!row) return res.status(404).json({ error: 'Member not found' });
    res.json(row);
  });

  app.post('/api/members', (req, res) => {
    const { name, email, phone, address } = req.body;
    if (!name || !email) return res.status(400).json({ error: 'name and email are required' });
    try {
      const info = db.run(
        'INSERT INTO members (name,email,phone,address) VALUES (?,?,?,?)',
        name, email, phone || null, address || null
      );
      res.status(201).json(db.get('SELECT * FROM members WHERE id = ?', info.lastInsertRowid));
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  });

  app.put('/api/members/:id', (req, res) => {
    const existing = db.get('SELECT * FROM members WHERE id = ?', req.params.id);
    if (!existing) return res.status(404).json({ error: 'Member not found' });
    const { name, email, phone, address } = req.body;
    try {
      db.run(
        'UPDATE members SET name=?,email=?,phone=?,address=? WHERE id=?',
        name    || existing.name,
        email   || existing.email,
        phone   !== undefined ? (phone   || null) : existing.phone,
        address !== undefined ? (address || null) : existing.address,
        req.params.id
      );
      res.json(db.get('SELECT * FROM members WHERE id = ?', req.params.id));
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  });

  app.delete('/api/members/:id', (req, res) => {
    const activeCheck = db.get(
      "SELECT COUNT(*) AS c FROM loans WHERE member_id = ? AND status IN ('active','overdue')",
      req.params.id
    );
    if (activeCheck.c > 0)
      return res.status(400).json({ error: 'Cannot delete: member has active loans.' });

    const info = db.run('DELETE FROM members WHERE id = ?', req.params.id);
    if (info.changes === 0) return res.status(404).json({ error: 'Member not found' });
    res.json({ message: 'Member deleted' });
  });

  // ═══════════════════════════════════════════════════════
  //  LOANS
  // ═══════════════════════════════════════════════════════

  app.get('/api/loans', (req, res) => {
    refreshOverdue();
    const { status } = req.query;
    let sql = `
      SELECT l.id, l.book_id, l.member_id,
             b.title AS book_title, m.name AS member_name,
             l.issued_at, l.due_date, l.returned_at, l.status
      FROM loans l
      JOIN books   b ON b.id = l.book_id
      JOIN members m ON m.id = l.member_id
    `;
    const params = [];
    if (status) { sql += ' WHERE l.status = ?'; params.push(status); }
    sql += ' ORDER BY l.issued_at DESC';
    res.json(db.all(sql, ...params));
  });

  app.post('/api/loans', (req, res) => {
    const { book_id, member_id, due_date } = req.body;
    if (!book_id || !member_id || !due_date)
      return res.status(400).json({ error: 'book_id, member_id, and due_date are required' });

    const book = db.get('SELECT * FROM books WHERE id = ?', book_id);
    if (!book) return res.status(404).json({ error: 'Book not found' });
    if (book.avail_qty < 1) return res.status(400).json({ error: 'No copies available' });

    const member = db.get('SELECT * FROM members WHERE id = ?', member_id);
    if (!member) return res.status(404).json({ error: 'Member not found' });

    const dup = db.get(
      "SELECT id FROM loans WHERE book_id=? AND member_id=? AND status IN ('active','overdue')",
      book_id, member_id
    );
    if (dup) return res.status(400).json({ error: 'Member already has an active loan for this book' });

    const info = db.run(
      'INSERT INTO loans (book_id, member_id, due_date) VALUES (?,?,?)',
      book_id, member_id, due_date
    );
    db.run('UPDATE books SET avail_qty = avail_qty - 1 WHERE id = ?', book_id);

    res.status(201).json(db.get('SELECT * FROM loans WHERE id = ?', info.lastInsertRowid));
  });

  app.put('/api/loans/:id/return', (req, res) => {
    const loan = db.get('SELECT * FROM loans WHERE id = ?', req.params.id);
    if (!loan) return res.status(404).json({ error: 'Loan not found' });
    if (loan.status === 'returned') return res.status(400).json({ error: 'Already returned' });

    db.run(
      "UPDATE loans SET status='returned', returned_at=datetime('now') WHERE id=?",
      req.params.id
    );
    db.run('UPDATE books SET avail_qty = avail_qty + 1 WHERE id = ?', loan.book_id);

    res.json(db.get('SELECT * FROM loans WHERE id = ?', req.params.id));
  });

  app.delete('/api/loans/:id', (req, res) => {
    const loan = db.get('SELECT * FROM loans WHERE id = ?', req.params.id);
    if (!loan) return res.status(404).json({ error: 'Loan not found' });
    if (loan.status !== 'returned')
      return res.status(400).json({ error: 'Can only delete returned loans' });
    db.run('DELETE FROM loans WHERE id = ?', req.params.id);
    res.json({ message: 'Loan record deleted' });
  });

  // ── Start ─────────────────────────────────────────────
  app.listen(PORT, () => {
    console.log(`\n📚 Library Management System running at http://localhost:${PORT}\n`);
  });

}).catch(err => {
  console.error('Failed to initialise database:', err);
  process.exit(1);
});
