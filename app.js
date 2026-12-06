(() => {
"use strict";
const KEY = "vault.projects.v1";
const $ = s => document.querySelector(s);
const clone = o => JSON.parse(JSON.stringify(o));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeUrl = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ""; } catch { return ""; } };

/* One name per host: "render", "Render", "render.com" and an onrender.com address all become "Render". */
const HOST_DOMAINS = [["onrender.com","Render"],["vercel.app","Vercel"],["netlify.app","Netlify"],["github.io","GitHub Pages"],["infinityfreeapp.com","InfinityFree"],["pages.dev","Cloudflare Pages"],["workers.dev","Cloudflare Workers"],["web.app","Firebase"],["firebaseapp.com","Firebase"],["herokuapp.com","Heroku"],["railway.app","Railway"],["up.railway.app","Railway"],["fly.dev","Fly.io"],["surge.sh","Surge"],["glitch.me","Glitch"],["repl.co","Replit"],["replit.app","Replit"],["koyeb.app","Koyeb"],["azurewebsites.net","Azure"],["streamlit.app","Streamlit"],["hf.space","Hugging Face"]];
const HOST_ALIAS = { render:"Render", rendercom:"Render", onrender:"Render", onrendercom:"Render", vercel:"Vercel", infinityfree:"InfinityFree", infinityfreeapp:"InfinityFree", vercelapp:"Vercel", netlify:"Netlify", netlifyapp:"Netlify", githubpages:"GitHub Pages", ghpages:"GitHub Pages", githubio:"GitHub Pages", cloudflarepages:"Cloudflare Pages", firebase:"Firebase", firebasehosting:"Firebase", heroku:"Heroku", railway:"Railway", railwayapp:"Railway", flyio:"Fly.io", fly:"Fly.io", surge:"Surge", glitch:"Glitch", replit:"Replit", koyeb:"Koyeb", huggingface:"Hugging Face" };
const hkey = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
function canonHost(raw, url, known) {
  const h = String(raw ?? "").trim();
  if (h) { const k = hkey(h); if (HOST_ALIAS[k]) return HOST_ALIAS[k]; if (known.has(k)) return known.get(k); known.set(k, h); return h; }
  try { const host = new URL(url).hostname; for (const [d, n] of HOST_DOMAINS) if (host === d || host.endsWith("." + d)) return n; } catch {}
  return "";
}

function normalise(list) {
  if (!Array.isArray(list)) throw new Error("The backup must be a list of projects.");
  const seen = new Set(), known = new Map();
  /* a collection saved before pinning existed: pin its first five so the front page is not empty */
  const legacy = !list.some(p => p && "pinned" in p);
  return list.map((p, i) => {
    if (!p || !p.name || !safeUrl(p.url)) throw new Error(`Project ${i + 1} needs a name and an http(s) URL.`);
    const o = {};
    ["name","description","host","category","year","status","keywords"].forEach(k => o[k] = String(p[k] ?? "").trim());
    o.url = safeUrl(p.url); o.github = safeUrl(p.github);
    o.host = canonHost(p.host, o.url, known);
    o.avatar = Number.isInteger(p.avatar) && p.avatar >= 0 ? p.avatar : 0;
    o.pinned = legacy ? i < 5 : (p.pinned === true || p.pinned === "true" || p.pinned === "on");
    o.stack = (Array.isArray(p.stack) ? p.stack : String(p.stack ?? "").split(",")).map(s => String(s).trim()).filter(Boolean);
    let id = String(p.id || o.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project";
    while (seen.has(id)) id += "-2";
    seen.add(id); o.id = id;
    return o;
  });
}

const seed = () => normalise(clone(window.VAULT_PROJECTS || []));
let storageOk = true, projects;
/* projects added to projects.js later show up in a browser that already saved its own list (unpinned, once) */
function mergeSeed(saved) {
  let seen; try { seen = JSON.parse(localStorage.getItem("vault.seen.v1")); } catch {}
  if (!Array.isArray(seen)) seen = ["aeris", "air-x-call", "csm-nexus"];
  const all = seed(), fresh = all.filter(p => !seen.includes(p.id) && !saved.some(q => q.id === p.id));
  try { localStorage.setItem("vault.seen.v1", JSON.stringify([...new Set([...seen, ...all.map(p => p.id)])])); } catch {}
  if (!fresh.length) return saved;
  const merged = normalise([...saved, ...fresh.map(p => ({ ...p, pinned: false }))]);
  try { localStorage.setItem(KEY, JSON.stringify(merged)); } catch {}
  return merged;
}
try { const raw = localStorage.getItem(KEY); projects = raw ? mergeSeed(normalise(JSON.parse(raw))) : seed(); }
catch { projects = seed(); try { localStorage.getItem(KEY); } catch { storageOk = false; } }

/* returns false (and keeps the old collection) if the browser refuses to store it */
function commit(next) {
  try { localStorage.setItem(KEY, JSON.stringify(next)); }
  catch (e) {
    if (storageOk) return false;
  }
  projects = next; render(); return true;
}

const toastEl = $("#toast");
function toast(msg) {
  const t = toastEl, host = [...document.querySelectorAll("dialog[open]")].pop() || document.body;
  host.append(t); t.textContent = msg; t.classList.add("on");
  clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("on"), 2600);
}
async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); toast(done); }
  catch {
    const a = document.createElement("textarea"); a.value = text;
    ([...document.querySelectorAll("dialog[open]")].pop() || document.body).append(a); a.select();
    const ok = document.execCommand("copy"); a.remove();
    toast(ok ? done : "Copying is blocked here. Select the text and copy it by hand.");
  }
}

