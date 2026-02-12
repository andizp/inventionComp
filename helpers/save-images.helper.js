// helpers/save-image.helper.js
const fs = require("fs");
const path = require("path");

function ensureUploads() {
  const uploadsDir = path.join(process.cwd(), "uploads");
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir);
  }
}

function removeFileIfExists(filename) {
  if (!filename) return;
  const filePath = path.join(process.cwd(), "uploads", filename);
  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch (e) {
      console.error("Gagal hapus file:", filename, e);
    }
  }
}

module.exports = {
  ensureUploads,
  removeFileIfExists
};
