// routes/user.routes.js
const express = require("express");
const router = express.Router();
const path = require("path");
const fs = require("fs");

const db = require("../scripts/db.js");
const upload = require("../middleware/upload");
const { escapeHtml, renderLayout } = require("../helpers/render.helper");
const { isAuthenticated } = require("../middleware/auth");
const { generatePendaftaranPDF } = require("../helpers/pdf.helper");

// NOTE: POST /edit/:id (save) was originally in part2 — for konsistensi, letakkan di pendaftaran.routes.js.
// Namun jika Anda ingin, Anda bisa pindahkan atau buat require dari sini.
// Untuk saat ini routes.user menangani account, delete user data (user delete), dan print PDF.

// ACCOUNT page (GET)
// routes/user.routes.js (replace existing GET /account with this, and add POST /account/update-profile)
// membutuhkan: db, renderLayout, escapeHtml, isAuthenticated
router.get('/account', isAuthenticated, (req, res) => {
  const uid = req.session.userId;

  // ambil basic user
  db.query('SELECT id, username, role FROM users WHERE id = ? LIMIT 1', [uid], (err, urows) => {
    if (err) {
      return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Gagal ambil data user: ${escapeHtml(err.message)}</div></div>`));
    }
    if (!urows || urows.length === 0) {
      return res.send(renderLayout('Error', `<div class="page"><div class="error-box">User tidak ditemukan.</div></div>`));
    }

    const user = urows[0];

    // helper render form sections per role
    function renderRegistrantForm(detail = {}) {
      return `
        <section style="margin-top:12px;background:#fff;padding:16px;border-radius:8px;border:1px solid var(--border);">
          <h3 style="margin:0 0 8px">Profil Pendaftar</h3>
          <form method="POST" action="/account/update-profile">
            <input type="hidden" name="role" value="user" />
            <div style="margin-bottom:8px">
              <label>Nama Lengkap</label><br>
              <input name="full_name" value="${escapeHtml(detail.full_name||'')}" style="width:100%;padding:8px" />
            </div>
            <div style="margin-bottom:8px">
              <label>Instansi / Organisasi</label><br>
              <input name="institution" value="${escapeHtml(detail.institution||'')}" style="width:100%;padding:8px" />
            </div>
            <div style="margin-bottom:8px">
              <label>No. HP / Kontak</label><br>
              <input name="phone" value="${escapeHtml(detail.phone||'')}" style="width:100%;padding:8px" />
            </div>
            <div style="margin-bottom:8px">
              <label>Alamat</label><br>
              <textarea name="address" style="width:100%;padding:8px" rows="3">${escapeHtml(detail.address||'')}</textarea>
            </div>
            <div>
              <button type="submit">Simpan Profil</button>
            </div>
          </form>
        </section>
      `;
    }

    function renderJuryForm(detail = {}) {
      return `
        <section style="margin-top:12px;background:#fff;padding:16px;border-radius:8px;border:1px solid var(--border);">
          <h3 style="margin:0 0 8px">Profil Juri</h3>
          <form method="POST" action="/account/update-profile">
            <input type="hidden" name="role" value="juri" />
            <div style="margin-bottom:8px">
              <label>Nama Lengkap</label><br>
              <input name="fullname" value="${escapeHtml(detail.fullname||'')}" style="width:100%;padding:8px" />
            </div>
            <div style="margin-bottom:8px">
              <label>Organisasi / Institusi</label><br>
              <input name="organization" value="${escapeHtml(detail.organization||'')}" style="width:100%;padding:8px" />
            </div>
            <div style="margin-bottom:8px">
              <label>Jabatan / Posisi</label><br>
              <input name="position" value="${escapeHtml(detail.position||'')}" style="width:100%;padding:8px" />
            </div>
            <div style="margin-bottom:8px">
              <label>Kontak singkat</label><br>
              <input name="contact" value="${escapeHtml(detail.contact||'')}" style="width:100%;padding:8px" />
            </div>
            <div style="margin-bottom:8px">
              <label>Ringkasan / Bio singkat</label><br>
              <textarea name="short_bio" rows="4" style="width:100%;padding:8px">${escapeHtml(detail.short_bio||'')}</textarea>
            </div>
            <div>
              <button type="submit">Simpan Profil Juri</button>
            </div>
          </form>
        </section>
      `;
    }

    function renderAdminForm(detail = {}) {
      return `
        <section style="margin-top:12px;background:#fff;padding:16px;border-radius:8px;border:1px solid var(--border);">
          <h3 style="margin:0 0 8px">Profil Admin</h3>
          <form method="POST" action="/account/update-profile">
            <input type="hidden" name="role" value="admin" />
            <div style="margin-bottom:8px">
              <label>Nama Lengkap</label><br>
              <input name="fullname" value="${escapeHtml(detail.fullname||'')}" style="width:100%;padding:8px" />
            </div>
            <div style="margin-bottom:8px">
              <label>Peran / Keterangan</label><br>
              <input name="role_desc" value="${escapeHtml(detail.role_desc||'')}" style="width:100%;padding:8px" />
            </div>
            <div style="margin-bottom:8px">
              <label>Kontak</label><br>
              <input name="contact" value="${escapeHtml(detail.contact||'')}" style="width:100%;padding:8px" />
            </div>
            <div>
              <button type="submit">Simpan Profil Admin</button>
            </div>
          </form>
        </section>
      `;
    }

    // now fetch detail row depending on role
    if (user.role === 'user' || !user.role) {
      db.query('SELECT * FROM registrants WHERE user_id = ? LIMIT 1', [uid], (err2, rrows) => {
        const detail = (rrows && rrows[0]) ? rrows[0] : {};
        const body = `
          <div class="page" style="max-width:720px;margin:20px auto;">
            <h2 class="heading">Pengaturan Akun</h2>

            <section style="margin-top:12px;background:#fff;padding:16px;border-radius:8px;border:1px solid var(--border);">
              <h3 style="margin:0 0 8px">Username saat ini</h3>
              <p style="margin:0 0 12px"><strong>${escapeHtml(user.username)}</strong></p>

              <form method="POST" action="/account/change-username">
                <div style="margin-bottom:8px">
                  <label>Username baru</label><br>
                  <input name="newUsername" required style="width:100%;padding:8px" />
                </div>
                <div style="margin-bottom:8px">
                  <label>Masukkan password Anda untuk verifikasi</label><br>
                  <input type="password" name="currentPasswordForUsername" required style="width:100%;padding:8px" />
                </div>
                <div>
                  <button type="submit">Ganti Username</button>
                </div>
              </form>
            </section>

            <section style="margin-top:16px;background:#fff;padding:16px;border-radius:8px;border:1px solid var(--border);">
              <h3 style="margin:0 0 8px">Ganti Password</h3>
              <form method="POST" action="/account/change-password">
                <div style="margin-bottom:8px">
                  <label>Password saat ini</label><br>
                  <input type="password" name="currentPassword" required style="width:100%;padding:8px" />
                </div>
                <div style="margin-bottom:8px">
                  <label>Password baru</label><br>
                  <input type="password" name="newPassword" required minlength="6" style="width:100%;padding:8px" />
                </div>
                <div style="margin-bottom:8px">
                  <label>Konfirmasi password baru</label><br>
                  <input type="password" name="confirmNewPassword" required minlength="6" style="width:100%;padding:8px" />
                </div>
                <div>
                  <button type="submit">Ganti Password</button>
                </div>
              </form>
            </section>

            ${renderRegistrantForm(detail)}

            <br><a class="btn-link" href="/dashboard.html">Kembali ke Dashboard</a>
          </div>
        `;
        res.send(renderLayout('Pengaturan Akun', body));
      });
    } else if (user.role === 'juri') {
      db.query('SELECT * FROM juries WHERE user_id = ? LIMIT 1', [uid], (err2, jrows) => {
        const detail = (jrows && jrows[0]) ? jrows[0] : {};
        const body = `
          <div class="page" style="max-width:720px;margin:20px auto;">
            <h2 class="heading">Pengaturan Akun (Juri)</h2>

            <section style="margin-top:12px;background:#fff;padding:16px;border-radius:8px;border:1px solid var(--border);">
              <h3 style="margin:0 0 8px">Username saat ini</h3>
              <p style="margin:0 0 12px"><strong>${escapeHtml(user.username)}</strong></p>

              <form method="POST" action="/account/change-username">
                <div style="margin-bottom:8px">
                  <label>Username baru</label><br>
                  <input name="newUsername" required style="width:100%;padding:8px" />
                </div>
                <div style="margin-bottom:8px">
                  <label>Masukkan password Anda untuk verifikasi</label><br>
                  <input type="password" name="currentPasswordForUsername" required style="width:100%;padding:8px" />
                </div>
                <div>
                  <button type="submit">Ganti Username</button>
                </div>
              </form>
            </section>

            <section style="margin-top:16px;background:#fff;padding:16px;border-radius:8px;border:1px solid var(--border);">
              <h3 style="margin:0 0 8px">Ganti Password</h3>
              <form method="POST" action="/account/change-password">
                <div style="margin-bottom:8px">
                  <label>Password saat ini</label><br>
                  <input type="password" name="currentPassword" required style="width:100%;padding:8px" />
                </div>
                <div style="margin-bottom:8px">
                  <label>Password baru</label><br>
                  <input type="password" name="newPassword" required minlength="6" style="width:100%;padding:8px" />
                </div>
                <div style="margin-bottom:8px">
                  <label>Konfirmasi password baru</label><br>
                  <input type="password" name="confirmNewPassword" required minlength="6" style="width:100%;padding:8px" />
                </div>
                <div>
                  <button type="submit">Ganti Password</button>
                </div>
              </form>
            </section>

            ${renderJuryForm(detail)}

            <br><a class="btn-link" href="/dashboard.html">Kembali ke Dashboard</a>
          </div>
        `;
        res.send(renderLayout('Pengaturan Akun', body));
      });
    } else if (user.role === 'admin') {
      db.query('SELECT * FROM admins WHERE user_id = ? LIMIT 1', [uid], (err2, arows) => {
        const detail = (arows && arows[0]) ? arows[0] : {};
        const body = `
          <div class="page" style="max-width:720px;margin:20px auto;">
            <h2 class="heading">Pengaturan Akun (Admin)</h2>

            <section style="margin-top:12px;background:#fff;padding:16px;border-radius:8px;border:1px solid var(--border);">
              <h3 style="margin:0 0 8px">Username saat ini</h3>
              <p style="margin:0 0 12px"><strong>${escapeHtml(user.username)}</strong></p>

              <form method="POST" action="/account/change-username">
                <div style="margin-bottom:8px">
                  <label>Username baru</label><br>
                  <input name="newUsername" required style="width:100%;padding:8px" />
                </div>
                <div style="margin-bottom:8px">
                  <label>Masukkan password Anda untuk verifikasi</label><br>
                  <input type="password" name="currentPasswordForUsername" required style="width:100%;padding:8px" />
                </div>
                <div>
                  <button type="submit">Ganti Username</button>
                </div>
              </form>
            </section>

            <section style="margin-top:16px;background:#fff;padding:16px;border-radius:8px;border:1px solid var(--border);">
              <h3 style="margin:0 0 8px">Ganti Password</h3>
              <form method="POST" action="/account/change-password">
                <div style="margin-bottom:8px">
                  <label>Password saat ini</label><br>
                  <input type="password" name="currentPassword" required style="width:100%;padding:8px" />
                </div>
                <div style="margin-bottom:8px">
                  <label>Password baru</label><br>
                  <input type="password" name="newPassword" required minlength="6" style="width:100%;padding:8px" />
                </div>
                <div style="margin-bottom:8px">
                  <label>Konfirmasi password baru</label><br>
                  <input type="password" name="confirmNewPassword" required minlength="6" style="width:100%;padding:8px" />
                </div>
                <div>
                  <button type="submit">Ganti Password</button>
                </div>
              </form>
            </section>

            ${renderAdminForm(detail)}

            <br><a class="btn-link" href="/dashboard.html">Kembali ke Dashboard</a>
          </div>
        `;
        res.send(renderLayout('Pengaturan Akun', body));
      });
    } else {
      // default fallback
      res.send(renderLayout('Pengaturan Akun', `<div class="page"><div class="error-box">Role tidak dikenal.</div></div>`));
    }
  });
});

// POST update profile (all roles)
router.post('/account/update-profile', isAuthenticated, (req, res) => {
  const uid = req.session.userId;
  const role = req.body.role || ''; // expected 'user' | 'juri' | 'admin'

  if (role === 'user') {
    const full_name = (req.body.full_name || '').trim() || null;
    const institution = (req.body.institution || '').trim() || null;
    const phone = (req.body.phone || '').trim() || null;
    const address = (req.body.address || '').trim() || null;

    // upsert registrant detail
    db.query('SELECT id FROM registrants WHERE user_id = ? LIMIT 1', [uid], (err, rows) => {
      if (err) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Error: ${escapeHtml(err.message)}</div></div>`));
      if (rows && rows.length>0) {
        db.query('UPDATE registrants SET full_name = ?, institution = ?, phone = ?, address = ?, updated_at = NOW() WHERE user_id = ?', [full_name, institution, phone, address, uid], (err2) => {
          if (err2) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Gagal update profil: ${escapeHtml(err2.message)}</div></div>`));
          res.send(renderLayout('Sukses', `<div class="page"><div class="success-box">Profil pendaftar berhasil diperbarui. <a class="link" href="/account">Kembali</a></div></div>`));
        });
      } else {
        db.query('INSERT INTO registrants (user_id, full_name, institution, phone, address, created_at) VALUES (?, ?, ?, ?, ?, NOW())', [uid, full_name, institution, phone, address], (err3) => {
          if (err3) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Gagal simpan profil: ${escapeHtml(err3.message)}</div></div>`));
          res.send(renderLayout('Sukses', `<div class="page"><div class="success-box">Profil pendaftar berhasil disimpan. <a class="link" href="/account">Kembali</a></div></div>`));
        });
      }
    });
  } else if (role === 'juri') {
    const fullname = (req.body.fullname || '').trim() || null;
    const organization = (req.body.organization || '').trim() || null;
    const position = (req.body.position || '').trim() || null;
    const short_bio = (req.body.short_bio || '').trim() || null;
    const contact = (req.body.contact || '').trim() || null;

    db.query('SELECT id FROM juries WHERE user_id = ? LIMIT 1', [uid], (err, rows) => {
      if (err) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Error: ${escapeHtml(err.message)}</div></div>`));
      if (rows && rows.length>0) {
        db.query('UPDATE juries SET fullname = ?, organization = ?, position = ?, short_bio = ?, contact = ?, updated_at = NOW() WHERE user_id = ?', [fullname, organization, position, short_bio, contact, uid], (err2) => {
          if (err2) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Gagal update profil juri: ${escapeHtml(err2.message)}</div></div>`));
          res.send(renderLayout('Sukses', `<div class="page"><div class="success-box">Profil juri berhasil diperbarui. <a class="link" href="/account">Kembali</a></div></div>`));
        });
      } else {
        db.query('INSERT INTO juries (user_id, fullname, organization, position, short_bio, contact, created_at) VALUES (?, ?, ?, ?, ?, ?, NOW())', [uid, fullname, organization, position, short_bio, contact], (err3) => {
          if (err3) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Gagal simpan profil juri: ${escapeHtml(err3.message)}</div></div>`));
          res.send(renderLayout('Sukses', `<div class="page"><div class="success-box">Profil juri berhasil disimpan. <a class="link" href="/account">Kembali</a></div></div>`));
        });
      }
    });
  } else if (role === 'admin') {
    const fullname = (req.body.fullname || '').trim() || null;
    const role_desc = (req.body.role_desc || '').trim() || null;
    const contact = (req.body.contact || '').trim() || null;

    db.query('SELECT id FROM admins WHERE user_id = ? LIMIT 1', [uid], (err, rows) => {
      if (err) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Error: ${escapeHtml(err.message)}</div></div>`));
      if (rows && rows.length>0) {
        db.query('UPDATE admins SET fullname = ?, role_desc = ?, contact = ?, updated_at = NOW() WHERE user_id = ?', [fullname, role_desc, contact, uid], (err2) => {
          if (err2) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Gagal update profil admin: ${escapeHtml(err2.message)}</div></div>`));
          res.send(renderLayout('Sukses', `<div class="page"><div class="success-box">Profil admin berhasil diperbarui. <a class="link" href="/account">Kembali</a></div></div>`));
        });
      } else {
        db.query('INSERT INTO admins (user_id, fullname, role_desc, contact, created_at) VALUES (?, ?, ?, ?, NOW())', [uid, fullname, role_desc, contact], (err3) => {
          if (err3) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Gagal simpan profil admin: ${escapeHtml(err3.message)}</div></div>`));
          res.send(renderLayout('Sukses', `<div class="page"><div class="success-box">Profil admin berhasil disimpan. <a class="link" href="/account">Kembali</a></div></div>`));
        });
      }
    });
  } else {
    res.send(renderLayout('Error', `<div class="page"><div class="error-box">Role tidak dikenal.</div></div>`));
  }
});