const desc = p => p.description ? `<p>${esc(p.description)}</p>` : `<p class="missing">Description not provided.</p>`;
const tint = p => ["#ff8a2a","#5dffd0","#ff5fa2","#ffe066","#8fb4ff"][projects.indexOf(p) % 5];
const featured = () => projects.filter(p => p.pinned);
const NET_MAX = 6;
const IXPER = 5;
let fHost = "", fCat = "", openRow = null, ixPage = 0, ixTurning = false;

function render() {
  const hosts = uniq("host"), cats = uniq("category");
  if (!hosts.includes(fHost)) fHost = ""; if (!cats.includes(fCat)) fCat = "";
  $("#count").textContent = `${projects.length} ${projects.length === 1 ? "project" : "projects"} held` + (hosts.length ? `, hosted on ${hosts.join(" and ")}` : "");
  $("#hostList").innerHTML = hosts.map(h => `<option value="${esc(h)}">`).join("");
  VaultNetwork.build(projects, {
    featured: new Set(featured().slice(0, NET_MAX).map(p => p.id)),
    project: inspect,
    facet: (kind, value) => {
      fHost = kind === "host" ? value : ""; fCat = kind === "category" ? value : ""; $("#q").value = kind === "stack" ? value : "";
      ixPage = 0; renderIndex(); $("#index").scrollIntoView();
    }
  });
  renderIndex();
  if (bookEl.open) paint();
}
const uniq = k => [...new Set(projects.map(p => p[k]).filter(Boolean))].sort();
function chips(box, name, values, current, all) {
  box.hidden = !values.length;
  box.innerHTML = [["", all], ...values.map(v => [v, v])].map(([v, l]) => `<button type="button" data-chip="${name}" data-v="${esc(v)}" aria-pressed="${v === current}">${esc(l)}</button>`).join("");
}
const matches = (p, words) => {
  const hay = [p.name, p.description, p.keywords, p.category, p.host, p.url, p.year, p.status, ...p.stack].join(" ").toLowerCase();
  return words.every(w => hay.includes(w));
};
const searching = () => !!($("#q").value.trim() || fHost || fCat);
function filtered() {
  const words = $("#q").value.toLowerCase().split(/\s+/).filter(Boolean);
  /* the front page shows only pinned projects; searching or filtering looks through all of them */
  return (searching() ? projects : featured()).filter(p => (!fHost || p.host === fHost) && (!fCat || p.category === fCat) && matches(p, words));
}
const fact = (k, v) => v ? `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>` : "";
function renderIndex() {
  chips($("#hostChips"), "host", uniq("host"), fHost, "Every host");
  chips($("#catChips"), "category", uniq("category"), fCat, "Every category");
  const list = filtered(), pages = Math.max(1, Math.ceil(list.length / IXPER));
  ixPage = Math.min(ixPage, pages - 1);
  const shown = list.slice(ixPage * IXPER, ixPage * IXPER + IXPER);
  if (!shown.some(p => p.id === openRow)) openRow = null;
  $("#result").textContent = (searching() ? `${list.length} of ${projects.length} match` : `${list.length} pinned of ${projects.length}`) + (storageOk ? "" : ". This browser blocks storage, so changes will not survive a reload.");
  $("#more").innerHTML = (pages > 1 ? `<div class="turner"><button type="button" class="btn ghost" data-ix="-1"${ixPage === 0 ? " disabled" : ""}>Previous page</button><span class="pgno" role="status">Page ${ixPage + 1} of ${pages}</span><button type="button" class="btn" data-ix="1"${ixPage >= pages - 1 ? " disabled" : ""}>Next page</button></div>` : "")
    + (projects.length ? `<button type="button" class="btn ghost" data-act="book">Open the full archive <span>${projects.length}</span></button>` : "");
  $("#entries").innerHTML = rowsHtml(shown);
}
function rowsHtml(shown) {
  return shown.map(p => {
    const on = p.id === openRow;
    return `<li class="row${on ? " open" : ""}" style="--c:${tint(p)}" data-id="${p.id}">
    <button type="button" class="rt" data-row="${p.id}" aria-expanded="${on}" aria-controls="d-${p.id}"><span class="rn${p.name.length > 11 ? " long" : ""}">${esc(p.name)}</span><span class="rm">${esc(p.host) || "Host not provided"}</span></button>
    <div class="drawer" id="d-${p.id}"${on ? "" : " inert"}><div class="dw">
      <div class="dinfo">${desc(p)}<p class="url">${esc(p.url)}</p>
        <dl>${fact("Category", p.category)}${fact("Year", p.year)}${fact("Status", p.status)}${fact("Stack", p.stack.join(", "))}</dl>
        <div class="actions"><a class="btn" href="${esc(p.url)}" target="_blank" rel="noopener">Visit site</a><button type="button" class="btn ghost" data-copy="${p.id}">Copy URL</button><button type="button" class="btn ghost" data-open="${p.id}">Inspect</button>${p.github ? `<a class="btn ghost" href="${esc(p.github)}" target="_blank" rel="noopener">GitHub</a>` : ""}<button type="button" class="btn ghost" data-edit="${p.id}">Edit</button></div></div>
      <div class="dmark" aria-hidden="true">${Avatar.svg(p)}</div>
    </div></div></li>`;
  }).join("")
    || (searching()
      ? `<li class="nores"><p class="nt">Nothing matches</p><p>Try a shorter word, or clear the search and filters to see everything.</p><button type="button" class="btn" data-act="clear">Clear search and filters</button></li>`
      : `<li class="nores"><p class="nt">Nothing pinned</p><p>Pin a project from its details to feature it here, or open the full archive.</p></li>`);
}
function setRow(id) {
  openRow = openRow === id ? null : id;
  document.querySelectorAll("#entries .row").forEach(li => {
    const on = li.dataset.id === openRow;
    li.classList.toggle("open", on); li.querySelector(".rt").setAttribute("aria-expanded", on);
    li.querySelector(".drawer").toggleAttribute("inert", !on);
  });
  if (openRow) setTimeout(() => document.querySelector(`#entries .row.open`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 380);
}

/* inspection */
const ins = $("#inspect"); let current = null;
function inspect(id) {
  const i = projects.findIndex(p => p.id === id); if (i < 0) return;
  const p = projects[i]; current = id;
  const link = u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</a>`;
  const facts = [["Hosting", p.host && esc(p.host)], ["GitHub", p.github && link(p.github)], ["Stack", p.stack.length && esc(p.stack.join(", "))], ["Category", p.category && esc(p.category)], ["Year", p.year && esc(p.year)], ["Status", p.status && esc(p.status)]];
  const have = facts.filter(f => f[1]), lack = facts.filter(f => !f[1]).map(f => f[0]);
  const same = projects.filter(q => q.id !== p.id && ((p.host && q.host === p.host) || (p.category && q.category === p.category)));
  const arrow = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d ? "M9.5 5.5L16 12l-6.5 6.5" : "M14.5 5.5L8 12l6.5 6.5"}"/></svg>`;
  ins.innerHTML = `<div class="card" style="--c:${tint(p)};--n:${p.name.length}">
   <button class="xbtn" data-close autofocus aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
   <div class="art"><div aria-hidden="true">${Avatar.svg(p)}</div><span aria-hidden="true">${i + 1} of ${projects.length}</span><button type="button" class="shuf" data-shuffle="${p.id}">New avatar</button></div>
   <div class="body">
    <h2 id="insName">${esc(p.name)}</h2>
    ${desc(p)}
    <a class="liveurl" href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.url.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</a>
    <div class="actions"><a class="btn" href="${esc(p.url)}" target="_blank" rel="noopener">Visit site</a><button type="button" class="btn ghost" data-copy="${p.id}">Copy URL</button><button type="button" class="btn ghost" data-pin="${p.id}">${p.pinned ? "Unpin" : "Pin to front"}</button><button type="button" class="btn ghost" data-edit="${p.id}">Edit</button></div>
    ${have.length ? `<dl class="facts">${have.map(f => `<div><dt>${f[0]}</dt><dd>${f[1]}</dd></div>`).join("")}</dl>` : ""}
    ${lack.length ? `<p class="lack">Not added yet: ${lack.join(", ").toLowerCase()}. <button type="button" data-edit="${p.id}">Add them</button></p>` : ""}
    ${same.length ? `<div class="kin"><p>Connected through ${same.some(q => p.host && q.host === p.host) ? "the same host" : "the same category"}</p><div>${same.slice(0, 6).map(q => `<button type="button" data-open="${q.id}" style="--c:${tint(q)}">${esc(q.name)}</button>`).join("")}</div></div>` : ""}
   </div>
   <div class="pager"><button type="button" class="orb" data-step="-1" aria-label="Previous project">${arrow(0)}</button><button type="button" class="orb" data-step="1" aria-label="Next project">${arrow(1)}</button></div>
  </div>`;
  openD(ins);
  safe([...ins.querySelectorAll(".art,.body")].map((el, k) => el.animate([{ opacity: .3 }, { opacity: 1 }], { duration: 380, delay: k * 70, easing: EASE, fill: "backwards" })), 1000);
  ins.scrollTop = 0; setHash("p-" + id);
}
function setHash(h) { try { history.replaceState(null, "", h ? "#" + h : location.pathname + location.search); } catch {} }
function step(d) { const i = projects.findIndex(p => p.id === current); inspect(projects[(i + d + projects.length) % projects.length].id); ins.querySelector(`[data-step="${d}"]`).focus(); }
ins.addEventListener("close", () => { if (location.hash.startsWith("#p-")) setHash(""); });
ins.addEventListener("keydown", e => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); });

