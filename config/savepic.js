// config/cloudinary.js
const path = require('path');

module.exports = {
  // base URL path (relative) untuk gambar/file yang disimpan secara lokal
  baseUrl: '/pictures',
  // absolute path folder di filesystem
  picturesFolder: path.join(__dirname, '..', 'pictures')
};
