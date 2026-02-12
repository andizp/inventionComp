// middleware/upload.js
const multer = require("multer");
const path = require("path");
const fs = require("fs");

// Pastikan folder uploads ada (jika belum dibuat di app.js)
const uploadsDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/");
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

module.exports = upload;