/* editor */
const ed = $("#editor"), form = $("#form"); let editing = null, armed = false;
function edit(id) {
  const p = projects.find(x => x.id === id) || null; editing = p ? p.id : null; armed = false;
  form.reset(); $("#formError").textContent = "";
  $("#edTitle").textContent = p ? "Edit project" : "Add project";
  $("#del").hidden = !p; $("#del").textContent = "Delete project";
  if (p) { ["name","url","description","host","category","github","year","status","keywords"].forEach(k => form.elements[k].value = p[k]); form.elements.stack.value = p.stack.join(", "); form.elements.pinned.checked = !!p.pinned; }
  openD(ed);
}
form.onsubmit = e => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(form)), err = $("#formError");
  if (!d.name.trim()) return err.textContent = "Add a project name.";
  if (!safeUrl(d.url.trim())) return err.textContent = "Add a full live URL starting with https:// or http://.";
  if (d.github.trim() && !safeUrl(d.github.trim())) return err.textContent = "The GitHub link must be a full URL starting with https://.";
  const old = projects.find(p => p.id === editing);
  /* reuse the exact spelling of a host that already exists, so "render" never becomes a second Render */
  const known = new Map(); projects.filter(p => p.id !== editing).forEach(p => p.host && known.set(hkey(p.host), p.host));
  const item = { ...old, ...d, url: d.url.trim(), github: d.github.trim(), host: canonHost(d.host, d.url.trim(), known), pinned: form.elements.pinned.checked, id: editing || d.name + "-" + Date.now().toString(36) };
  const next = normalise(old ? projects.map(p => p.id === editing ? item : p) : [...projects, item]);
  if (!commit(next)) return err.textContent = "Browser storage is full. Remove some data and try again.";
  closeD(ed); if (ins.open) inspect(editing || next[next.length - 1].id); toast("Project saved");
};
$("#del").onclick = e => {
  if (!armed) { armed = true; e.target.textContent = "Confirm: delete permanently"; return; }
  if (!commit(projects.filter(p => p.id !== editing))) return;
  closeD(ed); if (ins.open) closeD(ins); toast("Project deleted");
};

