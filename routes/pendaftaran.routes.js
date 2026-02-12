// routes/pendaftaran.routes.js
const express = require("express");
const router = express.Router();
const path = require("path");
const fs = require("fs");
const archiver = require("archiver");

const db = require("../scripts/db.js");
const { escapeHtml, renderLayout } = require("../helpers/render.helper");
const { isAuthenticated } = require("../middleware/auth");
const { requirePhase } = require('../helpers/schedule.helper');
const upload = require("../middleware/upload");

// POST /daftar
router.post("/daftar", upload.fields([
  { name: "foto", maxCount: 1 },
  { name: "fotoIdentitas", maxCount: 1 },
  { name: "fotoProduk", maxCount: 10 },
  { name: "legalitas", maxCount: 1 }
]), isAuthenticated, requirePhase('registration'), (req, res) => {
  if (!req.session.userId) return res.redirect("/login.html");

  const data = req.body;
  const files = req.files;
  const bidang = Array.isArray(data.bidang) ? data.bidang.join(", ") : data.bidang || null;

  db.query(
    `INSERT INTO pendaftaran 
      (user_id, nama, email, nomor_hp, indi_kelom, anggota_kelompok, identitas_diri, bidang, nama_produk, latar_belakang, tujuan, uraian, foto, foto_identitas, video_produk, legalitas, inovasi_yang_dihasilkan) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      req.session.userId,
      data.namaInovator,
      data.alamatEmail,
      data.nomorHp,
      data.indiKelom,
      data.anggotaKelompok,
      data.identitasDiri,
      bidang,
      data.namaProduk,
      data.latarProduk,
      data.tujuanProduk,
      data.uraianInovasi,
      files?.foto?.[0]?.filename || null,
      files?.fotoIdentitas?.[0]?.filename || null,
      data.videoProduk || null,
      files?.legalitas?.[0]?.filename || null,
      data.inovasiYangDihasilkan || null
    ],
    (err, result) => {
      if (err) return res.send(`<div class="error-box">❌ Gagal simpan data: ${err.message}</div>`);

      const pendaftaranId = result.insertId;

      if (files.fotoProduk) {
        files.fotoProduk.forEach(file => {
          db.query("INSERT INTO foto_produk (pendaftaran_id, filename) VALUES (?, ?)", [pendaftaranId, file.filename]);
        });
      }

      res.send(`<div class="success-box">✅ Data berhasil disimpan. <a href="/dashboard.html">Kembali</a></div>`);
    }
  );
});

// GET /dashboard/data
router.get('/dashboard/data', isAuthenticated, (req, res) => {
  db.query('SELECT * FROM pendaftaran WHERE user_id = ?', [req.session.userId], (err, rows) => {
    if (err) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Error ambil data: ${escapeHtml(err.message)}</div></div>`));

    if (!rows || rows.length === 0) {
      const body = `
        <div class="page">
          <div class="no-data-box">
            <h2 class="heading">Belum ada data pendaftaran</h2>
            <div style="margin-top:8px">
              <a class="btn-link" href="/pendaftaran.html">Daftar Inovasi</a>
              <span style="margin:0 8px;color:var(--muted)">&nbsp;|&nbsp;</span>
              <a class="btn-link" href="/dashboard.html">Kembali ke Dashboard</a>
            </div>
          </div>
        </div>
      `;
      return res.send(renderLayout('Data Pendaftaran', body));
    }

    const rowsHtml = rows.map(row => `
      <tr class="table-row">
        <td class="table-cell">${escapeHtml(row.nama)}</td>
        <td class="table-cell">${escapeHtml(row.email)}</td>
        <td class="table-cell">${escapeHtml(row.nomor_hp)}</td>
        <td class="table-cell">${escapeHtml(row.indi_kelom)}</td>
        <td class="table-cell">${escapeHtml(row.anggota_kelompok || '-')}</td>
        <td class="table-cell">${escapeHtml(row.identitas_diri || '-')}</td>
        <td class="table-cell">${escapeHtml(row.bidang || '-')}</td>
        <td class="table-cell">${escapeHtml(row.nama_produk || '-')}</td>
        <td class="table-cell">${escapeHtml(row.latar_belakang || '-')}</td>
        <td class="table-cell">${escapeHtml(row.tujuan || '-')}</td>
        <td class="table-cell">${escapeHtml(row.uraian || '-')}</td>
        <td class="table-cell">${escapeHtml(row.inovasi_yang_dihasilkan || '-')}</td>
        <td class="table-cell"><a class="btn-link" href="/lampiran/${row.id}">Lihat Lampiran</a></td>
        <td class="table-cell">
          <a class="btn-edit" href="/edit/${row.id}">Edit<img src="/pictures/icon/icons8-edit-50 (2).png" alt=""></a><br>
          <a class="btn-link" href="/print/${row.id}" target="_blank">Cetak Bukti</a><br>
          <a class="btn-delete" href="/delete/${row.id}" onclick="return confirm('Yakin mau hapus data ini?')">Delete<img src="/pictures/icon/icons8-delete-50.png"></a>
        </td>
      </tr>
    `).join('\n');

    const body = `
      <div class="page">
        <h2 class="heading">Data Pendaftaran Anda</h2>
        <div class="table-responsive">
          <table class="data-table" border="1" cellpadding="8">
            <thead class="table-head">
              <tr class="table-row">
                <th class="table-head-cell">Nama</th>
                <th class="table-head-cell">Email</th>
                <th class="table-head-cell">Nomor HP</th>
                <th class="table-head-cell">Individu/Kelompok</th>
                <th class="table-head-cell">Anggota Kelompok</th>
                <th class="table-head-cell">Identitas</th>
                <th class="table-head-cell">Bidang</th>
                <th class="table-head-cell">Nama Produk</th>
                <th class="table-head-cell">Latar Belakang</th>
                <th class="table-head-cell">Tujuan</th>
                <th class="table-head-cell">Uraian</th>
                <th class="table-head-cell">Inovasi Dihasilkan</th>
                <th class="table-head-cell">Lampiran</th>
                <th class="table-head-cell">Aksi</th>
              </tr>
            </thead>
            <tbody class="table-body">
              ${rowsHtml}
            </tbody>
          </table>
        </div>

        <br>
        <a class="btn-link" href="/dashboard.html">Kembali ke Dashboard</a>
      </div>

      <script>
        (function(){
          try{
            const table = document.querySelector('.data-table');
            if(!table) return;
            const headers = Array.from(table.querySelectorAll('thead th')).map(h=>h.textContent.trim());
            table.querySelectorAll('tbody tr').forEach(tr=>{
              tr.querySelectorAll('td').forEach((td,i)=> td.setAttribute('data-label', headers[i]||''));
            });
          }catch(e){console.error(e)}
        })();
      </script>
    `;

    res.send(renderLayout('Data Pendaftaran', body));
  });
});

