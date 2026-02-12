// app.js
const express = require("express");
const path = require("path");
const fs = require("fs");
const session = require("express-session");

// project root (agar route lain bisa menggunakan file static/HTML seperti semula)
const projectRoot = __dirname;

const app = express();
const port = process.env.PORT || 3000;

// buat folder uploads jika belum ada (sama seperti semula)
if (!fs.existsSync(path.join(projectRoot, "uploads"))) {
  fs.mkdirSync(path.join(projectRoot, "uploads"));
}

// Middleware global (static, urlencoded, session)
app.use(express.static(projectRoot));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: "rahasia_super",
  resave: false,
  saveUninitialized: true,
  cookie: { secure: false }
}));

// inisialisasi config tambahan (mis. folder pictures) — opsional init
try {
  require("./config/pictures.init");
} catch (e) {
  // jika file config tidak diinginkan, lanjutkan
  // console.error('pictures.init error', e);
}

// mount routes
const authRoutes = require("./routes/auth.routes");
const pendaftaranRoutes = require("./routes/pendaftaran.routes");
const userRoutes = require("./routes/user.routes");
const adminRoutes = require("./routes/admin.routes");
const contentRoutes = require("./routes/content.routes");
const juriRoutes = require("./routes/juri.routes");
const notificationsRoutes = require("./routes/notifications.routes");
const schedulesRoutes = require("./routes/schedules.routes");
const leaderboardRoutes = require("./routes/leaderboard.routes");

app.use('/', leaderboardRoutes);
app.use("/", authRoutes);
app.use("/", notificationsRoutes);
app.use("/", pendaftaranRoutes);
app.use("/", userRoutes);
app.use("/", adminRoutes);
app.use('/', schedulesRoutes);
app.use("/", juriRoutes);
app.use("/", contentRoutes);

// health check 
app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}/login.html`);
});