/* dropping an image straight onto any preview opens that project with it loaded */
const target = e => !ed.open && [...(e.dataTransfer?.types || [])].includes("Files") && e.target.closest?.("[data-open]");
document.addEventListener("dragover", e => { if (!ed.open && [...e.dataTransfer.types].includes("Files")) e.preventDefault(); const t = target(e); if (t) t.classList.add("over"); });
document.addEventListener("dragleave", e => e.target.closest?.("[data-open]")?.classList.remove("over"));
document.addEventListener("drop", e => {
  if (ed.open || !e.dataTransfer.files.length) return;
  e.preventDefault(); const t = target(e); if (!t) return;
  t.classList.remove("over"); edit(t.dataset.open); readImage(e.dataTransfer.files[0]);
});

/* index page turn: the current page peels away like paper, the next one is already underneath */
function turnIndex(dir) {
  const list = filtered(), pages = Math.ceil(list.length / IXPER), to = ixPage + dir;
  if (ixTurning || to < 0 || to >= pages) return;
  const slice = n => rowsHtml(list.slice(n * IXPER, n * IXPER + IXPER));
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { ixPage = to; renderIndex(); return; }
  ixTurning = true; openRow = null;
  const box = $(".ixmain"), ol = $("#entries"), leaf = document.createElement("div");
  leaf.className = "ixleaf"; leaf.setAttribute("aria-hidden", "true"); leaf.inert = true;
  leaf.style.cssText = `top:${ol.offsetTop}px;height:${ol.offsetHeight}px;width:${ol.offsetWidth}px`;
  const face = html => `<div class="ixface f"><ol class="record">${html}</ol></div>`;
  let frames;
  if (dir > 0) {
    leaf.innerHTML = face(ol.innerHTML);
    ixPage = to; renderIndex(); leaf.style.top = $("#entries").offsetTop + "px";
    frames = [{ transform: "rotateY(0deg)", opacity: 1, offset: 0 }, { transform: "rotateY(-78deg)", opacity: 1, offset: .88 }, { transform: "rotateY(-90deg)", opacity: 0, offset: 1 }];
  } else {
    leaf.innerHTML = face(slice(to));
    frames = [{ transform: "rotateY(-90deg)", opacity: 0, offset: 0 }, { transform: "rotateY(-78deg)", opacity: 1, offset: .12 }, { transform: "rotateY(0deg)", opacity: 1, offset: 1 }];
  }
  box.append(leaf);
  const done = () => { if (!ixTurning) return; ixTurning = false; leaf.remove(); if (dir < 0) { ixPage = to; renderIndex(); } };
  leaf.animate(frames, { duration: 750, easing: "cubic-bezier(.5,.05,.4,1)", fill: "forwards" }).finished.then(done, done);
}