// GET /lampiran/:id (user)
router.get('/lampiran/:id', isAuthenticated, (req, res) => {
  const id = req.params.id;

  db.query("SELECT * FROM pendaftaran WHERE id = ? AND user_id = ?", [id, req.session.userId], (err, rows) => {
    if (err || !rows || rows.length === 0) {
      return res.send(renderLayout('Lampiran - Error', `<div class="page"><div class="error-box">Data tidak ditemukan.</div></div>`));
    }

    const row = rows[0];

    db.query("SELECT filename, id FROM foto_produk WHERE pendaftaran_id = ?", [id], (err2, fotos) => {
      if (err2) return res.send(renderLayout('Lampiran - Error', `<div class="page"><div class="error-box">Gagal ambil foto produk.</div></div>`));

      function renderPreview(filename, label = "") {
        if (!filename) return "";
        const ext = path.extname(filename).toLowerCase();
        const url = `/uploads/${encodeURIComponent(filename)}`;

        const imgExt = [".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg"];
        const videoExt = [".mp4", ".webm", ".ogg"];
        if (imgExt.includes(ext)) {
          return `<div class="lampiran-item">${label ? `<div class="file-label">${escapeHtml(label)}</div>` : ""}<img class="lampiran-img" src="${url}" alt="${escapeHtml(label || filename)}"></div>`;
        } else if (videoExt.includes(ext)) {
          return `<div class="lampiran-item">${label ? `<div class="file-label">${escapeHtml(label)}</div>` : ""}<video class="media-preview" controls><source src="${url}">Browser Anda tidak mendukung video.</video></div>`;
        } else if (ext === ".pdf") {
          return `<div class="lampiran-item">${label ? `<div class="file-label">${escapeHtml(label)}</div>` : ""}<a class="file-link" href="${url}" target="_blank">Lihat PDF (${escapeHtml(filename)})</a></div>`;
        } else {
          return `<div class="lampiran-item">${label ? `<div class="file-label">${escapeHtml(label)}</div>` : ""}<a class="file-link" href="${url}" download>Unduh ${escapeHtml(filename)}</a></div>`;
        }
      }

      let fotoProdukHTML = "";
      if (fotos.length > 0) {
        fotos.forEach((f, idx) => {
          fotoProdukHTML += renderPreview(f.filename, `Foto Produk ${idx + 1}`);
        });
      } else {
        fotoProdukHTML = `<p>Tidak ada foto produk</p>`;
      }

      const fotoIdentitasHTML = row.foto_identitas ? renderPreview(row.foto_identitas, "Foto Identitas") : "-";
      const legalitasHTML = row.legalitas ? renderPreview(row.legalitas, "Legalitas") : "-";
      const pasFotoHTML = row.foto ? renderPreview(row.foto, "Pas Foto") : "-";
      const videoProdukHTML = row.video_produk ? `<div class="lampiran-item"><div class="file-label">Video (Link)</div><a class="file-link" href="${escapeHtml(row.video_produk)}" target="_blank">Tonton di YouTube</a></div>` : "-";

      const body = `
        <div class="page">
          <h2 class="heading">Lampiran untuk ${escapeHtml(row.nama_produk || "-")}</h2>

          <h3 class="subheading">Foto Produk</h3>
          <div class="lampiran-grid">
            ${fotoProdukHTML}
          </div>

          <h3 class="subheading">Foto Identitas</h3>
          <div class="lampiran-grid">
            ${fotoIdentitasHTML}
          </div>

          <h3 class="subheading">Legalitas</h3>
          <div class="lampiran-grid">
            ${legalitasHTML}
          </div>

          <h3 class="subheading">Pas Foto</h3>
          <div class="lampiran-grid">
            ${pasFotoHTML}
          </div>

          <h3 class="subheading">Video Produk</h3>
          <div class="lampiran-grid">
            ${videoProdukHTML}
          </div>

          <br><br>
          <a class="btn-link" href="/dashboard/data">Kembali ke Data Pendaftaran</a> |
          <a class="btn-link" href="/download/${row.id}">⬇️ Download Semua Lampiran</a>
        </div>
      `;

      res.send(renderLayout(`Lampiran - ${row.nama_produk || "-"}`, body, {
        extraHead: `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.css"/>`,
        extraScripts: `<script src="https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js"></script>`
      }));
    });
  });
});