// Change username (POST)
router.post('/account/change-username', isAuthenticated, (req, res) => {
  const userId = req.session.userId;
  const newUsername = (req.body.newUsername || '').trim();
  const currentPassword = req.body.currentPasswordForUsername || '';

  if (!newUsername) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Username baru harus diisi.</div></div>`));

  db.query('SELECT id, username, password FROM users WHERE id = ? LIMIT 1', [userId], (err, rows) => {
    if (err) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Gagal: ${escapeHtml(err.message)}</div></div>`));
    if (!rows || rows.length === 0) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">User tidak ditemukan.</div></div>`));

    const user = rows[0];

    if (!require("bcrypt").compareSync(currentPassword, user.password)) {
      return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Password salah. Username tidak diubah.</div></div>`));
    }

    db.query('SELECT id FROM users WHERE username = ? AND id <> ? LIMIT 1', [newUsername, userId], (err2, dupRows) => {
      if (err2) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Gagal: ${escapeHtml(err2.message)}</div></div>`));
      if (dupRows && dupRows.length > 0) {
        return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Username sudah digunakan, silakan pilih yang lain.</div></div>`));
      }

      db.query('UPDATE users SET username = ? WHERE id = ?', [newUsername, userId], (err3) => {
        if (err3) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Gagal update username: ${escapeHtml(err3.message)}</div></div>`));
        req.session.username = newUsername;
        res.send(renderLayout('Sukses', `<div class="page"><div class="success-box">Username berhasil diubah menjadi <strong>${escapeHtml(newUsername)}</strong>. <a class="link" href="/account">Kembali ke Pengaturan</a></div></div>`));
      });
    });
  });
});

