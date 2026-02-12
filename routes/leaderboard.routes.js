// routes/leaderboard.routes.js
const express = require('express');
const router = express.Router();
const db = require('../scripts/db.js');
const ExcelJS = require('exceljs');
const { isAdmin, isAuthenticated } = require('../middleware/auth'); // pastikan tersedia
const { requirePhase } = require('../helpers/schedule.helper'); // helper jadwal
const { escapeHtml, renderLayout } = require('../helpers/render.helper'); // helper rendering



// Helper: query leaderboard (promise wrapper)
function queryLeaderboard() {
  return new Promise((resolve, reject) => {
    const sql = `
      SELECT
        p.id,
        p.user_id,
        p.nama AS nama_pendaftar,
        p.nama_produk,
        p.bidang,
        AVG(pn.skor_kreativitas) AS avg_kreativitas,
        AVG(pn.skor_usability) AS avg_usability,
        AVG(pn.skor_impact) AS avg_impact,
        AVG(pn.skor_kualitas) AS avg_kualitas,
        AVG(pn.skor_presentasi) AS avg_presentasi,
        AVG(pn.skor_total) AS avg_total,
        COUNT(pn.id) AS num_scores
      FROM pendaftaran p
      LEFT JOIN penilaian pn ON pn.pendaftaran_id = p.id
      GROUP BY p.id
      ORDER BY avg_total DESC, p.id ASC
    `;
    db.query(sql, (err, rows) => {
      if (err) return reject(err);
      resolve(rows || []);
    });
  });
}