// GET /download/:id (user)
router.get("/download/:id", isAuthenticated, (req, res) => {
  const id = req.params.id;

  db.query("SELECT * FROM pendaftaran WHERE id = ? AND user_id = ?", [id, req.session.userId], (err, rows) => {
    if (err || !rows || rows.length === 0) return res.send(`<div class="error-box">Data tidak ditemukan</div>`);

    const row = rows[0];

    db.query("SELECT filename FROM foto_produk WHERE pendaftaran_id = ?", [id], (err2, fotos) => {
      if (err2) return res.send(`<div class="error-box">Gagal ambil foto produk</div>`);

      res.setHeader("Content-Disposition", `attachment; filename=lampiran_${id}.zip`);
      res.setHeader("Content-Type", "application/zip");

      const archive = archiver("zip", { zlib: { level: 9 } });
      archive.pipe(res);

      if (row.foto) archive.file(`uploads/${row.foto}`, { name: "Pas_Foto_" + row.foto });
      if (row.foto_identitas) archive.file(`uploads/${row.foto_identitas}`, { name: "Foto_Identitas_" + row.foto_identitas });
      if (row.legalitas) archive.file(`uploads/${row.legalitas}`, { name: "Legalitas_" + row.legalitas });

      fotos.forEach((f, i) => {
        archive.file(`uploads/${f.filename}`, { name: `Foto_Produk_${i + 1}_${f.filename}` });
      });

      archive.finalize();
    });
  });
});