// Change password (POST)
router.post('/account/change-password', isAuthenticated, (req, res) => {
  const userId = req.session.userId;
  const currentPassword = req.body.currentPassword || '';
  const newPassword = req.body.newPassword || '';
  const confirmNew = req.body.confirmNewPassword || '';

  if (!currentPassword || !newPassword || !confirmNew) {
    return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Semua field harus diisi.</div></div>`));
  }
  if (newPassword !== confirmNew) {
    return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Konfirmasi password tidak cocok.</div></div>`));
  }
  if (newPassword.length < 6) {
    return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Password baru minimal 6 karakter.</div></div>`));
  }

  db.query('SELECT password FROM users WHERE id = ? LIMIT 1', [userId], (err, rows) => {
    if (err) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Gagal: ${escapeHtml(err.message)}</div></div>`));
    if (!rows || rows.length === 0) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">User tidak ditemukan.</div></div>`));

    const hashed = rows[0].password;
    if (!require("bcrypt").compareSync(currentPassword, hashed)) {
      return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Password saat ini salah.</div></div>`));
    }

    const newHashed = require("bcrypt").hashSync(newPassword, 10);
    db.query('UPDATE users SET password = ? WHERE id = ?', [newHashed, userId], (err2) => {
      if (err2) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Gagal update password: ${escapeHtml(err2.message)}</div></div>`));
      res.send(renderLayout('Sukses', `<div class="page"><div class="success-box">Password berhasil diubah. Silakan login kembali jika perlu. <a class="link" href="/dashboard.html">Kembali ke Dashboard</a></div></div>`));
    });
  });
});

