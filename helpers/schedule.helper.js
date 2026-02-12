// helpers/schedule.helper.js
const db = require('../scripts/db.js');

// Ambil fase yang aktif saat ini (enabled, starts_at <= NOW() <= ends_at)
function currentPhase(callback) {
  db.query(
    `SELECT * FROM schedules WHERE enabled = 1 AND starts_at <= NOW() AND ends_at >= NOW() ORDER BY starts_at LIMIT 1`,
    (err, rows) => {
      if (err) return callback(err);
      callback(null, (rows && rows[0]) ? rows[0] : null);
    }
  );
}

// Middleware factory: require current phase slug === provided slug
function requirePhase(slug) {
  return (req, res, next) => {
    db.query(
      `SELECT * FROM schedules WHERE enabled = 1 AND slug = ? AND starts_at <= NOW() AND ends_at >= NOW() LIMIT 1`,
      [slug],
      (err, rows) => {
        if (err) {
          console.error('requirePhase db error', err);
          return res.send(
            // using renderLayout from global scope in your routes; if not present change to res.status(500).send(...)
            typeof renderLayout === 'function' ?
              renderLayout('Error', `<div class="page"><div class="error-box">Error: ${escapeHtml(err.message)}</div></div>`) :
              `<div>Error: ${escapeHtml(err.message)}</div>`
          );
        }
        if (!rows || rows.length === 0) {
          // not in required phase
          return res.send(
            typeof renderLayout === 'function' ?
              renderLayout('Tidak Tersedia', `<div class="page"><div class="error-box">Fungsi ini tidak tersedia saat ini (bukan waktu ${escapeHtml(slug)}).</div></div>`) :
              `<div>Fungsi ini tidak tersedia saat ini (bukan waktu ${escapeHtml(slug)}).</div>`
          );
        }
        next();
      }
    );
  };
}

// Middleware: attach current phase info into req (optional)
function attachCurrentPhase(req, res, next) {
  db.query(
    `SELECT * FROM schedules WHERE enabled = 1 AND starts_at <= NOW() AND ends_at >= NOW() ORDER BY starts_at LIMIT 1`,
    (err, rows) => {
      req.currentPhase = (rows && rows[0]) ? rows[0] : null;
      next();
    }
  );
}

module.exports = {
  currentPhase,
  requirePhase,
  attachCurrentPhase
};
