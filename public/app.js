/* ================================================================
   LibraryOS – Frontend Application Logic
   Full CRUD for Books, Members, Loans
================================================================ */

const API = '';  // same origin — Express serves this file

/* ── Live Clock ─────────────────────────────────────────────── */
function updateClock() {
  const el = document.getElementById('topbar-time');
  if (el) {
    const now = new Date();
    el.textContent = now.toLocaleString('en-GB', {
      weekday: 'short', year: 'numeric', month: 'short',
      day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  }
}
updateClock();
setInterval(updateClock, 30000);

/* ════════════════════════════════════════════════════════════════
   NAVIGATION
═══════════════════════════════════════════════════════════════ */
const PAGE_TITLES = {
  dashboard: '🏠 Dashboard',
  books:     '📖 Books',
  members:   '👥 Members',
  loans:     '🔄 Loans',
};

const pageLoaders = {
  dashboard: loadDashboard,
  books:     loadBooks,
  members:   loadMembers,
  loans:     loadLoans,
};

document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    const page = btn.dataset.page;
    navigate(page);
  });
});

function navigate(page) {
  // Update nav
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
  const navBtn = document.getElementById(`nav-${page}`);
  if (navBtn) navBtn.classList.add('active');

  // Update page title
  document.getElementById('page-title').textContent = PAGE_TITLES[page] || page;

  // Show/hide pages
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const pageEl = document.getElementById(`page-${page}`);
  if (pageEl) pageEl.classList.add('active');

  // Load data
  if (pageLoaders[page]) pageLoaders[page]();
}

/* ════════════════════════════════════════════════════════════════
   TOAST NOTIFICATIONS
═══════════════════════════════════════════════════════════════ */
function showToast(message, type = 'info') {
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span class="toast-icon">${icons[type]}</span><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'toastOut 0.3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

/* ════════════════════════════════════════════════════════════════
   API HELPERS
═══════════════════════════════════════════════════════════════ */
async function apiFetch(url, options = {}) {
  try {
    const res = await fetch(API + url, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  } catch (e) {
    showToast(e.message, 'error');
    throw e;
  }
}

/* ════════════════════════════════════════════════════════════════
   MODALS
═══════════════════════════════════════════════════════════════ */
function openModal(id) {
  document.getElementById(id).classList.add('open');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

// Close buttons
document.querySelectorAll('[data-close]').forEach(btn => {
  btn.addEventListener('click', () => closeModal(btn.dataset.close));
});

// Click outside modal to close
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', e => {
    if (e.target === overlay) closeModal(overlay.id);
  });
});

/* ════════════════════════════════════════════════════════════════
   CONFIRM DELETE
═══════════════════════════════════════════════════════════════ */
let _confirmCallback = null;

function confirmDelete(message, callback) {
  document.getElementById('confirm-message').textContent = message;
  _confirmCallback = callback;
  openModal('modal-confirm');
}

document.getElementById('btn-confirm-delete').addEventListener('click', () => {
  if (_confirmCallback) _confirmCallback();
  closeModal('modal-confirm');
  _confirmCallback = null;
});

/* ════════════════════════════════════════════════════════════════
   DASHBOARD
═══════════════════════════════════════════════════════════════ */
async function loadDashboard() {
  const data = await apiFetch('/api/dashboard').catch(() => null);
  if (!data) return;

  document.getElementById('stat-total-books').textContent   = data.totalBooks;
  document.getElementById('stat-total-members').textContent = data.totalMembers;
  document.getElementById('stat-active-loans').textContent  = data.activeLoans;
  document.getElementById('stat-overdue-loans').textContent = data.overdueLoans;

  const tbody = document.getElementById('dashboard-loans-body');
  if (!data.recentLoans.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="loading-cell">No loan activity yet.</td></tr>';
    return;
  }
  tbody.innerHTML = data.recentLoans.map(l => `
    <tr>
      <td>#${l.id}</td>
      <td>${escHtml(l.title)}</td>
      <td>${escHtml(l.member)}</td>
      <td>${fmtDate(l.issued_at)}</td>
      <td>${fmtDate(l.due_date)}</td>
      <td>${statusBadge(l.status)}</td>
    </tr>
  `).join('');
}

