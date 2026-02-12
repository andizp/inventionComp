// routes/admin.routes.js
const express = require("express");
const router = express.Router();
const path = require("path");
const fs = require("fs");
const archiver = require("archiver");

const db = require("../scripts/db.js");
const { escapeHtml, renderLayout } = require("../helpers/render.helper");
const { isAdmin } = require("../middleware/auth");

// GET /admin/data
router.get("/admin/data", isAdmin, (req, res) => {
  const sql = `
    SELECT p.*, u.username 
    FROM pendaftaran p 
    JOIN users u ON p.user_id = u.id
    ORDER BY p.id DESC
  `;
  db.query(sql, (err, rows) => {
    if (err)
      return res.send(
        renderLayout(
          "Error",
          `<div class="page"><div class="error-box">Error ambil data: ${escapeHtml(
            err.message
          )}</div></div>`
        )
      );
    if (!rows || rows.length === 0) {
      return res.send(
        renderLayout(
          "Semua Data",
          `<div class="page"><div class="no-data-box"><h2 class="heading">Belum ada data pendaftaran</h2><a class="btn-link" href="/dashboard.html">Kembali ke Dashboard</a></div></div>`
        )
      );
    }

    const ids = rows.map((r) => r.id);
    db.query(
      "SELECT pendaftaran_id, filename FROM foto_produk WHERE pendaftaran_id IN (?)",
      [ids],
      (err2, fotos) => {
        if (err2)
          return res.send(
            renderLayout(
              "Error",
              `<div class="page"><div class="error-box">Error ambil foto_produk: ${escapeHtml(
                err2.message
              )}</div></div>`
            )
          );

        const fotoMap = {};
        fotos.forEach((f) => {
          if (!fotoMap[f.pendaftaran_id]) fotoMap[f.pendaftaran_id] = [];
          fotoMap[f.pendaftaran_id].push(f.filename);
        });

        const rowsHtml = rows
          .map((row) => {
            const attachments = [];
            if (row.foto)
              attachments.push({ file: row.foto, label: "Pas Foto" });
            if (row.foto_identitas)
              attachments.push({
                file: row.foto_identitas,
                label: "Identitas",
              });
            if (row.legalitas)
              attachments.push({ file: row.legalitas, label: "Legalitas" });
            const produkFotos = fotoMap[row.id] || [];
            produkFotos.forEach((fn, idx) =>
              attachments.push({ file: fn, label: `Foto ${idx + 1}` })
            );

            const maxPreview = 4;
            const previewFiles = attachments.slice(0, maxPreview);
            const attachPreview = previewFiles
              .map((a) => {
                const ext = (a.file || "").split(".").pop().toLowerCase();
                const imgExt = ["jpg", "jpeg", "png", "gif", "webp", "svg"];
                if (imgExt.includes(ext)) {
                  return `<img class="thumb-small" src="/uploads/${encodeURIComponent(
                    a.file
                  )}" alt="${escapeHtml(a.label)}">`;
                } else {
                  return `<div style="font-size:12px;padding:4px 6px;border-radius:4px;background:#f3f3f3;border:1px solid #e6e6e6;">${escapeHtml(
                    a.label
                  )}</div>`;
                }
              })
              .join("");

            const remaining = Math.max(0, attachments.length - maxPreview);
            const attachCountBadge =
              attachments.length > 0
                ? `<span class="attach-count">${attachments.length} file${
                    remaining > 0 ? ` (+${remaining})` : ""
                  }</span>`
                : "-";

            return `
          <tr class="table-row">
            <td class="table-cell">${row.id}</td>
            <td class="table-cell username-cell">${escapeHtml(
              row.username
            )}</td>
            <td class="table-cell">${escapeHtml(row.nama || "-")}</td>
            <td class="table-cell">${escapeHtml(row.email || "-")}</td>
            <td class="table-cell">${escapeHtml(row.nomor_hp || "-")}</td>
            <td class="table-cell">${escapeHtml(row.bidang || "-")}</td>
            <td class="table-cell">${escapeHtml(row.nama_produk || "-")}</td>
            <td class="table-cell">${escapeHtml(
              row.inovasi_yang_dihasilkan || "-"
            )}</td>
            <td class="table-cell">
              <div class="attach-cell">
                ${attachPreview}
                ${attachCountBadge}
                <div style="margin-left:auto;">
                  <a class="btn-link" href="/admin/lampiran/${
                    row.id
                  }">Lihat Semua</a>
                </div>
              </div>
            </td>
            <td class="table-cell">
              <a class="btn-delete" href="/admin/delete/${
                row.id
              }" onclick="return confirm('Yakin mau hapus data ini?')">Delete<img src="/pictures/icon/icons8-delete-50 (2).png" alt=""></a><br>
              <a class="btn-link" href="/admin/download/${
                row.id
              }">⬇️ Download</a>
            </td>
          </tr>
        `;
          })
          .join("\n");

        const body = `
        <div class="page">
          <h2 class="heading">Semua Data Pendaftaran</h2>
          <div class="table-responsive">
            <table class="data-table" border="1" cellpadding="8" style="width:100%; border-collapse:collapse; min-width:900px;">
              <thead class="table-head">
                <tr class="table-row">
                  <th class="table-head-cell">ID</th>
                  <th class="table-head-cell">Username</th>
                  <th class="table-head-cell">Nama</th>
                  <th class="table-head-cell">Email</th>
                  <th class="table-head-cell">No. HP</th>
                  <th class="table-head-cell">Bidang</th>
                  <th class="table-head-cell">Produk</th>
                  <th class="table-head-cell">Inovasi</th>
                  <th class="table-head-cell">Lampiran</th>
                  <th class="table-head-cell">Aksi</th>
                </tr>
              </thead>
              <tbody class="table-body">
                ${rowsHtml}
              </tbody>
            </table>
          </div>

          <br><a class="btn-link" href="/dashboard.html">Kembali ke Dashboard</a>
        </div>
      `;

        res.send(renderLayout("Semua Data Pendaftaran (Admin)", body));
      }
    );
  });
});

