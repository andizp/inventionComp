// routes/schedules.routes.js
const express = require("express");
const router = express.Router();
const db = require("../scripts/db.js");
const { isAdmin } = require("../middleware/auth"); // sesuaikan path jika beda
const { checkAndFireAll } = require("../helpers/schedule.events");
const { isAuthenticated } = require("../middleware/auth");
const { escapeHtml, renderLayout } = require("../helpers/render.helper")
  ? require("../helpers/render.helper")
  : { escapeHtml: (s) => s, renderLayout: null };

// --- Admin: List + Form Create/Edit/Delete ---
// GANTI SELURUH handler GET /admin/schedules dengan kode ini
router.get('/admin/schedules', isAdmin, (req, res) => {
  db.query('SELECT * FROM schedules ORDER BY starts_at DESC', (err, rows) => {
    if (err) {
      return res.send(
        renderLayout
          ? renderLayout('Error', `<div class="page"><div class="error-box">Error: ${escapeHtml(err.message)}</div></div>`)
          : `Error: ${err.message}`
      );
    }

    // prepare rowsHtml (tabel daftar jadwal)
    const rowsHtml = (rows || []).map(r => {
      const starts = r.starts_at ? escapeHtml(new Date(r.starts_at).toLocaleString()) : '-';
      const ends = r.ends_at ? escapeHtml(new Date(r.ends_at).toLocaleString()) : '-';
      return `
        <tr>
          <td>${r.id}</td>
          <td>${escapeHtml(r.name)}</td>
          <td>${escapeHtml(r.slug)}</td>
          <td>${starts}</td>
          <td>${ends}</td>
          <td>${r.enabled ? 'Ya' : 'Tidak'}</td>
          <td>
            <a class="btn-link" href="/admin/schedules/edit/${r.id}">Edit</a>
            |
            <form method="POST" action="/admin/schedules/delete" style="display:inline" onsubmit="return confirm('Hapus schedule ini?')">
              <input type="hidden" name="id" value="${r.id}">
              <button type="submit">Hapus</button>
            </form>
            |
            <form method="POST" action="/admin/schedules/publish/${r.id}" style="display:inline">
              <input type="hidden" name="publish" value="${r.published ? '0' : '1'}">
              <button type="submit">${r.published ? 'Unpublish' : 'Publish'}</button>
            </form>
          </td>
        </tr>
      `;
    }).join('\n') || '<tr><td colspan="7" style="text-align:center">Belum ada jadwal</td></tr>';

    // Full page: form create + tabel daftar jadwal
    const body = `
      <div class="page" style="max-width:1100px;margin:20px auto;">
        <h2 class="heading">Kelola Jadwal / Tahapan Lomba</h2>

        <section style="background:#fff;padding:12px;border-radius:8px;border:1px solid var(--border);margin-bottom:16px;">
          <h3>Tambah Jadwal Baru</h3>
          <form method="POST" action="/admin/schedules/create" id="create-schedule-form">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <div><label>Nama</label><br><input name="name" required style="width:100%;padding:8px"></div>

              <!-- slug sekarang select + opsi other -->
              <div>
                <label>Slug (unik)</label><br>
                <select name="slug" id="slug-select" required style="width:100%;padding:8px">
                  <option value="registration">registration</option>
                  <option value="judging">judging</option>
                  <option value="announcement">announcement</option>
                  <option value="other">-- Lainnya (ketik manual) --</option>
                </select>
                <input type="text" name="slug_custom" id="slug-custom" placeholder="Masukkan slug unik" style="width:100%;padding:8px;margin-top:8px;display:none;">
              </div>

              <!-- datetime-local inputs -->
              <div>
                <label>Mulai</label><br>
                <input name="starts_at" id="starts_at" required type="datetime-local" style="width:100%;padding:8px">
              </div>
              <div>
                <label>Selesai</label><br>
                <input name="ends_at" id="ends_at" required type="datetime-local" style="width:100%;padding:8px">
              </div>

              <div>
                <label>Enabled</label><br>
                <select name="enabled"><option value="1" selected>Ya</option><option value="0">Tidak</option></select>
              </div>
            </div>
            <div style="margin-top:10px"><button type="submit">Simpan Jadwal</button></div>
          </form>
        </section>

        <section style="background:#fff;padding:12px;border-radius:8px;border:1px solid var(--border);">
          <h3>Daftar Jadwal</h3>
          <div class="table-responsive">
            <table border="1" cellpadding="8" style="width:100%;border-collapse:collapse;">
              <thead><tr><th>ID</th><th>Nama</th><th>Slug</th><th>Mulai</th><th>Selesai</th><th>Enabled</th><th>Aksi</th></tr></thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
          </div>
        </section>

        <br><a class="btn-link" href="/dashboard.html">Kembali ke Dashboard</a>
      </div>

      <script>
        // toggle input slug custom
        (function(){
          const sel = document.getElementById('slug-select');
          const custom = document.getElementById('slug-custom');
          sel.addEventListener('change', () => {
            if (sel.value === 'other') {
              custom.style.display = 'block';
              custom.required = true;
            } else {
              custom.style.display = 'none';
              custom.required = false;
            }
          });
          const form = document.getElementById('create-schedule-form');
          form.addEventListener('submit', (e) => {
            if (sel.value === 'other') {
              const existing = form.querySelector('input[name="slug_override"]');
              if (existing) existing.remove();
              const h = document.createElement('input');
              h.type = 'hidden';
              h.name = 'slug';
              h.value = document.getElementById('slug-custom').value.trim();
              form.appendChild(h);
              sel.disabled = true;
            }
          });
        })();
      </script>
    `;

    res.send(renderLayout ? renderLayout('Kelola Jadwal', body) : body);
  });
});

