// routes/content.routes.js
const express = require("express");
const router = express.Router();
const path = require("path");
const fs = require("fs");

const db = require("../scripts/db.js");
const upload = require("../middleware/upload");
const { escapeHtml, renderLayout } = require("../helpers/render.helper");
const { isAdmin } = require("../middleware/auth");
const { isAuthenticated } = require('../middleware/auth'); // untuk endpoint yang butuh session
const { checkAndFireAll } = require('../helpers/schedule.events'); 

// GET /admin/content
router.get('/admin/content', isAdmin, (req, res) => {
  db.query('SELECT * FROM dashboard_content ORDER BY created_at DESC', (err, rows) => {
    if (err) return res.send(renderLayout('Kelola Konten Dashboard', `<div class="page"><div class="error-box">Error: ${escapeHtml(err.message)}</div></div>`));

    const rowsHtml = rows.map(r => `
      <tr>
        <td>${r.id}</td>
        <td>${escapeHtml(r.title)}</td>
        <td>${escapeHtml(new Date(r.created_at).toLocaleString())}</td>
        <td>
          ${r.image ? `<img src="/uploads/${encodeURIComponent(r.image)}" width="80" alt="thumb">` : '-'}
        </td>
        <td>
          <form method="POST" action="/admin/content/delete/${r.id}" onsubmit="return confirm('Hapus konten ini?')">
            <button type="submit">Hapus</button>
          </form>
        </td>
      </tr>
    `).join('');

    const body = `
      <div class="page">
        <h2 class="heading">Kelola Konten Dashboard</h2>

        <section class="form-section">
          <h3 class="section-title">Tambah Konten Baru</h3>
          <form method="POST" action="/admin/content/create" enctype="multipart/form-data">
            <div style="margin-bottom:8px">
              <label>Judul</label><br>
              <input name="title" required style="width:100%; padding:8px" />
            </div>
            <div style="margin-bottom:8px">
              <label>Deskripsi</label><br>
              <textarea name="description" rows="4" style="width:100%; padding:8px"></textarea>
            </div>
            <div style="margin-bottom:8px">
              <label>Gambar (opsional)</label><br>
              <input type="file" name="image" accept="image/*" />
            </div>
            <div>
              <button type="submit">Simpan Konten</button>
            </div>
          </form>
        </section>

        <section style="margin-top:18px">
          <h3 class="section-title">Daftar Konten</h3>
          <div class="table-responsive">
            <table border="1" cellpadding="8" style="width:100%; border-collapse:collapse;">
              <thead><tr><th>ID</th><th>Judul</th><th>Waktu</th><th>Gambar</th><th>Aksi</th></tr></thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        </section>

        <br><a class="btn-link" href="/dashboard.html">Kembali ke Dashboard</a>
      </div>
    `;

    res.send(renderLayout('Kelola Konten Dashboard', body));
  });
});

router.post('/admin/content/create', isAdmin, upload.single('image'), (req, res) => {
  const title = (req.body.title || '').trim();
  const description = req.body.description || null;
  let filename = null;
  if (req.file && req.file.filename) filename = req.file.filename;

  if (!title) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Judul harus diisi.</div></div>`));

  db.query('INSERT INTO dashboard_content (title, description, image) VALUES (?, ?, ?)', [title, description, filename], (err, result) => {
    if (err) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Gagal simpan: ${escapeHtml(err.message)}</div></div>`));
    res.redirect('/admin/content');
  });
});

router.post('/admin/content/delete/:id', isAdmin, (req, res) => {
  const id = req.params.id;
  db.query('SELECT image FROM dashboard_content WHERE id = ?', [id], (err, rows) => {
    if (err) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Error: ${escapeHtml(err.message)}</div></div>`));
    if (!rows || rows.length === 0) return res.redirect('/admin/content');

    const image = rows[0].image;
    db.query('DELETE FROM dashboard_content WHERE id = ?', [id], (err2) => {
      if (err2) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Gagal hapus: ${escapeHtml(err2.message)}</div></div>`));
      if (image) {
        const fp = path.join(process.cwd(), 'uploads', image);
        if (fs.existsSync(fp)) {
          fs.unlink(fp, (e) => { if (e) console.error('Gagal hapus file:', e); });
        }
      }
      res.redirect('/admin/content');
    });
  });
});