// Admin lihat lampiran siapa saja
router.get("/admin/lampiran/:id", isAdmin, (req, res) => {
  const id = req.params.id;

  db.query("SELECT * FROM pendaftaran WHERE id = ?", [id], (err, rows) => {
    if (err || !rows || rows.length === 0) {
      return res.send(
        renderLayout(
          "Error",
          `<div class="page"><div class="error-box">Data tidak ditemukan.</div></div>`
        )
      );
    }
    const row = rows[0];

    db.query(
      "SELECT filename, id FROM foto_produk WHERE pendaftaran_id = ?",
      [id],
      (err2, fotos) => {
        if (err2)
          return res.send(
            renderLayout(
              "Error",
              `<div class="page"><div class="error-box">Gagal ambil foto produk.</div></div>`
            )
          );

        function renderPreview(filename, label = "") {
          if (!filename) return "";
          const ext = path.extname(filename).toLowerCase();
          const url = `/uploads/${encodeURIComponent(filename)}`;
          const imgExt = [".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg"];
          const videoExt = [".mp4", ".webm", ".ogg"];
          if (imgExt.includes(ext)) {
            return `<div class="lampiran-item"><div class="file-label">${escapeHtml(
              label
            )}</div><img class="lampiran-img" src="${url}" alt="${escapeHtml(
              label || filename
            )}"></div>`;
          } else if (videoExt.includes(ext)) {
            return `<div class="lampiran-item"><div class="file-label">${escapeHtml(
              label
            )}</div><video class="media-preview" controls><source src="${url}">Browser Anda tidak mendukung video.</video></div>`;
          } else if (ext === ".pdf") {
            return `<div class="lampiran-item"><div class="file-label">${escapeHtml(
              label
            )}</div><a class="file-link" href="${url}" target="_blank">Lihat PDF (${escapeHtml(
              filename
            )})</a></div>`;
          } else {
            return `<div class="lampiran-item"><div class="file-label">${escapeHtml(
              label
            )}</div><a class="file-link" href="${url}" download>Unduh ${escapeHtml(
              filename
            )}</a></div>`;
          }
        }

        let fotoProdukHTML = "";
        if (fotos.length > 0) {
          fotos.forEach((f, idx) => {
            fotoProdukHTML += renderPreview(
              f.filename,
              `Foto Produk ${idx + 1}`
            );
          });
        } else {
          fotoProdukHTML = `<p>Tidak ada foto produk</p>`;
        }

        const fotoIdentitasHTML = row.foto_identitas
          ? renderPreview(row.foto_identitas, "Foto Identitas")
          : "-";
        const legalitasHTML = row.legalitas
          ? renderPreview(row.legalitas, "Legalitas")
          : "-";
        const pasFotoHTML = row.foto
          ? renderPreview(row.foto, "Pas Foto")
          : "-";
        const videoProdukHTML = row.video_produk
          ? `<div class="lampiran-item"><div class="file-label">Video (Link)</div><a class="file-link" href="${escapeHtml(
              row.video_produk
            )}" target="_blank">Tonton di YouTube</a></div>`
          : "-";

        const body = `
        <div class="page">
          <h2 class="heading">Lampiran - ${escapeHtml(
            row.nama_produk || "-"
          )}</h2>
          <p><strong>Pengirim:</strong> ${escapeHtml(
            row.user_id
          )} &nbsp; | &nbsp; <strong>Nama:</strong> ${escapeHtml(
          row.nama || "-"
        )}</p>

          <h3 class="subheading">Foto Produk</h3>
          <div class="lampiran-grid">${fotoProdukHTML}</div>

          <h3 class="subheading">Foto Identitas</h3>
          <div class="lampiran-grid">${fotoIdentitasHTML}</div>

          <h3 class="subheading">Legalitas</h3>
          <div class="lampiran-grid">${legalitasHTML}</div>

          <h3 class="subheading">Pas Foto</h3>
          <div class="lampiran-grid">${pasFotoHTML}</div>

          <h3 class="subheading">Video Produk</h3>
          <div class="lampiran-grid">${videoProdukHTML}</div>

          <br><br>
          <a class="btn-link" href="/admin/data">Kembali ke Semua Data</a> |
          <a class="btn-link" href="/admin/download/${
            row.id
          }">⬇️ Download Semua Lampiran</a>
        </div>
      `;

        res.send(
          renderLayout(`Admin - Lampiran ${row.nama_produk || "-"}`, body)
        );
      }
    );
  });
});

