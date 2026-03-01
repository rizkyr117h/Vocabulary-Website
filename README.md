# 🎓 Lexicon — Vocabulary Learning App

Aplikasi belajar vocabulary dengan Spaced Repetition System (SRS), built dengan:
- **Frontend**: HTML/CSS/JS (Vanilla)
- **Backend**: Node.js + Express
- **Database**: SQLite (better-sqlite3)
- **Auth**: JWT (jsonwebtoken + bcryptjs)
- **Container**: Docker + Docker Compose

---

## 🚀 Cara Menjalankan

### Prasyarat
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) terinstall

### 1. Jalankan dengan Docker Compose

```bash
# Clone atau ekstrak project ini
cd lexicon

# Build dan jalankan
docker compose up --build

# Atau jalankan di background (detached)
docker compose up --build -d
```

### 2. Buka di Browser

```
http://localhost:3000
```

### 3. Daftar Akun
- Klik tab **Daftar**
- Isi username, email, dan password
- Mulai tambahkan vocabulary!

---

## 🛑 Menghentikan App

```bash
docker compose down
```

Data SQLite tersimpan di Docker volume `lexicon_data` — **tidak akan hilang** meskipun container dihentikan.

---

## 🗄️ Database

Database SQLite tersimpan di:
```
/app/data/lexicon.db  (di dalam container)
```

Di-mount ke Docker volume `lexicon_data` untuk persistensi data.

### Tabel Database

| Tabel | Fungsi |
|-------|--------|
| `users` | Data akun pengguna |
| `decks` | Kategori/deck vocabulary |
| `vocab` | Vocabulary + data SRS |
| `activity_log` | Log review harian untuk statistik |

---

## 🔑 Environment Variables

Edit di `docker-compose.yml`:

| Variable | Default | Keterangan |
|----------|---------|------------|
| `PORT` | `3000` | Port server |
| `JWT_SECRET` | `lexicon_super_secret_...` | **Ganti ini sebelum deploy!** |
| `DB_PATH` | `/app/data/lexicon.db` | Path database |
| `NODE_ENV` | `production` | Environment |

---

## 📡 API Endpoints

### Auth
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| POST | `/api/auth/register` | Daftar akun baru |
| POST | `/api/auth/login` | Login |
| GET  | `/api/auth/me` | Info user saat ini |

### Vocabulary
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | `/api/vocab` | Ambil semua vocab (support filter) |
| GET | `/api/vocab/stats` | Statistik vocab + activity |
| POST | `/api/vocab` | Tambah vocab baru |
| PUT | `/api/vocab/:id` | Update vocab |
| POST | `/api/vocab/:id/review` | SRS review (level 0-3) |
| DELETE | `/api/vocab/:id` | Hapus vocab |

### Decks
| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | `/api/decks` | Semua deck |
| POST | `/api/decks` | Buat deck baru |
| PUT | `/api/decks/:id` | Update deck |
| DELETE | `/api/decks/:id` | Hapus deck |

---

## 📁 Struktur Project

```
lexicon/
├── Dockerfile
├── docker-compose.yml
├── .dockerignore
├── README.md
├── backend/
│   ├── server.js          # Entry point Express
│   ├── db.js              # SQLite setup & schema
│   ├── package.json
│   ├── .env               # Environment (jangan di-commit!)
│   ├── middleware/
│   │   └── auth.js        # JWT middleware
│   └── routes/
│       ├── auth.js        # Register, login, me
│       ├── vocab.js       # Vocab CRUD + SRS
│       └── decks.js       # Deck CRUD
└── frontend/
    └── index.html         # Single-page app
```

---

## ⚙️ Development (tanpa Docker)

```bash
cd backend
npm install
node server.js
# Buka http://localhost:3000
```

---

## 🔒 Tips Keamanan

Sebelum deploy ke production:
1. Ganti `JWT_SECRET` dengan string random yang panjang
2. Tambahkan HTTPS/reverse proxy (nginx)
3. Backup volume `lexicon_data` secara berkala