// publish/unpublish schedule (admin)
router.post("/admin/schedules/publish/:id", isAdmin, (req, res) => {
  const id = req.params.id;
  const publish = req.body.publish === "1" ? 1 : 0;
  db.query(
    "UPDATE schedules SET published = ?, updated_at = NOW() WHERE id = ?",
    [publish, id],
    (err) => {
      if (err)
        return res.send(
          renderLayout(
            "Error",
            `<div class="error-box">Gagal update: ${escapeHtml(
              err.message
            )}</div>`
          )
        );
      if (publish === 1) {
        // buat event 'leaderboard_published' (markEventFired) and create notification
        const {
          markEventFired,
          createNotification,
        } = require("../helpers/schedule.events");
        markEventFired(id, "leaderboard_published", () => {
          // ambil schedule name for text
          db.query(
            "SELECT name FROM schedules WHERE id = ? LIMIT 1",
            [id],
            (err2, rows) => {
              const name = rows && rows[0] ? rows[0].name : "Pengumuman";
              createNotification({
                user_id: null,
                target_role: null,
                title: `${name} - Leaderboard Dipublikasikan`,
                body: `Leaderboard telah dipublikasikan oleh admin. Silakan cek halaman Leaderboard.`,
                type: "announcement",
              });
              res.redirect("/admin/schedules");
            }
          );
        });
      } else {
        res.redirect("/admin/schedules");
      }
    }
  );
});

