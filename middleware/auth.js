// middleware/auth.js  (tambahkan export isJuri)
function isAuthenticated(req, res, next) {
  if (!req.session.userId) return res.redirect("/login.html");
  next();
}

function isAdmin(req, res, next) {
  if (!req.session.userId || req.session.role !== "admin") {
    return res.send(`<div class="error-box">Akses ditolak. Hanya admin yang boleh mengakses halaman ini.</div>`);
  }
  next();
}

function isJuri(req, res, next) {
  if (!req.session.userId || req.session.role !== "juri") {
    return res.send(`<div class="error-box">Akses ditolak. Hanya Juri yang boleh mengakses halaman ini.</div>`);
  }
  next();
}

module.exports = {
  isAuthenticated,
  isAdmin,
  isJuri
};
