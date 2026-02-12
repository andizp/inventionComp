// routes/auth.routes.js
const express = require("express");
const router = express.Router();
const path = require("path");

const db = require("../scripts/db.js");
const bcrypt = require("bcrypt");
const { renderLayout, escapeHtml } = require("../helpers/render.helper");

// login/register routes (sama persis dengan aslinya)
router.post("/register", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.send(`<div class="error-box">Username dan password harus diisi.</div>`);
  
  const hashedPassword = bcrypt.hashSync(password, 10);
  
  db.query("INSERT INTO users (username, password) VALUES (?, ?)", [username, hashedPassword], (
    err, result) => {
      if (err) {
        return res.send(`<div class="error-box">Username sudah terdaftar.</div>`);
      }
      res.send(`<div class="success-box">Registrasi berhasil. Silakan <a class="link" href="/login.html">login</a>.</div>`);
  });
});

router.post("/login", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.send(`<div class="error-box">Username dan password harus diisi.</div>`);
  }

  db.query("SELECT * FROM users WHERE username = ?", [username], (err, results) => {
    if (err) {
      console.error("Error login:", err);
      return res.send(`<div class="error-box">Terjadi kesalahan saat login.</div>`);
    }

    if (!results.length) {
      return res.send(`<div class="error-box">Username atau password salah.</div>`);
    }

    const user = results[0];
    if (!bcrypt.compareSync(password, user.password)) {
      return res.send(`<div class="error-box">Username atau password salah.</div>`);
    }

    // --- Simpan userId dan role di session ---
    req.session.userId = user.id;
    req.session.role = user.role;
    req.session.username = user.username; 

    res.redirect("/dashboard");
  });
});

const { isAuthenticated } = require("../middleware/auth");

// route dashboard (kembali ke file static dashboard.html, gunakan project root)
router.get("/dashboard", isAuthenticated, (req, res) => {
  res.sendFile(path.join(process.cwd(), "dashboard.html"));
});

router.get("/session", (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Belum login" });
  }

  db.query("SELECT id, username, role FROM users WHERE id = ? LIMIT 1", [req.session.userId], (err, results) => {
    if (err) {
      console.error("Error ambil session user:", err);
      return res.status(500).json({ error: "Terjadi kesalahan" });
    }
    if (!results || results.length === 0) {
      return res.status(404).json({ error: "User tidak ditemukan" });
    }

    const user = results[0];
    res.json({
      userId: user.id,
      role: user.role,
      username: user.username
    });
  });
});

router.get("/logout", (req, res) => {
  req.session.destroy();
  res.redirect("/login.html");
});

module.exports = router;
