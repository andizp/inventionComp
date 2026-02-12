// routes/juri.routes.js
const express = require("express");
const router = express.Router();
const path = require("path");
const { renderLayout, escapeHtml } = require("../helpers/render.helper");
const db = require("../scripts/db.js");
const { isAuthenticated, isJuri } = require("../middleware/auth");

// LIST pendaftaran untuk dinilai (ringkasan)
router.get("/juri/penilaian", isJuri, (req, res) => {
  // ambil semua pendaftaran (atau batasi sesuai sesi/aturan Anda)
  db.query(
    "SELECT p.id, p.nama, p.nama_produk, p.bidang, u.username FROM pendaftaran p JOIN users u ON p.user_id = u.id ORDER BY p.id DESC",
    (err, rows) => {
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
        .map((r) => {
          const waktu = r.created_at
            ? new Date(r.created_at).toLocaleString()
            : "-";
          return `
      <tr>
        <td>${r.id}</td>
        <td>${escapeHtml(r.username)}</td>
        <td>${escapeHtml(r.nama || "-")}</td>
        <td>${escapeHtml(r.nama_produk || "-")}</td>
        <td>${escapeHtml(r.bidang || "-")}</td>
        <td>${escapeHtml(waktu)}</td>
        <td>
          <a class="btn-link" href="/juri/penilaian/${r.id}">Beri Nilai</a> |
          <a class="btn-link" href="/juri/lampiran/${r.id}">Lihat Lampiran</a>
        </td>
      </tr>
    `;
        })
        .join("");

      const body = `
      <div class="page">
        <h2 class="heading">Daftar Pendaftar untuk Penilaian</h2>
        <div class="table-responsive">
          <table class="data-table" border="1" cellpadding="8">
            <thead><tr><th>ID</th><th>Pengirim</th><th>Nama</th><th>Produk</th><th>Bidang</th><th>Waktu</th><th>Aksi</th></tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
        <br><a class="btn-link" href="/dashboard.html">Kembali ke Dashboard</a>
      </div>
    `;

      res.send(renderLayout("Penilaian - Juri", body));
    }
  );
});