// -------------------- Public leaderboard page --------------------
// Accessible if current phase is 'announcement' OR user is admin (so admin can preview)
router.get('/leaderboard', isAuthenticated, async (req, res) => {
  try {
    // check current phase: if announcement active OR admin allow
    // We'll query schedules table directly: if announcement phase active then show, or if admin show
    db.query(
      `SELECT slug FROM schedules WHERE enabled = 1 AND starts_at <= NOW() AND ends_at >= NOW() LIMIT 1`,
      async (err, rows) => {
        if (err) {
          console.error('leaderboard phase check error', err);
          return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Gagal cek jadwal: ${escapeHtml(err.message)}</div></div>`));
        }

        const currentSlug = (rows && rows[0]) ? rows[0].slug : null;
        const currentPublished = (rows && rows[0]) ? rows[0].published : 0;

        const allow = req.session.role === 'admin' || currentSlug === 'announcement' || currentPublished === 1;

        if (!allow) {
          return res.send(renderLayout('Leaderboard', `<div class="page"><div class="error-box">Leaderboard hanya ditampilkan saat fase Pengumuman atau untuk Admin.</div></div>`));
        }

        // ambil data leaderboard
        let rowsData = [];
        try { rowsData = await queryLeaderboard(); } catch(qe) {
          console.error('queryLeaderboard error', qe);
          return res.send(renderLayout('Error', `<div class="page"><div class="error-box">Gagal ambil leaderboard: ${escapeHtml(qe.message)}</div></div>`));
        }

        // render tabel lengkap (per baris: nama pendaftar, nama inovasi, bidang, avg tiap aspek, avg total, jumlah penilaian)
        const rowsHtml = rowsData.map((r, idx) => {
          const format = v => (v === null || v === undefined) ? '-' : (typeof v === 'number' ? Number(v).toFixed(2) : escapeHtml(String(v)));
          return `
            <tr>
              <td>${idx + 1}</td>
              <td>${escapeHtml(r.nama_pendaftar || '-')}</td>
              <td>${escapeHtml(r.nama_produk || '-')}</td>
              <td>${escapeHtml(r.bidang || '-')}</td>
              <td style="text-align:center">${format(r.avg_kreativitas)}</td>
              <td style="text-align:center">${format(r.avg_usability)}</td>
              <td style="text-align:center">${format(r.avg_impact)}</td>
              <td style="text-align:center">${format(r.avg_kualitas)}</td>
              <td style="text-align:center">${format(r.avg_presentasi)}</td>
              <td style="text-align:center">${format(r.avg_total)}</td>
              <td style="text-align:center">${r.num_scores || 0}</td>
            </tr>
          `;
        }).join('\n');

        const body = `
          <div class="page" style="max-width:1100px;margin:20px auto">
            <h2 class="heading">Leaderboard</h2>
            <p style="margin-bottom:12px">Menampilkan peringkat berdasarkan nilai rata-rata (Avg Total). ${req.session.role === 'admin' ? '<a class="btn-link" href="/admin/leaderboard/export">Export Excel</a>' : ''}</p>
            <div class="table-responsive">
              <table class="data-table" border="1" cellpadding="8" style="width:100%;border-collapse:collapse;">
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Pendaftar</th>
                    <th>Nama Inovasi</th>
                    <th>Bidang</th>
                    <th>Kreativitas</th>
                    <th>Usability</th>
                    <th>Impact</th>
                    <th>Kualitas</th>
                    <th>Presentasi</th>
                    <th>Avg Total</th>
                    <th>Jumlah Penilaian</th>
                  </tr>
                </thead>
                <tbody>
                  ${rowsHtml || '<tr><td colspan="11">Belum ada penilaian</td></tr>'}
                </tbody>
              </table>
            </div>
            <br><a class="btn-link" href="/dashboard.html">Kembali ke Dashboard</a>
          </div>
        `;
        res.send(renderLayout('Leaderboard', body));
      }
    );
  } catch (errOuter) {
    console.error('leaderboard page error', errOuter);
    res.send(renderLayout('Error', `<div class="page"><div class="error-box">Terjadi kesalahan: ${escapeHtml(errOuter.message)}</div></div>`));
  }
});

// -------------------- Admin: Export leaderboard to Excel --------------------
router.get('/admin/leaderboard/export', isAdmin, async (req, res) => {
  try {
    const rows = await queryLeaderboard();

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Leaderboard');

    sheet.columns = [
      { header: 'No', key: 'no', width: 6 },
      { header: 'ID Pendaftaran', key: 'id', width: 10 },
      { header: 'Pendaftar', key: 'nama_pendaftar', width: 28 },
      { header: 'Nama Inovasi', key: 'nama_produk', width: 40 },
      { header: 'Bidang', key: 'bidang', width: 20 },
      { header: 'Avg Kreativitas', key: 'avg_kreativitas', width: 15 },
      { header: 'Avg Usability', key: 'avg_usability', width: 15 },
      { header: 'Avg Impact', key: 'avg_impact', width: 15 },
      { header: 'Avg Kualitas', key: 'avg_kualitas', width: 15 },
      { header: 'Avg Presentasi', key: 'avg_presentasi', width: 15 },
      { header: 'Avg Total', key: 'avg_total', width: 12 },
      { header: 'Jumlah Penilaian', key: 'num_scores', width: 12 }
    ];

    rows.forEach((r, idx) => {
      sheet.addRow({
        no: idx + 1,
        id: r.id,
        nama_pendaftar: r.nama_pendaftar,
        nama_produk: r.nama_produk,
        bidang: r.bidang,
        avg_kreativitas: r.avg_kreativitas ? Number(r.avg_kreativitas).toFixed(2) : '',
        avg_usability: r.avg_usability ? Number(r.avg_usability).toFixed(2) : '',
        avg_impact: r.avg_impact ? Number(r.avg_impact).toFixed(2) : '',
        avg_kualitas: r.avg_kualitas ? Number(r.avg_kualitas).toFixed(2) : '',
        avg_presentasi: r.avg_presentasi ? Number(r.avg_presentasi).toFixed(2) : '',
        avg_total: r.avg_total ? Number(r.avg_total).toFixed(2) : '',
        num_scores: r.num_scores || 0
      });
    });

    // styling header row (sederhana)
    sheet.getRow(1).font = { bold: true };

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="leaderboard.xlsx"');

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('export leaderboard error', err);
    res.send(renderLayout('Error', `<div class="page"><div class="error-box">Gagal eksport: ${escapeHtml(err.message)}</div></div>`));
  }
});

// tambahkan ini di routes/leaderboard.routes.js (setelah queryLeaderboard fn)
router.get('/api/leaderboard', async (req, res) => {
  try {
    const rows = await queryLeaderboard();
    const out = (rows || []).map((r, idx) => ({
      rank: idx + 1,
      id: r.id,
      user_id: r.user_id,
      nama_pendaftar: r.nama_pendaftar,
      nama_produk: r.nama_produk,
      bidang: r.bidang,
      avg_kreativitas: r.avg_kreativitas !== null ? Number(r.avg_kreativitas) : null,
      avg_usability: r.avg_usability !== null ? Number(r.avg_usability) : null,
      avg_impact: r.avg_impact !== null ? Number(r.avg_impact) : null,
      avg_kualitas: r.avg_kualitas !== null ? Number(r.avg_kualitas) : null,
      avg_presentasi: r.avg_presentasi !== null ? Number(r.avg_presentasi) : null,
      avg_total: r.avg_total !== null ? Number(r.avg_total) : null,
      num_scores: r.num_scores || 0
    }));
    res.json(out);
  } catch (err) {
    console.error('/api/leaderboard error', err);
    res.status(500).json({ error: 'Gagal ambil leaderboard', detail: err.message });
  }
});


module.exports = router;
