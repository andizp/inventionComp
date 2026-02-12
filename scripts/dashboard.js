// dashboard.js
// - listens for 'session-ready' event (or uses existing window.__SESSION_USER)
// - if user.role === 'admin' injects admin nav items, quick action, and loads announcements

(function () {
  const $ = (sel) => document.querySelector(sel);

  function injectAdminUI(user) {
    if (!user) return;

    const ul = $(".nav-list");

    // ---------- NAV ITEMS ----------
    if (ul) {
      // ADMIN nav (sama seperti sebelumnya)
      // bagian admin menu injection
      if (user.role === "admin") {
        if (!ul.querySelector(".admin-group")) {
          const li = document.createElement("li");
          li.className = "nav-item admin-group";
          li.setAttribute("role", "none");
          li.innerHTML = `
      <a class="nav-link" href="/admin/data" role="menuitem">Semua Data</a>
      <a class="nav-link" href="/admin/users" role="menuitem">Kelola User</a>
      <a class="nav-link" href="/admin/content" role="menuitem">Tambah Konten</a>
      <a class="nav-link" href="/admin/notifications" role="menuitem">Notifikasi</a>
      <a class="nav-link" href="/leaderboard" role="menuitem">Leaderboard</a>
    `;
          ul.appendChild(li);
        }
      }

      // JURI nav (baru)
      if (user.role === "juri") {
        if (!ul.querySelector(".juri-group")) {
          const li = document.createElement("li");
          li.className = "nav-item juri-group";
          li.setAttribute("role", "none");
          li.innerHTML = `
            <a class="nav-link" href="/juri/penilaian" role="menuitem">Penilaian</a>
            <a class="nav-link" href="/juri/hasil" role="menuitem">Hasil Penilaian</a>
          `;
          ul.appendChild(li);
        }
      }

      // If a user could be both (rare), optionally inject both — current code supports that
    }

    // ---------- QUICK ACTIONS ON DASHBOARD ----------
    const qa = $("#quickActions");
    if (qa) {
      // admin quick action (ke semua data)
      if (user.role === "admin" && !qa.querySelector(".admin-quick-action")) {
        const adminBtn = document.createElement("a");
        adminBtn.className = "action-btn admin-quick-action";
        adminBtn.href = "/admin/data";
        adminBtn.textContent = "Kelola Semua Data";
        qa.appendChild(adminBtn);
      }

      // juri quick action (ke daftar penilaian)
      if (user.role === "juri" && !qa.querySelector(".juri-quick-action")) {
        const juriBtn = document.createElement("a");
        juriBtn.className = "action-btn juri-quick-action";
        juriBtn.href = "/juri/penilaian";
        juriBtn.textContent = "Menu Penilaian (Juri)";
        qa.appendChild(juriBtn);
      }
    }

    // ---------- ANNOUNCEMENTS (optional) ----------
    // keep admin announcement fetch as before; for juri we can reuse same endpoint
    fetch("/api/announcements")
      .then((r) => (r.ok ? r.json() : null))
      .then((arr) => {
        if (Array.isArray(arr) && arr.length) {
          const area =
            $("#adminAnnouncement") || $("#announcementArea") || null;
          if (area) {
            area.innerHTML = arr
              .map(
                (a) =>
                  `<article class="announcement"><h3>${escapeHtml(
                    a.title
                  )}</h3><p>${escapeHtml(a.body)}</p></article>`
              )
              .join("");
          }
        }
      })
      .catch(() => {
        /* ignore errors */
      });
    // small fallback: hide pendaftar links juga dari dashboard injection
    (function hidePendaftarLinksForDashboard(user) {
      if (!user) return;
      if (user.role === "admin" || user.role === "juri") {
        const sel = [
          'a[href="/pendaftaran.html"]',
          'a[href="/dashboard/data"]',
        ];
        sel.forEach((s) =>
          document.querySelectorAll(s).forEach((a) => {
            const li = a.closest("li");
            if (li) li.remove();
            else a.style.display = "none";
          })
        );
      }
    })(user);
  }

  // small safe escape to avoid accidental injection if API returns HTML
  function escapeHtml(s) {
    if (!s) return "";
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // handler for session-ready event
  function onSessionReady(e) {
    const user = e && e.detail ? e.detail : window.__SESSION_USER || null;
    injectAdminUI(user);
  }

  // if session already fetched by header-footer, use it immediately
  if (typeof window.__SESSION_USER !== "undefined") {
    injectAdminUI(window.__SESSION_USER);
  }

  // also listen for future session-ready events
  document.addEventListener("session-ready", onSessionReady);
})();

// /scripts/dashboard.js
// Hero slider minimal: autoplay, prev/next, dots, swipe

(function () {
  function initHeroSlider(selector = "#heroSlider") {
    const root = document.querySelector(selector);
    if (!root) return;

    const slidesWrap = root.querySelector(".slides");
    const slides = Array.from(root.querySelectorAll(".slide"));
    const prevBtn = root.querySelector(".slider-btn.prev");
    const nextBtn = root.querySelector(".slider-btn.next");
    const dotsWrap = root.querySelector(".slider-dots");

    if (!slides.length) return;

    // create dots
    slides.forEach((s, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.index = i;
      if (i === 0) btn.classList.add("active");
      dotsWrap.appendChild(btn);
    });

    const dots = Array.from(dotsWrap.querySelectorAll("button"));
    let idx = 0;
    let animating = false;
    const total = slides.length;

    // move to index
    function goTo(n, instant = false) {
      if (animating) return;
      if (n < 0) n = total - 1;
      if (n >= total) n = 0;
      idx = n;
      const x = -idx * 100;
      if (instant) {
        slidesWrap.style.transition = "none";
      } else {
        slidesWrap.style.transition = "";
      }
      slidesWrap.style.transform = `translateX(${x}%)`;
      dots.forEach((d) => d.classList.remove("active"));
      if (dots[idx]) dots[idx].classList.add("active");
      if (instant) {
        // force reflow then re-enable transition
        void slidesWrap.offsetWidth;
        slidesWrap.style.transition = "";
      }
    }

    // next/prev
    function next() {
      goTo(idx + 1);
    }
    function prev() {
      goTo(idx - 1);
    }

    nextBtn && nextBtn.addEventListener("click", next);
    prevBtn && prevBtn.addEventListener("click", prev);

    // dot clicks
    dots.forEach((d) =>
      d.addEventListener("click", (e) => {
        const i = Number(e.currentTarget.dataset.index);
        goTo(i);
      })
    );

    // autoplay
    const autoplayAttr = root.dataset.autoplay;
    const interval = parseInt(root.dataset.interval, 10) || 4000;
    let timer = null;
    function startAutoplay() {
      if (autoplayAttr === "false") return;
      stopAutoplay();
      timer = setInterval(next, interval);
    }
    function stopAutoplay() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }

    root.addEventListener("mouseenter", stopAutoplay);
    root.addEventListener("mouseleave", startAutoplay);

    // basic touch support (swipe)
    let startX = null;
    let currentX = null;
    let isTouching = false;

    slidesWrap.addEventListener(
      "touchstart",
      (e) => {
        if (!e.touches || e.touches.length > 1) return;
        isTouching = true;
        startX = e.touches[0].clientX;
        currentX = startX;
        slidesWrap.style.transition = "none";
        stopAutoplay();
      },
      { passive: true }
    );

    slidesWrap.addEventListener(
      "touchmove",
      (e) => {
        if (!isTouching) return;
        currentX = e.touches[0].clientX;
        const dx = currentX - startX;
        const percent = (dx / root.clientWidth) * 100;
        const base = -idx * 100;
        slidesWrap.style.transform = `translateX(${base + percent}%)`;
      },
      { passive: true }
    );

    slidesWrap.addEventListener("touchend", () => {
      if (!isTouching) return;
      isTouching = false;
      const dx = currentX - startX;
      slidesWrap.style.transition = "";
      if (Math.abs(dx) > 40) {
        if (dx < 0) next();
        else prev();
      } else {
        goTo(idx, false);
      }
      startAutoplay();
    });

    // keyboard left/right when slider focused
    root.tabIndex = 0;
    root.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    });

    // init
    goTo(0, true);
    startAutoplay();
  }

  // init when DOM ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initHeroSlider());
  } else {
    initHeroSlider();
  }
})();