// FORM penilaian untuk satu pendaftar
router.get("/juri/penilaian/:id", isJuri, (req, res) => {
  const id = req.params.id;
  db.query(
    "SELECT p.*, u.username FROM pendaftaran p JOIN users u ON p.user_id = u.id WHERE p.id = ? LIMIT 1",
    [id],
    (err, rows) => {
      if (err || !rows || rows.length === 0) {
        return res.send(
          renderLayout(
            "Error",
            `<div class="page"><div class="error-box">Data tidak ditemukan</div></div>`
          )
        );
      }
      const row = rows[0];

      // ambil penilaian sebelumnya (jika juri sudah menilai, tampilkan)
      db.query(
        "SELECT * FROM penilaian WHERE pendaftaran_id = ? AND juri_id = ? LIMIT 1",
        [id, req.session.userId],
        (err2, penRows) => {
          const existing = penRows && penRows[0] ? penRows[0] : null;

          // ambil nilai tiap aspek (jika ada), gunakan string agar bisa dipakai di value
          const vKreativitas =
            existing && existing.skor_kreativitas != null
              ? String(existing.skor_kreativitas)
              : "";
          const vUsability =
            existing && existing.skor_usability != null
              ? String(existing.skor_usability)
              : "";
          const vImpact =
            existing && existing.skor_impact != null
              ? String(existing.skor_impact)
              : "";
          const vKualitas =
            existing && existing.skor_kualitas != null
              ? String(existing.skor_kualitas)
              : "";
          const vPresentasi =
            existing && existing.skor_presentasi != null
              ? String(existing.skor_presentasi)
              : "";
          const vKomentar =
            existing && existing.komentar != null
              ? escapeHtml(existing.komentar)
              : "";
          const vSkorTotal =
            existing && existing.skor_total != null
              ? String(existing.skor_total)
              : "";

          const body = `
      <div class="page">
        <h2 class="heading">Penilaian untuk ${escapeHtml(
          row.nama_produk || "-"
        )}</h2>
        <p><strong>Pengirim:</strong> ${escapeHtml(
          row.username
        )} | <strong>Nama:</strong> ${escapeHtml(row.nama || "-")}</p>

        <form method="POST" action="/juri/penilaian/${id}">
          <div style="margin-bottom:8px">
            <label>Skor Kreativitas (0-100)</label><br>
            <input type="number" name="skor_kreativitas" min="0" max="100" required value="${escapeHtml(
              vKreativitas
            )}">
          </div>

          <div style="margin-bottom:8px">
            <label>Skor Usability (0-100)</label><br>
            <input type="number" name="skor_usability" min="0" max="100" required value="${escapeHtml(
              vUsability
            )}">
          </div>

          <div style="margin-bottom:8px">
            <label>Skor Impact (0-100)</label><br>
            <input type="number" name="skor_impact" min="0" max="100" required value="${escapeHtml(
              vImpact
            )}">
          </div>

          <div style="margin-bottom:8px">
            <label>Skor Kualitas (0-100)</label><br>
            <input type="number" name="skor_kualitas" min="0" max="100" required value="${escapeHtml(
              vKualitas
            )}">
          </div>

          <div style="margin-bottom:8px">
            <label>Skor Presentasi (0-100)</label><br>
            <input type="number" name="skor_presentasi" min="0" max="100" required value="${escapeHtml(
              vPresentasi
            )}">
          </div>

          <div style="margin-bottom:8px">
            <label>Skor Total (rata-rata)</label><br>
            <input type="text" name="skor_total" readonly id="skor_total" value="${escapeHtml(
              vSkorTotal
            )}">
          </div>

          <div style="margin-bottom:8px">
            <label>Catatan / Komentar</label><br>
            <textarea name="komentar" rows="6" style="width:100%">${vKomentar}</textarea>
          </div>

          <div>
            <button type="submit">Simpan Penilaian</button>
            <a class="btn-link" href="/juri/hasil">Lihat Hasil Saya</a>
            <a class="btn-link" href="/juri/penilaian">Kembali</a>
          </div>
        </form>
      </div>

      <script>
        // hitung rata-rata realtime dari 5 input skor
        (function() {
          function clamp(v){ v = parseFloat(v); if (isNaN(v)) return 0; return Math.max(0, Math.min(100, v)); }
          function compute() {
            const s1 = clamp(document.querySelector('[name="skor_kreativitas"]').value);
            const s2 = clamp(document.querySelector('[name="skor_usability"]').value);
            const s3 = clamp(document.querySelector('[name="skor_impact"]').value);
            const s4 = clamp(document.querySelector('[name="skor_kualitas"]').value);
            const s5 = clamp(document.querySelector('[name="skor_presentasi"]').value);
            const avg = ((s1 + s2 + s3 + s4 + s5) / 5);
            document.getElementById('skor_total').value = isNaN(avg) ? '' : avg.toFixed(2);
          }
          const inputs = document.querySelectorAll('[name="skor_kreativitas"],[name="skor_usability"],[name="skor_impact"],[name="skor_kualitas"],[name="skor_presentasi"]');
          inputs.forEach(i => i.addEventListener('input', compute));
          // inisialisasi
          compute();
        })();
      </script>
      `;
          res.send(renderLayout("Form Penilaian", body));
        }
      );
    }
  );
});

