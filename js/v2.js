// Portafolio V2 — prototipo
(function () {
  const root = document.documentElement;
  const isDesktop = () => window.matchMedia('(min-width: 801px)').matches;

  // 1 px del diseño = ancho visible / 1440 (sin contar la barra de scroll)
  function setUnits() {
    const w = root.clientWidth, h = window.innerHeight;
    if (isDesktop()) {
      root.style.setProperty('--u', (w / 1440) + 'px');
      root.style.setProperty('--s', Math.min(w / 1440, h / 1024) + 'px');
    } else {
      root.style.removeProperty('--u');
      root.style.setProperty('--s', (w / 480) + 'px');
    }
  }

  // El texto queda alineado abajo con la imagen principal, como en Figma
  function alignCopy() {
    document.querySelectorAll('.p-copy[data-bottom]').forEach((el) => {
      if (!isDesktop()) { el.style.removeProperty('transform'); return; }
      const u = root.clientWidth / 1440;
      const disc = document.querySelector('.p-disc');
      const minTop = disc ? disc.offsetTop + disc.offsetHeight + 40 * u : 0;
      const top = Math.max(minTop, el.dataset.bottom * u - el.offsetHeight);
      el.style.transform = `translateY(${top - el.offsetTop}px)`;
    });
  }

  // ---------- Lienzo infinito (2D, sin profundidad) ----------
  function infiniteCanvas(stage) {
    const layer = stage.querySelector('.home-canvas__items');
    const base = [...layer.querySelectorAll('.float')];
    const TILE_W = 766, TILE_H = 1024; // tamaño del lienzo en Figma
    let items = [], cols = 1, rows = 1, s = 1, W = 1, H = 1;
    const cur = { x: 0, y: 0 }, target = { x: 0, y: 0 };
    let dragging = false, moved = 0, last = null, vel = { x: 0, y: 0 };

    function build() {
      s = parseFloat(getComputedStyle(root).getPropertyValue('--s')) || 1;
      const k = 1;
      const vw = stage.clientWidth, vh = stage.clientHeight;
      // el lienzo de Figma se estira al área visible: así no se ven repeticiones hasta arrastrar
      W = Math.max(TILE_W * s, vw); H = Math.max(TILE_H * s, vh);
      cols = Math.ceil(vw / W) + 1; rows = Math.ceil(vh / H) + 1;
      layer.querySelectorAll('.float.is-clone').forEach((n) => n.remove());
      items = [];
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        base.forEach((el, idx) => {
          const n = (i === 0 && j === 0) ? el : el.cloneNode(true);
          if (n !== el) { n.classList.add('is-clone'); n.setAttribute('tabindex', '-1'); n.setAttribute('aria-hidden', 'true'); layer.appendChild(n); }
          const d = el.dataset;
          n.style.width = d.w * s * k + 'px'; n.style.height = d.h * s * k + 'px';
          items.push({ n, x: d.x / TILE_W * W + i * W, y: d.y / TILE_H * H + j * H, ph: (idx * 1.7 + i + j * 2.3) });
        });
      }
    }

    const mod = (a, m) => ((a % m) + m) % m;
    function frame(t) {
      if (!dragging) { target.x += vel.x; target.y += vel.y; vel.x *= 0.93; vel.y *= 0.93; }
      cur.x += (target.x - cur.x) * 0.12;
      cur.y += (target.y - cur.y) * 0.12;
      const spanX = cols * W, spanY = rows * H;
      for (const it of items) {
        const bob = Math.sin(t / 1400 + it.ph) * 3 * s; // flotan suavemente
        const x = mod(it.x + cur.x + W, spanX) - W;
        const y = mod(it.y + cur.y + H, spanY) - H + bob;
        it.n.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      }
      requestAnimationFrame(frame);
    }

    stage.addEventListener('pointerdown', (e) => {
      dragging = true; moved = 0; last = { x: e.clientX, y: e.clientY }; vel = { x: 0, y: 0 };
      stage.setPointerCapture(e.pointerId); stage.classList.add('is-dragging');
    });
    stage.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - last.x, dy = e.clientY - last.y;
      moved += Math.abs(dx) + Math.abs(dy);
      target.x += dx; target.y += dy; vel = { x: dx * 0.6, y: dy * 0.6 };
      last = { x: e.clientX, y: e.clientY };
    });
    const end = (e) => {
      if (!dragging) return;
      dragging = false; stage.classList.remove('is-dragging');
      // si fue un clic (sin arrastre), abre el proyecto que está bajo el mouse
      if (moved < 6) {
        stage.releasePointerCapture(e.pointerId);
        const hit = document.elementFromPoint(e.clientX, e.clientY);
        const a = hit && hit.closest('.float');
        if (a) leave(a.getAttribute('href'), 'zoom', a);
      }
    };
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
    stage.addEventListener('click', (e) => { if (e.detail) e.preventDefault(); }); // la navegación la maneja pointerup
    stage.addEventListener('wheel', (e) => { e.preventDefault(); target.x -= e.deltaX; target.y -= e.deltaY; }, { passive: false });
    window.addEventListener('keydown', (e) => {
      const k = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key];
      if (k) { target.x += k[0]; target.y += k[1]; }
    });

    build();
    window.addEventListener('resize', build);
    frame(performance.now()); // posiciona todo antes de mostrarlo (evita que aparezcan amontonados)
    stage.classList.add('is-ready');
  }

  // ---------- Carrusel "más proyectos" ----------
  function marquee(vp) {
    const track = vp.querySelector('.related__track');
    track.innerHTML += track.innerHTML; // duplicado para que el ciclo no se corte
    track.querySelectorAll('.rel-card').forEach((c, i, all) => { if (i >= all.length / 2) c.setAttribute('aria-hidden', 'true'); });
    track.querySelectorAll('img').forEach((i) => i.setAttribute('draggable', 'false'));
    let x = 0, hover = false, drag = null, moved = 0, vel = 0, lastWheel = 0;
    const wrap = () => { const half = track.scrollWidth / 2; if (half) { while (-x >= half) x += half; while (x > 0) x -= half; } };
    vp.addEventListener('mouseenter', () => (hover = true));
    vp.addEventListener('mouseleave', () => (hover = false));
    // trackpad o rueda (con Shift) mueven el carrusel hacia los lados
    vp.addEventListener('wheel', (e) => {
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : (e.shiftKey ? e.deltaY : 0);
      if (!d) return;
      e.preventDefault(); x -= d; vel = 0; lastWheel = performance.now(); wrap();
    }, { passive: false });
    // arrastre con mouse o dedo
    vp.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, id: e.pointerId }; moved = 0; vel = 0; });
    vp.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x; drag.x = e.clientX; moved += Math.abs(dx);
      if (moved > 4 && !vp.hasPointerCapture(e.pointerId)) { vp.setPointerCapture(e.pointerId); vp.classList.add('is-dragging'); }
      x += dx; vel = dx; wrap();
    });
    const up = () => { drag = null; vp.classList.remove('is-dragging'); };
    vp.addEventListener('pointerup', up); vp.addEventListener('pointercancel', up);
    vp.addEventListener('click', (e) => { if (moved > 4) { e.preventDefault(); e.stopPropagation(); moved = 0; } }, true);
    function step(t) {
      if (!drag) { x += vel; vel *= 0.92; if (Math.abs(vel) < 0.05) vel = 0; }
      // avanza solo cuando no hay mouse encima ni arrastre, y retoma desde donde quedó
      if (!hover && !drag && !vel && t - lastWheel > 600) x -= 0.6;
      wrap();
      track.style.transform = `translateX(${x}px)`;
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // ---------- Transiciones entre páginas ----------
  // 1) "persianas": tres columnas negras (la grilla del sitio) bajan, muestran el destino letra por letra y suben.
  // 2) "la palabra viaja": Sobre mí / Contacto se mueven hasta donde quedan como título.
  // 3) "el objeto se abre": al elegir un proyecto, su imagen crece hasta la imagen principal de la página.
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = 'cubic-bezier(.76,0,.24,1)';
  const save = (o) => { try { sessionStorage.setItem('vt', JSON.stringify(Object.assign({ at: Date.now() }, o))); } catch (e) {} };
  const load = () => { try { const t = JSON.parse(sessionStorage.getItem('vt') || 'null'); sessionStorage.removeItem('vt'); return t && Date.now() - t.at < 4000 ? t : null; } catch (e) { return null; } };
  const rectOf = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  const anim = (el, kf, o) => el.animate(kf, Object.assign({ easing: EASE, fill: 'forwards' }, o)).finished;

  // pantalla negra entera con la palabra abajo a la derecha (Figma "Frame 1")
  // opción de transición (prototipo: se elige con el selector de la esquina)
  const MODES = { circulo: 'círculo', titulo: 'título', gota: 'gota', franjas: 'franjas' };
  const getMode = () => 'titulo'; // elegida por Amelia
  let lastPt = { x: innerWidth / 2, y: innerHeight / 2 };
  document.addEventListener('pointerdown', (e) => { lastPt = { x: e.clientX, y: e.clientY }; }, true);
  const N = 7; // franjas

  function curtain(label, mode) {
    const wrap = document.createElement('div'); wrap.className = 'vt-screen vt-screen--' + mode;
    if (mode === 'franjas') for (let i = 0; i < N; i++) { const b = document.createElement('div'); b.className = 'vt-bar'; b.style.top = (i * 100 / N) + '%'; b.style.height = (100 / N + .3) + '%'; wrap.appendChild(b); }
    let word = null;
    if (label) { word = document.createElement('p'); word.className = 'vt-word'; word.textContent = label; wrap.appendChild(word); }
    document.body.appendChild(wrap);
    return { wrap, word, bars: [...wrap.querySelectorAll('.vt-bar')] };
  }

  async function coverIn(mode, label) {
    const { wrap, word, bars } = curtain(label, mode);
    const wordIn = (delay) => word && anim(word, [{ transform: 'translateY(30%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, delay, easing: 'cubic-bezier(.22,1,.36,1)' });
    if (mode === 'franjas') {
      // franjas horizontales que crecen de abajo hacia arriba, una tras otra
      await Promise.all([...bars.map((b, i) => anim(b, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 420, delay: (N - 1 - i) * 55, easing: 'cubic-bezier(.65,0,.35,1)' })), wordIn(330)]);
    } else if (mode === 'circulo') {
      // un círculo negro se abre desde donde hiciste clic
      const at = `at ${lastPt.x}px ${lastPt.y}px`;
      await Promise.all([anim(wrap, [{ clipPath: `circle(0px ${at})` }, { clipPath: `circle(${Math.hypot(innerWidth, innerHeight)}px ${at})` }], { duration: 700, easing: 'cubic-bezier(.65,0,.35,1)' }), wordIn(380)]);
    } else {
      await Promise.all([
        anim(wrap, [
          { transform: 'translateY(-100%)', borderRadius: '0 0 50% 50% / 0 0 0 0' },
          { transform: 'translateY(-45%)', borderRadius: '0 0 50% 50% / 0 0 22vh 22vh', offset: .45 },
          { transform: 'translateY(0)', borderRadius: '0 0 50% 50% / 0 0 0 0' }], { duration: 760, easing: 'cubic-bezier(.65,0,.35,1)' }),
        word && anim(word, [{ transform: 'translateY(-35vh)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 820, easing: 'cubic-bezier(.22,1,.36,1)' }),
      ]);
    }
  }

  async function coverOut(mode, label) {
    const { wrap, word, bars } = curtain(label, mode);
    done0();
    await new Promise((r) => setTimeout(r, 100));
    const page = document.querySelector('main');
    if (mode === 'franjas') {
      // las franjas se recogen hacia arriba, de arriba hacia abajo; la palabra se va primero
      word && anim(word, [{ opacity: 1 }, { opacity: 0, transform: 'translateY(-20%)' }], { duration: 260 });
      page && page.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 150 });
      await Promise.all(bars.map((b, i) => anim(b, [{ transform: 'scaleY(1)', transformOrigin: '50% 0' }, { transform: 'scaleY(0)', transformOrigin: '50% 0' }], { duration: 460, delay: 120 + i * 55, easing: 'cubic-bezier(.65,0,.35,1)' })));
    } else if (mode === 'circulo') {
      // el negro se cierra en un círculo sobre la palabra y desaparece
      const r = word ? word.getBoundingClientRect() : { right: innerWidth - 60, bottom: innerHeight - 60, left: innerWidth - 60, top: innerHeight - 60 };
      const at = `at ${r.right - 40}px ${r.bottom - 40}px`;
      page && page.animate([{ transform: 'scale(.97)', opacity: .6 }, { transform: 'none', opacity: 1 }], { duration: 800, easing: 'cubic-bezier(.65,0,.35,1)' });
      word && anim(word, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 250 });
      await anim(wrap, [{ clipPath: `circle(${Math.hypot(innerWidth, innerHeight)}px ${at})` }, { clipPath: `circle(0px ${at})` }], { duration: 760, easing: 'cubic-bezier(.65,0,.35,1)' });
    } else {
      page && page.animate([{ transform: 'translateY(-8vh)' }, { transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.65,0,.35,1)' });
      await anim(wrap, [
        { transform: 'translateY(0)', borderRadius: '50% 50% 0 0 / 0 0 0 0' },
        { transform: 'translateY(55%)', borderRadius: '50% 50% 0 0 / 22vh 22vh 0 0', offset: .55 },
        { transform: 'translateY(100%)', borderRadius: '50% 50% 0 0 / 0 0 0 0' }], { duration: 900, easing: 'cubic-bezier(.65,0,.35,1)' });
    }
    wrap.remove();
  }
  const done0 = () => document.documentElement.classList.remove('vt-curtain', 'vt-zoom', 'vt-word');

  // selector chico para comparar (solo en el prototipo)
  function modePicker() {
    const box = document.createElement('div'); box.className = 'vt-picker';
    box.innerHTML = '<span>transición:</span>' + Object.entries(MODES).map(([k, v]) => `<button type="button" data-m="${k}">${v}</button>`).join('');
    const paint = () => box.querySelectorAll('button').forEach((b) => b.classList.toggle('is-on', b.dataset.m === getMode()));
    box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; try { localStorage.setItem('vtMode', b.dataset.m); } catch (x) {} paint(); });
    paint(); document.body.appendChild(box);
  }

  // posición de cada palabra de un texto (para que viajen por separado)
  function wordRects(el) {
    const out = []; const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n; while ((n = walk.nextNode())) {
      const re = /\S+/g; let m;
      while ((m = re.exec(n.data))) { const rg = document.createRange(); rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length); const b = rg.getBoundingClientRect(); out.push({ w: m[0], x: b.left, y: b.top }); }
    }
    return out;
  }

  async function leave(href, kind, src) {
    document.body.style.pointerEvents = 'none';
    if (reduce) { location.href = href; return; }
    // en celular, las fotos abren con un cuadro negro simple (sin tipografía)
    if (kind === 'zoom' && !isDesktop()) kind = 'black';
    if (kind === 'black') {
      save({ type: 'black' });
      const s = document.createElement('div'); s.className = 'vt-black'; document.body.appendChild(s);
      await anim(s, [{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-in' });
    } else if (kind === 'stay') {
      // la barra se queda (con "Proyectos" en su lugar); lo demás se disuelve
      save({ type: 'stay' });
      const others = [...document.querySelectorAll('main, .side-content, .home-menu')];
      await Promise.all(others.map((n) => anim(n, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-16px)' }], { duration: 420 })));
    } else if (kind === 'name') {
      // el logotipo se queda; todo lo demás se desvanece. En la portada, "amelia" y "troncoso" giran a su lugar vertical.
      const svg = src.querySelector('svg');
      const fromHeader = !!src.closest('.site-header');
      save({ type: 'name', r: fromHeader ? rectOf(svg) : null, svg: fromHeader ? svg.outerHTML : null });
      const others = [...document.querySelectorAll('.site-header__menu, main, .side-content, .home-menu')].filter((n) => !n.contains(src));
      await Promise.all(others.map((n) => anim(n, [{ opacity: 1 }, { opacity: 0 }], { duration: 380 })));
    } else if (kind === 'word') {
      const span = src.querySelector('span') || src;
      const r = rectOf(span), cs = getComputedStyle(span);
      save({ type: 'word', r, fs: parseFloat(cs.fontSize), html: span.innerHTML, ta: cs.textAlign, lh: cs.lineHeight, words: wordRects(span), fromSide: document.body.classList.contains('side') });
      // todo lo demás se desvanece; el nombre y la palabra se quedan (la palabra viaja en la página nueva)
      const pair = /^(sobre-mi|contacto)\.html/.test(href);
      const others = [...document.querySelectorAll('.home-menu__link, .home-canvas, .site-header, main.canvas, .side-content')]
        .filter((n) => !n.contains(src) && !src.contains(n))
        // entre Sobre mí y Contacto, la otra palabra del par se queda abajo
        .filter((n) => !(pair && !document.body.classList.contains('side') && n.matches('.home-menu__link') && /^(sobre-mi|contacto)\.html/.test(n.getAttribute('href'))));
      if (src.closest('.site-header')) others.push(...[...src.parentNode.children].filter((n) => n !== src));
      await Promise.all(others.map((n) => anim(n, [{ opacity: 1 }, { opacity: 0 }], { duration: 380 })));
    } else if (kind === 'zoom') {
      const img = src.querySelector('img');
      const r = rectOf(src.classList.contains('float') ? img : src.querySelector('.cat-card__media, img') || img);
      const photo = !src.classList.contains('float');
      save({ type: 'zoom', r, src: img.currentSrc || img.src, photo, op: getComputedStyle(img).objectPosition });
      const ghost = document.createElement('figure'); ghost.className = 'vt-ghost' + (photo ? ' vt-ghost--photo' : '');
      Object.assign(ghost.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
      const op = getComputedStyle(img).objectPosition;
      ghost.innerHTML = `<img src="${img.currentSrc || img.src}" alt="" style="object-position:${op}" />`;
      const white = document.createElement('div'); white.className = 'vt-white'; white.style.opacity = 0;
      document.body.append(white, ghost);
      await Promise.all([
        anim(white, [{ opacity: 0 }, { opacity: 1 }], { duration: 380 }),
        anim(ghost, [{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }], { duration: 380 }),
      ]);
    } else {
      const dt = src && src.querySelector('[data-text]');
      const label = (src && (src.dataset.vtLabel || (dt && dt.dataset.text) || src.textContent.trim() || (src.getAttribute('href') === 'index.html' ? 'inicio' : ''))).replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 40);
      const mode = getMode() === 'titulo' ? 'circulo' : getMode();
      save({ type: 'curtain', label, mode });
      await coverIn(mode, label);
      await new Promise((r) => setTimeout(r, 60));
    }
    location.href = href;
  }

  async function enter() {
    const t = load(); const html = document.documentElement;
    const done = () => html.classList.remove('vt-curtain', 'vt-zoom', 'vt-word', 'vt-black');
    if (!t || reduce) return done();
    if (t.type === 'curtain') {
      await coverOut(t.mode || 'gota', t.label);
    } else if (t.type === 'black') {
      const s = document.createElement('div'); s.className = 'vt-black'; document.body.appendChild(s);
      done();
      await anim(s, [{ opacity: 1 }, { opacity: 0 }], { duration: 480, delay: 80, easing: 'ease-out' });
      s.remove();
    } else if (t.type === 'stay') {
      done();
      // los objetos del lienzo aparecen de a uno, subiendo y flotando hasta su lugar
      const imgs = [...document.querySelectorAll('.float img')];
      const order = imgs.map((im, i) => [im, (i * 7919) % 13]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
      order.forEach((im, i) => im.animate([{ opacity: 0, transform: 'translateY(40px) scale(.85)' }, { opacity: 1, transform: 'none' }], { duration: 900, delay: 120 + (i % 22) * 45, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' }));
      const hint = document.querySelector('.home-canvas__hint');
      hint && hint.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: 900, fill: 'backwards' });
    } else if (t.type === 'name') {
      done();
      const name = document.querySelector('.home-name svg');
      const rest = [...document.querySelectorAll('.home-menu__link, .home-canvas')];
      rest.forEach((p, i) => p.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: (t.r ? 900 : 150) + i * 70, easing: EASE, fill: 'backwards' }));
      if (name && t.r && t.svg) {
        const R = rectOf(name), k1 = t.r.w / 308, k2 = R.w / 385;
        // cajas de cada palabra: en el logotipo horizontal (308x62) y en el nombre vertical (385x894)
        const W = [
          { h: [0, 123, 17, 38], v: [16, 122, 250, 892], clip: `inset(0 ${(1 - 130 / 308) * 100}% 0 0)` },
          { h: [138, 305, 18, 39], v: [154, 264, 15, 890], clip: `inset(0 0 0 ${130 / 308 * 100}%)` },
        ];
        name.style.opacity = 0;
        const jobs = W.map((wd, i) => {
          const g = document.createElement('div'); g.className = 'vt-ghost'; g.innerHTML = t.svg;
          Object.assign(g.style, { left: t.r.x + 'px', top: t.r.y + 'px', width: t.r.w + 'px', height: t.r.h + 'px', clipPath: wd.clip });
          g.firstChild.style.cssText = 'width:100%;height:100%;display:block';
          document.body.appendChild(g);
          const ox = (wd.h[0] + wd.h[1]) / 2 * k1, oy = (wd.h[2] + wd.h[3]) / 2 * k1;
          const tx = R.x + (wd.v[0] + wd.v[1]) / 2 * k2, ty = R.y + (wd.v[2] + wd.v[3]) / 2 * k2;
          const s = ((wd.v[3] - wd.v[2]) * k2) / ((wd.h[1] - wd.h[0]) * k1);
          g.style.transformOrigin = `${ox}px ${oy}px`;
          return anim(g, [{ transform: 'none' }, { transform: `translate(${tx - (t.r.x + ox)}px, ${ty - (t.r.y + oy)}px) rotate(-90deg) scale(${s})` }], { duration: 1100, delay: 120 + i * 90, easing: 'cubic-bezier(.65,0,.35,1)' }).then(() => g);
        });
        Promise.all(jobs).then((gs) => { name.style.opacity = ''; gs.forEach((g) => g.remove()); });
      }
    } else if (t.type === 'word') {
      const cat = document.querySelector('.cat-title');
      done();
      if (cat) {
        // cada palabra del menú crece y viaja por su cuenta hasta su lugar en el título: el texto se reacomoda en el camino
        const fs = parseFloat(getComputedStyle(cat).fontSize), k = fs / t.fs;
        const txt = cat.innerHTML;
        cat.innerHTML = txt.split(/<br\s*\/?>/i).map((line) => line.trim().split(/\s+/).map((w) => `<span class="vt-w">${w}</span>`).join(' ')).join('<br>');
        const dest = [...cat.querySelectorAll('.vt-w')].map((s) => { const b = s.getBoundingClientRect(); return { w: s.textContent, x: b.left, y: b.top }; });
        cat.style.visibility = 'hidden';
        const src = t.words || [];
        const jobs = dest.map((d, i) => {
          const o = src.find((s, si) => s.w.toLowerCase() === d.w.toLowerCase() && !s.used && (s.used = true)) || src[src.length - 1] || { x: t.r.x, y: t.r.y };
          const g = document.createElement('span'); g.className = 'vt-ghost'; g.textContent = d.w;
          Object.assign(g.style, { left: o.x + 'px', top: o.y + 'px', fontSize: t.fs + 'px', lineHeight: 'normal', whiteSpace: 'nowrap', fontWeight: 400 });
          document.body.appendChild(g);
          return anim(g, [{ transform: 'none' }, { transform: `translate(${d.x - o.x}px, ${d.y - o.y}px) scale(${k})` }], { duration: 950, delay: i * 45, easing: 'cubic-bezier(.65,0,.35,1)' }).then(() => g);
        });
        Promise.all(jobs).then((gs) => { cat.style.visibility = ''; cat.innerHTML = txt; gs.forEach((g) => g.remove()); });
        const parts = [...document.querySelectorAll('.site-header, .canvas .p-disc, .cat-card')];
        parts.forEach((p, i) => p.animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: 650 + i * 90, easing: EASE, fill: 'backwards' }));
      } else {
        const target = document.querySelector('.side .home-menu__link.is-current span');
        // si vienes de la otra página del par, su palabra reaparece abajo
        const pairLink = document.querySelector('.home-menu__link--pair');
        if (pairLink && t.fromSide) pairLink.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 600, delay: 500, easing: EASE, fill: 'backwards' });
        if (target) {
          const r = rectOf(target), fs = parseFloat(getComputedStyle(target).fontSize);
          const k = t.fs / fs;
          target.style.transformOrigin = '0 0'; target.style.position = 'relative'; target.style.zIndex = 9999;
          anim(target, [{ transform: `translate(${t.r.x - r.x}px, ${t.r.y - r.y}px) scale(${k})` }, { transform: 'none' }], { duration: 900 });
        }
        const parts = document.querySelectorAll('.side-content > *');
        parts.forEach((p, i) => p.animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: 550 + i * 120, easing: EASE, fill: 'backwards' }));
      }
    } else if (t.type === 'zoom') {
      const hero = document.querySelector('.canvas .media');
      const white = document.createElement('div'); white.className = 'vt-white'; document.body.appendChild(white);
      const ghost = document.createElement('figure'); ghost.className = 'vt-ghost' + (t.photo ? ' vt-ghost--photo' : '');
      Object.assign(ghost.style, { left: t.r.x + 'px', top: t.r.y + 'px', width: t.r.w + 'px', height: t.r.h + 'px' });
      ghost.innerHTML = `<img src="${t.src}" alt="" style="object-position:${t.op || '50% 50%'}" />`;
      document.body.appendChild(ghost);
      done();
      if (hero) {
        const r = rectOf(hero);
        const a = { left: t.r.x + 'px', top: t.r.y + 'px', width: t.r.w + 'px', height: t.r.h + 'px', transform: 'scale(1.06)' };
        const b = { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px', transform: 'none' };
        await anim(ghost, [a, b], { duration: 800 });
      }
      anim(ghost, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }).then(() => ghost.remove());
      anim(white, [{ opacity: 1 }, { opacity: 0 }], { duration: 500 }).then(() => white.remove());
    } else done();
  }

  window.__vtGo = leave;
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank') return;
    const href = a.getAttribute('href');
    if (!/^[\w-]+\.html(#.*)?$/.test(href) || a.closest('[data-infinite-canvas]')) return;
    if (href === location.pathname.split('/').pop()) return;
    e.preventDefault();
    const kind = (href === 'index.html' && (a.matches('.site-header__logo, .home-name') || document.body.classList.contains('side'))) ? 'name'
      : (href === 'proyectos.html' && a.closest('.site-header')) ? 'stay'
      : /^(sobre-mi|contacto)\.html/.test(href) ? 'word'
      : a.matches('.cat-card, .rel-card') ? 'zoom'
      : (getMode() === 'titulo' && a.matches('.home-menu__link') && /^categoria-/.test(href)) ? 'word' : 'curtain';
    // Sobre mí / Contacto desde la barra superior: también viaja la palabra
    leave(href, kind, a);
  });
  window.addEventListener('pageshow', (e) => { if (e.persisted) { document.body.style.pointerEvents = ''; document.querySelectorAll('.vt-screen,.vt-white,.vt-ghost,.vt-black').forEach((n) => n.remove()); } });
  enter();

  setUnits();
  window.addEventListener('resize', () => { setUnits(); alignCopy(); });
  document.fonts && document.fonts.ready.then(alignCopy);
  window.addEventListener('load', alignCopy);
  alignCopy();
  document.querySelectorAll('[data-infinite-canvas]').forEach(infiniteCanvas);
  document.querySelectorAll('[data-marquee]').forEach(marquee);
})();