// create
router.post("/admin/schedules/create", isAdmin, (req, res) => {
  let { name, slug, slug_custom, starts_at, ends_at, enabled } = req.body;

  // jika client mengirim slug_custom (dari opsi other), gunakan itu
  if ((!slug || slug === "other") && req.body.slug_custom) {
    slug = req.body.slug_custom.trim();
  }

  if (!name || !slug || !starts_at || !ends_at) {
    return res.send(
      renderLayout
        ? renderLayout(
            "Error",
            `<div class="page"><div class="error-box">Semua field harus diisi.</div></div>`
          )
        : "Semua field harus diisi."
    );
  }

  // helper: ubah "YYYY-MM-DDTHH:MM" menjadi "YYYY-MM-DD HH:MM:SS"
  function toSqlDatetime(dtLocal) {
    if (!dtLocal) return null;
    if (dtLocal.indexOf("T") === -1) {
      return dtLocal.length === 16 ? dtLocal + ":00" : dtLocal;
    }
    const parts = dtLocal.split("T");
    let time = parts[1];
    if (time.length === 5) time = time + ":00";
    return `${parts[0]} ${time}`;
  }

  const startsAtSql = toSqlDatetime(starts_at);
  const endsAtSql = toSqlDatetime(ends_at);

  // validasi: ends_at harus > starts_at
  const startsDate = new Date(startsAtSql);
  const endsDate = new Date(endsAtSql);
  if (!isNaN(startsDate) && !isNaN(endsDate) && startsDate >= endsDate) {
    return res.send(
      renderLayout
        ? renderLayout(
            "Error",
            `<div class="page"><div class="error-box">Waktu selesai harus lebih besar dari waktu mulai.</div></div>`
          )
        : "Waktu selesai harus lebih besar dari waktu mulai."
    );
  }

  // optional: cek unik slug (supaya tidak ada duplikat)
  db.query(
    "SELECT id FROM schedules WHERE slug = ? LIMIT 1",
    [slug],
    (errCheck, rowsCheck) => {
      if (errCheck)
        return res.send(
          renderLayout
            ? renderLayout(
                "Error",
                `<div class="page"><div class="error-box">Gagal: ${escapeHtml(
                  errCheck.message
                )}</div></div>`
              )
            : `Error: ${errCheck.message}`
        );
      if (rowsCheck && rowsCheck.length > 0) {
        return res.send(
          renderLayout
            ? renderLayout(
                "Error",
                `<div class="page"><div class="error-box">Slug sudah digunakan. Gunakan slug lain.</div></div>`
              )
            : "Slug sudah digunakan."
        );
      }

      db.query(
        "INSERT INTO schedules (name, slug, starts_at, ends_at, enabled, created_at) VALUES (?, ?, ?, ?, ?, NOW())",
        [name, slug, startsAtSql, endsAtSql, enabled ? 1 : 0],
        (err, result) => {
          if (err)
            return res.send(
              renderLayout
                ? renderLayout(
                    "Error",
                    `<div class="page"><div class="error-box">Gagal simpan: ${escapeHtml(
                      err.message
                    )}</div></div>`
                  )
                : `Error: ${err.message}`
            );

          // berhasil insert -> dapatkan id baru
          const newId = result && result.insertId ? result.insertId : null;

          // require helper(s) lokal supaya tidak bergantung pada top-of-file (aman)
          const {
            checkAndFireAll,
            markEventFired,
          } = require("../helpers/schedule.events");

          // 1) tandai event 'created' di schedule_events (opsional, tetapi berguna)
          if (newId) {
            markEventFired(newId, "created", (errMark) => {
              if (errMark) {
                // ignore duplicate atau log error
                console.error("markEventFired(created) err", errMark);
              }
              // 2) jalankan checkAndFireAll segera agar event lain (started / deadline_warning) diproses
              const hours = Number(process.env.DEADLINE_WARNING_HOURS || 24);
              checkAndFireAll(
                { deadlineWarningHours: hours },
                (errCheckAll) => {
                  if (errCheckAll)
                    console.error(
                      "checkAndFireAll after create err",
                      errCheckAll
                    );
                  // selesai — redirect ke admin schedules
                  return res.redirect("/admin/schedules");
                }
              );
            });
          } else {
            // tidak dapat insertId (tidak umum) — tetap panggil checkAndFireAll dan redirect
            const hours = Number(process.env.DEADLINE_WARNING_HOURS || 24);
            checkAndFireAll({ deadlineWarningHours: hours }, (errCheckAll) => {
              if (errCheckAll)
                console.error("checkAndFireAll after create err", errCheckAll);
              return res.redirect("/admin/schedules");
            });
          }
        }
      );
    }
  );
});

// delete
router.post("/admin/schedules/delete", isAdmin, (req, res) => {
  const id = req.body.id;
  db.query("DELETE FROM schedules WHERE id = ?", [id], (err) => {
    if (err)
      return res.send(
        renderLayout
          ? renderLayout(
              "Error",
              `<div class="page"><div class="error-box">Gagal hapus: ${escapeHtml(
                err.message
              )}</div></div>`
            )
          : `Error: ${err.message}`
      );
    res.redirect("/admin/schedules");
  });
});