// admin download ZIP
router.get("/admin/download/:id", isAdmin, (req, res) => {
  const id = req.params.id;
  db.query("SELECT * FROM pendaftaran WHERE id = ?", [id], (err, rows) => {
    if (err || !rows || rows.length === 0)
      return res.send(`<div class="error-box">Data tidak ditemukan</div>`);
    const row = rows[0];

    db.query(
      "SELECT filename FROM foto_produk WHERE pendaftaran_id = ?",
      [id],
      (err2, fotos) => {
        if (err2)
          return res.send(
            `<div class="error-box">Gagal ambil foto produk</div>`
          );

        res.setHeader(
          "Content-Disposition",
          `attachment; filename=lampiran_${id}.zip`
        );
        res.setHeader("Content-Type", "application/zip");

        const archive = archiver("zip", { zlib: { level: 9 } });
        archive.pipe(res);

        if (row.foto)
          archive.file(`uploads/${row.foto}`, { name: "Pas_Foto_" + row.foto });
        if (row.foto_identitas)
          archive.file(`uploads/${row.foto_identitas}`, {
            name: "Foto_Identitas_" + row.foto_identitas,
          });
        if (row.legalitas)
          archive.file(`uploads/${row.legalitas}`, {
            name: "Legalitas_" + row.legalitas,
          });

        fotos.forEach((f, i) => {
          archive.file(`uploads/${f.filename}`, {
            name: `Foto_Produk_${i + 1}_${f.filename}`,
          });
        });

        archive.finalize();
      }
    );
  });
});