/* ════════════════════════════════════════════════════════════════
   BOOKS
═══════════════════════════════════════════════════════════════ */
let booksSearchTimer;

async function loadBooks(q = '') {
  const url = q ? `/api/books?q=${encodeURIComponent(q)}` : '/api/books';
  const books = await apiFetch(url).catch(() => []);
  renderBooks(books);
}

function renderBooks(books) {
  const tbody = document.getElementById('books-body');
  if (!books.length) {
    tbody.innerHTML = `
      <tr><td colspan="8">
        <div class="empty-state">
          <div class="empty-icon">📚</div>
          <p>No books found. Add your first book!</p>
        </div>
      </td></tr>`;
    return;
  }
  tbody.innerHTML = books.map(b => `
    <tr>
      <td>${b.id}</td>
      <td><strong>${escHtml(b.title)}</strong></td>
      <td>${escHtml(b.author)}</td>
      <td>${b.isbn ? escHtml(b.isbn) : '<span style="color:var(--text-3)">—</span>'}</td>
      <td>${b.genre ? escHtml(b.genre) : '<span style="color:var(--text-3)">—</span>'}</td>
      <td>${b.total_qty}</td>
      <td class="${availClass(b.avail_qty, b.total_qty)}">${b.avail_qty}</td>
      <td>
        <div class="actions-cell">
          <button class="btn btn-icon btn-edit"   onclick="editBook(${b.id})"   title="Edit">✏️ Edit</button>
          <button class="btn btn-icon btn-delete" onclick="deleteBook(${b.id})" title="Delete">🗑️ Delete</button>
        </div>
      </td>
    </tr>
  `).join('');
}

// Search
document.getElementById('books-search').addEventListener('input', e => {
  clearTimeout(booksSearchTimer);
  booksSearchTimer = setTimeout(() => loadBooks(e.target.value.trim()), 300);
});

// Add Book
document.getElementById('btn-add-book').addEventListener('click', () => {
  document.getElementById('modal-book-title').textContent = 'Add Book';
  document.getElementById('form-book').reset();
  document.getElementById('book-id').value = '';
  openModal('modal-book');
});

// Save Book (Create / Update)
document.getElementById('form-book').addEventListener('submit', async e => {
  e.preventDefault();
  const id    = document.getElementById('book-id').value;
  const body  = {
    title:     document.getElementById('book-title').value.trim(),
    author:    document.getElementById('book-author').value.trim(),
    isbn:      document.getElementById('book-isbn').value.trim(),
    genre:     document.getElementById('book-genre').value.trim(),
    total_qty: document.getElementById('book-qty').value,
  };

  try {
    if (id) {
      await apiFetch(`/api/books/${id}`, { method: 'PUT', body: JSON.stringify(body) });
      showToast('Book updated successfully!', 'success');
    } else {
      await apiFetch('/api/books', { method: 'POST', body: JSON.stringify(body) });
      showToast('Book added successfully!', 'success');
    }
    closeModal('modal-book');
    loadBooks(document.getElementById('books-search').value.trim());
  } catch (_) {}
});

// Edit Book
async function editBook(id) {
  const book = await apiFetch(`/api/books/${id}`).catch(() => null);
  if (!book) return;
  document.getElementById('modal-book-title').textContent = 'Edit Book';
  document.getElementById('book-id').value      = book.id;
  document.getElementById('book-title').value   = book.title;
  document.getElementById('book-author').value  = book.author;
  document.getElementById('book-isbn').value    = book.isbn || '';
  document.getElementById('book-genre').value   = book.genre || '';
  document.getElementById('book-qty').value     = book.total_qty;
  openModal('modal-book');
}

// Delete Book
function deleteBook(id) {
  confirmDelete('Are you sure you want to delete this book? This cannot be undone.', async () => {
    try {
      await apiFetch(`/api/books/${id}`, { method: 'DELETE' });
      showToast('Book deleted.', 'success');
      loadBooks(document.getElementById('books-search').value.trim());
    } catch (_) {}
  });
}

/* ════════════════════════════════════════════════════════════════
   MEMBERS
═══════════════════════════════════════════════════════════════ */
let membersSearchTimer;