// edit form
router.get("/admin/schedules/edit/:id", isAdmin, (req, res) => {
  const id = req.params.id;
  db.query(
    "SELECT * FROM schedules WHERE id = ? LIMIT 1",
    [id],
    (err, rows) => {
      if (err || !rows || rows.length === 0)
        return res.send(
          renderLayout
            ? renderLayout(
                "Error",
                `<div class="page"><div class="error-box">Data tidak ditemukan</div></div>`
              )
            : "Not found"
        );
      const s = rows[0];

      // helper: ubah 'YYYY-MM-DD HH:MM:SS' atau ISO jadi 'YYYY-MM-DDTHH:MM' untuk input datetime-local
      function toDatetimeLocalValue(dt) {
        if (!dt) return "";
        // dt might be string like '2025-12-10 14:30:00' or Date
        let y, mo, d, hh, mm;
        if (typeof dt === "string") {
          const m = dt.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
          if (m) {
            y = m[1];
            mo = m[2];
            d = m[3];
            hh = m[4];
            mm = m[5];
            return `${y}-${mo}-${d}T${hh}:${mm}`;
          }
          // fallback to Date parse
          const D = new Date(dt);
          if (!isNaN(D)) {
            const pad = (n) => String(n).padStart(2, "0");
            return `${D.getFullYear()}-${pad(D.getMonth() + 1)}-${pad(
              D.getDate()
            )}T${pad(D.getHours())}:${pad(D.getMinutes())}`;
          }
          return "";
        } else if (dt instanceof Date) {
          const pad = (n) => String(n).padStart(2, "0");
          return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(
            dt.getDate()
          )}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
        }
        return "";
      }

      const startsVal = toDatetimeLocalValue(s.starts_at);
      const endsVal = toDatetimeLocalValue(s.ends_at);

      // build slug select with "other" option
      const slugOptions = ["registration", "judging", "announcement"];
      const slugSelectHtml = `
      <select name="slug" id="slug-select-edit" required style="width:100%;padding:8px">
        ${slugOptions
          .map(
            (opt) =>
              `<option value="${opt}"${
                s.slug === opt ? " selected" : ""
              }>${opt}</option>`
          )
          .join("")}
        <option value="other"${
          slugOptions.includes(s.slug) ? "" : " selected"
        }>-- Lainnya (ketik manual) --</option>
      </select>
      <input type="text" name="slug_custom" id="slug-custom-edit" placeholder="Masukkan slug unik" style="width:100%;padding:8px;margin-top:8px;${
        slugOptions.includes(s.slug) ? "display:none;" : "display:block;"
      }" value="${slugOptions.includes(s.slug) ? "" : escapeHtml(s.slug)}">
    `;

      const body = `
      <div class="page" style="max-width:800px;margin:20px auto">
        <h2 class="heading">Edit Jadwal</h2>
        <form method="POST" action="/admin/schedules/edit/${
          s.id
        }" id="edit-schedule-form">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <div><label>Nama</label><br><input name="name" value="${escapeHtml(
              s.name
            )}" style="width:100%;padding:8px" required></div>
            <div><label>Slug</label><br>${slugSelectHtml}</div>
            <div><label>Mulai</label><br><input name="starts_at" value="${startsVal}" type="datetime-local" style="width:100%;padding:8px" required></div>
            <div><label>Selesai</label><br><input name="ends_at" value="${endsVal}" type="datetime-local" style="width:100%;padding:8px" required></div>
            <div><label>Enabled</label><br><select name="enabled"><option value="1"${
              s.enabled ? " selected" : ""
            }>Ya</option><option value="0"${
        !s.enabled ? " selected" : ""
      }>Tidak</option></select></div>
          </div>
          <div style="margin-top:12px"><button type="submit">Simpan Perubahan</button> <a class="btn-link" href="/admin/schedules">Batal</a></div>
        </form>
      </div>

      <script>
        (function(){
          const sel = document.getElementById('slug-select-edit');
          const custom = document.getElementById('slug-custom-edit');
          sel.addEventListener('change', () => {
            if (sel.value === 'other') {
              custom.style.display = 'block';
              custom.required = true;
            } else {
              custom.style.display = 'none';
              custom.required = false;
            }
          });

          const form = document.getElementById('edit-schedule-form');
          form.addEventListener('submit', () => {
            if (sel.value === 'other') {
              // ensure server receives slug from slug_custom: create hidden input 'slug' with custom value
              const existing = form.querySelector('input[name="slug_override"]');
              if (existing) existing.remove();
              const h = document.createElement('input');
              h.type = 'hidden';
              h.name = 'slug';
              h.value = document.getElementById('slug-custom-edit').value.trim();
              h.name = 'slug_override';
              form.appendChild(h);
              sel.disabled = true;
            }
          });
        })();
      </script>
    `;
      res.send(renderLayout ? renderLayout("Edit Jadwal", body) : body);
    }
  );
});

