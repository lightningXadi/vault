/* The particle network. Light by design:
   - one shared particle body (about 1,800 on desktop, 900 on phones)
   - word shapes are sampled once and cached
   - full frame rate only while something is happening, half rate at rest
   - the layout switches to compact labels, then dots, as the collection grows
   The centre word changes only on hover, focus or click. */
window.VaultNetwork = (() => {
  const stage = document.getElementById("net"), canvas = stage.querySelector("canvas"), ctx = canvas.getContext("2d"), layer = stage.querySelector(".nodes");
  const still = false;
  const HUES = ["#ff8a2a", "#5dffd0", "#ff5fa2", "#ffe066", "#8fb4ff"], BONE = "#f4efe2";

  /* each project's line mark, used in the index and the inspection view */
  const hash = s => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  const marks = new Map();
  function svg(seed) {
    if (!marks.has(seed)) {
      const h = hash(seed), [p, q] = [[2,3],[3,4],[2,5],[3,5],[4,5],[3,7],[5,6],[2,7]][h % 8], r = .35 + (h >>> 8) % 30 / 100;
      let d = "";
      for (let i = 0; i <= 110; i++) { const a = i / 110 * 6.28319, k = (1 + r * Math.cos(q * a)) / 1.65, z = r * Math.sin(q * a) / .75; d += (i ? "L" : "M") + (k * Math.cos(p * a) + z * .18).toFixed(2) + " " + (k * Math.sin(p * a) + z * .12).toFixed(2); }
      marks.set(seed, `<svg viewBox="-1.15 -1.15 2.3 2.3" aria-hidden="true"><path d="${d}"/></svg>`);
    }
    return marks.get(seed);
  }

  let box = null, nodes = [], parts = [], W = 1, H = 1, raf = 0, seen = true, handlers, word = "VAULT", colour = BONE;
  let held = null, opening = false, busyUntil = 0, last = 0, mouse = { x: -999, y: -999 }, wave = null;
  const scratch = document.createElement("canvas"), sc = scratch.getContext("2d", { willReadFrequently: true }), cache = new Map();
  const clock = () => performance.now() / 1000;
  const budget = () => W < 700 ? 900 : 1800;

  function targets(text) {
    if (cache.has(text)) return cache.get(text);
    const narrow = W < 700, lines = narrow && text.length > 6 ? text.split(/(?<=-)|\s+/) : [text];
    const font = s => `${s}px Technix, Anybody, Impact, sans-serif`;
    sc.font = font(100);
    const widest = Math.max(...lines.map(l => sc.measureText(l).width));
    const name = text !== "VAULT";
    const size = Math.min(100 * W * (narrow ? (name ? .72 : .86) : (name ? .5 : .66)) / widest, H * (narrow ? (name ? .24 : .3) : (name ? .26 : .34)) / lines.length);
    const bw = scratch.width = Math.ceil(W), bh = scratch.height = Math.ceil(size * (lines.length + .4)), top = H * .47 - bh / 2;
    sc.font = font(size); sc.textAlign = "center"; sc.textBaseline = "middle"; sc.fillStyle = "#fff";
    lines.forEach((l, i) => sc.fillText(l, W / 2, bh / 2 + (i - (lines.length - 1) / 2) * size * .98));
    const data = sc.getImageData(0, 0, bw, bh).data;
    let filled = 0;
    for (let i = 3; i < data.length; i += 64) if (data[i] > 128) filled++;
    const gap = Math.max(3, Math.sqrt(filled * 16 / budget())), out = [];
    for (let y = 0; y < bh; y += gap) for (let x = 0; x < bw; x += gap) if (data[((y | 0) * bw + (x | 0)) * 4 + 3] > 128) out.push([x, y + top]);
    for (let i = out.length - 1; i > 0; i--) { const j = (i * 7919 + 13) % (i + 1); [out[i], out[j]] = [out[j], out[i]]; }
    if (cache.size > 24) cache.delete(cache.keys().next().value);
    cache.set(text, out); return out;
  }

  /* send every particle on its own curved flight to the new word */
  function form(text, c) {
    word = text; colour = c;
    const pts = targets(text), n = budget(), now = clock();
    box = pts.length ? pts.reduce((b, q) => [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])], [1e9, 1e9, -1e9, -1e9]) : null;
    if (parts.length > n) parts.length = n;
    while (parts.length < n) { const x = Math.random() * W, y = Math.random() * H; parts.push({ x, y, bx: x, by: y, mx: 0, my: 0, ox: 0, oy: 0, vx: 0, vy: 0, r: Math.random() }); }
    parts.forEach((p, i) => {
      const q = pts.length ? pts[Math.floor(i * pts.length / n)] : [p.bx, p.by];
      p.tx = q[0]; p.ty = q[1]; p.sx = p.bx; p.sy = p.by;
      const dx = p.tx - p.sx, dy = p.ty - p.sy, swirl = (p.r - .5) * .8;
      p.cx = p.sx + dx * .5 - dy * swirl + p.mx * 12; p.cy = p.sy + dy * .5 + dx * swirl + p.my * 12;
      p.t0 = now + q[0] / W * .3 + Math.random() * .2; p.dur = .9 + Math.random() * .5;
    });
    move(now); stir(2.2);
  }

  function build(list, on) {
    handlers = on; nodes = []; layer.textContent = ""; held = null; opening = false;
    const add = (kind, label, sub, colour, dot) => {
      const el = document.createElement("button"); el.type = "button"; el.className = "node " + kind + (dot ? " dot" : "");
      el.append(Object.assign(document.createElement("b"), { textContent: label }));
      el.setAttribute("aria-label", kind === "project" ? "Inspect " + label : "Show projects: " + label);
      const n = { el, kind, label, colour, links: [], x: 0, y: 0, dot: !!dot };
      if (colour) el.style.setProperty("--c", colour);
      el.style.setProperty("--i", nodes.length);
      layer.append(el); nodes.push(n);
      /* the related labels (a project's host, or a host's projects) light up, so the web reads without lines */
      const mark = on => (kind === "project" ? nodes.filter(f => f.links.includes(n)) : n.links).forEach(f => f.el.classList.toggle("hot", on));
      const enter = () => { held = n; mark(true); if (kind === "project") show(n); stir(.6); };
      const leave = () => { if (held === n) held = null; mark(false); stir(.3); };
      el.onpointerenter = enter; el.onfocus = enter; el.onpointerleave = leave; el.onblur = leave;
      return n;
    };
    const pn = list.map((p, i) => {
      /* pinned projects get a full animated label, the rest are dots that name themselves on hover */
      const n = add("project", p.name, p.host, HUES[i % HUES.length], on.featured ? !on.featured.has(p.id) : false);
      n.id = p.id;
      n.el.onclick = () => {
        if (opening) return;
        held = n; show(n);
        if (still) return handlers.project(p.id);
        /* a tap has had no hover first, so let the word gather before opening */
        const wait = Math.max(120, 420 - (performance.now() - n.since));
        opening = true;
        setTimeout(() => { opening = false; held = null; handlers.project(p.id); }, wait);
      };
      return n;
    });
    const facet = (kind, value, match) => {
      const f = add(kind, value, "", BONE);
      f.links = pn.filter((_, i) => match(list[i]));
      f.el.onclick = () => handlers.facet(kind, value);
    };
    const uniq = a => [...new Set(a.filter(Boolean))];
    uniq(list.map(p => p.host)).forEach(v => facet("host", v, p => p.host === v));
    uniq(list.map(p => p.category)).slice(0, 6).forEach(v => facet("category", v, p => p.category === v));
    resize();
  }
  function show(n) {
    const text = n.label.toUpperCase();
    if (word !== text) { n.since = performance.now(); form(text, n.colour); } else n.since ??= 0;
  }

  function place() {
    const narrow = W < 700, P = nodes.filter(n => n.kind === "project"), F = nodes.filter(n => n.kind !== "project");
    const feat = P.filter(n => !n.dot), dots = P.filter(n => n.dot);
    /* labelled projects: a tidy grid of three above the word and three below it */
    const spots = narrow
      ? [[.3, .08], [.7, .15], [.3, .22], [.7, .7], [.3, .77], [.7, .84]]
      : [[.18, .13], [.5, .13], [.82, .13], [.18, .78], [.5, .78], [.82, .78]];
    feat.forEach((n, i) => { const s = spots[i % spots.length]; n.hx = s[0] * W; n.hy = s[1] * H; });
    /* hubs: one even row along the bottom */
    const gap = narrow ? .27 : .15;
    F.forEach((f, i) => { f.hx = W * (.5 + (i - (F.length - 1) / 2) * gap); f.hy = H * (narrow ? .965 : .945); });
    nodes.forEach(n => { n.w = n.dot ? 19 : n.el.offsetWidth / 2 + 6; n.h = n.dot ? 19 : n.el.offsetHeight / 2 + 4; });
    /* dots: evenly spaced rows between the lower labels and the hubs */
    const step = narrow ? 28 : 32, per = Math.max(4, Math.floor(W * (narrow ? .86 : .7) / step));
    const y0 = H * (narrow ? .905 : .875);
    dots.forEach((n, i) => {
      const row = Math.floor(i / per), inRow = Math.min(per, dots.length - row * per), k = i % per;
      n.hx = W / 2 + (k - (inRow - 1) / 2) * step; n.hy = y0 - row * step;
      n.el.dataset.edge = n.hx < 120 ? "l" : n.hx > W - 120 ? "r" : "";
    });
    move(clock());
  }
  /* sizes are cached above, so moving labels never forces a layout */
  function move(t) {
    nodes.forEach((n, i) => {
      n.x = Math.max(n.w, Math.min(W - n.w, n.hx));
      n.y = Math.max(n.h, Math.min(H - n.h, n.hy));
      n.el.style.transform = `translate3d(${n.x.toFixed(1)}px,${n.y.toFixed(1)}px,0) translate(-50%,-50%)`;
      n.el.classList.toggle("live", n.kind === "project" && n.label.toUpperCase() === word);
    });
  }
  function resize() {
    const w = stage.clientWidth || 1, h = stage.clientHeight || 1;
    const changed = w !== W || h !== H;
    W = w; H = h;
    const d = Math.min(devicePixelRatio || 1, 1.25);
    if (changed) { canvas.width = W * d; canvas.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); cache.clear(); }
    place(); form(word, colour);
  }
  function blast(x, y) {
    wave = { x, y, r: 0 };
    parts.forEach(p => { const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 1, f = 22 * Math.max(.1, 1 - d / 600) * (.5 + p.r); p.vx += dx / d * f; p.vy += dy / d * f; });
    stir(2);
  }
  function stir(seconds) { busyUntil = Math.max(busyUntil, clock() + seconds); wake(); }
  function wake() { if (!raf && seen && !document.hidden) raf = requestAnimationFrame(frame); }

  function frame() {
    raf = 0; if (!seen || document.hidden) return;
    const now = clock(), busy = now < busyUntil;
    /* at rest, draw every other frame */
    if (!still && !busy && now - last < .031) { raf = requestAnimationFrame(frame); return; }
    const dt = Math.min(3, (now - (last || now)) * 60) || 1; last = now;
    const drag = Math.pow(.88, dt);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = colour;
    /* three brightness groups, so alpha is set three times per frame and not per particle */
    for (let g = 0; g < 3; g++) {
      ctx.globalAlpha = .45 + g * .27;
      for (let i = g; i < parts.length; i += 3) {
        const p = parts[i], px = p.bx, py = p.by;
        if (still) { p.bx = p.tx; p.by = p.ty; p.ox = p.oy = 0; }
        else {
          const u = (now - p.t0) / p.dur;
          if (u >= 1) { p.bx = p.tx + Math.sin(now * 1.3 + p.r * 30) * 1.8; p.by = p.ty + Math.cos(now + p.r * 50) * 1.8; }
          else if (u > 0) { const e = u < .5 ? 4 * u * u * u : 1 - Math.pow(2 - 2 * u, 3) / 2, f = 1 - e; p.bx = f * f * p.sx + 2 * f * e * p.cx + e * e * p.tx; p.by = f * f * p.sy + 2 * f * e * p.cy + e * e * p.ty; }
          const dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
          if (!held && d2 < 8000) { const k = (1 - d2 / 8000) * .09 * dt; p.vx += (dx - dy * .6) * k * .5; p.vy += (dy + dx * .6) * k * .5; }
          p.vx = (p.vx - p.ox * .018 * dt) * drag; p.vy = (p.vy - p.oy * .018 * dt) * drag; p.ox += p.vx * dt; p.oy += p.vy * dt;
        }
        p.mx = (p.bx - px) / dt; p.my = (p.by - py) / dt;
        p.x = p.bx + p.ox; p.y = p.by + p.oy;
        const s = 1.4 + p.r * 1.8;
        ctx.fillRect(p.x, p.y, s, s);
      }
    }
    /* only the hovered item draws a thin line, and only where it would not cut through the word */
    if (held) {
      const lit = held.kind === "project" ? nodes.filter(f => f.links.includes(held)).map(f => [f, held]) : held.links.filter(m => !m.dot).map(m => [held, m]);
      const crosses = (p, q) => box && [.1, .2, .3, .4, .5, .6, .7, .8, .9].some(t => { const x = p.x + (q.x - p.x) * t, y = p.y + (q.y - p.y) * t; return x > box[0] - 16 && x < box[2] + 16 && y > box[1] - 16 && y < box[3] + 16; });
      ctx.globalAlpha = .7; ctx.lineWidth = 1; ctx.strokeStyle = BONE; ctx.setLineDash([2, 5]); ctx.beginPath();
      lit.forEach(([p, q]) => { if (!crosses(p, q)) { ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); } });
      ctx.stroke(); ctx.setLineDash([]);
    }
    /* threads from the project whose name is on show out to its particles */
    const live = nodes.find(n => n.kind === "project" && n.label.toUpperCase() === word);
    if (live) {
      ctx.globalAlpha = .22; ctx.lineWidth = 1; ctx.strokeStyle = colour; ctx.beginPath();
      for (let k = 0; k < 18; k++) { const p = parts[(k * 131) % parts.length]; ctx.moveTo(live.x, live.y); ctx.quadraticCurveTo((live.x + p.x) / 2 + Math.sin(now + k) * 30, (live.y + p.y) / 2, p.x, p.y); }
      ctx.stroke();
    }
    if (wave) { wave.r += 20 * dt; if (wave.r > 700) wave = null; else { ctx.globalAlpha = 1 - wave.r / 700; ctx.strokeStyle = colour; ctx.beginPath(); ctx.arc(wave.x, wave.y, wave.r, 0, 7); ctx.stroke(); } }
    ctx.globalAlpha = 1;
    if (!still) raf = requestAnimationFrame(frame);
  }

  addEventListener("pointermove", e => {
    if (!seen) return;
    const r = stage.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top }; stir(.5);
  }, { passive: true });
  const away = () => mouse = { x: -999, y: -999 };
  addEventListener("pointerup", e => { if (e.pointerType !== "mouse") away(); });
  document.documentElement.addEventListener("pointerleave", away);
  /* clicking empty space shatters the word and brings VAULT back */
  stage.addEventListener("click", e => {
    if (e.target.closest(".node") || still && word === "VAULT") return;
    const r = stage.getBoundingClientRect();
    if (!still) blast(e.clientX - r.left, e.clientY - r.top);
    if (word !== "VAULT") form("VAULT", BONE); else stir(2);
  });
  let timer; new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(() => { if (stage.clientWidth !== W || stage.clientHeight !== H) resize(); }, 150); }).observe(stage);
  new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen) wake(); }).observe(stage);
  document.addEventListener("visibilitychange", wake);
  document.fonts?.load("100px Technix").then(() => { cache.clear(); place(); form(word, colour); }).catch(() => {});
  return { build, svg };
})();