// === ADMIN PANEL / NOTIFICATIONS MANAGEMENT / SCHEDULES SHORTCUTS ===
// (letakkan di routes/admin.routes.js; pastikan db, escapeHtml, renderLayout, isAdmin sudah direquire)
// Notifications management: list / edit / delete
//
router.get("/admin/notifications/list", isAdmin, (req, res) => {
  db.query(
    "SELECT id, user_id, target_role, title, body, type, is_read, expires_at, created_at FROM notifications ORDER BY created_at DESC",
    (err, rows) => {
      if (err)
        return res.send(
          renderLayout(
            "Error",
            `<div class="page"><div class="error-box">Gagal ambil notifikasi: ${escapeHtml(
              err.message
            )}</div></div>`
          )
        );
      const rowsHtml = (rows || [])
        .map(
          (n) => `
      <tr>
        <td>${n.id}</td>
        <td>${n.user_id ? escapeHtml(String(n.user_id)) : "-"}</td>
        <td>${n.target_role ? escapeHtml(n.target_role) : "Global"}</td>
        <td>${escapeHtml(n.type || "")}</td>
        <td style="max-width:360px">${escapeHtml(
          (n.title || "") + " — " + (n.body || "")
        ).slice(0, 200)}</td>
        <td>${n.is_read ? "Ya" : "Tidak"}</td>
        <td>${
          n.expires_at
            ? escapeHtml(new Date(n.expires_at).toLocaleString())
            : "-"
        }</td>
        <td>${escapeHtml(new Date(n.created_at).toLocaleString())}</td>
        <td>
          <a class="btn-link" href="/admin/notifications/edit/${
            n.id
          }">Edit</a> |
          <form method="POST" action="/admin/notifications/delete/${
            n.id
          }" style="display:inline" onsubmit="return confirm('Hapus notifikasi ini?')">
            <button type="submit">Hapus</button>
          </form>
        </td>
      </tr>
    `
        )
        .join("");
      const body = `
      <div class="page" style="max-width:1100px;margin:20px auto;">
        <h2 class="heading">Kelola Notifikasi</h2>
        <p>Di sini admin bisa mengedit atau menghapus notifikasi yang sudah dibuat.</p>
        <div class="table-responsive">
          <table border="1" cellpadding="8" style="width:100%;border-collapse:collapse;">
            <thead><tr><th>ID</th><th>User ID</th><th>Target Role</th><th>Type</th><th>Isi (ringkasan)</th><th>Is Read</th><th>Expires</th><th>Waktu Dibuat</th><th>Aksi</th></tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
        <br><a class="btn-link" href="/admin/notifications">Buat Notifikasi Baru</a> | <a class="btn-link" href="/admin">Kembali ke Admin</a>
      </div>
    `;
      res.send(renderLayout ? renderLayout("Kelola Notifikasi", body) : body);
    }
  );
});

// edit form
router.get("/admin/notifications/edit/:id", isAdmin, (req, res) => {
  const id = req.params.id;
  db.query(
    "SELECT * FROM notifications WHERE id = ? LIMIT 1",
    [id],
    (err, rows) => {
      if (err)
        return res.send(
          renderLayout(
            "Error",
            `<div class="error-box">Gagal: ${escapeHtml(err.message)}</div>`
          )
        );
      if (!rows || rows.length === 0)
        return res.send(
          renderLayout(
            "Error",
            `<div class="error-box">Notifikasi tidak ditemukan</div>`
          )
        );
      const n = rows[0];
      const body = `
      <div class="page" style="max-width:800px;margin:20px auto">
        <h2 class="heading">Edit Notifikasi #${n.id}</h2>
        <form method="POST" action="/admin/notifications/edit/${n.id}">
          <div style="margin-bottom:8px"><label>Title</label><br><input name="title" value="${escapeHtml(
            n.title || ""
          )}" style="width:100%;padding:8px" required></div>
          <div style="margin-bottom:8px"><label>Body</label><br><textarea name="body" rows="6" style="width:100%;padding:8px">${escapeHtml(
            n.body || ""
          )}</textarea></div>
          <div style="margin-bottom:8px"><label>Target Role (kosong = global)</label><br><input name="target_role" value="${escapeHtml(
            n.target_role || ""
          )}" placeholder="juri / user / admin" style="width:100%;padding:8px"></div>
          <div style="margin-bottom:8px"><label>User ID (jika notifikasi khusus user)</label><br><input name="user_id" value="${
            n.user_id ? escapeHtml(String(n.user_id)) : ""
          }" style="width:100%;padding:8px"></div>
          <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px">
            <div><label>Type</label><br><select name="type"><option value="announcement"${
              n.type === "announcement" ? " selected" : ""
            }>announcement</option><option value="schedule"${
        n.type === "schedule" ? " selected" : ""
      }>schedule</option><option value="deadline"${
        n.type === "deadline" ? " selected" : ""
      }>deadline</option><option value="other"${
        n.type === "other" ? " selected" : ""
      }>other</option></select></div>
            <div style="margin-left:12px"><label>Is Read</label><br><select name="is_read"><option value="0"${
              n.is_read ? "" : " selected"
            }>0</option><option value="1"${
        n.is_read ? " selected" : ""
      }>1</option></select></div>
          </div>
          <div style="margin-bottom:8px"><label>Expires At (YYYY-MM-DD HH:MM:SS atau kosong)</label><br><input name="expires_at" value="${
            n.expires_at ? escapeHtml(String(n.expires_at)) : ""
          }" style="width:100%;padding:8px"></div>
          <div><button type="submit">Simpan</button> <a class="btn-link" href="/admin/notifications/list">Batal</a></div>
        </form>
      </div>
    `;
      res.send(renderLayout ? renderLayout("Edit Notifikasi", body) : body);
    }
  );
});