// GET /edit/:id (form)
router.get('/edit/:id', isAuthenticated, (req, res) => {
  const id = req.params.id;
  const userId = req.session.userId;

  db.query("SELECT * FROM pendaftaran WHERE id = ? AND user_id = ?", [id, userId], (err, rows) => {
    if (err) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Terjadi kesalahan: ${escapeHtml(err.message)}</div></div>`));
    if (!rows || rows.length === 0)
      return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Data tidak ditemukan atau Anda tidak berhak mengedit</div></div>`));

    const row = rows[0];

    db.query("SELECT * FROM foto_produk WHERE pendaftaran_id = ?", [id], (err2, fotos) => {
      if (err2) return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Gagal ambil foto produk: ${escapeHtml(err2.message)}</div></div>`));

      let bidangText = [];
      if (row.bidang) bidangText = row.bidang.split(",").map(b => b.trim());

      const semuaBidang = [
        "Pertanian dan pangan",
        "Energi",
        "Lingkungan Hidup",
        "Kesehatan, Obat-obatan, dan Kosmetika",
        "Pendidikan",
        "Rekayasa dan Manufaktur",
        "Kerajinan dan Industri Rumah Tangga",
        "Sosial, Budaya, dan Seni"
      ];

      const bidangCheckboxHTML = semuaBidang.map(bidang => {
        const checked = bidangText.includes(bidang) ? "checked" : "";
        return `<label style="display:block;margin-bottom:6px"><input class="form-checkbox" type="checkbox" name="bidang[]" value="${escapeHtml(bidang)}" ${checked}> ${escapeHtml(bidang)}</label>`;
      }).join("\n");

      const fotoProdukHTML = fotos.map(f =>
        `<div class="current-file">
          <img class="thumb" src="/uploads/${encodeURIComponent(f.filename)}" width="100" alt="foto produk">
          <a class="btn-delete" href="/lampiran/delete/${f.id}" onclick="return confirm('Hapus foto ini?')">Hapus</a>
        </div>`
      ).join("");

      const body = `
        <div class="page">
          <h2 class="heading">Edit Data Pendaftaran</h2>
          <form class="edit-form" method="POST" action="/edit/${row.id}" enctype="multipart/form-data">
            <!-- ... form fields (sama seperti sebelumnya) ... -->
            <section class="section identitas">
              <h3 class="subheading">Identitas Inovator</h3>
              <label class="form-label">Nama Inovator</label>
              <input class="form-input" type="text" name="namaInovator" value="${escapeHtml(row.nama)}" required>

              <label class="form-label">Alamat Email</label>
              <input class="form-input" type="email" name="alamatEmail" value="${escapeHtml(row.email)}" required>

              <label class="form-label">Nomor HP/WA</label>
              <input class="form-input" type="text" name="nomorHp" value="${escapeHtml(row.nomor_hp)}" required>

              <label class="form-label">Individu atau Kelompok</label>
              <select class="form-select" name="indiKelom">
                <option value="Individu" ${row.indi_kelom === 'Individu' ? 'selected' : ''}>Individu</option>
                <option value="Kelompok" ${row.indi_kelom === 'Kelompok' ? 'selected' : ''}>Kelompok</option>
              </select>

              <label class="form-label">Anggota Kelompok</label>
              <input class="form-input" type="text" name="anggotaKelompok" value="${escapeHtml(row.anggota_kelompok || '')}">

              <label class="form-label">Identitas Diri</label>
              <select class="form-select" name="identitasDiri">
                <option value="KTP" ${row.identitas_diri === 'KTP' ? 'selected' : ''}>KTP</option>
                <option value="Kartu Mahasiswa" ${row.identitas_diri === 'Kartu Mahasiswa' ? 'selected' : ''}>Kartu Mahasiswa</option>
                <option value="Surat Keterangan Domisili" ${row.identitas_diri === 'Surat Keterangan Domisili' ? 'selected' : ''}>Surat Keterangan Domisili</option>
              </select>

              <label class="form-label">Upload Identitas Diri (opsional)</label>
              <input class="form-input" type="file" name="fotoIdentitas">
              ${row.foto_identitas ? `<div class="current-file">File saat ini: <img class="thumb" src="/uploads/${encodeURIComponent(row.foto_identitas)}" width="100" alt="identitas"></div>` : ''}
            </section>

            <section class="section profil">
              <h3 class="subheading">Profil Inovasi</h3>
              <label class="form-label">Bidang Inovasi</label>
              ${bidangCheckboxHTML}

              <label class="form-label">Judul/Nama Produk</label>
              <input class="form-input" type="text" name="namaProduk" value="${escapeHtml(row.nama_produk || '')}">

              <label class="form-label">Latar Belakang</label>
              <input class="form-input" type="text" name="latarProduk" value="${escapeHtml(row.latar_belakang || '')}">

              <label class="form-label">Tujuan</label>
              <input class="form-input" type="text" name="tujuanProduk" value="${escapeHtml(row.tujuan || '')}">

              <label class="form-label">Uraikan Inovasi</label>
              <input class="form-input" type="text" name="uraianInovasi" value="${escapeHtml(row.uraian || '')}">
            </section>

            <section class="section pendukung">
              <h3 class="subheading">Data Pendukung</h3>

              <label class="form-label">Pas Foto (opsional)</label>
              <input class="form-input" type="file" name="foto">
              ${row.foto ? `<div class="current-file">File saat ini: <img class="thumb" src="/uploads/${encodeURIComponent(row.foto)}" width="100" alt="pas foto"></div>` : ''}

              <br>

              <label class="form-label">Foto Produk (opsional)</label>
              <input class="form-input" type="file" name="fotoProduk" multiple>
              ${fotoProdukHTML}

              <br>

              <label class="form-label">Video Produk (Link YouTube)</label>
              <input class="form-input" type="text" name="videoProduk" value="${escapeHtml(row.video_produk || '')}">

              <label class="form-label">Legalitas (opsional)</label>
              <input class="form-input" type="file" name="legalitas">
              ${row.legalitas ? `<div class="current-file">File saat ini: <a class="link" href="/uploads/${encodeURIComponent(row.legalitas)}" target="_blank">${escapeHtml(row.legalitas)}</a></div>` : ''}

              <label class="form-label">Inovasi yang Dihasilkan</label>
              <select class="form-select" name="inovasiYangDihasilkan">
                <option value="Sudah Dikomersilkan/Dipasarkan" ${row.inovasi_yang_dihasilkan === 'Sudah Dikomersilkan/Dipasarkan' ? 'selected' : ''}>Sudah Dikomersilkan/Dipasarkan</option>
                <option value="Digunakan Hanya dalam Kelompok/Komunitas" ${row.inovasi_yang_dihasilkan === 'Digunakan Hanya dalam Kelompok/Komunitas' ? 'selected' : ''}>Digunakan Hanya dalam Kelompok/Komunitas</option>
                <option value="Prototipe/Rancangan" ${row.inovasi_yang_dihasilkan === 'Prototipe/Rancangan' ? 'selected' : ''}>Prototipe/Rancangan</option>
              </select>

              <div style="margin-top:12px">
                <button type="submit">Update Data</button>
                <a class="btn-link" href="/dashboard/data" style="margin-left:12px">Batal</a>
              </div>
            </section>
          </form>
        </div>
      `;

      res.send(renderLayout('Edit Pendaftaran', body));
    });
  });
});

// Hapus satu foto produk
router.get('/lampiran/delete/:id', isAuthenticated, (req, res) => {
  const fotoId = req.params.id;

  db.query('SELECT * FROM foto_produk WHERE id = ?', [fotoId], (err, fotoRows) => {
    if (err) {
      console.error('Error ambil foto_produk:', err);
      return res.send(`<div class="error-box">Gagal ambil data foto: ${escapeHtml(err?.message || err)}</div>`);
    }
    if (!fotoRows || fotoRows.length === 0) {
      return res.send(`<div class="error-box">Foto tidak ditemukan.</div>`);
    }

    const foto = fotoRows[0];
    const pendaftaranId = foto.pendaftaran_id;
    const filename = foto.filename;

    db.query('SELECT user_id FROM pendaftaran WHERE id = ?', [pendaftaranId], (err2, pdRows) => {
      if (err2) {
        console.error('Error ambil pendaftaran:', err2);
        return res.send(`<div class="error-box">Gagal verifikasi pemilik data.</div>`);
      }
      if (!pdRows || pdRows.length === 0) {
        return res.send(`<div class="error-box">Data pendaftaran terkait tidak ditemukan.</div>`);
      }

      const ownerId = pdRows[0].user_id;

      if (req.session.userId !== ownerId && req.session.role !== 'admin') {
        return res.send(`<div class="error-box">Anda tidak berhak menghapus foto ini.</div>`);
      }

      db.query('DELETE FROM foto_produk WHERE id = ?', [fotoId], (err3, result) => {
        if (err3) {
          console.error('Error hapus foto_produk:', err3);
          return res.send(`<div class="error-box">Gagal hapus foto: ${escapeHtml(err3.message)}</div>`);
        }

        if (filename) {
          const filePath = path.join(process.cwd(), 'uploads', filename);
          if (fs.existsSync(filePath)) {
            fs.unlink(filePath, (unlinkErr) => {
              if (unlinkErr) console.error('Gagal hapus file fisik:', unlinkErr);
              const back = req.get('Referer') || (req.session.role === 'admin' ? `/admin/lampiran/${pendaftaranId}` : `/edit/${pendaftaranId}`);
              return res.redirect(back);
            });
            return;
          }
        }

        const back = req.get('Referer') || (req.session.role === 'admin' ? `/admin/lampiran/${pendaftaranId}` : `/edit/${pendaftaranId}`);
        return res.redirect(back);
      });
    });
  });
});

module.exports = router;