async function loadMembers(q = '') {
  const url = q ? `/api/members?q=${encodeURIComponent(q)}` : '/api/members';
  const members = await apiFetch(url).catch(() => []);
  renderMembers(members);
}

function renderMembers(members) {
  const tbody = document.getElementById('members-body');
  if (!members.length) {
    tbody.innerHTML = `
      <tr><td colspan="7">
        <div class="empty-state">
          <div class="empty-icon">👥</div>
          <p>No members found. Register your first member!</p>
        </div>
      </td></tr>`;
    return;
  }
  tbody.innerHTML = members.map(m => `
    <tr>
      <td>${m.id}</td>
      <td><strong>${escHtml(m.name)}</strong></td>
      <td>${escHtml(m.email)}</td>
      <td>${m.phone ? escHtml(m.phone) : '<span style="color:var(--text-3)">—</span>'}</td>
      <td>${m.address ? escHtml(m.address) : '<span style="color:var(--text-3)">—</span>'}</td>
      <td>${fmtDate(m.joined_at)}</td>
      <td>
        <div class="actions-cell">
          <button class="btn btn-icon btn-edit"   onclick="editMember(${m.id})"   title="Edit">✏️ Edit</button>
          <button class="btn btn-icon btn-delete" onclick="deleteMember(${m.id})" title="Delete">🗑️ Delete</button>
        </div>
      </td>
    </tr>
  `).join('');
}

document.getElementById('members-search').addEventListener('input', e => {
  clearTimeout(membersSearchTimer);
  membersSearchTimer = setTimeout(() => loadMembers(e.target.value.trim()), 300);
});

document.getElementById('btn-add-member').addEventListener('click', () => {
  document.getElementById('modal-member-title').textContent = 'Add Member';
  document.getElementById('form-member').reset();
  document.getElementById('member-id').value = '';
  openModal('modal-member');
});

document.getElementById('form-member').addEventListener('submit', async e => {
  e.preventDefault();
  const id   = document.getElementById('member-id').value;
  const body = {
    name:    document.getElementById('member-name').value.trim(),
    email:   document.getElementById('member-email').value.trim(),
    phone:   document.getElementById('member-phone').value.trim(),
    address: document.getElementById('member-address').value.trim(),
  };

  try {
    if (id) {
      await apiFetch(`/api/members/${id}`, { method: 'PUT', body: JSON.stringify(body) });
      showToast('Member updated successfully!', 'success');
    } else {
      await apiFetch('/api/members', { method: 'POST', body: JSON.stringify(body) });
      showToast('Member registered successfully!', 'success');
    }
    closeModal('modal-member');
    loadMembers(document.getElementById('members-search').value.trim());
  } catch (_) {}
});

async function editMember(id) {
  const m = await apiFetch(`/api/members/${id}`).catch(() => null);
  if (!m) return;
  document.getElementById('modal-member-title').textContent = 'Edit Member';
  document.getElementById('member-id').value      = m.id;
  document.getElementById('member-name').value    = m.name;
  document.getElementById('member-email').value   = m.email;
  document.getElementById('member-phone').value   = m.phone || '';
  document.getElementById('member-address').value = m.address || '';
  openModal('modal-member');
}

function deleteMember(id) {
  confirmDelete('Are you sure you want to remove this member? This cannot be undone.', async () => {
    try {
      await apiFetch(`/api/members/${id}`, { method: 'DELETE' });
      showToast('Member removed.', 'success');
      loadMembers(document.getElementById('members-search').value.trim());
    } catch (_) {}
  });
}

/* ════════════════════════════════════════════════════════════════
   LOANS
═══════════════════════════════════════════════════════════════ */
let loansStatusFilter = '';

document.querySelectorAll('.filter-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    loansStatusFilter = tab.dataset.status;
    loadLoans();
  });
});

async function loadLoans() {
  const url = loansStatusFilter
    ? `/api/loans?status=${loansStatusFilter}`
    : '/api/loans';
  const loans = await apiFetch(url).catch(() => []);
  renderLoans(loans);
}

