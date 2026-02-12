// scripts/header-footer.js
// robust header/footer helper: wait for DOM, support fallbacks, idempotent admin inject,
// expose session as window.__SESSION_USER and dispatch 'session-ready'.
//
// Includes robust notification bell behavior (creates UI even if markup missing),
// safe HTML escaping, resilient fetch error handling, accessibility, and idempotency.

(function () {
  // avoid double-init
  if (window.headerFooter && window.headerFooter.__initialized) return;

  // helper short-hands
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const safeText = (s) => (s === undefined || s === null ? "" : String(s));

  // minimal safe escapeHtml
  function escapeHtml(s) {
    if (s === undefined || s === null) return "";
    return String(s).replace(/[&<>"']/g, function (c) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[c];
    });
  }

  // small utility to create element from HTML
  function createElFromHTML(tag, html) {
    const el = document.createElement(tag);
    el.innerHTML = html;
    return el;
  }

  // DOM ready
  function onReady(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

  onReady(() => {
    // mark initialized on global object (idempotent)
    window.headerFooter = window.headerFooter || {};
    if (window.headerFooter.__initialized) return;
    window.headerFooter.__initialized = true;

    // find nav elements with fallbacks
    const navToggle = $("#navToggle") || document.querySelector(".hamburger");
    const primaryNav =
      $("#primaryNav") ||
      document.querySelector("nav.primary") ||
      document.querySelector("nav");

    // ensure ul.nav-list exists
    let navList = primaryNav ? primaryNav.querySelector(".nav-list") : null;
    if (!navList && primaryNav) {
      const links = primaryNav.querySelectorAll("a");
      if (links.length) {
        navList = document.createElement("ul");
        navList.className = "nav-list";
        links.forEach((a) => {
          const li = document.createElement("li");
          li.appendChild(a.cloneNode(true));
          navList.appendChild(li);
        });
        primaryNav.innerHTML = "";
        primaryNav.appendChild(navList);
      }
    }

    // nav toggle behavior
    if (navToggle && primaryNav) {
      navToggle.addEventListener("click", () => {
        const open = primaryNav.classList.toggle("open");
        try {
          navToggle.setAttribute("aria-expanded", open ? "true" : "false");
        } catch (e) {}
      });
      window.addEventListener("resize", () => {
        if (window.innerWidth > 900) primaryNav.classList.remove("open");
      });
    }

    // helper to show/hide guest vs logged-in UI (supports multiple markup variants)
    function showLoggedIn(user) {
      let guestEl = $("#guestLinks");
      let loggedEl = $("#loggedIn");

      const userArea =
        document.getElementById("userArea") ||
        document.querySelector(".user-area") ||
        primaryNav?.parentElement ||
        document.body;
      if (!guestEl && userArea) {
        guestEl = document.createElement("div");
        guestEl.id = "guestLinks";
        guestEl.className = "guest-links";
        guestEl.innerHTML =
          '<a class="btn-link" href="/register.html">Register / Login</a>';
        userArea.appendChild(guestEl);
      }
      if (!loggedEl && userArea) {
        loggedEl = document.createElement("div");
        loggedEl.id = "loggedIn";
        loggedEl.className = "logged-in";
        loggedEl.hidden = true;
        loggedEl.innerHTML = `
          <div class="user" id="userProfile" tabindex="0">
            <svg class="user-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12a4 4 0 100-8 4 4 0 000 8z" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 20a8 8 0 0116 0" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <span id="userName">User</span>
          </div>
          <a id="logoutBtn" class="btn-logout" href="/logout">Logout</a>
        `;
        userArea.appendChild(loggedEl);
      }

      if (guestEl) {
        guestEl.hidden = true;
        guestEl.setAttribute("aria-hidden", "true");
      }
      if (loggedEl) {
        loggedEl.hidden = false;
        loggedEl.setAttribute("aria-hidden", "false");
      }

      const name =
        user && (user.username || user.name)
          ? user.username || user.name
          : "User";
      const userNameEl =
        $("#userName") || (loggedEl && loggedEl.querySelector("#userName"));
      if (userNameEl) userNameEl.textContent = name;

      // inject admin menu if role === 'admin' (idempotent)
      (function () {
        if (!(user && user.role === "admin" && navList)) return;
        if (navList.querySelector(".admin-group")) return;

        const style = document.createElement("style");
        style.textContent = `
    .admin-group { display:flex; gap:8px; align-items:center; list-style:none; margin:0; padding:0; }
    .nav-dropdown { position:relative; }
    .nav-dropdown > .dropdown-toggle { background:none; border:0; padding:6px 8px; cursor:pointer; font:inherit; }
    .nav-dropdown > .dropdown-toggle:focus { outline:2px solid Highlight; }
    .nav-dropdown .submenu {
      display:none;
      position:absolute;
      top:100%;
      left:0;
      min-width:180px;
      box-shadow:0 6px 18px rgba(0,0,0,0.12);
      background:#fff;
      border:1px solid rgba(0,0,0,0.08);
      padding:6px 0;
      z-index:9999;
      list-style:none;
      margin:6px 0 0 0;
    }
    .nav-dropdown .submenu li { padding:0; }
    .nav-dropdown .submenu a { display:block; padding:8px 12px; text-decoration:none; }
    .nav-dropdown .submenu a:hover { background:rgba(0,0,0,0.03); }
  `;
        document.head.appendChild(style);

        const li = document.createElement("li");
        li.className = "admin-group";
        li.innerHTML = `
  <div class="nav-dropdown" data-menu="data">
    <button class="dropdown-toggle" aria-haspopup="true" aria-expanded="false" type="button">Data ▾</button>
    <ul class="submenu" role="menu" aria-label="Data menu">
      <li><a class="nav-link" href="/admin/data" role="menuitem">Semua Data</a></li>
      <li><a class="nav-link" href="/admin/users" role="menuitem">Kelola User</a></li>
    </ul>
  </div>

  <a class="nav-link" href="/admin/content" role="menuitem">Tambah Konten</a>

  <div class="nav-dropdown" data-menu="notify">
    <button class="dropdown-toggle" aria-haspopup="true" aria-expanded="false" type="button">Notifikasi ▾</button>
    <ul class="submenu" role="menu" aria-label="Notifikasi menu">
      <li><a class="nav-link" href="/admin/notifications/list" role="menuitem">Kelola Notifikasi</a></li>
      <li><a class="nav-link" href="/admin/notifications" role="menuitem">Buat Notifikasi Baru</a></li>
    </ul>
  </div>

  <a class="nav-link" href="/leaderboard" role="menuitem">Leaderboard</a>
  <a class="nav-link" href="/admin/schedules" role="menuitem">Jadwal</a>
`;
        navList.appendChild(li);

        const dropdowns = li.querySelectorAll(".nav-dropdown");

        function closeAll(except = null) {
          dropdowns.forEach((dd) => {
            const btn = dd.querySelector(".dropdown-toggle");
            const sub = dd.querySelector(".submenu");
            if (dd !== except) {
              sub.style.display = "none";
              btn.setAttribute("aria-expanded", "false");
            }
          });
        }

        dropdowns.forEach((dd) => {
          const btn = dd.querySelector(".dropdown-toggle");
          const sub = dd.querySelector(".submenu");

          btn.addEventListener("click", (e) => {
            const open = sub.style.display === "block";
            if (!open) {
              closeAll(dd);
              sub.style.display = "block";
              btn.setAttribute("aria-expanded", "true");
              const first = sub.querySelector('a[role="menuitem"]');
              if (first) first.focus();
            } else {
              sub.style.display = "none";
              btn.setAttribute("aria-expanded", "false");
            }
            e.stopPropagation();
          });

          btn.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              btn.click();
            } else if (e.key === "Escape") {
              sub.style.display = "none";
              btn.setAttribute("aria-expanded", "false");
              btn.focus();
            }
          });

          sub.addEventListener("click", (e) => {
            const target = e.target;
            if (target && target.matches('a[role="menuitem"]')) {
              closeAll();
            }
          });
        });

        document.addEventListener("click", () => closeAll());
        document.addEventListener("keydown", (e) => {
          if (e.key === "Escape") closeAll();
        });
      })();
    }

    function showGuest() {
      const guestEl = $("#guestLinks");
      const loggedEl = $("#loggedIn");
      if (guestEl) {
        guestEl.hidden = false;
        guestEl.setAttribute("aria-hidden", "false");
      }
      if (loggedEl) {
        loggedEl.hidden = true;
        loggedEl.setAttribute("aria-hidden", "true");
      }
      const welcomeTitleEl = $("#welcomeTitle") || $("#welcomeTitleMain");
      if (welcomeTitleEl) welcomeTitleEl.textContent = "Selamat datang, tamu";
    }

    // -------------------------
    // Notifications UI (robust)
    // -------------------------
    function ensureNotificationsUI() {
      // If notifWrap exists, reuse. Otherwise create and attach into header or body.
      let notifWrap = document.getElementById("notifWrap");
      if (notifWrap) return notifWrap;

      // create basic styles (idempotent)
      if (!document.getElementById("notif-default-style")) {
        const s = document.createElement("style");
        s.id = "notif-default-style";
        s.textContent = `
#notifWrap { position:relative; margin-left:12px; display:inline-block; }
#notifBtn { background:none; border:0; cursor:pointer; font-size:1rem; padding:6px 8px; display:inline-flex; align-items:center; gap:6px; }
#notifBtn[aria-expanded="true"] { outline:2px solid Highlight; }
#notifDropdown { display:none; position:absolute; right:0; top:36px; z-index:99999; width:320px; background:#fff; border:1px solid #ddd; padding:8px; box-shadow:0 6px 24px rgba(0,0,0,0.08); max-height:60vh; overflow:auto; }
#notifWrap .notif-badge { background:#d33; color:#fff; padding:2px 6px; border-radius:999px; font-size:0.8rem; display:inline-block; margin-left:6px; }
`;
        document.head.appendChild(s);
      }

      const userArea =
        document.getElementById("userArea") ||
        document.querySelector(".user-area") ||
        primaryNav?.parentElement ||
        document.body;
      notifWrap = document.createElement("div");
      notifWrap.id = "notifWrap";
      notifWrap.innerHTML = `
  <button id="notifBtn" title="Notifikasi" aria-label="Notifikasi" aria-haspopup="true" aria-expanded="false">🔔 <span id="notifCount" class="notif-badge" aria-hidden="true"></span></button>
  <div id="notifDropdown" aria-live="polite" aria-atomic="true"></div>
  `;
      userArea.appendChild(notifWrap);
      return notifWrap;
    }

    // attach notification behaviors (idempotent)
    function initNotificationsBehavior() {
      const notifWrap = ensureNotificationsUI();
      const notifBtn = document.getElementById("notifBtn");
      const notifDropdown = document.getElementById("notifDropdown");
      const notifCountEl = document.getElementById("notifCount");

      if (!notifBtn || !notifDropdown) return;

      // Helper: update unread count
      async function updateCount() {
        try {
          const r = await fetch("/notifications/unread-count", {
            credentials: "same-origin",
          });
          if (!r.ok) {
            // for guests or protected endpoints, simply clear
            notifCountEl.textContent = "";
            return;
          }
          const j = await r.json();
          notifCountEl.textContent = j.count ? String(j.count) : "";
        } catch (e) {
          // ignore network errors silently
          notifCountEl.textContent = "";
        }
      }

      // Helper: open dropdown and load items
      async function openDropdown() {
        try {
          // indicate loading
          notifDropdown.innerHTML = '<div style="padding:8px">Memuat...</div>';
          const r = await fetch("/notifications", {
            credentials: "same-origin",
          });

          if (!r.ok) {
            // try parse body for error details
            let msg = "Gagal ambil notifikasi";
            try {
              const body = await r.json();
              if (body && (body.error || body.detail)) {
                msg =
                  (body.error || "Error") +
                  (body.detail ? ": " + body.detail : "");
              } else if (r.status === 401 || r.status === 403) {
                msg = "Silakan login untuk melihat notifikasi.";
              }
            } catch (e) {
              if (r.status === 401 || r.status === 403)
                msg = "Silakan login untuk melihat notifikasi.";
            }
            notifDropdown.innerHTML = `<div style="padding:8px;color:#b00">${escapeHtml(
              msg
            )}</div>`;
            notifDropdown.style.display = "block";
            notifBtn.setAttribute("aria-expanded", "true");
            return;
          }

          const data = await r.json();

          if (!Array.isArray(data) || data.length === 0) {
            notifDropdown.innerHTML =
              '<div style="padding:8px">Tidak ada notifikasi</div>';
            notifDropdown.style.display = "block";
            notifBtn.setAttribute("aria-expanded", "true");
            return;
          }

          notifDropdown.innerHTML = data
            .slice(0, 20)
            .map((n) => {
              const created = n.created_at
                ? new Date(n.created_at).toLocaleString()
                : "";
              const title = escapeHtml(n.title || "");
              const body = escapeHtml((n.body || "").slice(0, 300));
              return `
  <div class="notif-item" style="padding:8px;border-bottom:1px solid #eee;">
    <div style="font-weight:600">${title}</div>
    <div style="font-size:0.95rem;color:#444;margin-top:4px">${body}</div>
    <div style="font-size:0.8rem;color:#888;margin-top:6px">${escapeHtml(
      created
    )}</div>
    <div style="margin-top:6px"><button data-id="${escapeHtml(
      n.id
    )}" class="markReadBtn">Tandai dibaca</button></div>
  </div>
  `;
            })
            .join("");

          notifDropdown.style.display = "block";
          notifBtn.setAttribute("aria-expanded", "true");

          // attach handler via event delegation (so idempotent)
        } catch (e) {
          notifDropdown.innerHTML = `<div style="padding:8px;color:red">Error: ${escapeHtml(
            e && e.message ? e.message : String(e)
          )}</div>`;
          notifDropdown.style.display = "block";
          notifBtn.setAttribute("aria-expanded", "true");
        }
      }

      // click handler (safe wrapper)
      function toggleDropdown() {
        try {
          if (notifDropdown.style.display === "block") {
            notifDropdown.style.display = "none";
            notifBtn.setAttribute("aria-expanded", "false");
          } else {
            openDropdown();
          }
        } catch (err) {
          console.error("notif click failed", err);
          notifDropdown.innerHTML =
            '<div style="padding:8px;color:red">Terjadi kesalahan saat membuka notifikasi.</div>';
          notifDropdown.style.display = "block";
          notifBtn.setAttribute("aria-expanded", "true");
        }
      }

      // attach primary click (idempotent)
      if (!notifBtn._hasNotifClick) {
        notifBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          toggleDropdown();
        });
        // keyboard
        notifBtn.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            notifBtn.click();
          } else if (e.key === "Escape") {
            notifDropdown.style.display = "none";
            notifBtn.setAttribute("aria-expanded", "false");
            notifBtn.focus();
          }
        });
        notifBtn._hasNotifClick = true;
      }

      // Global close on outside click + Esc
      document.addEventListener("click", (ev) => {
        if (!notifWrap.contains(ev.target)) {
          notifDropdown.style.display = "none";
          notifBtn.setAttribute("aria-expanded", "false");
        }
      });
      document.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape") {
          notifDropdown.style.display = "none";
          notifBtn.setAttribute("aria-expanded", "false");
        }
      });

      // Delegated handler for mark-as-read buttons (idempotent)
      if (!notifDropdown._hasDelegation) {
        notifDropdown.addEventListener("click", async (e) => {
          const btn = e.target.closest(".markReadBtn");
          if (!btn) return;
          const id = btn.getAttribute("data-id");
          if (!id) return;
          try {
            btn.disabled = true;
            const resp = await fetch(
              "/notifications/mark-read/" + encodeURIComponent(id),
              {
                method: "POST",
                credentials: "same-origin",
              }
            );
            if (!resp.ok) {
              let emsg = "Gagal tandai notifikasi sebagai dibaca";
              try {
                const jb = await resp.json();
                if (jb && (jb.error || jb.detail))
                  emsg =
                    (jb.error || "Error") + (jb.detail ? ": " + jb.detail : "");
              } catch (errParse) {}
              alert(emsg);
              btn.disabled = false;
              return;
            }
            // success: refresh count + dropdown
            await updateCount();
            openDropdown();
          } catch (err) {
            alert(
              "Error: " +
                (err && err.message ? err.message : "Gagal menghubungi server")
            );
            btn.disabled = false;
          }
        });
        notifDropdown._hasDelegation = true;
      }

      // initial update + periodic
      updateCount();
      if (!notifBtn._notifIntervalSet) {
        setInterval(updateCount, 60 * 1000); // update setiap 60s
        notifBtn._notifIntervalSet = true;
      }
    }

    // -------------------------
    // session fetch + broadcast
    // -------------------------
    function fetchSessionAndBroadcast() {
      fetch("/session", { credentials: "same-origin" })
        .then((res) => {
          if (!res.ok) throw new Error("not authenticated");
          return res.json();
        })
        .then((user) => {
          showLoggedIn(user);

          // inject juri menu idempotent
          if (user && user.role === "juri" && navList) {
            if (!navList.querySelector(".juri-group")) {
              const li = document.createElement("li");
              li.className = "juri-group";
              li.innerHTML = `
                <a class="nav-link" href="/juri/penilaian">Penilaian</a>
                <a class="nav-link" href="/juri/hasil">Hasil Penilaian</a>
              `;
              navList.appendChild(li);
            }
          }

          // initialize notifications UI & behavior (safe even if user area missing)
          try {
            initNotificationsBehavior();
          } catch (e) {
            console.error("initNotificationsBehavior failed", e);
          }

          // hide pendaftar-only links for admin/juri (idempotent)
          (function hidePendaftarLinks(user) {
            if (!user) return;
            try {
              if (user.role === "admin" || user.role === "juri") {
                const selLinks = [
                  'a[href="/pendaftaran.html"]',
                  'a[href="/pendaftaran"]',
                  'a[href="/dashboard/data"]',
                ];
                selLinks.forEach((s) => {
                  document.querySelectorAll(s).forEach((a) => {
                    const li = a.closest("li");
                    if (li) {
                      li.remove();
                    } else {
                      a.style.display = "none";
                    }
                  });
                });
              }
            } catch (e) {
              console.error("hidePendaftarLinks error", e);
            }
          })(user);

          // expose session
          window.__SESSION_USER = user || null;

          // schedule check + refresh announcements & notif count (idempotent)
          (async function () {
            try {
              await fetch("/api/schedules/check-and-fire", {
                method: "POST",
                credentials: "same-origin",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ deadlineWarningHours: 24 }),
              });
            } catch (e) {
              console.error("check-and-fire failed", e);
            }

            // update notifikasi count badge & announcements
            async function updateNotifCount() {
              try {
                const r = await fetch("/notifications/count", {
                  credentials: "same-origin",
                });
                if (!r.ok) return;
                const j = await r.json();
                const cnt = j && j.count ? Number(j.count) : 0;
                let badge = document.getElementById("notifCount");
                const notifBtn =
                  document.getElementById("notifBtn") ||
                  document.querySelector(".notif-btn");
                if (!badge && notifBtn) {
                  badge = document.createElement("span");
                  badge.id = "notifCount";
                  badge.className = "notif-badge";
                  badge.style.cssText =
                    "background:#d33;color:#fff;padding:2px 6px;border-radius:999px;font-size:0.8rem;margin-left:6px;display:inline-block";
                  notifBtn.appendChild(badge);
                }
                if (badge) badge.textContent = cnt > 0 ? String(cnt) : "";
              } catch (e) {
                console.error("updateNotifCount error", e);
              }
            }

            async function refreshAnnouncements() {
              try {
                const r = await fetch("/api/announcements", {
                  credentials: "same-origin",
                });
                if (!r.ok) return;
                const arr = await r.json();
                if (!Array.isArray(arr) || arr.length === 0) return;
                const area =
                  document.getElementById("announcementArea") ||
                  document.getElementById("adminAnnouncement") ||
                  document.getElementById("dashboardAnnouncements");
                if (area) {
                  area.innerHTML = arr
                    .map(
                      (a) =>
                        `<article class="announcement"><h3>${escapeHtml(
                          a.title
                        )}</h3><p>${escapeHtml(
                          a.body || ""
                        )}</p><div style="font-size:0.8rem;color:#666;margin-top:6px">${new Date(
                          a.created_at
                        ).toLocaleString()}</div></article>`
                    )
                    .join("");
                }

                // --- di dalam refreshAnnouncements(), setelah area.innerHTML = ... ---
                try {
                  const isLead =
                    Array.isArray(arr) &&
                    arr.some(
                      (a) =>
                        a.type === "leaderboard" ||
                        (a.title &&
                          String(a.title).toLowerCase().includes("leaderboard"))
                    );
                  // dispatch event yang jelas: published atau removed (so dashboard dapat handle keduanya)
                  if (isLead) {
                    document.dispatchEvent(
                      new CustomEvent("leaderboard-published", {
                        detail: { announcements: arr },
                      })
                    );
                  } else {
                    document.dispatchEvent(
                      new CustomEvent("leaderboard-removed", {
                        detail: { announcements: arr },
                      })
                    );
                  }
                } catch (e) {
                  console.error("dispatch leaderboard event err", e);
                }
              } catch (e) {
                console.error("refreshAnnouncements error", e);
              }
            }

            updateNotifCount();
            refreshAnnouncements();
          })();

          document.dispatchEvent(
            new CustomEvent("session-ready", { detail: user || null })
          );
        })
        .catch(() => {
          // still ensure guest UI and notif UI exist (so bell exists but will show "Silakan login")
          showGuest();
          window.__SESSION_USER = null;
          try {
            initNotificationsBehavior();
          } catch (e) {
            console.error("initNotificationsBehavior failed for guest", e);
          }
          document.dispatchEvent(
            new CustomEvent("session-ready", { detail: null })
          );
        });
    }

    // set footer year if exists
    (function setYear() {
      const yearEl = $("#year");
      if (yearEl) yearEl.textContent = new Date().getFullYear();
    })();

    // kick off session fetch + notif UI creation
    // create notif UI early so icon exists for clicking even if session fetch slow
    ensureNotificationsUI();
    initNotificationsBehavior(); // safe idempotent
    fetchSessionAndBroadcast();

    // expose refresh function
    window.headerFooter.refreshSession = fetchSessionAndBroadcast;
  });
})();