/* pinning */
function togglePin(id) {
  if (!commit(normalise(projects.map(p => p.id === id ? { ...p, pinned: !p.pinned } : p)))) return;
  const p = projects.find(x => x.id === id);
  if (ins.open) inspect(id);
  toast(p.pinned ? "Pinned to the front page" : "Removed from the front page");
}

/* the full archive, as a book */
/* dialogs ease in and out (Web Animations keep working when the OS asks for reduced motion) */
const EASE = "cubic-bezier(.2,.8,.2,1)";
/* Windows only ever slide a little: nothing is ever animated to invisible, so a stalled animation cannot leave a dark screen.
   Every animation is also cancelled by a timer. */
const safe = (anims, ms) => setTimeout(() => anims.forEach(a => { try { a.cancel(); } catch {} }), ms);
/* windows are always fully opaque: only their contents animate, so the page behind never shows through */
function openD(d) { if (!d.open) d.showModal(); }
function closeD(d) { if (d.open) d.close(); }


const bookEl = $("#book"), bkBook = $("#bkBook"), bkL = $("#bkL"), bkR = $("#bkR");
let bookQ = "", bookPg = 0, flipping = false;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const solo = () => innerWidth < 860;
const perPage = () => Math.max(3, Math.min(7, Math.floor((Math.min(760, innerHeight - 130) - 150) / 86)));
function bookPages() {
  const words = bookQ.toLowerCase().split(/\s+/).filter(Boolean), items = projects.filter(p => matches(p, words)), n = perPage();
  const out = [{ cover: true, found: items.length }];
  if (!items.length) out.push({ items: [], start: 0 });
  for (let i = 0; i < items.length; i += n) out.push({ items: items.slice(i, i + n), start: i });
  return out;
}
function pageHtml(pages, i) {
  const side = solo() || i % 2 ? "r" : "l", pg = pages[i];
  if (!pg) return `<div class="pg ${side} blank"></div>`;
  const num = `<span class="pn">${i + 1}</span>`;
  if (pg.cover) return `<div class="pg ${side} cover"><p class="pk">The full archive</p><h3>VAULT</h3><p class="pc">${bookQ.trim() ? `${pg.found} of ${projects.length} match` : `${projects.length} ${projects.length === 1 ? "project" : "projects"} held`}</p><p class="ph">${esc(uniq("host").join("  /  "))}</p>${pages.length > 1 ? '<p class="hint">Turn the page</p>' : ""}${num}</div>`;
  if (!pg.items.length) return `<div class="pg ${side}"><p class="nt">Nothing matches</p><p class="ph">Try a shorter word.</p>${num}</div>`;
  return `<div class="pg ${side}"><p class="pk">Projects ${pg.start + 1} to ${pg.start + pg.items.length}</p><ol>${pg.items.map((p, k) =>
    `<li style="--c:${tint(p)}"><button type="button" class="be" data-open="${p.id}"><span class="bs" aria-hidden="true">${Avatar.svg(p)}</span><span class="bt"><b${p.name.length > 11 ? ' class="long"' : ""}>${esc(p.name)}</b><small>${esc(p.host) || "Host not provided"}</small></span><span class="bi">${String(pg.start + k + 1).padStart(2, "0")}</span></button><a class="bv" href="${esc(p.url)}" target="_blank" rel="noopener" aria-label="Visit ${esc(p.name)}">Visit</a></li>`).join("")}</ol>${num}</div>`;
}
function paint() {
  const pages = bookPages(), one = solo();
  bookPg = Math.max(0, Math.min(bookPg, pages.length - 1)); if (!one) bookPg -= bookPg % 2;
  bkBook.classList.toggle("one", one);
  bkL.innerHTML = one ? "" : pageHtml(pages, bookPg);
  bkR.innerHTML = pageHtml(pages, one ? bookPg : bookPg + 1);
  const step = one ? 1 : 2, last = Math.min(bookPg + step, pages.length);
  $("#bkInfo").textContent = one || last === bookPg + 1 ? `Page ${bookPg + 1} of ${pages.length}` : `Pages ${bookPg + 1} and ${last} of ${pages.length}`;
  $("#bkPrev").disabled = bookPg <= 0; $("#bkNext").disabled = bookPg + step >= pages.length;
}
function flip(dir) {
  if (flipping || !bookEl.open) return;
  const pages = bookPages(), one = solo(), step = one ? 1 : 2, from = bookPg, to = from + dir * step;
  if (to < 0 || to >= pages.length) return;
  if (calm.matches) { bookPg = to; paint(); return; }
  flipping = true;
  const lf = from - from % 2, lt = to - to % 2, leaf = document.createElement("div");
  let frames, front, back = '<div class="pg r blank"></div>';
  if (one) {
    leaf.className = "leaf one";
    if (dir > 0) { bkR.innerHTML = pageHtml(pages, to); front = pageHtml(pages, from); frames = [{ transform: "rotateY(0deg)", opacity: 1 }, { transform: "rotateY(-95deg)", opacity: 0 }]; }
    else { front = pageHtml(pages, to); frames = [{ transform: "rotateY(-95deg)", opacity: 0 }, { transform: "rotateY(0deg)", opacity: 1 }]; }
  } else if (dir > 0) {
    leaf.className = "leaf fwd"; bkR.innerHTML = pageHtml(pages, lt + 1);
    front = pageHtml(pages, lf + 1); back = pageHtml(pages, lt);
    frames = [{ transform: "rotateY(0deg)" }, { transform: "rotateY(-180deg)" }];
  } else {
    leaf.className = "leaf back"; bkL.innerHTML = pageHtml(pages, lt);
    front = pageHtml(pages, lf); back = pageHtml(pages, lt + 1);
    frames = [{ transform: "rotateY(0deg)" }, { transform: "rotateY(180deg)" }];
  }
  leaf.innerHTML = `<div class="face f">${front}</div><div class="face b">${back}</div>`;
  bkBook.append(leaf);
  const done = () => { if (!flipping) return; flipping = false; leaf.remove(); bookPg = to; paint(); };
  const a = leaf.animate(frames, { duration: one ? 420 : 950, easing: "cubic-bezier(.45,.05,.2,1)", fill: "forwards" });
  a.finished.then(done, done);
}
function openBook() {
  bookQ = ""; bookPg = 0; flipping = false; $("#bkq").value = "";
  paint();
  openD(bookEl);
  safe([bkBook.animate([{ opacity: .4, transform: "translateY(36px) rotateX(12deg) scale(.95)" }, { opacity: 1, transform: "none" }], { duration: 800, delay: 80, easing: EASE, fill: "backwards" })], 1300);
}
$("#bkq").addEventListener("input", e => { bookQ = e.target.value; bookPg = 0; flipping = false; bkBook.querySelector(".leaf")?.remove(); paint(); });
bookEl.addEventListener("keydown", e => {
  if (e.target.matches("input")) return;
  if (e.key === "ArrowRight") flip(1); if (e.key === "ArrowLeft") flip(-1);
});
let sx = null;
bookEl.addEventListener("touchstart", e => { sx = e.touches[0].clientX; }, { passive: true });
bookEl.addEventListener("touchend", e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 60) flip(dx < 0 ? 1 : -1); }, { passive: true });
let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (bookEl.open && !flipping) paint(); }, 150); });