function renderLoans(loans) {
  const tbody = document.getElementById('loans-body');
  if (!loans.length) {
    tbody.innerHTML = `
      <tr><td colspan="8">
        <div class="empty-state">
          <div class="empty-icon">🔄</div>
          <p>No loan records found.</p>
        </div>
      </td></tr>`;
    return;
  }
  tbody.innerHTML = loans.map(l => `
    <tr>
      <td>#${l.id}</td>
      <td>${escHtml(l.book_title)}</td>
      <td>${escHtml(l.member_name)}</td>
      <td>${fmtDate(l.issued_at)}</td>
      <td>${fmtDate(l.due_date)}</td>
      <td>${l.returned_at ? fmtDate(l.returned_at) : '<span style="color:var(--text-3)">—</span>'}</td>
      <td>${statusBadge(l.status)}</td>
      <td>
        <div class="actions-cell">
          ${l.status !== 'returned' ? `<button class="btn btn-icon btn-return" onclick="returnLoan(${l.id})" title="Return">↩️ Return</button>` : ''}
          ${l.status === 'returned' ? `<button class="btn btn-icon btn-delete" onclick="deleteLoan(${l.id})" title="Delete record">🗑️ Delete</button>` : ''}
        </div>
      </td>
    </tr>
  `).join('');
}

// Issue Book button
document.getElementById('btn-issue-loan').addEventListener('click', async () => {
  // Populate selects
  const [books, members] = await Promise.all([
    apiFetch('/api/books').catch(() => []),
    apiFetch('/api/members').catch(() => []),
  ]);

  const bookSel = document.getElementById('loan-book-id');
  bookSel.innerHTML = '<option value="">Select a book…</option>' +
    books.filter(b => b.avail_qty > 0).map(b =>
      `<option value="${b.id}">${escHtml(b.title)} (${b.avail_qty} available)</option>`
    ).join('');

  const memberSel = document.getElementById('loan-member-id');
  memberSel.innerHTML = '<option value="">Select a member…</option>' +
    members.map(m =>
      `<option value="${m.id}">${escHtml(m.name)} – ${escHtml(m.email)}</option>`
    ).join('');

  // Default due date = 14 days from today
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + 14);
  document.getElementById('loan-due-date').value = dueDate.toISOString().split('T')[0];

  document.getElementById('form-loan').reset();
  bookSel.value = '';
  memberSel.value = '';
  document.getElementById('loan-due-date').value = dueDate.toISOString().split('T')[0];

  openModal('modal-loan');
});

document.getElementById('form-loan').addEventListener('submit', async e => {
  e.preventDefault();
  const body = {
    book_id:   document.getElementById('loan-book-id').value,
    member_id: document.getElementById('loan-member-id').value,
    due_date:  document.getElementById('loan-due-date').value,
  };
  try {
    await apiFetch('/api/loans', { method: 'POST', body: JSON.stringify(body) });
    showToast('Book issued successfully!', 'success');
    closeModal('modal-loan');
    loadLoans();
  } catch (_) {}
});

async function returnLoan(id) {
  try {
    await apiFetch(`/api/loans/${id}/return`, { method: 'PUT' });
    showToast('Book returned successfully!', 'success');
    loadLoans();
  } catch (_) {}
}

function deleteLoan(id) {
  confirmDelete('Delete this loan record permanently?', async () => {
    try {
      await apiFetch(`/api/loans/${id}`, { method: 'DELETE' });
      showToast('Loan record deleted.', 'success');
      loadLoans();
    } catch (_) {}
  });
}

/* ════════════════════════════════════════════════════════════════
   UTILITIES
═══════════════════════════════════════════════════════════════ */
function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' });
}

function statusBadge(status) {
  const map = {
    active:   ['badge-active',   '🔵 Active'],
    returned: ['badge-returned', '✅ Returned'],
    overdue:  ['badge-overdue',  '⚠️ Overdue'],
  };
  const [cls, label] = map[status] || ['', status];
  return `<span class="badge ${cls}">${label}</span>`;
}

function availClass(avail, total) {
  if (avail === 0) return 'avail-none';
  if (avail / total <= 0.3) return 'avail-low';
  return 'avail-high';
}

/* ════════════════════════════════════════════════════════════════
   INIT
═══════════════════════════════════════════════════════════════ */
navigate('dashboard');
