(function () {
  const currentPage = window.location.pathname.split('/').pop() || 'index.html';
  const isAuthPage = currentPage === 'auth.html';
  const token = localStorage.getItem('agrisphere_token');
  const userRaw = localStorage.getItem('agrisphere_user');
  const isAuthenticated = Boolean(token && userRaw);

  // 1. Strict Route Guard (Before DOM renders)
  if (!isAuthenticated && !isAuthPage) {
    window.location.replace('auth.html');
    return;
  }
  if (isAuthenticated && isAuthPage) {
    window.location.replace('index.html');
    return;
  }

  // Prevent Back-Button access after Sign Out (bfcache check)
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && !isAuthPage && !localStorage.getItem('agrisphere_token')) {
      window.location.replace('auth.html');
    }
  });

  // 2. Automatically attach Bearer Token to all internal API calls
  const originalFetch = window.fetch.bind(window);
  window.fetch = async function (input, init = {}) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    if (url.startsWith('/api/v1/') && !url.startsWith('/api/v1/auth/')) {
      const activeToken = localStorage.getItem('agrisphere_token');
      const headers = new Headers(init.headers || {});
      if (activeToken && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${activeToken}`);
      }
      init = { ...init, headers };
    }
    const response = await originalFetch(input, init);
    if (response.status === 401 && !isAuthPage) {
      localStorage.removeItem('agrisphere_token');
      localStorage.removeItem('agrisphere_user');
      window.location.replace('auth.html');
    }
    return response;
  };

  // 3. Editorial Daylight Theme Initialization
  const savedTheme = localStorage.getItem('agrisphere_theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);

  // 4. Glowing Motion Cursor Dots Trail
  const trailLayer = document.createElement('div');
  trailLayer.className = 'cursor-trail-layer';
  document.body.appendChild(trailLayer);

  const DOT_COUNT = 14;
  const dots = [];
  let targetX = window.innerWidth / 2;
  let targetY = window.innerHeight / 2;
  let pointerMoved = false;

  for (let i = 0; i < DOT_COUNT; i++) {
    const el = document.createElement('div');
    el.className = i === 0 ? 'cursor-dot head' : 'cursor-dot';
    const scale = Math.max(0.28, 1 - i * 0.055);
    el.style.opacity = String(Math.max(0.15, 0.95 - i * 0.06));
    el.style.width = `${Math.round((i === 0 ? 15 : 11) * scale)}px`;
    el.style.height = `${Math.round((i === 0 ? 15 : 11) * scale)}px`;
    trailLayer.appendChild(el);
    dots.push({ el, x: targetX, y: targetY });
  }

  window.addEventListener('mousemove', (e) => {
    targetX = e.clientX;
    targetY = e.clientY;
    pointerMoved = true;
  }, { passive: true });

  function animateDots() {
    let leadX = targetX;
    let leadY = targetY;

    dots.forEach((dot, idx) => {
      const ease = idx === 0 ? 0.35 : 0.26;
      dot.x += (leadX - dot.x) * ease;
      dot.y += (leadY - dot.y) * ease;
      dot.el.style.transform = `translate3d(${dot.x}px, ${dot.y}px, 0) translate(-50%, -50%)`;
      dot.el.style.display = pointerMoved ? 'block' : 'none';
      leadX = dot.x;
      leadY = dot.y;
    });

    requestAnimationFrame(animateDots);
  }
  requestAnimationFrame(animateDots);

  // 5. Theme Toggle, Mobile Sidebar & Signed-In User Header
  document.addEventListener('DOMContentLoaded', () => {
    const themeBtn = document.getElementById('themeToggleBtn');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        localStorage.setItem('agrisphere_theme', next);
      });
    }

    const mobileBtn = document.getElementById('mobileMenuBtn');
    const sidebar = document.getElementById('appSidebar');
    if (mobileBtn && sidebar) {
      mobileBtn.addEventListener('click', () => sidebar.classList.toggle('open'));
    }

    const authSlot = document.getElementById('nav-auth-slot');
    if (authSlot && isAuthenticated) {
      try {
        const user = JSON.parse(userRaw);
        authSlot.innerHTML = `
          <span class="badge badge-ok"><i class="fas fa-user-check"></i> ${user.fullname}</span>
          <button class="btn btn-outline" onclick="logoutAgriSphere()"><i class="fas fa-right-from-bracket"></i> Sign Out</button>
        `;
      } catch (e) {}
    }
  });

  window.logoutAgriSphere = async function () {
    const activeToken = localStorage.getItem('agrisphere_token');
    try {
      await originalFetch('/api/v1/auth/logout', {
        method: 'POST',
        headers: activeToken ? { Authorization: `Bearer ${activeToken}` } : {}
      });
    } catch (e) {}
    localStorage.removeItem('agrisphere_token');
    localStorage.removeItem('agrisphere_user');
    window.location.replace('auth.html');
  };
})();