/* backup */
const bk = $("#backup"); let resetArmed = false;
function openBackup() { $("#json").value = JSON.stringify(projects, null, 1); $("#jsonError").textContent = ""; resetArmed = false; $("#reset").textContent = "Reset to original collection"; openD(bk); }
$("#copyJson").onclick = () => copy($("#json").value, "Backup copied");
$("#restore").onclick = () => {
  try { if (!commit(normalise(JSON.parse($("#json").value)))) throw new Error("Browser storage is full."); closeD(bk); toast("Collection restored"); }
  catch (e) { $("#jsonError").textContent = "Could not restore. " + e.message; }
};
$("#reset").onclick = e => {
  if (!resetArmed) { resetArmed = true; e.target.textContent = "Confirm: discard my changes"; return; }
  try { localStorage.removeItem(KEY); } catch {}
  projects = seed(); render(); closeD(bk); toast("Original collection restored");
};

document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const d = b.dataset;
  if (d.row) setRow(d.row);
  else if (d.chip) { if (d.chip === "host") fHost = d.v; else fCat = d.v; ixPage = 0; renderIndex(); }
  else if (d.open) inspect(d.open);
  else if (d.edit) edit(d.edit);
  else if (d.copy) copy(projects.find(p => p.id === d.copy).url, "URL copied");
  else if (d.step) step(+d.step);
  else if (d.shuffle) { const q = projects.find(x => x.id === d.shuffle); if (q && commit(projects.map(x => x.id === q.id ? { ...x, avatar: (x.avatar || 0) + 1 } : x))) inspect(q.id); }
  else if (d.flip) flip(+d.flip);
  else if (d.ix) turnIndex(+d.ix);
  else if (d.pin) togglePin(d.pin);
  else if ("close" in d) closeD(b.closest("dialog"));
  else if (d.act === "new") edit(null);
  else if (d.act === "book") openBook();
  else if (d.act === "backup") openBackup();
  else if (d.act === "clear") { $("#q").value = ""; fHost = fCat = ""; ixPage = 0; renderIndex(); $("#q").focus(); }
});
$("#q").oninput = () => { ixPage = 0; renderIndex(); };

/* the hero picture drifts up and fades as you scroll past it */
const bg = $("#bgimg"); let ticking = false;
const fade = () => { ticking = false; const p = Math.min(1, scrollY / (innerHeight * .75)); bg.style.setProperty("--p", p.toFixed(3)); };
addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(fade); } }, { passive: true });
fade();

function route() { if (location.hash.startsWith("#p-")) inspect(location.hash.slice(3)); }
addEventListener("hashchange", route);
render(); route();
})();