// DELETE data by user (from part2)
router.get("/delete/:id", isAuthenticated, (req, res) => {
  const id = req.params.id;

  const sqlSelect = `
    SELECT foto, foto_identitas, legalitas 
    FROM pendaftaran 
    WHERE id = ? AND user_id = ?
  `;
  db.query(sqlSelect, [id, req.session.userId], (err, rows) => {
    if (err) return res.send(`<div class="error-box">Gagal ambil data sebelum hapus: ${err.message}</div>`);
    if (!rows || rows.length === 0) {
      return res.send(`<div class="error-box">Data tidak ditemukan atau Anda tidak berhak menghapus</div>`);
    }

    const row = rows[0];

    db.query("SELECT filename FROM foto_produk WHERE pendaftaran_id = ?", [id], (err2, fotos) => {
      if (err2) return res.send(`<div class="error-box">Gagal ambil foto produk: ${err2.message}</div>`);

      db.query("DELETE FROM pendaftaran WHERE id = ? AND user_id = ?", [id, req.session.userId], (err3, result) => {
        if (err3) return res.send(`<div class="error-box">Gagal hapus data: ${err3.message}</div>`);
        if (result.affectedRows === 0) {
          return res.send(`<div class="error-box">Data tidak ditemukan atau Anda tidak berhak menghapus</div>`);
        }

        const allFiles = [];
        if (row.foto) allFiles.push(row.foto);
        if (row.foto_identitas) allFiles.push(row.foto_identitas);
        if (row.legalitas) allFiles.push(row.legalitas);
        fotos.forEach(f => allFiles.push(f.filename));

        allFiles.forEach(file => {
          const filePath = path.join(process.cwd(), "uploads", file);
          if (fs.existsSync(filePath)) {
            fs.unlink(filePath, (err) => {
              if (err) console.error(`Gagal hapus file: ${file}`, err);
            });
          }
        });

        res.send(`<div class="success-box">Data dan semua lampiran berhasil dihapus. <a class="link" href="/dashboard/data">Kembali ke Data Pendaftaran</a></div>`);
      });
    });
  });
});

// PRINT PDF
router.get('/print/:id', isAuthenticated, (req, res) => {
  const id = req.params.id;
  const userId = req.session.userId;

  db.query("SELECT * FROM pendaftaran WHERE id = ? AND user_id = ?", [id, userId], (err, rows) => {
    if (err || !rows || rows.length === 0) {
      return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Data tidak ditemukan atau Anda tidak berhak mengakses.</div></div>`));
    }
    const row = rows[0];

    db.query("SELECT filename FROM foto_produk WHERE pendaftaran_id = ?", [id], (err2, fotos) => {
      if (err2) {
        console.error(err2);
        return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Gagal ambil foto produk.</div></div>`));
      }

      // gunakan helper PDF
      generatePendaftaranPDF(res, id, row, fotos);
    });
  });
});

module.exports = router;