// edit save
router.post("/admin/schedules/edit/:id", isAdmin, (req, res) => {
  const id = req.params.id;
  let { name, slug, slug_custom, starts_at, ends_at, enabled } = req.body;

  // jika ada slug_override atau slug_custom, prioritaskan
  if ((!slug || slug === "other") && req.body.slug_custom) {
    slug = req.body.slug_custom.trim();
  }
  if (req.body.slug_override) {
    // in edit form we added slug_override hidden input — prioritize it
    slug = req.body.slug_override;
  }

  function toSqlDatetime(dtLocal) {
    if (!dtLocal) return null;
    if (dtLocal.indexOf("T") === -1) {
      return dtLocal.length === 16 ? dtLocal + ":00" : dtLocal;
    }
    const parts = dtLocal.split("T");
    let time = parts[1];
    if (time.length === 5) time = time + ":00";
    return `${parts[0]} ${time}`;
  }

  const startsAtSql = toSqlDatetime(starts_at);
  const endsAtSql = toSqlDatetime(ends_at);

  db.query(
    "UPDATE schedules SET name = ?, slug = ?, starts_at = ?, ends_at = ?, enabled = ?, updated_at = NOW() WHERE id = ?",
    [name, slug, startsAtSql, endsAtSql, enabled ? 1 : 0, id],
    (err) => {
      if (err)
        return res.send(
          renderLayout
            ? renderLayout(
                "Error",
                `<div class="page"><div class="error-box">Gagal update: ${escapeHtml(
                  err.message
                )}</div></div>`
              )
            : `Error: ${err.message}`
        );
      res.redirect("/admin/schedules");
    }
  );
});

// --- Public API: get current active phase (JSON) ---
router.get("/api/schedules/current", (req, res) => {
  db.query(
    "SELECT id, name, slug, starts_at, ends_at FROM schedules WHERE enabled = 1 AND starts_at <= NOW() AND ends_at >= NOW() ORDER BY starts_at LIMIT 1",
    (err, rows) => {
      if (err)
        return res
          .status(500)
          .json({ error: "Gagal ambil jadwal", detail: err.message });
      if (!rows || rows.length === 0) return res.json(null);
      res.json(rows[0]);
    }
  );
});

// API: list all schedules (for admin UI or client)
router.get("/api/schedules", (req, res) => {
  db.query(
    "SELECT id, name, slug, starts_at, ends_at, enabled FROM schedules ORDER BY starts_at DESC",
    (err, rows) => {
      if (err)
        return res
          .status(500)
          .json({ error: "Gagal ambil jadwal", detail: err.message });
      res.json(rows);
    }
  );
});

// endpoint yang dipanggil client (header-footer) untuk memastikan event fired (idempotent)
router.post("/api/schedules/check-and-fire", isAuthenticated, (req, res) => {
  // ambil nilai dari body jika ada, fallback ke env atau 24
  const raw =
    req.body?.deadlineWarningHours ?? process.env.DEADLINE_WARNING_HOURS ?? 24;
  const hours = Number(raw);
  const deadlineWarningHours = Number.isFinite(hours) && hours > 0 ? hours : 24;

  checkAndFireAll({ deadlineWarningHours }, (err, result) => {
    if (err)
      return res.status(500).json({
        error: "Gagal proses jadwal",
        detail: err.message,
      });

    // result null / undefined → berarti belum ada schedule di DB
    if (!result || !result.scheduleExist) {
      return res.json({
        ok: true,
        schedule: null,
        message: "Belum ada jadwal yang diset admin, tidak ada proses.",
      });
    }

    res.json({ ok: true, result });
  });
});

module.exports = router;
