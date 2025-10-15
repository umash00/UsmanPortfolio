(() => {
  /* CONFIG */
  const BG_IMAGES = ['images/bg1.jpg','images/bg2.jpg','images/bg3.jpg','images/bg4.jpg'];
  const BG_INTERVAL = 7000; // ms
  const ZOOM_MIN = 1.00, ZOOM_MAX = 1.06, ZOOM_SPEED = 0.0006;
  const ACCENT = { r:6, g:182, b:212, a:0.08 };

  /* STATE */
  let bgIndex = 0, bgTimer = null, zoom = 1, zoomGrowing = true, zoomRAF = null, preloaded = false;
  const htmlCache = new Map(); // key: href (string), value: { html: string, title: string }

  /* HELPERS */
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const isInternal = a => {
    try { const u = new URL(a.href, location.href); return u.origin === location.origin && u.pathname.endsWith('.html'); }
    catch(e){ return false; }
  };

  /* PREFETCH */
  async function prefetch(href) {
    if (!href) return;
    const key = href;
    if (htmlCache.has(key)) return; // already cached
    try {
      const res = await fetch(href, { cache: 'no-store' });
      if (!res.ok) return;
      const text = await res.text();
      // parse title early
      const doc = new DOMParser().parseFromString(text, 'text/html');
      const title = doc.title || '';
      htmlCache.set(key, { html: text, title });
      // keep cache small: optionally prune, but for 5 pages it's fine
    } catch (err) {
      // network fail — ignore
      console.warn('prefetch failed for', href, err);
    }
  }

  function prefetchOnHoverForLinks(links) {
    links.forEach(a => {
      if (!a) return;
      const href = a.getAttribute('href');
      if (!href) return;
      const onEnter = () => prefetch(href);
      const onTouch = () => prefetch(href);

      a.addEventListener('mouseenter', onEnter, { passive: true });
      a.addEventListener('touchstart', onTouch, { passive: true });
      // small cleanup not necessary; pages replace main and re-hook listeners on initPage
    });
  }

  /* PRELOAD images */
  function preloadImages() {
    if (preloaded) return Promise.resolve();
    preloaded = true;
    const toLoad = [...BG_IMAGES, 'images/usman.jpg'];
    return Promise.all(toLoad.map(src => new Promise(res => {
      const img = new Image();
      img.src = src;
      img.onload = res;
      img.onerror = res;
    })));
  }

  /* BACKGROUND / ZOOM */
  function setBodyBackground(idx, immediate = false) {
    const url = BG_IMAGES[idx];
    const body = document.body;
    if (immediate) body.style.background = `linear-gradient(rgba(0,0,0,0.5), rgba(0,0,0,0.5)), url('${url}') center/105% no-repeat fixed`;
    else {
      body.style.transition = 'background-image 1.2s ease, background-size 0.6s ease';
      body.style.background = `linear-gradient(rgba(0,0,0,0.5), rgba(0,0,0,0.5)), url('${url}') center/105% no-repeat fixed`;
    }
  }

  function nextBg() { bgIndex = (bgIndex+1) % BG_IMAGES.length; setBodyBackground(bgIndex); resetBgTimer(); }
  function prevBg() { bgIndex = (bgIndex-1+BG_IMAGES.length) % BG_IMAGES.length; setBodyBackground(bgIndex); resetBgTimer(); }
  function resetBgTimer() { if (bgTimer) clearInterval(bgTimer); bgTimer = setInterval(()=> { bgIndex = (bgIndex+1) % BG_IMAGES.length; setBodyBackground(bgIndex); }, BG_INTERVAL); }

  function startZoom() {
    if (zoomRAF) return;
    function frame() {
      if (zoomGrowing) { zoom += ZOOM_SPEED; if (zoom >= ZOOM_MAX) zoomGrowing = false; }
      else { zoom -= ZOOM_SPEED; if (zoom <= ZOOM_MIN) zoomGrowing = true; }
      document.body.style.backgroundSize = `${(zoom * 100).toFixed(3)}% auto`;
      zoomRAF = requestAnimationFrame(frame);
    }
    zoomRAF = requestAnimationFrame(frame);
  }
  function stopZoom() { if (zoomRAF) cancelAnimationFrame(zoomRAF); zoomRAF = null; document.body.style.backgroundSize = 'cover'; }

  function startSlideshowIfHome() {
    const path = location.pathname.split('/').pop() || 'index.html';
    if (path === '' || path === 'index.html') {
      setBodyBackground(bgIndex, true);
      resetBgTimer();
      startZoom();
      addBgControls();
    } else {
      if (bgTimer) { clearInterval(bgTimer); bgTimer = null; }
      stopZoom();
      removeBgControls();
      document.body.style.background = '#0f1724';
    }
  }

  function addBgControls(){
    const container = $('#bg-controls');
    if (!container) return;
    container.innerHTML = '';
    const mk = (text, title, fn) => {
      const b = document.createElement('button');
      b.textContent = text; b.title = title;
      b.style = 'background:rgba(255,255,255,0.12); border:none; padding:10px 12px; border-radius:999px; font-size:16px; cursor:pointer;';
      b.onclick = fn;
      return b;
    };
    container.appendChild(mk('⟨','Prev',prevBg));
    // pause/play
    let playing = true;
    const pauseBtn = mk('⏯','Pause/Play', () => {
      if (playing) { clearInterval(bgTimer); bgTimer = null; stopZoom(); pauseBtn.textContent = '▶'; playing = false; }
      else { resetBgTimer(); startZoom(); pauseBtn.textContent = '⏯'; playing = true; }
    });
    container.appendChild(pauseBtn);
    container.appendChild(mk('⟩','Next',nextBg));
  }
  function removeBgControls(){ const c = $('#bg-controls'); if (c) c.innerHTML = ''; }

  /* parallax */
  function initParallax() {
    window.addEventListener('scroll', () => {
      const sc = window.scrollY || window.pageYOffset;
      const pos = Math.round(sc * 0.25);
      document.body.style.backgroundPositionY = `calc(50% + ${pos}px)`;
    }, { passive: true });
  }

  /* headline */
  function initHeadline(root=document) {
    const words = root.querySelectorAll('#headline .word');
    words.forEach((w,i) => {
      w.style.opacity = 0; w.style.transform = 'translateY(14px)';
      w.style.transition = 'opacity .55s cubic-bezier(.2,.9,.2,1), transform .55s cubic-bezier(.2,.9,.2,1)';
      setTimeout(()=> { w.style.opacity = 1; w.style.transform = 'translateY(0)'; }, 120 + i*140);
    });
  }

  /* stroke restart */
  function restartStroke(root=document) {
    const poly = root.querySelector('.stroke-anim');
    if (!poly) return;
    poly.style.transition = 'none';
    poly.style.strokeDasharray = '400';
    poly.style.strokeDashoffset = '400';
    void poly.getBoundingClientRect();
    poly.style.transition = 'stroke-dashoffset 1.6s ease';
    poly.style.strokeDashoffset = '0';
  }

  /* reveal */
  function initReveal(root=document) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          en.target.style.opacity = 1;
          en.target.style.transform = 'translateY(0)';
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.12 });

    const reveals = root.querySelectorAll('.reveal');
    reveals.forEach(el => {
      el.style.opacity = 0;
      el.style.transform = 'translateY(12px)';
      el.style.transition = 'opacity .6s ease, transform .6s ease';
      io.observe(el);
    });
  }

  /* projects + modal */
  function initProjects(root=document) {
    const grid = root.querySelector('#projectGrid');
    if (!grid) return;
    const projects = [
      { title: 'Portfolio Website', desc: 'Responsive portfolio with animations', img:'images/bg1.jpg', demo:'#' },
      { title: 'Todo App', desc: 'Vanilla JS todo with localStorage', img:'images/bg2.jpg', demo:'#' },
      { title: 'Weather Dashboard', desc: 'API-driven weather app', img:'images/bg3.jpg', demo:'#' },
      { title: 'Calculator', desc: 'Small JS calculator', img:'images/bg4.jpg', demo:'#' }
    ];
    if (grid.children.length === 0) {
      projects.forEach((p,i) => {
        const card = document.createElement('article');
        card.style = 'background:linear-gradient(180deg, rgba(255,255,255,0.02), rgba(255,255,255,0.01)); padding:14px; border-radius:12px; box-shadow:0 8px 30px rgba(2,6,23,0.6); transform:translateY(18px); opacity:0; transition:transform .45s ease, opacity .45s ease; cursor:pointer;';
        card.innerHTML = `<div style="height:140px; border-radius:10px; overflow:hidden; background:url('${p.img}') center/cover no-repeat;"></div>
                          <h3 style="margin:12px 0 6px">${p.title}</h3>
                          <p style="margin:0 0 10px; color:#aab6c9">${p.desc}</p>
                          <div style="display:flex; gap:8px; align-items:center;">
                            <a href="${p.demo}" style="color:#38bdf8; text-decoration:none">Live →</a>
                            <button style="background:transparent; border:none; color:#9aa8bd; cursor:pointer;" data-index="${i}" class="previewBtn">Preview</button>
                          </div>`;
        grid.appendChild(card);
        setTimeout(()=> { card.style.opacity = 1; card.style.transform = 'translateY(0)'; }, 120 + i*90);
      });
    } else {
      Array.from(grid.children).forEach((c,i) => {
        c.style.opacity = 0; c.style.transform = 'translateY(18px)';
        setTimeout(()=> { c.style.opacity = 1; c.style.transform = 'translateY(0)'; }, 80 + i*80);
      });
    }

    const modal = $('#projectModal');
    if (modal) {
      modal.style.display = 'none';
      const close = modal.querySelector('#modalClose');
      if (close) close.onclick = () => modal.style.display = 'none';
      modal.onclick = e => { if (e.target === modal) modal.style.display = 'none'; };
    }
    $$('.previewBtn').forEach(btn => btn.addEventListener('click', (e) => {
      const i = Number(e.target.dataset.index);
      const p = projects[i];
      const mc = $('#modalContent');
      if (mc) mc.innerHTML = `<h3>${p.title}</h3><div style="height:320px; background:url('${p.img}') center/cover no-repeat; border-radius:8px; margin:12px 0"></div><p style="color:#aab6c9">${p.desc}</p><a href="${p.demo}" style="color:#38bdf8; text-decoration:none">Open demo</a>`;
      if (modal) modal.style.display = 'flex';
    }));
  }

  /* skills */
  function initSkills(root=document) {
    root.querySelectorAll('[data-value]').forEach((el, i) => {
      el.style.width = '0';
      setTimeout(()=> { el.style.width = el.getAttribute('data-value'); }, 160 + i*120);
    });
  }

  /* contact */
  function initContact(root=document) {
    const form = root.querySelector('#contactForm');
    if (!form) return;
    const status = root.querySelector('#status');
    // remove previous listener by cloning node (safe way to avoid double listeners on SPA navigations)
    const newForm = form.cloneNode(true);
    form.parentNode.replaceChild(newForm, form);
    newForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = (newForm.querySelector('#name') || {}).value || '';
      if (status) status.textContent = `Thanks ${name}! I got your message — I'll reply soon.`;
      newForm.reset();
    });
  }

  /* NAV / AJAX */
  async function navigate(href, push=true) {
    try {
      const main = $('#main-content');
      if (!main) { location.href = href; return; }
      main.style.transition = 'opacity .32s ease, transform .32s ease';
      main.style.opacity = 0; main.style.transform = 'translateY(8px)';
      await new Promise(r => setTimeout(r, 320));

      // use cache if available
      const key = href;
      let html, title;
      if (htmlCache.has(key)) {
        ({ html, title } = htmlCache.get(key));
      } else {
        const res = await fetch(href, { cache: 'no-store' });
        if (!res.ok) throw new Error('fetch failed');
        html = await res.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        title = doc.title || '';
        htmlCache.set(key, { html, title });
      }

      const doc = new DOMParser().parseFromString(html, 'text/html');
      const newMain = doc.querySelector('#main-content');
      if (!newMain) { location.href = href; return; }
      main.replaceWith(newMain);
      if (title) document.title = title;
      if (push) history.pushState({href}, '', href);
      updateNavActive(href);
      initPage(newMain);
      requestAnimationFrame(()=> { newMain.style.opacity = 0; newMain.style.transform = 'translateY(8px)'; void newMain.offsetWidth;
        newMain.style.transition = 'opacity .42s cubic-bezier(.2,.9,.2,1), transform .42s cubic-bezier(.2,.9,.2,1)';
        newMain.style.opacity = 1; newMain.style.transform = 'translateY(0)'; });
      window.scrollTo({top:0, behavior:'smooth'});
    } catch (err) {
      console.error(err);
      location.href = href;
    }
  }

  function updateNavActive(href) {
    const path = new URL(href, location.href).pathname.split('/').pop();
    $$('nav a').forEach(a => {
      const p = new URL(a.getAttribute('href'), location.href).pathname.split('/').pop();
      a.style.color = (p === path) ? '#38bdf8' : '#9aa8bd';
    });
  }

  /* SPA re-init */
  function initPage(root=document) {
    $$('span#year').forEach(e => e.textContent = new Date().getFullYear());
    initHeadline(root); restartStroke(root); initReveal(root); initProjects(root); initSkills(root); initContact(root);
    startSlideshowIfHome();
    $$('#main-content a').forEach(a => { if (isInternal(a)) { a.removeEventListener('click', onInternalClick); a.addEventListener('click', onInternalClick); } });
  }

  function onInternalClick(e) {
    const a = e.currentTarget;
    if (!isInternal(a)) return;
    e.preventDefault();
    const href = a.getAttribute('href');
    navigate(href, true);
  }

  /* BOOTSTRAP */
  async function bootstrap() {
    await preloadImages();
    setBodyBackground(bgIndex, true);
    const overlay = $('#bg-overlay');
    if (overlay) overlay.style.background = `linear-gradient(rgba(${ACCENT.r},${ACCENT.g},${ACCENT.b},${ACCENT.a}), rgba(${ACCENT.r},${ACCENT.g},${ACCENT.b},${ACCENT.a*0.75}))`;

    initParallax();

    // header nav SPA + prefetch on hover
    const navLinks = $$('nav a').filter(a => isInternal(a));
    navLinks.forEach(a => {
      a.removeEventListener('click', onInternalClick);
      a.addEventListener('click', onInternalClick);
    });
    prefetchOnHoverForLinks(navLinks);

    // idle prefetch for all main pages (prefetch everything after interactive)
    if ('requestIdleCallback' in window) {
      requestIdleCallback(() => navLinks.forEach(a => prefetch(a.getAttribute('href'))), { timeout: 2000 });
    } else {
      setTimeout(() => navLinks.forEach(a => prefetch(a.getAttribute('href'))), 1500);
    }

    const explore = $('#exploreBtn');
    if (explore) {
      explore.addEventListener('click', () => navigate('about.html', true));
      explore.addEventListener('mouseenter', () => { explore.style.background = '#fff'; explore.style.color = '#222'; explore.style.transform = 'scale(1.04)'; });
      explore.addEventListener('mouseleave', () => { explore.style.background = 'transparent'; explore.style.color = '#a9c1d6'; explore.style.transform = 'scale(1)'; });
    }

    initPage(document);
    addBgControls();

    window.addEventListener('popstate', (e) => {
      const href = (e.state && e.state.href) || location.pathname.split('/').pop() || 'index.html';
      navigate(href, false);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.body.style.opacity = 0;
    document.body.style.transition = 'opacity .45s ease';
    requestAnimationFrame(()=> document.body.style.opacity = '1');
    bootstrap().catch(err => console.error('bootstrap error', err));
  });

  window.__navigateTo = (href) => navigate(href);

})();
