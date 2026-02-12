// routes/notifications.routes.js
const express = require("express");
const router = express.Router();
const db = require("../scripts/db.js");
const { isAuthenticated, isAdmin, isJuri } = require("../middleware/auth");

// get notifications for current user (filter by role/broadcast)
router.get('/notifications', isAuthenticated, (req, res) => {
  const userId = req.session.userId;
  const role = req.session.role;
  const sql = `
    SELECT id, user_id, target_role, title, body, type, is_read, expires_at, created_at
    FROM notifications
    WHERE (user_id IS NULL OR user_id = ?)
      AND (target_role IS NULL OR target_role = ?)
      AND (expires_at IS NULL OR expires_at > NOW())
    ORDER BY created_at DESC
    LIMIT 50
  `;
  db.query(sql, [userId, role], (err, rows) => {
    if (err) {
      console.error('GET /notifications error:', err);
      return res.status(500).json({ error: 'Gagal ambil notifikasi', detail: err.message });
    }
    res.json(rows.map(r => ({
      id: r.id,
      title: r.title,
      body: r.body,
      type: r.type,
      is_read: !!r.is_read,
      created_at: r.created_at
    })));
  });
});

// unread count
router.get('/notifications/unread-count', isAuthenticated, (req, res) => {
  const userId = req.session.userId;
  const role = req.session.role;
  const sql = `
    SELECT COUNT(*) AS cnt FROM notifications
    WHERE (user_id IS NULL OR user_id = ?)
      AND (target_role IS NULL OR target_role = ?)
      AND (is_read = 0)
      AND (expires_at IS NULL OR expires_at > NOW())
  `;
  db.query(sql, [userId, role], (err, rows) => {
    if (err) return res.json({ count: 0 });
    res.json({ count: rows[0].cnt || 0 });
  });
});

// mark as read (single)
router.post('/notifications/mark-read/:id', isAuthenticated, (req, res) => {
  const id = req.params.id;
  db.query('UPDATE notifications SET is_read = 1 WHERE id = ?', [id], (err) => {
    if (err) return res.status(500).json({ error: 'Gagal update' });
    res.json({ ok: true });
  });
});

// routes/notifications.routes.js (ubah bagian create)
router.post('/notifications/create', isAuthenticated, (req, res) => {
  if (req.session.role !== 'admin') {
    return res.status(403).json({ error: 'Akses ditolak. Hanya admin.' });
  }
  const { user_id = null, target_role = null, title, body, type = 'info', expires_at = null } = req.body;
  if (!title) return res.status(400).json({ error: 'Title required' });

  db.query('INSERT INTO notifications (user_id, target_role, title, body, type, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, NOW())',
    [user_id, target_role, title, body, type, expires_at || null],
    (err) => {
      if (err) {
        console.error('POST /notifications/create error:', err);
        return res.status(500).json({ error: 'Gagal buat notifikasi', detail: err.message });
      }
      res.json({ ok: true });
    });
});


module.exports = router;
