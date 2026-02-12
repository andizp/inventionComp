document.addEventListener("DOMContentLoaded", () => {
  (async function(){
    try {
      const res = await fetch('/api/schedules/current', { credentials: 'same-origin' });
      if (!res.ok) return; // leave form as-is
      const phase = await res.json();
      if (!phase || phase.slug !== 'registration') {
        // hide or disable form and show message
        const form = document.getElementById('formPendaftaran');
        if (form) {
          form.style.display = 'none';
          const container = document.createElement('div');
          container.className = 'info-box';
          container.style.margin = '20px';
          container.innerHTML = '<p><strong>Pendaftaran ditutup.</strong> Saat ini bukan periode pendaftaran. Silakan cek pengumuman atau hubungi panitia.</p>';
          form.parentNode.insertBefore(container, form);
        }
      }
    } catch(e) {
      // ignore network errors, keep form visible
      console.error('schedules check error', e);
    }
  })();
  
  // preview gambar (input name/id tetap seperti di HTML)
  const previewImage = (inputId, imgId) => {
    const input = document.getElementById(inputId);
    const img = document.getElementById(imgId);
    if (input && img) {
      input.addEventListener("change", () => {
        if (input.files && input.files[0]) {
          img.src = URL.createObjectURL(input.files[0]);
          img.style.display = "block";
        }
      });
    }
  };

  previewImage("foto", "previewFoto");
  previewImage("fotoIdentitas", "previewIdentitas");
  previewImage("fotoProduk", "previewProduk");

  // preview nama file (legalitas)
  const previewFileName = (inputId, spanId) => {
    const input = document.getElementById(inputId);
    const span = document.getElementById(spanId);
    if (input && span) {
      input.addEventListener("change", () => {
        if (input.files && input.files.length > 0) {
          span.innerText = input.files[0].name;
        } else {
          span.innerText = "";
        }
      });
    }
  };
  previewFileName("legalitas", "previewLegalitas");

  // submit form -> kirim ke /pendaftaran (sesuai server.js)
  const form = document.getElementById("formPendaftaran");
  const hasilDiv = document.getElementById("hasil");

  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const formData = new FormData(form);

    try {
      const res = await fetch("/daftar", {
        method: "POST",
        body: formData
      });

      const text = await res.text();
      // tampilkan respon server (redirect biasanya, tapi server meng-redirect; fetch menangkap html)
      hasilDiv.innerHTML = text;
    } catch (err) {
      hasilDiv.innerHTML = `<p style="color:red;">Error: ${err.message}</p>`;
    }
  });
});
