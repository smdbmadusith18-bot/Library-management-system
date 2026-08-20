# 📚 LibraryOS – Library Management System

**PUSL2021 Referral C1 | Individual Coursework**

A fully-featured Library Management System with complete CRUD operations, built with Node.js, Express, SQLite, and a premium dark-mode web interface.

---

## 🛠 Technology Stack

| Layer | Technology |
|---|---|
| Backend | Node.js + Express |
| Database | SQLite (via better-sqlite3) |
| Frontend | HTML5, CSS3, Vanilla JavaScript |

---

## 🚀 Setup & Run

### Prerequisites
- [Node.js](https://nodejs.org/) v18+ installed

### 1. Install Dependencies
```bash
cd library-management
npm install
```

### 2. Start the Server
```bash
npm start
```

### 3. Open in Browser
Navigate to: **http://localhost:3000**

---

## ✨ Features

### Dashboard
- Summary statistics: total books, members, active loans, overdue loans
- Recent loan activity table

### Books Management (CRUD)
- ➕ **Create** – Add books with title, author, ISBN, genre, quantity
- 👁 **Read** – View all books with availability indicator
- ✏️ **Update** – Edit any book's details
- 🗑️ **Delete** – Remove books (blocked if active loans exist)
- 🔍 **Search** – Real-time search across title, author, ISBN, genre

### Members Management (CRUD)
- ➕ **Create** – Register new members (name, email, phone, address)
- 👁 **Read** – View all registered members
- ✏️ **Update** – Update member details
- 🗑️ **Delete** – Remove members (blocked if active loans exist)
- 🔍 **Search** – Search by name, email, phone

### Loans / Borrowing
- 📤 **Issue** – Loan a book to a member with a due date
- 📥 **Return** – Mark a book as returned (auto-updates stock)
- ⚠️ **Overdue detection** – Automatically marks overdue loans
- 🔍 **Filter** – Filter by All / Active / Overdue / Returned
- 🗑️ **Delete** – Remove returned loan records

---

## 🗄 Database Schema

### `books`
| Column | Type | Description |
|---|---|---|
| id | INTEGER PK | Auto-generated ID |
| title | TEXT | Book title |
| author | TEXT | Author name |
| isbn | TEXT | ISBN (unique) |
| genre | TEXT | Genre |
| total_qty | INTEGER | Total copies |
| avail_qty | INTEGER | Currently available |
| created_at | TEXT | Timestamp |

### `members`
| Column | Type | Description |
|---|---|---|
| id | INTEGER PK | Auto-generated ID |
| name | TEXT | Full name |
| email | TEXT | Email (unique) |
| phone | TEXT | Phone number |
| address | TEXT | Physical address |
| joined_at | TEXT | Registration date |

### `loans`
| Column | Type | Description |
|---|---|---|
| id | INTEGER PK | Auto-generated ID |
| book_id | INTEGER FK | References books |
| member_id | INTEGER FK | References members |
| issued_at | TEXT | Date issued |
| due_date | TEXT | Return deadline |
| returned_at | TEXT | Actual return date |
| status | TEXT | active / returned / overdue |

---

## 📡 REST API Endpoints

### Books
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/books` | List all books (supports `?q=search`) |
| GET | `/api/books/:id` | Get single book |
| POST | `/api/books` | Create a new book |
| PUT | `/api/books/:id` | Update a book |
| DELETE | `/api/books/:id` | Delete a book |

### Members
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/members` | List all members (supports `?q=search`) |
| GET | `/api/members/:id` | Get single member |
| POST | `/api/members` | Register a new member |
| PUT | `/api/members/:id` | Update member details |
| DELETE | `/api/members/:id` | Remove a member |

### Loans
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/loans` | List loans (supports `?status=active/returned/overdue`) |
| POST | `/api/loans` | Issue a book to a member |
| PUT | `/api/loans/:id/return` | Return a book |
| DELETE | `/api/loans/:id` | Delete returned loan record |

### Dashboard
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/dashboard` | Summary statistics + recent loans |

---

## 📁 Project Structure

```
library-management/
├── package.json        # Dependencies & scripts
├── server.js           # Express REST API
├── database.js         # SQLite setup & seed data
├── library.db          # SQLite database file (auto-created)
├── public/
│   ├── index.html      # Single Page Application shell
│   ├── style.css       # Premium dark-mode UI styles
│   └── app.js          # Frontend CRUD logic
└── README.md           # This file
```

---

## 👤 Author

**Bimsara** | PUSL2021 Referral C1  
University of Plymouth | Academic Year 2025–2026