// POST simpan penilaian
// routes/juri.routes.js - POST /juri/penilaian/:id
router.post("/juri/penilaian/:id", isJuri, (req, res) => {
  const id = req.params.id;
  const juriId = req.session.userId;

  // Ambil aspek dari form (pastikan field names di form sesuai)
  const kreativitas = parseInt(req.body.skor_kreativitas || 0, 10);
  const usability = parseInt(req.body.skor_usability || 0, 10);
  const impact = parseInt(req.body.skor_impact || 0, 10);
  const kualitas = parseInt(req.body.skor_kualitas || 0, 10);
  const presentasi = parseInt(req.body.skor_presentasi || 0, 10);
  const komentar = req.body.komentar || null;

  // Validasi sederhana skor 0..100
  const clamp = (v) => Math.max(0, Math.min(100, isNaN(v) ? 0 : v));
  const s1 = clamp(kreativitas),
    s2 = clamp(usability),
    s3 = clamp(impact),
    s4 = clamp(kualitas),
    s5 = clamp(presentasi);

  // hitung rata-rata (skor_total)
  const skorTotal = +((s1 + s2 + s3 + s4 + s5) / 5).toFixed(2);

  // cek apakah penilaian sudah ada
  db.query(
    "SELECT id FROM penilaian WHERE pendaftaran_id = ? AND juri_id = ? LIMIT 1",
    [id, juriId],
    (err, rows) => {
      if (err)
        return res.send(
          `<div class="error-box">Gagal simpan penilaian: ${escapeHtml(
            err.message
          )}</div>`
        );
      if (rows && rows.length > 0) {
        // update
        db.query(
          `UPDATE penilaian SET skor_kreativitas=?, skor_usability=?, skor_impact=?, skor_kualitas=?, skor_presentasi=?, skor_total=?, komentar=?, updated_at=NOW() WHERE id = ?`,
          [s1, s2, s3, s4, s5, skorTotal, komentar, rows[0].id],
          (err2) => {
            if (err2)
              return res.send(
                `<div class="error-box">Gagal update penilaian: ${escapeHtml(
                  err2.message
                )}</div>`
              );
          }
        );
      } else {
        // insert
        db.query(
          `INSERT INTO penilaian (pendaftaran_id, juri_id, skor_kreativitas, skor_usability, skor_impact, skor_kualitas, skor_presentasi, skor_total, komentar, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
          [id, juriId, s1, s2, s3, s4, s5, skorTotal, komentar],
          (err3) => {
            if (err3)
              return res.send(
                `<div class="error-box">Gagal simpan penilaian: ${escapeHtml(
                  err3.message
                )}</div>`
              );
          }
        );
      }
    }
  );
});

// lihat lampiran sebagai juri
router.get("/juri/lampiran/:id", isJuri, (req, res) => {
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
          <p><strong>Pengirim (user_id):</strong> ${escapeHtml(
            String(row.user_id || "-")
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
          <a class="btn-link" href="/juri/penilaian">Kembali ke Daftar Penilaian</a> |
          <a class="btn-link" href="/juri/penilaian/${row.id}">Beri Nilai</a>
        </div>
      `;

        res.send(
          renderLayout(`Juri - Lampiran ${row.nama_produk || "-"}`, body)
        );
      }
    );
  });
});

// Daftar hasil penilaian oleh juri (own evaluations)
router.get("/juri/hasil", isJuri, (req, res) => {
  db.query(
    `
    SELECT pen.*, p.nama_produk, p.nama as pemilik, p.user_id
    FROM penilaian pen
    JOIN pendaftaran p ON pen.pendaftaran_id = p.id
    WHERE pen.juri_id = ?
    ORDER BY pen.created_at DESC
  `,
    [req.session.userId],
    (err, rows) => {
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
        <td>${escapeHtml(r.skor_total)}</td>
        <td>${escapeHtml(r.komentar || "-")}</td>
        <td>${escapeHtml(
          new Date(r.created_at || r.updated_at || Date.now()).toLocaleString()
        )}</td>
        <td>
          <a class="btn-link" href="/juri/penilaian/${
            r.pendaftaran_id
          }">Edit</a>
          <a class="btn-link" href="/admin/lampiran/${
            r.pendaftaran_id
          }">Lampiran</a>
        </td>
      </tr>
    `
        )
        .join("");

      const body = `
      <div class="page">
        <h2 class="heading">Hasil Penilaian Saya</h2>
        <div class="table-responsive">
          <table class="data-table" border="1" cellpadding="8">
            <thead><tr><th>ID</th><th>Produk</th><th>Pengirim</th><th>Skor</th><th>Komentar</th><th>Waktu</th><th>Aksi</th></tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
        <br><a class="btn-link" href="/juri/penilaian">Kembali ke Daftar Penilaian</a>
      </div>
    `;

      res.send(renderLayout("Hasil Penilaian - Juri", body));
    }
  );
});

module.exports = router;
