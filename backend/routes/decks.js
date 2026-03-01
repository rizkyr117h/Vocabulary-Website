const express = require('express');
const db = require('../db');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

// ── GET ALL ───────────────────────────────────────────────
router.get('/', (req, res) => {
  const now = Date.now();
  const decks = db.prepare('SELECT * FROM decks WHERE user_id = ? ORDER BY created_at ASC').all(req.user.id);

  const result = decks.map(d => {
    const total = db.prepare('SELECT COUNT(*) as c FROM vocab WHERE deck_id = ? AND user_id = ?').get(d.id, req.user.id).c;
    const due   = db.prepare(`SELECT COUNT(*) as c FROM vocab WHERE deck_id = ? AND user_id = ? AND next_review <= ${now}`).get(d.id, req.user.id).c;
    return { ...d, total, due };
  });

  res.json(result);
});

// ── CREATE ────────────────────────────────────────────────
router.post('/', (req, res) => {
  const { name, color } = req.body;
  if (!name) return res.status(400).json({ error: 'Nama deck wajib diisi' });

  const exists = db.prepare('SELECT id FROM decks WHERE user_id = ? AND name = ?').get(req.user.id, name.trim());
  if (exists) return res.status(409).json({ error: 'Deck sudah ada' });

  const result = db.prepare('INSERT INTO decks (user_id, name, color) VALUES (?, ?, ?)').run(req.user.id, name.trim(), color || '#7c6ef8');
  const deck = db.prepare('SELECT * FROM decks WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ ...deck, total: 0, due: 0 });
});

// ── UPDATE ────────────────────────────────────────────────
router.put('/:id', (req, res) => {
  const { name, color } = req.body;
  const existing = db.prepare('SELECT * FROM decks WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Deck not found' });

  db.prepare('UPDATE decks SET name=?, color=? WHERE id = ? AND user_id = ?').run(
    name  || existing.name,
    color || existing.color,
    req.params.id, req.user.id
  );
  res.json({ ...existing, name: name || existing.name, color: color || existing.color });
});

// ── DELETE ────────────────────────────────────────────────
router.delete('/:id', (req, res) => {
  const result = db.prepare('DELETE FROM decks WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  if (!result.changes) return res.status(404).json({ error: 'Deck not found' });
  res.json({ success: true });
});

module.exports = router;