// API publik -> /api/contents
router.get('/api/contents', (req, res) => {
  db.query('SELECT id, title, description, image, created_at FROM dashboard_content ORDER BY created_at DESC', (err, rows) => {
    if (err) return res.status(500).json({ error: 'Gagal ambil data' });
    const result = rows.map(r => ({
      id: r.id,
      title: r.title,
      description: r.description,
      imageUrl: r.image ? `/uploads/${encodeURIComponent(r.image)}` : null,
      created_at: r.created_at
    }));
    res.json(result);
  });
});

// VIEW SINGLE CONTENT
router.get('/content/:id', (req, res) => {
  const id = req.params.id;
  db.query('SELECT id, title, description, image, created_at FROM dashboard_content WHERE id = ? LIMIT 1', [id], (err, rows) => {
    if (err) {
      return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Gagal ambil data: ${escapeHtml(err.message || '')}</div></div>`));
    }
    if (!rows || rows.length === 0) {
      return res.send(renderLayout('Konten Tidak Ditemukan', `<div class="page"><div class="error-box">Konten tidak ditemukan.</div></div>`));
    }

    const item = rows[0];

    let imageUrl = null;
    if (item.image) {
      if (/^https?:\/\//i.test(item.image)) {
        imageUrl = item.image;
      } else {
        imageUrl = `/uploads/${encodeURIComponent(item.image)}`;
      }
    }

    const body = `
      <div class="page" style="max-width:900px;margin:20px auto;padding:18px;">
        <a class="btn-link" href="/dashboard.html" style="display:inline-block;margin-bottom:12px">&larr; Kembali ke Dashboard</a>
        <article style="background:#fff;border-radius:12px;padding:18px;border:1px solid var(--border);">
          ${imageUrl ? `<div style="margin-bottom:14px"><img src="${imageUrl}" alt="${escapeHtml(item.title)}" style="width:100%; height:auto; max-height:520px; object-fit:cover; border-radius:8px;"></div>` : ''}
          <h1 style="margin:0 0 6px">${escapeHtml(item.title)}</h1>
          <div style="color:var(--muted); font-size:0.92rem; margin-bottom:12px">${escapeHtml(new Date(item.created_at).toLocaleString())}</div>
          <div style="line-height:1.6; color:var(--text)">${escapeHtml(item.description || '')}</div>
        </article>
      </div>
    `;

    res.send(renderLayout(item.title || 'Konten', body));
  });
});

// 1) POST /api/schedules/check-and-fire
// dipanggil client (idempotent) untuk memicu pengecekan jadwal & pembuatan notifikasi
router.post('/api/schedules/check-and-fire', isAuthenticated, (req, res) => {
  const hours = Number(req.body.deadlineWarningHours || process.env.DEADLINE_WARNING_HOURS || 24);
  checkAndFireAll({ deadlineWarningHours: hours }, (err, result) => {
    if (err) return res.status(500).json({ error: 'Gagal proses jadwal', detail: err.message });
    res.json({ ok: true, result });
  });
});

// 2) GET /api/announcements
// Mengembalikan pengumuman (type announcement/schedule/deadline) yang masih berlaku.
// Jika user login, return pengumuman yang ditujukan untuk role usernya OR global.
// Jika guest, hanya pengumuman global (target_role IS NULL).
router.get('/api/announcements', (req, res) => {
  const roles = ['announcement','schedule','deadline']; // types to show as announcements
  // build where clause based on auth
  if (req.session && req.session.userId && req.session.role) {
    const role = req.session.role;
    const sql = `
      SELECT id, title, body, type, target_role, user_id, created_at
      FROM notifications
      WHERE type IN (?)
        AND (expires_at IS NULL OR expires_at > NOW())
        AND (
          target_role IS NULL
          OR target_role = ?
          OR user_id = ?
        )
      ORDER BY created_at DESC
      LIMIT 50
    `;
    db.query(sql, [roles, role, req.session.userId], (err, rows) => {
      if (err) return res.status(500).json({ error: 'Gagal ambil pengumuman', detail: err.message });
      res.json(rows || []);
    });
  } else {
    // guest — only global announcements (target_role IS NULL and user_id IS NULL)
    const sql = `
      SELECT id, title, body, type, target_role, user_id, created_at
      FROM notifications
      WHERE type IN (?)
        AND (expires_at IS NULL OR expires_at > NOW())
        AND target_role IS NULL
        AND (user_id IS NULL)
      ORDER BY created_at DESC
      LIMIT 50
    `;
    db.query(sql, [roles], (err, rows) => {
      if (err) return res.status(500).json({ error: 'Gagal ambil pengumuman', detail: err.message });
      res.json(rows || []);
    });
  }
});

// 3) GET /notifications
// Ambil notifikasi untuk user (atau publik untuk guest). Include is_read flag.
router.get('/notifications', (req, res) => {
  if (req.session && req.session.userId && req.session.role) {
    const role = req.session.role;
    const uid = req.session.userId;
    const sql = `
      SELECT id, title, body, type, target_role, user_id, is_read, expires_at, created_at
      FROM notifications
      WHERE (expires_at IS NULL OR expires_at > NOW())
        AND (
          user_id = ?
          OR target_role = ?
          OR (user_id IS NULL AND target_role IS NULL)
        )
      ORDER BY created_at DESC
      LIMIT 100
    `;
    db.query(sql, [uid, role], (err, rows) => {
      if (err) return res.status(500).json({ error: 'Gagal ambil notifikasi', detail: err.message });
      res.json(rows || []);
    });
  } else {
    // guest => hanya public notifications (user_id NULL & target_role NULL)
    const sql = `
      SELECT id, title, body, type, target_role, user_id, is_read, expires_at, created_at
      FROM notifications
      WHERE (expires_at IS NULL OR expires_at > NOW())
        AND user_id IS NULL
        AND target_role IS NULL
      ORDER BY created_at DESC
      LIMIT 20
    `;
    db.query(sql, (err, rows) => {
      if (err) return res.status(500).json({ error: 'Gagal ambil notifikasi', detail: err.message });
      res.json(rows || []);
    });
  }
});

// 4) GET /notifications/count
// Hit untuk badge unread count (untuk user: unread where applicable, for guest: count 0)
router.get('/notifications/count', (req, res) => {
  if (req.session && req.session.userId && req.session.role) {
    const role = req.session.role;
    const uid = req.session.userId;
    const sql = `
      SELECT COUNT(*) AS cnt
      FROM notifications
      WHERE (expires_at IS NULL OR expires_at > NOW())
        AND is_read = 0
        AND (
          user_id = ?
          OR target_role = ?
          OR (user_id IS NULL AND target_role IS NULL)
        )
    `;
    db.query(sql, [uid, role], (err, rows) => {
      if (err) return res.status(500).json({ error: 'Gagal ambil count', detail: err.message });
      const cnt = (rows && rows[0]) ? rows[0].cnt : 0;
      res.json({ count: cnt || 0 });
    });
  } else {
    res.json({ count: 0 });
  }
});

// 5) POST /notifications/mark-read/:id
// Tandai notifikasi sebagai dibaca (cek hak akses: user_id, target_role atau admin)
router.post('/notifications/mark-read/:id', (req, res) => {
  const nid = req.params.id;
  if (!nid) return res.status(400).json({ error: 'ID notifikasi harus ada' });

  db.query('SELECT * FROM notifications WHERE id = ? LIMIT 1', [nid], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Gagal ambil notifikasi', detail: err.message });
    if (!rows || rows.length === 0) return res.status(404).json({ error: 'Notifikasi tidak ditemukan' });

    const n = rows[0];

    // authorization: if notification is for a specific user -> only that user or admin can mark read
    if (n.user_id) {
      if (!(req.session && (req.session.userId === n.user_id || req.session.role === 'admin'))) {
        return res.status(403).json({ error: 'Anda tidak berhak menandai notifikasi ini' });
      }
    } else if (n.target_role) {
      // if targeted to a role: only user with same role or admin can mark read
      if (!(req.session && (req.session.role === n.target_role || req.session.role === 'admin'))) {
        return res.status(403).json({ error: 'Anda tidak berhak menandai notifikasi ini' });
      }
    } else {
      // global notification: any logged-in user or guest? we allow logged-in users to mark (guest cannot)
      if (!(req.session && req.session.userId)) {
        return res.status(403).json({ error: 'Harus login untuk menandai notifikasi' });
      }
    }

    // mark read
    db.query('UPDATE notifications SET is_read = 1 WHERE id = ?', [nid], (err2) => {
      if (err2) return res.status(500).json({ error: 'Gagal update notifikasi', detail: err2.message });
      res.json({ ok: true });
    });
  });
});

module.exports = router;
