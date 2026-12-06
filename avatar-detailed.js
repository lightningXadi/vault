/* Avatar: every project gets its own character, drawn from its id. Nothing is fetched; adding a project picks one automatically. */
const Avatar = (() => {
  const SKIN = ["#ffdcc4", "#f4bc9c", "#d99b76", "#9a6548"];
  const HAIR = ["#2a1a3a", "#ff8a2a", "#38d9b0", "#ff5fa2", "#ffd84d", "#7fa6ff", "#eee6d6", "#b46bff"];
  const INK = "#1a0e1a";
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  let n = 0;
  const st = (fill, stroke, w = 0) => `style="fill:${fill};stroke:${stroke || "none"};stroke-width:${w};stroke-linecap:round;stroke-linejoin:round;vector-effect:none"`;
  function of(p) {
    const r = rng(hash(p.id + "|" + (p.avatar || 0))), pick = a => a[Math.floor(r() * a.length)], id = "avc" + n++;
    const skin = pick(SKIN), hair = pick(HAIR), back = Math.floor(r() * 4), fringe = Math.floor(r() * 3), eyes = Math.floor(r() * 5), mouth = Math.floor(r() * 4), acc = Math.floor(r() * 6), blush = r() > .45;
    const H = st(hair, "#0008", 1.5), K = st("none", INK, 3), C = "var(--c)";
    let o = `<defs><clipPath id="${id}"><circle cx="60" cy="60" r="57"/></clipPath></defs><circle cx="60" cy="60" r="58" ${st("#170b13")}/><g clip-path="url(#${id})">`;
    o += `<path d="M22 124 C24 100 42 94 60 94 C78 94 96 100 98 124Z" ${st(C, "#0006", 1.5)}/>`;
    if (acc === 2) o += `<path d="M28 44 L32 12 L54 28Z M92 44 L88 12 L66 28Z" ${H}/>`;
    o += [
      `<path d="M24 72 C18 30 40 12 60 12 C80 12 102 30 96 72 L96 94 Q60 102 24 94Z" ${H}/>`,
      `<path d="M26 66 C22 32 42 16 60 16 C78 16 98 32 94 66Z" ${H}/>`,
      `<path d="M26 66 C22 32 42 16 60 16 C78 16 98 32 94 66Z" ${H}/><ellipse cx="20" cy="82" rx="10" ry="20" ${H}/><ellipse cx="100" cy="82" rx="10" ry="20" ${H}/>`,
      `<path d="M24 72 C18 30 40 12 60 12 C80 12 102 30 96 72 L100 124 L20 124Z" ${H}/>`
    ][back];
    o += `<rect x="52" y="86" width="16" height="14" ${st(skin)}/><ellipse cx="60" cy="64" rx="31" ry="29" ${st(skin, "#0004", 1.5)}/>`;
    o += [
      `<path d="M29 62 C26 30 94 30 91 62 L83 46 L72 58 L60 42 L48 58 L37 46Z" ${H}/>`,
      `<path d="M29 64 C28 34 52 24 74 30 C88 34 92 48 91 64 C80 50 54 48 29 64Z" ${H}/>`,
      `<path d="M29 62 C29 34 50 28 60 40 C70 28 91 34 91 62 C80 50 68 46 60 40 C52 46 40 50 29 62Z" ${H}/>`
    ][fringe];
    if (blush) o += `<ellipse cx="40" cy="78" rx="6" ry="3.5" ${st("#ff7aa8")} opacity=".4"/><ellipse cx="80" cy="78" rx="6" ry="3.5" ${st("#ff7aa8")} opacity=".4"/>`;
    const E = (x) => [
      `<ellipse cx="${x}" cy="70" rx="4.5" ry="6" ${st(INK)}/><circle cx="${x + 1.5}" cy="67.5" r="1.8" ${st("#fff")}/>`,
      `<ellipse cx="${x}" cy="70" rx="6" ry="8" ${st(INK)}/><ellipse cx="${x}" cy="72" rx="4" ry="5" ${st(C)}/><circle cx="${x + 2}" cy="67" r="2.2" ${st("#fff")}/>`,
      `<path d="M${x - 6} 72 Q${x} 63 ${x + 6} 72" ${K}/>`,
      `<path d="M${x - 6} 70 H${x + 6}" ${K}/>`,
      `<path d="M${x} 61 L${x + 2} 68 L${x + 8} 70 L${x + 2} 72 L${x} 79 L${x - 2} 72 L${x - 8} 70 L${x - 2} 68Z" ${st(C, INK, 1.2)}/>`
    ][eyes];
    o += E(46) + E(74);
    o += [
      `<path d="M53 82 Q60 89 67 82" ${st("none", INK, 2.6)}/>`,
      `<path d="M51 82 Q55.5 88 60 82 Q64.5 88 69 82" ${st("none", INK, 2.6)}/>`,
      `<ellipse cx="60" cy="85" rx="3.5" ry="4.5" ${st("#7a2a3a")}/>`,
      `<path d="M54 84 H66" ${st("none", INK, 2.6)}/>`
    ][mouth];
    o += [
      "",
      `<path d="M29 62 C26 4 94 4 91 62" ${st("none", C, 5)}/><rect x="20" y="56" width="13" height="26" rx="6" ${st(C, "#0008", 1.5)}/><rect x="87" y="56" width="13" height="26" rx="6" ${st(C, "#0008", 1.5)}/>`,
      "",
      `<circle cx="46" cy="70" r="10" ${st("#fff2", INK, 2.6)}/><circle cx="74" cy="70" r="10" ${st("#fff2", INK, 2.6)}/><path d="M56 70 H64" ${st("none", INK, 2.6)}/>`,
      `<path d="M86 30 L100 22 L98 40Z M86 30 L72 22 L74 40Z" ${st(C, "#0008", 1.5)}/><circle cx="86" cy="30" r="5" ${st(C, "#0008", 1.5)}/>`,
      `<path d="M78 32 L81 40 L89 41 L83 46 L85 54 L78 49 L71 54 L73 46 L67 41 L75 40Z" ${st(C, "#0008", 1.2)}/>`
    ][acc];
    return o + `</g><circle cx="60" cy="60" r="58" ${st("none", C, 2.5)}/>`;
  }
  const svg = p => `<svg class="av" viewBox="0 0 120 120" aria-hidden="true">${of(p)}</svg>`;
  return { svg };
})();
