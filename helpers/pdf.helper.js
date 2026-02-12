// helpers/pdf.helper.js
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

function generatePendaftaranPDF(res, id, row, fotos) {
  // set response headers untuk download PDF
  const filename = `bukti_pendaftaran_${id}.pdf`;
  res.setHeader('Content-disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-type', 'application/pdf');

  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  doc.pipe(res);

  // Judul
  doc.fontSize(16).text('FORMULIR PENDAFTARAN LOMBA INOVASI MASYARAKAT', { align: 'center' });
  doc.moveDown(0.5);
  doc.fontSize(10).fillColor('#333');
  doc.text(`NOMOR PESERTA : ${id}`, { align: 'left' });
  doc.moveDown(0.8);

  // Kolom data kiri-kanan (sederhana)
  const leftX = doc.x;
  const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const colGap = 12;
  const colWidth = (pageWidth - colGap) / 2;

  function writeLabelValue(label, value, opts = {}) {
    const yBefore = doc.y;
    doc.fontSize(9).fillColor('#555').text(label, { continued: true });
    doc.fontSize(10).fillColor('#000').text(' ' + (value || '-'));
    doc.moveDown(0.3);
  }

  writeLabelValue('Nama Inovator :', row.nama);
  writeLabelValue('Nomor HP/WA :', row.nomor_hp);
  writeLabelValue('Alamat Email :', row.email);
  writeLabelValue('Individu/Kelompok :', row.indi_kelom);
  writeLabelValue('Identitas Diri :', row.identitas_diri);

  doc.moveDown(0.6);

  if (row.foto) {
    const fotoPath = path.join(process.cwd(), 'uploads', row.foto);
    if (fs.existsSync(fotoPath)) {
      try {
        const imgW = 120;
        const imgH = 140;
        const currentY = doc.y;
        const rightX = doc.page.width - doc.page.margins.right - imgW;
        doc.image(fotoPath, rightX, currentY - 20, { fit: [imgW, imgH], align: 'right' });
        doc.moveDown(6);
      } catch (e) {
        console.error('Gagal render pas foto di PDF', e);
      }
    }
  }

  doc.moveDown(0.6);
  writeLabelValue('Bidang Inovasi :', row.bidang);
  writeLabelValue('Judul/Nama Produk Inovasi :', row.nama_produk);
  writeLabelValue('Latar Belakang Inovasi :', row.latar_belakang);
  writeLabelValue('Tujuan/Manfaat Inovasi :', row.tujuan);
  doc.moveDown(0.3);

  doc.fontSize(11).fillColor('#333').text('Uraian Inovasi:', { underline: false });
  doc.moveDown(0.1);
  doc.fontSize(10).fillColor('#000').text(row.uraian || '-', {
    align: 'left',
    indent: 6,
    lineGap: 3,
    width: pageWidth
  });

  doc.moveDown(0.6);
  writeLabelValue('Inovasi yang Dihasilkan :', row.inovasi_yang_dihasilkan);
  doc.moveDown(0.6);

  doc.fontSize(11).fillColor('#333').text('Foto Produk / Inovasi:', { underline: false });
  doc.moveDown(0.2);

  const maxPerRow = 2;
  const thumbW = (pageWidth - (maxPerRow - 1) * 10) / maxPerRow;
  let col = 0;
  fotos.forEach((f, idx) => {
    const fp = path.join(process.cwd(), 'uploads', f.filename);
    if (!fs.existsSync(fp)) return;
    const x = doc.page.margins.left + (thumbW + 10) * col;
    const y = doc.y;
    try {
      doc.image(fp, x, y, { fit: [thumbW, 120], align: 'center' });
      doc.fontSize(9).text(`Foto ${idx + 1}`, x, y + 122, { width: thumbW, align: 'center' });
    } catch (e) {
      console.error('Gagal masukkan foto produk ke PDF', e);
    }
    col++;
    if (col >= maxPerRow) {
      col = 0;
      doc.moveDown(7);
    }
  });
  doc.moveDown(2);

  writeLabelValue('Video Produk (Link) :', row.video_produk || '-');
  if (row.legalitas) {
    const legalPath = path.join(process.cwd(), 'uploads', row.legalitas);
    if (fs.existsSync(legalPath)) {
      doc.fontSize(11).text('Legalitas (file terlampir): ' + row.legalitas);
    } else {
      writeLabelValue('Legalitas :', row.legalitas || '-');
    }
  } else {
    writeLabelValue('Legalitas :', '-');
  }

  doc.moveDown(1);
  const waktuDaftar = row.created_at ? new Date(row.created_at).toLocaleString() : new Date().toLocaleString();
  doc.fontSize(9).fillColor('#666').text(`Waktu Pendaftaran : ${waktuDaftar}`);

  doc.moveDown(1.2);
  doc.fontSize(10).fillColor('#000').text('Terima kasih atas partisipasi anda dalam Lomba Inovasi Masyarakat Kota Pekanbaru Tahun 2025. Semoga Sukses.', { align: 'left' });

  doc.end();
}

module.exports = {
  generatePendaftaranPDF
};
