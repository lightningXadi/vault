/* Avatar (minimal): a flat face in the project's colour, with a few simple parts chosen from the project's id. */
const Avatar = (() => {
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const INK = "#170b13", BONE = "#f4efe2";
  let n = 0;
  const f = (fill, extra = "") => `style="fill:${fill};stroke:none;vector-effect:none;${extra}"`;
  const l = (w, c = INK) => `style="fill:none;stroke:${c};stroke-width:${w};stroke-linecap:round;stroke-linejoin:round;vector-effect:none"`;
  function of(p) {
    const r = rng(hash(p.id + "|" + (p.avatar || 0))), k = c => Math.floor(r() * c), id = "avc" + n++;
    const top = k(6), eyes = k(5), mouth = k(4), tone = k(2);
    const C = "var(--c)";
    let o = `<defs><clipPath id="${id}"><circle cx="60" cy="60" r="58"/></clipPath></defs><circle cx="60" cy="60" r="58" ${f(INK)}/><g clip-path="url(#${id})">`;
    o += `<path d="M18 124 C20 98 40 92 60 92 C80 92 100 98 102 124Z" ${f(BONE, "opacity:.9")}/>`;
    o += [
      "",
      `<path d="M32 56 A28 28 0 0 1 88 56Z" ${f(BONE)}/>`,
      `<circle cx="34" cy="34" r="10" ${f(C)}/><circle cx="86" cy="34" r="10" ${f(C)}/>`,
      `<path d="M60 30 V14" ${l(3, C)}/><circle cx="60" cy="12" r="5" ${f(C)}/>`,
      `<path d="M30 52 L60 8 L90 52Z" ${f(BONE)}/>`,
      `<path d="M60 36 V22" ${l(3, C)}/><ellipse cx="50" cy="20" rx="10" ry="5.5" transform="rotate(-25 50 20)" ${f(BONE)}/><ellipse cx="71" cy="18" rx="10" ry="5.5" transform="rotate(25 71 18)" ${f(BONE)}/>`
    ][top];
    o += `<circle cx="60" cy="62" r="28" ${f(tone ? C : C)}/>`;
    if (top === 1) o += `<path d="M32 56 A28 28 0 0 1 88 56Z" ${f(BONE)}/>`;
    o += [
      `<circle cx="49" cy="62" r="3.6" ${f(INK)}/><circle cx="71" cy="62" r="3.6" ${f(INK)}/>`,
      `<path d="M44 63 Q49 56 54 63 M66 63 Q71 56 76 63" ${l(3)}/>`,
      `<path d="M44 62 H54 M66 62 H76" ${l(3)}/>`,
      `<circle cx="49" cy="62" r="3.6" ${f(INK)}/><path d="M66 63 Q71 56 76 63" ${l(3)}/>`,
      `<circle cx="49" cy="62" r="6" ${f(BONE)}/><circle cx="71" cy="62" r="6" ${f(BONE)}/><circle cx="50.5" cy="62.5" r="3" ${f(INK)}/><circle cx="72.5" cy="62.5" r="3" ${f(INK)}/>`
    ][eyes];
    o += [
      `<path d="M52 76 Q60 83 68 76" ${l(3)}/>`,
      `<path d="M54 77 H66" ${l(3)}/>`,
      `<circle cx="60" cy="77" r="3.2" ${f(INK)}/>`,
      `<path d="M51 74 Q60 86 69 74Z" ${f(INK)}/>`
    ][mouth];
    return o + `</g><circle cx="60" cy="60" r="58" ${l(2.5, C)}/>`;
  }
  const svg = p => `<svg class="av" viewBox="0 0 120 120" aria-hidden="true">${of(p)}</svg>`;
  return { svg };
})();
