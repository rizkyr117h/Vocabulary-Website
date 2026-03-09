const express = require('express');
const db = require('../db');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

// ── GET ALL ───────────────────────────────────────────────
router.get('/', (req, res) => {
  const { deck_id, lang_from, status, q } = req.query;
  const now = Date.now();

  let sql = `SELECT v.*, d.name as deck_name, d.color as deck_color
             FROM vocab v
             LEFT JOIN decks d ON v.deck_id = d.id
             WHERE v.user_id = ?`;
  const params = [req.user.id];

  if (deck_id)   { sql += ' AND v.deck_id = ?';   params.push(deck_id); }
  if (lang_from) { sql += ' AND v.lang_from = ?';  params.push(lang_from); }
  if (q)         { sql += ' AND (v.word LIKE ? OR v.translation LIKE ?)'; params.push(`%${q}%`, `%${q}%`); }
  if (status === 'due')      sql += ` AND v.next_review <= ${now}`;
  if (status === 'mastered') sql += ' AND v.interval_days >= 14';
  if (status === 'new')      sql += ' AND v.repetitions = 0';

  sql += ' ORDER BY v.created_at DESC';

  const rows = db.prepare(sql).all(...params);
  rows.forEach(r => { try { r.tags = JSON.parse(r.tags || '[]'); } catch { r.tags = []; } });
  res.json(rows);
});

// ── GET STATS ─────────────────────────────────────────────
router.get('/stats', (req, res) => {
  const now = Date.now();
  const uid = req.user.id;
  const total    = db.prepare('SELECT COUNT(*) as c FROM vocab WHERE user_id = ?').get(uid).c;
  const due      = db.prepare(`SELECT COUNT(*) as c FROM vocab WHERE user_id = ? AND next_review <= ${now}`).get(uid).c;
  const mastered = db.prepare('SELECT COUNT(*) as c FROM vocab WHERE user_id = ? AND interval_days >= 14').get(uid).c;
  const studied  = db.prepare('SELECT COUNT(*) as c FROM vocab WHERE user_id = ? AND repetitions > 0').get(uid).c;
  const totalRev = db.prepare('SELECT COALESCE(SUM(reviews),0) as c FROM activity_log WHERE user_id = ?').get(uid).c;

  // Activity last 30 days
  const activity = db.prepare(`
    SELECT log_date, reviews FROM activity_log
    WHERE user_id = ? ORDER BY log_date DESC LIMIT 30
  `).all(uid);

  // Lang breakdown
  const langs = db.prepare(`
    SELECT lang_from, COUNT(*) as count FROM vocab WHERE user_id = ? GROUP BY lang_from ORDER BY count DESC
  `).all(uid);

  res.json({ total, due, mastered, studied, totalReviews: totalRev, activity, langs });
});

// ── CREATE ────────────────────────────────────────────────
router.post('/', (req, res) => {
  try {
    const { word, translation, lang_from, lang_to, deck_id, example, tags } = req.body;
    if (!word || !translation) return res.status(400).json({ error: 'Word dan translation wajib diisi' });

    const stmt = db.prepare(`
      INSERT INTO vocab (user_id, deck_id, word, translation, lang_from, lang_to, example, tags)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      req.user.id,
      deck_id || null,
      word.trim(),
      translation.trim(),
      lang_from || 'en-US',
      lang_to   || 'id-ID',
      example   || null,
      JSON.stringify(Array.isArray(tags) ? tags : [])
    );

    const created = db.prepare('SELECT v.*, d.name as deck_name, d.color as deck_color FROM vocab v LEFT JOIN decks d ON v.deck_id = d.id WHERE v.id = ?').get(result.lastInsertRowid);
    try { created.tags = JSON.parse(created.tags || '[]'); } catch { created.tags = []; }
    res.status(201).json(created);
  } catch(err) {
    console.error('POST /vocab error:', err);
    res.status(500).json({ error: err.message || 'Gagal menyimpan vocabulary' });
  }
});

// ── UPDATE ────────────────────────────────────────────────
router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM vocab WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Vocab not found' });

  const { word, translation, lang_from, lang_to, deck_id, example, tags } = req.body;
  db.prepare(`
    UPDATE vocab SET word=?, translation=?, lang_from=?, lang_to=?, deck_id=?, example=?, tags=?
    WHERE id = ? AND user_id = ?
  `).run(
    word        || existing.word,
    translation || existing.translation,
    lang_from   || existing.lang_from,
    lang_to     || existing.lang_to,
    deck_id !== undefined ? (deck_id || null) : existing.deck_id,
    example !== undefined ? example : existing.example,
    JSON.stringify(Array.isArray(tags) ? tags : JSON.parse(existing.tags || '[]')),
    req.params.id,
    req.user.id
  );

  const updated = db.prepare('SELECT v.*, d.name as deck_name, d.color as deck_color FROM vocab v LEFT JOIN decks d ON v.deck_id = d.id WHERE v.id = ?').get(req.params.id);
  try { updated.tags = JSON.parse(updated.tags || '[]'); } catch { updated.tags = []; }
  res.json(updated);
});

// ── SRS REVIEW ────────────────────────────────────────────
router.post('/:id/review', (req, res) => {
  const { level } = req.body; // 0=again,1=hard,2=good,3=easy
  if (level === undefined) return res.status(400).json({ error: 'level required (0-3)' });

  const v = db.prepare('SELECT * FROM vocab WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!v) return res.status(404).json({ error: 'Vocab not found' });

  const intervals = [1, 3, 7, 14];
  const days = intervals[Math.min(Math.max(parseInt(level), 0), 3)];
  const nextReview = Date.now() + days * 86400000;

  db.prepare(`
    UPDATE vocab SET next_review=?, interval_days=?, repetitions=repetitions+1, ease_factor=?
    WHERE id = ? AND user_id = ?
  `).run(nextReview, days, v.ease_factor, req.params.id, req.user.id);

  // Log activity
  const today = new Date().toISOString().slice(0, 10);
  db.prepare(`
    INSERT INTO activity_log (user_id, log_date, reviews) VALUES (?, ?, 1)
    ON CONFLICT(user_id, log_date) DO UPDATE SET reviews = reviews + 1
  `).run(req.user.id, today);

  res.json({ success: true, next_review: nextReview, interval_days: days });
});

// ── DELETE ────────────────────────────────────────────────
router.delete('/:id', (req, res) => {
  const result = db.prepare('DELETE FROM vocab WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  if (!result.changes) return res.status(404).json({ error: 'Vocab not found' });
  res.json({ success: true });
});

module.exports = router;
