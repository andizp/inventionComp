// scripts/db.js
const mysql = require("mysql2");

// buat pool
const pool = mysql.createPool({
  host: "127.0.0.1",
  user: "root",
  password: "",
  database: "invention_db",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  port: 3306,
  connectTimeout: 20000
});

// optional: test ping saat start
pool.getConnection((err, conn) => {
  if (err) {
    console.error("Gagal konek ke MySQL:", err);
  } else {
    conn.ping(pingErr => {
      if (pingErr) {
        console.error("MYsql Ping error:", pingErr);
      } else {
        console.log("Terkoneksi ke MySQL (Pool)");
      }
      conn.release();
    });
  }
});

// gunakan pool.query langsung
module.exports = {
  query: (...args) => pool.query(...args),
  pool
};