// save edit
router.post("/admin/notifications/edit/:id", isAdmin, (req, res) => {
  const id = req.params.id;
  const { title, body, target_role, user_id, type, is_read, expires_at } =
    req.body;
  // basic normalization
  const uid = user_id ? Number(user_id) : null;
  const ir = is_read ? (is_read === "1" ? 1 : 0) : 0;
  db.query(
    "UPDATE notifications SET title = ?, body = ?, target_role = ?, user_id = ?, type = ?, is_read = ?, expires_at = ?, updated_at = NOW() WHERE id = ?",
    [
      title,
      body,
      target_role || null,
      uid,
      type || "announcement",
      ir,
      expires_at || null,
      id,
    ],
    (err) => {
      if (err)
        return res.send(
          renderLayout(
            "Error",
            `<div class="error-box">Gagal update notifikasi: ${escapeHtml(
              err.message
            )}</div>`
          )
        );
      res.redirect("/admin/notifications/list");
    }
  );
});

// delete notification
router.post("/admin/notifications/delete/:id", isAdmin, (req, res) => {
  const id = req.params.id;
  db.query("DELETE FROM notifications WHERE id = ?", [id], (err) => {
    if (err)
      return res.send(
        renderLayout(
          "Error",
          `<div class="error-box">Gagal hapus notifikasi: ${escapeHtml(
            err.message
          )}</div>`
        )
      );
    res.redirect("/admin/notifications/list");
  });
});

// admin users
router.get("/admin/users", isAdmin, (req, res) => {
  db.query("SELECT id, username, role FROM users", (err, rows) => {
    if (err)
      return res.send(
        renderLayout(
          "Error",
          `<div class="page"><div class="error-box">Error: ${escapeHtml(
            err.message
          )}</div></div>`
        )
      );

    const rowsHtml = rows
      .map(
        (u) => `
      <tr>
        <td>${u.id}</td>
        <td>${escapeHtml(u.username)}</td>
        <td>${escapeHtml((u.role || "user").toLowerCase())}</td>
        <td>
          <form method="POST" action="/admin/set-role/${u.id}">
            <select name="role">
              <option value="user" ${
                (u.role || "user").toLowerCase() === "user" ? "selected" : ""
              }>User</option>
              <option value="admin" ${
                (u.role || "user").toLowerCase() === "admin" ? "selected" : ""
              }>Admin</option>
            </select>
            <button type="submit">Update</button>
          </form>
        </td>
      </tr>
    `
      )
      .join("\n");

    const body = `
      <div class="page">
        <h2 class="heading">Daftar User</h2>
        <div class="table-responsive">
          <table class="data-table" border="1" cellpadding="8">
            <thead>
              <tr>
                <th>ID</th>
                <th>Username</th>
                <th>Role</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>
        <br><a class="btn-link" href="/dashboard.html">Kembali ke Dashboard</a>
      </div>
    `;

    res.send(renderLayout("Kelola User (Admin)", body));
  });
});

router.post("/admin/set-role/:id", isAdmin, (req, res) => {
  const newRole = req.body.role;
  const userId = req.params.id;

  if (!["user", "admin"].includes(newRole)) {
    return res.send(`<div class="error-box">Role tidak valid</div>`);
  }

  db.query(
    "UPDATE users SET role = ? WHERE id = ?",
    [newRole, userId],
    (err) => {
      if (err)
        return res.send(
          `<div class="error-box">Gagal update role: ${err.message}</div>`
        );
      res.redirect("/admin/users");
    }
  );
});

