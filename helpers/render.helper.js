// helpers/render.helper.js
function escapeHtml(s){
  if (s === null || s === undefined) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function renderLayout(title, bodyHtml, opts = {}){
  const extraHead = opts.extraHead || '';
  const extraScripts = opts.extraScripts || '';
  return `<!doctype html>
  <html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${escapeHtml(title)}</title>
    <link rel="stylesheet" href="/style/lampiran.css">
    <link rel="stylesheet" href="/style/header-footer.css">
    ${extraHead}
  </head>
  <body>
    <header class="site-header" role="banner">
      <div class="header-inner">
        <a href="/dashboard" class="brand" aria-label="InnoVasi home">
          <div class="logo">I</div>
          <div class="text">InnoVasi</div>
        </a>

        <button id="navToggle" class="hamburger" aria-label="Toggle menu" aria-expanded="false">
          <span class="hamburger-box"><span class="hamburger-inner"></span></span>
        </button>

        <nav id="primaryNav" class="primary" aria-label="Main navigation">
          <ul class="nav-list" role="menubar">
            <li role="none"><a class="nav-link" href="/dashboard" role="menuitem">Dashboard</a></li>
            <li role="none"><a class="nav-link" href="/pendaftaran.html" role="menuitem">Daftar Inovasi</a></li>
            <li role="none"><a class="nav-link" href="/dashboard/data" role="menuitem">Data Inovasi Saya</a></li>
            <!-- admin items will be injected by JS when role === 'admin' -->
          </ul>
        </nav>

        <div class="spacer" aria-hidden="true"></div>

        <div class="user-area" id="userArea">
          <!-- single Register / Login button for guests; JS will replace when logged in -->
          <div id="guestLinks" class="guest-links">
            <a class="btn-link" href="/register.html" role="button">Register / Login</a>
          </div>

          <div id="loggedIn" class="logged-in" hidden>
            <a href="/account">
              <div class="user" id="userProfile" tabindex="0">
                <svg class="user-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 12a4 4 0 100-8 4 4 0 000 8z" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
                  <path d="M4 20a8 8 0 0116 0" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
                <span id="userName">User</span>
              </div>
            </a>
            <a id="logoutBtn" class="btn-logout" href="/logout" title="Logout">
              Logout
            </a>
          </div>
        </div>
      </div>
    </header>
    ${bodyHtml}
    <script src="/scripts/header-footer.js"></script>
    ${extraScripts}
  </body>
  
  </html>`;
}

module.exports = {
  escapeHtml,
  renderLayout
};