(async function () {
  async function loadContents() {
    try {
      const res = await fetch("/api/contents");
      if (!res.ok) return;
      const data = await res.json();
      const container = document.getElementById("dashboardContents");
      if (!container) return;
      container.innerHTML = data
        .map((item) => {
          return `
          <article class="card" data-id="${item.id}" data-title="${escapeHtml(
            item.title
          )}" data-desc="${escapeHtml(item.description || "")}" data-img="${
            item.imageUrl || ""
          }">
            ${
              item.imageUrl
                ? `<div class="card-image"><img src="${
                    item.imageUrl
                  }" alt="${escapeHtml(item.title)}"></div>`
                : ""
            }
            <div class="card-body">
              <h4 class="card-title">${escapeHtml(item.title)}</h4>
              <p class="card-excerpt">${escapeHtml(
                (item.description || "").slice(0, 150)
              )}${
            item.description && item.description.length > 150 ? "..." : ""
          }</p>
            </div>
          </article>
        `;
        })
        .join("");
      // attach click handlers
      // attach click handlers -> buka halaman konten penuh (bukan modal)
      document.querySelectorAll(".card").forEach((c) => {
        c.addEventListener("click", () => {
          const id = c.dataset.id;
          if (id) {
            // redirect ke route server /content/:id
            window.location.href = "/content/" + encodeURIComponent(id);
          }
        });
      });
    } catch (e) {
      console.error(e);
    }
  }
  function escapeHtml(s) {
    if (!s) return "";
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  document.getElementById("closeModal").addEventListener("click", () => {
    document.getElementById("contentModal").style.display = "none";
  });
  // close modal on outside click
  document.getElementById("contentModal").addEventListener("click", (e) => {
    if (e.target === document.getElementById("contentModal"))
      document.getElementById("contentModal").style.display = "none";
  });

  loadContents();

  // === Render leaderboard (dashboard-only) ===
// ====== Dashboard: conditional leaderboard rendering & auto-hide ======
(async function () {
  // helper: apakah fase sekarang announcement?
  async function isAnnouncementPhase() {
    try {
      const r = await fetch('/api/schedules/current', { credentials: 'same-origin' });
      if (!r.ok) return false;
      const cur = await r.json(); // null atau object {id, name, slug...}
      if (!cur) return false;
      return (String(cur.slug || '').toLowerCase() === 'announcement');
    } catch (e) {
      console.error('isAnnouncementPhase err', e);
      return false;
    }
  }

  // helper: apakah ada announcement bertipe leaderboard
  async function hasLeaderboardAnnouncement() {
    try {
      const r = await fetch('/api/announcements', { credentials: 'same-origin' });
      if (!r.ok) return false;
      const arr = await r.json();
      if (!Array.isArray(arr) || arr.length === 0) return false;
      return arr.some(a => (a.type === 'leaderboard') || (a.title && String(a.title).toLowerCase().includes('leaderboard')));
    } catch (e) {
      console.error('hasLeaderboardAnnouncement err', e);
      return false;
    }
  }

  // remove leaderboard container if present
  function removeLeaderboardContainer() {
    const container = document.getElementById('dashboardLeaderboard');
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
    }
  }

  // render leaderboard (same as sebelumnya) but only called when allowed
  async function renderLeaderboardOnDashboard() {
    try {
      // guard: only render on actual dashboard layout
      const main = document.getElementById('dashboardContents') || document.querySelector('.page') || null;
      if (!main) return;

      // permission check: announcement phase OR explicit leaderboard announcement
      const isPhase = await isAnnouncementPhase();
      const hasAnn = await hasLeaderboardAnnouncement();
      if (!(isPhase)) {
        // not allowed -> ensure removed
        removeLeaderboardContainer();
        return;
      }

      // fetch data
      const r = await fetch('/api/leaderboard', { credentials: 'same-origin' });
      if (!r.ok) {
        // if endpoint not available, remove container and exit
        console.warn('api/leaderboard returned not ok');
        removeLeaderboardContainer();
        return;
      }
      const data = await r.json();

      // create container if needed
      let container = document.getElementById('dashboardLeaderboard');
      if (!container) {
        container = document.createElement('div');
        container.id = 'dashboardLeaderboard';
        container.style.marginTop = '18px';
        // place before main content (if possible)
        const parent = main.parentNode || document.body;
        parent.insertBefore(container, main);
      }

      if (!Array.isArray(data) || data.length === 0) {
        container.innerHTML = `<div style="padding:12px;background:#fff;border-radius:8px;border:1px solid var(--border)"><strong>Leaderboard</strong><p>Belum ada penilaian.</p></div>`;
        return;
      }

      const rows = data.map((row, idx) => {
        const fmt = (v) => (v === null || v === undefined) ? '-' : (typeof v === 'number' ? v.toFixed(2) : String(v));
        return `
          <tr>
            <td>${idx + 1}</td>
            <td>${escapeHtml(row.nama_pendaftar || '-')}</td>
            <td>${escapeHtml(row.nama_produk || '-')}</td>
            <td>${escapeHtml(row.bidang || '-')}</td>
            <td style="text-align:center">${fmt(row.avg_kreativitas)}</td>
            <td style="text-align:center">${fmt(row.avg_usability)}</td>
            <td style="text-align:center">${fmt(row.avg_impact)}</td>
            <td style="text-align:center">${fmt(row.avg_kualitas)}</td>
            <td style="text-align:center">${fmt(row.avg_presentasi)}</td>
            <td style="text-align:center">${fmt(row.avg_total)}</td>
            <td style="text-align:center">${escapeHtml(String(row.num_scores || 0))}</td>
          </tr>
        `;
      }).join('');

      container.innerHTML = `
        <div style="background:#fff;border-radius:8px;border:1px solid var(--border);padding:12px;">
          <div style="display:flex;justify-content:space-between; align-items:center;">
            <h3 style="margin:0">Leaderboard</h3>
            <div><a class="btn-link" href="/leaderboard">Lihat Halaman Leaderboard</a></div>
          </div>
          <div style="overflow:auto;margin-top:8px">
            <table border="1" cellpadding="6" style="width:100%;border-collapse:collapse;font-size:0.95rem;">
              <thead>
                <tr><th>#</th><th>Pendaftar</th><th>Produk</th><th>Bidang</th><th>Kreativitas</th><th>Usability</th><th>Impact</th><th>Kualitas</th><th>Presentasi</th><th>Avg Total</th><th>Jml Penilaian</th></tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        </div>
      `;
    } catch (err) {
      console.error('renderLeaderboardOnDashboard err', err);
    }
  }

  // saat page load, coba render (if allowed)
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderLeaderboardOnDashboard);
  } else {
    renderLeaderboardOnDashboard();
  }

  // listen to header-footer dispatched event that indicates a leaderboard announcement was published
  document.addEventListener('leaderboard-published', () => {
    // show immediately
    renderLeaderboardOnDashboard();
  });

  // also listen for session-ready (some users may login after load)
  document.addEventListener('session-ready', () => {
    renderLeaderboardOnDashboard();
  });

  // polling: cek status setiap 30s untuk auto-hide jika fase berubah
  setInterval(() => {
    renderLeaderboardOnDashboard();
  }, 30 * 1000);
})();


})();