router.get("/admin/delete/:id", isAdmin, (req, res) => {
  const id = req.params.id;

  db.query("DELETE FROM pendaftaran WHERE id = ?", [id], (err, result) => {
    if (err) {
      return res.send(
        `<div class="error-box">Gagal hapus data: ${err.message}</div>`
      );
    }
    if (result.affectedRows === 0) {
      return res.send(`<div class="error-box">Data tidak ditemukan</div>`);
    }
    res.send(
      `<div class="success-box">Data berhasil dihapus. <a class="link" href="/admin/data">Kembali ke Semua Data</a></div>`
    );
  });
});

// routes/admin.routes.js (tambahkan)
router.get("/admin/notifications", isAdmin, (req, res) => {
  const body = `
    <div class="page">
      <h2 class="heading">Buat Notifikasi / Pengumuman</h2>
      <form method="POST" action="/admin/notifications/create">
        <div><label>Judul</label><br><input name="title" required style="width:100%"/></div>
        <div><label>Isi</label><br><textarea name="body" rows="4" style="width:100%"></textarea></div>
        <div><label>Target Role (kosong=semua)</label><br>
          <select name="target_role">
            <option value="">Semua</option>
            <option value="juri">Juri</option>
            <option value="user">Pendaftar</option>
          </select>
        </div>
        <div><label>Expires at (optional, YYYY-MM-DD HH:MM:SS)</label><br><input name="expires_at" placeholder="2025-12-31 23:59:00" style="width:100%"/></div>
        <div style="margin-top:12px"><button type="submit">Kirim Notifikasi</button></div>
      </form>
      <br><a class="btn-link" href="/admin/data">Kembali ke Semua Data</a>
    </div>
  `;
  res.send(renderLayout("Admin - Notifikasi", body));
});

router.post("/admin/notifications/create", isAdmin, (req, res) => {
  const { title, body, target_role, expires_at } = req.body;
  db.query(
    "INSERT INTO notifications (user_id, target_role, title, body, type, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, NOW())",
    [
      null,
      target_role || null,
      title,
      body,
      "announcement",
      expires_at || null,
    ],
    (err) => {
      if (err)
        return res.send(
          renderLayout(
            "Error",
            `<div class="error-box">Gagal: ${escapeHtml(err.message)}</div>`
          )
        );
      res.send(
        renderLayout(
          "Sukses",
          `<div class="success-box">Notifikasi terkirim. <a href="/admin/notifications">Kembali</a></div>`
        )
      );
    }
  );
});

// di routes/admin.routes.js (pastikan isAdmin & renderLayout & db sudah diimport)
router.get("/leaderboard", isAdmin, (req, res) => {
  const sql = `
    SELECT p.id, p.nama_produk, p.nama AS pemilik, AVG(pen.skor_total) AS avg_score, COUNT(pen.id) AS num_scores
    FROM pendaftaran p
    LEFT JOIN penilaian pen ON pen.pendaftaran_id = p.id
    GROUP BY p.id
    ORDER BY avg_score DESC
    LIMIT 100
  `;
  db.query(sql, (err, rows) => {
    if (err)
      return res.send(
        renderLayout(
          "Error",
          `<div class="page"><div class="error-box">Error: ${escapeHtml(
            err.message
          )}</div></div>`
        )
      );
    const rowsHtml = rows
      .map(
        (r) => `
      <tr>
        <td>${r.id}</td>
        <td>${escapeHtml(r.nama_produk || "-")}</td>
        <td>${escapeHtml(r.pemilik || "-")}</td>
        <td>${r.num_scores || 0}</td>
        <td>${r.avg_score !== null ? Number(r.avg_score).toFixed(2) : "-"}</td>
      </tr>`
      )
      .join("");
    const body = `<div class="page"><h2 class="heading">Leaderboard</h2>
      <div class="table-responsive"><table class="data-table" border="1" cellpadding="8"><thead><tr><th>ID</th><th>Produk</th><th>Pemilik</th><th>Jumlah Penilaian</th><th>Avg Score</th></tr></thead><tbody>${rowsHtml}</tbody></table></div>
      <br><a class="btn-link" href="/admin/data">Kembali ke Semua Data</a></div>`;
    res.send(renderLayout("Leaderboard", body));
  });
});

module.exports = router;
