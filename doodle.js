/* Kritzeleien wie mit Kugelschreiber an den Heftrand: eine Musterecke und eine Ranke.
   Gezeichnet wird aus dem Tag (JJJJ-MM-TT): gleicher Tag, gleiche Kritzelei. Mandala (5), Ranke (6) und Farbe (4)
   wechseln jeden Tag der Reihe nach, die Einzelheiten sind zufällig. Dieselbe Kombination kommt frühestens nach 60 Tagen.
   Reine Verzierung: nur auf der Startseite und am Ende der Runde, nie beim Schreiben. */
(function (root) {
  'use strict';
  const PI = Math.PI, f = n => n.toFixed(1);
  const at = (c, r, a) => [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)];
  const pt = p => f(p[0]) + ' ' + f(p[1]);
  const line = ps => 'M' + ps.map(pt).join('L');
  /* Text → Zahl, und daraus eine wiederholbare Zufallsfolge */
  const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 2147483646 + 1; };
  function random(seed) { let s = hash(seed); for (let i = 0; i < 5; i++) s = s * 16807 % 2147483647; return () => (s = s * 16807 % 2147483647) / 2147483647; }

  function create(seed) {
    const R = random(seed), pick = a => a[Math.floor(R() * a.length)], shake = n => (R() - 0.5) * n;
    const spiral = (x, y, r, turns, a0 = 0) => {
      const n = Math.round(turns * 18), ps = [];
      for (let i = 0; i <= n; i++) ps.push(at([x, y], r * i / n + shake(0.35), a0 + i / n * turns * 2 * PI));
      return line(ps);
    };
    const leaf = (x, y, a, l, veins) => {
      const p = [x, y], e = at(p, l, a);
      let d = `M${pt(p)}Q${pt(at(p, l * 0.55, a - 0.6))} ${pt(e)}Q${pt(at(p, l * 0.55, a + 0.6))} ${pt(p)}`;
      if (veins) { d += line([p, at(p, l * 0.85, a)]); for (let i = 1; i < 5; i++) { const m = at(p, l * i * 0.17, a); d += line([m, at(m, l * 0.17, a - 0.8)]); } }
      return d;
    };
    /* Ein Ring der Musterecke: Innenradius r, Höhe h, n Felder. Ergebnis: [Linien, gefüllte Flächen] */
    function ring(c, r, h, n, kind) {
      const a0 = PI, w = PI / 2 / n, arc = q => line(Array.from({ length: 25 }, (_, i) => at(c, q + shake(0.5), a0 + PI / 2 * i / 24)));
      let d = arc(r), fill = '';
      for (let i = 0; i < n; i++) {
        const a = a0 + i * w, m = a + w / 2, mid = at(c, r + h / 2, m);
        if (kind === 'petal') d += `M${pt(at(c, r, a))}Q${pt(at(c, r + h * 1.9, m))} ${pt(at(c, r, a + w))}M${pt(at(c, r, a + w * 0.28))}Q${pt(at(c, r + h * 1.2, m))} ${pt(at(c, r, a + w * 0.72))}`;
        if (kind === 'zig') d += line([at(c, r, a), at(c, r + h, m), at(c, r, a + w)]) + line([at(c, r, a + w * 0.3), at(c, r + h * 0.55, m), at(c, r, a + w * 0.7)]);
        if (kind === 'swirl') d += spiral(mid[0], mid[1], h * 0.42, 1.6, a);
        if (kind === 'hatch' && i % 2) for (let j = 0; j < 4; j++) d += line([at(c, r, a + w * j / 3), at(c, r + h, a + w * j / 3)]);
        if (kind === 'dot') { const q = h * 0.26, o = `M${f(mid[0] - q)} ${f(mid[1])}a${f(q)} ${f(q)} 0 1 0 ${f(2 * q)} 0a${f(q)} ${f(q)} 0 1 0 ${f(-2 * q)} 0`; if (i % 2) fill += o; else d += o; }
        if (kind === 'wave') d += `M${pt(at(c, r, a))}Q${pt(at(c, r + h * 0.2, m))} ${pt(at(c, r + h / 2, m))}T${pt(at(c, r + h, a + w))}`;
        if (kind === 'leaf') { const p = at(c, r, m); d += leaf(p[0], p[1], m, h * 0.95, 0) + line([p, at(p, h * 0.6, m)]); }
      }
      return [d + (kind === 'petal' || kind === 'zig' ? '' : arc(r + h)), fill];
    }
    /* layers: [Pfad, Art] · Art '' = Linie, 'f' = mit Tinte gefüllt, 'p' = deckt mit Papier ab, was darunter liegt */
    const svg = (cls, w, h, layers) => `<svg class="${cls}" viewBox="0 0 ${w} ${h}">${layers.filter(x => x[0]).map(([d, k]) => `<path${k ? ` class="${k}"` : ''} d="${d}"/>`).join('')}</svg>`;
    const C = [112, 112], Q = PI / 2;
    const arc = (r, a0 = PI, a1 = 1.5 * PI) => line(Array.from({ length: 33 }, (_, i) => at(C, r + shake(0.4), a0 + (a1 - a0) * i / 32)));
    const dot = (p, q) => `M${f(p[0] - q)} ${f(p[1])}a${f(q)} ${f(q)} 0 1 0 ${f(2 * q)} 0a${f(q)} ${f(q)} 0 1 0 ${f(-2 * q)} 0`;
    const edge = r => { const [d, fill] = ring(C, r, 12, Math.round(r * Q / 13), pick(['petal', 'zig'])); return [[d, ''], [fill, 'f']]; };

    const CORNERS = [
      /* Bänder: breite Felder und schmale Bänder im Wechsel */
      () => {
        const thin = ['dot', 'hatch', 'wave'], thick = ['petal', 'swirl', 'zig', 'leaf'];
        let r = 9 + R() * 3, d = '', fill = '', last = '', prev = '', k = 0;
        while (r < 78) {
          const kind = pick((k++ % 2 ? thick : thin).filter(x => x !== prev)), h = k % 2 ? 6.5 + R() * 2 : 11 + R() * 3;
          const [a, b] = ring(C, r, h, Math.max(3, Math.round((r + h / 2) * Q / (kind === 'hatch' ? 5 : kind === 'dot' ? 6.8 : h * 0.95))), kind);
          d += a; fill += b; r += h + 1.7; prev = last; last = kind;
        }
        return [[d, ''], [fill, 'f'], ...edge(r)];
      },
      /* Blüte: grosse Blütenblätter in mehreren Lagen, innen vor aussen */
      () => {
        const out = [], n = pick([3, 4]), deco = pick([['vein', 'dots', 'line'], ['dots', 'vein', 'hatch'], ['hatch', 'line', 'vein']]);
        [[102, 0.5], [76, 0], [50, 0.5]].forEach(([len, off], l) => {
          for (let i = 0; i <= n; i++) {
            const m = PI + (i + off) * Q / n, w = Q / n * 0.62, tip = at(C, len, m);
            const shape = k => `M${pt(C)}Q${pt(at(C, len * 0.62 * k, m - w * 1.15))} ${pt(at(C, len * k, m))}Q${pt(at(C, len * 0.62 * k, m + w * 1.15))} ${pt(C)}`;
            out.push([shape(1), 'p']);
            const z = deco[l], from = len * 0.42;
            if (z === 'line') out.push([shape(0.86) + shape(0.7), '']);
            if (z === 'vein') { let d = line([C, at(C, len * 0.9, m)]); for (let j = 0; j < 6; j++) { const b = at(C, from + j * len * 0.075, m); for (const v of [-1, 1]) d += line([b, at(b, len * (0.1 - j * 0.011), m + v * 0.75)]); } out.push([d, '']); }
            if (z === 'dots') { let d = ''; for (let j = 0; j < 5; j++) d += dot(at(C, from + j * len * 0.105, m), 2.4 - j * 0.38); out.push([shape(0.9), ''], [d, 'f']); }
            if (z === 'hatch') { let d = line([C, tip]); for (let j = 0; j < 9; j++) { const q = from + j * len * 0.055, g = w * 0.62 * (1 - j / 11); d += line([at(C, q, m), at(C, q + 1, m + g)]); } out.push([d, '']); }
          }
        });
        const core = 17, [d, fill] = ring(C, core, 6, 5, 'dot');
        return [...out, [`M${pt(C)}L${pt(at(C, core + 6, PI))}A${core + 6} ${core + 6} 0 0 1 ${pt(at(C, core + 6, 1.5 * PI))}Z`, 'p'], [d + arc(11) + arc(6), ''], [fill, 'f']];
      },
      /* Sonne: lange gerade und geschwungene Strahlen, halb schraffiert, in der Mitte eine Spirale */
      () => {
        const n = pick([4, 5]), w = Q / n, r0 = 36; let d = '', bend = '';
        for (let i = 0; i < n; i++) {
          const m = PI + (i + 0.5) * w, tip = at(C, 103, m), a = at(C, r0, m - w * 0.36), b = at(C, r0, m + w * 0.36), mid = at(C, r0, m);
          d += line([a, tip, b]) + line([mid, tip]);
          for (let j = 1; j < 12; j++) { const t = j / 12.5; d += line([[mid[0] + (tip[0] - mid[0]) * t, mid[1] + (tip[1] - mid[1]) * t], [b[0] + (tip[0] - b[0]) * t, b[1] + (tip[1] - b[1]) * t]]); }
        }
        for (let i = 0; i <= n; i++) {
          const m = PI + i * w, p = at(C, r0, m - w * 0.14), q = at(C, r0, m + w * 0.14), t = at(C, 88, m + 0.03);
          bend += `M${pt(p)}C${pt(at(C, 54, m - w * 0.42))} ${pt(at(C, 66, m + w * 0.3))} ${pt(t)}C${pt(at(C, 70, m + w * 0.5))} ${pt(at(C, 56, m - w * 0.1))} ${pt(q)}`;
        }
        const [z, fill] = ring(C, 27, 8, 9, pick(['dot', 'swirl', 'wave']));
        return [[d + bend + z + spiral(C[0], C[1], 24, 4, PI), ''], [fill, 'f']];
      },
      /* Schuppen: Reihen von Fächern wie bei einem Fisch, jede Reihe liegt vor der äusseren */
      () => {
        const out = [], kind = pick([0, 1, 2]);
        for (let k = 5; k >= 0; k--) {
          const r = 10 + k * 14.5, n = Math.max(2, Math.round(r * Q / 19)), w = Q / n, s = r * w / 2 * 1.04;
          let a = '', b = '', g = '';
          for (let i = 0; i <= n; i++) {
            const m = PI + (i + (k % 2 ? 0.5 : 0)) * w, c = at(C, r, m), half = q => `M${pt(at(c, q, m - Q))}A${f(q)} ${f(q)} 0 0 1 ${pt(at(c, q, m + Q))}`;
            a += `${half(s)}L${pt(at(C, Math.max(0, r - 12), m))}Z`;
            if (kind === 0) b += half(s * 0.7) + half(s * 0.4);
            if (kind === 1) { for (let j = -2; j < 3; j++) b += line([at(c, s * 0.25, m + j * 0.5), at(c, s * 0.82, m + j * 0.5)]); }
            if (kind === 2) { b += half(s * 0.78) + half(s * 0.3); for (let j = -2; j < 3; j++) g += dot(at(c, s * 0.54, m + j * 0.6), s * 0.07); }
          }
          out.push([a, 'p'], [b, ''], [g, 'f']);
        }
        return out;
      },
      /* Karo: ein Schachbrett, das sich aus der Ecke heraus verzerrt */
      () => {
        const n = pick([6, 7, 8]), w = Q / n, twist = pick([-1, 0, 1]) * w * 0.5; let r = 9, h = 5, d = arc(r), fill = '', k = 0;
        while (r < 82) {
          for (let i = -n; i <= 2 * n; i++) {
            const a = PI + i * w + k * twist, b = a + w, lo = x => Math.min(1.5 * PI, Math.max(PI, x));
            const a1 = lo(a), b1 = lo(b); if (b1 - a1 < 0.01 || (i + k + 40) % 2) continue;
            fill += `M${pt(at(C, r, a1))}A${f(r)} ${f(r)} 0 0 1 ${pt(at(C, r, b1))}L${pt(at(C, r + h, b1))}A${f(r + h)} ${f(r + h)} 0 0 0 ${pt(at(C, r + h, a1))}Z`;
          }
          r += h; h *= 1.19; k++; d += arc(r);
        }
        return [[d, ''], [fill, 'f'], ...edge(r + 1.5)];
      },
    ];

    /* Ranken: Stiel als Kurve, b(t) = Punkt, dir(t) = Richtung nach oben */
    function stem() {
      const s = R() < 0.5 ? 1 : -1, B = [[30, 158], [30 - s * 16, 112], [30 + s * 22, 74], [30, 20]];
      const b = t => [0, 1].map(i => (1 - t) ** 3 * B[0][i] + 3 * (1 - t) ** 2 * t * B[1][i] + 3 * (1 - t) * t * t * B[2][i] + t ** 3 * B[3][i]);
      const dir = t => { const p = b(t), q = b(t + 0.02); return Math.atan2(q[1] - p[1], q[0] - p[0]); };
      return { b, dir, d: line(Array.from({ length: 31 }, (_, i) => b(i / 30))) };
    }
    const curl = (p, r = 6.5) => spiral(p[0], p[1] - r - 1.5, r, 1.8, Q);
    const flower = (p, q, n) => { let d = ''; const a0 = R() * PI; for (let i = 0; i < n; i++) { const a = a0 + i * 2 * PI / n; d += `M${pt(at(p, q * 0.35, a - 0.5))}C${pt(at(p, q * 1.25, a - 0.62))} ${pt(at(p, q * 1.25, a + 0.62))} ${pt(at(p, q * 0.35, a + 0.5))}`; } return [d, dot(p, q * 0.3)]; };
    const VINES = [
      /* Blätter */
      () => { const v = stem(), n = 7 + Math.floor(R() * 3); let d = v.d; for (let i = 1; i <= n; i++) { const t = i / (n + 1), p = v.b(t); d += leaf(p[0], p[1], v.dir(t) + (i % 2 ? -0.9 : 0.9), 23 * (1.15 - t * 0.5), i % 3); } return [[d + curl(v.b(1)), '']]; },
      /* Blumen */
      () => { const v = stem(); let d = v.d, g = ''; const n = 5; for (let i = 1; i <= n; i++) { const t = i / (n + 1), p = v.b(t), side = i % 2 ? -1 : 1, a = v.dir(t) + side * 0.95; if (i % 2) { const e = at(p, 17, a), [x, y] = flower(e, 8.5 - t * 2, 5 + i % 3); d += `M${pt(p)}Q${pt(at(p, 10, a + side * 0.5))} ${pt(at(e, 4, a + PI))}` + x; g += y; } else d += leaf(p[0], p[1], a, 19, 1); } const [x, y] = flower([v.b(1)[0], 12], 10, 7); return [[d + x, ''], [g + y, 'f']]; },
      /* Farn */
      () => { const v = stem(); let d = v.d; for (let i = 1; i < 19; i++) { const t = i / 19.5, p = v.b(t), l = 22 * Math.sin(Math.min(1, t * 2.4 + 0.25) * Q) * (1.02 - t * 0.85); for (const s of [-1, 1]) d += leaf(p[0], p[1], v.dir(t) + s * 1.05, Math.max(3.5, l), 0); } return [[d + curl(v.b(1), 5), '']]; },
      /* Kringel */
      () => { const v = stem(), n = 6; let d = v.d, g = ''; for (let i = 1; i <= n; i++) { const t = i / (n + 0.8), p = v.b(t), s = i % 2 ? -1 : 1, a = v.dir(t) + s * 0.9, q = 8.2 - t * 3.2, c = at(p, 16 - t * 4, a), e = at(c, q, Q); d += `M${pt(p)}Q${pt([c[0] - s * 2, c[1] + q + 4])} ${pt(e)}` + spiral(c[0], c[1], q, 2.1, Q - 2.1 * 2 * PI); g += dot(at(p, 9, v.dir(t) - s * 1.1), 1.3); } return [[d + curl(v.b(1), 7), ''], [g, 'f']]; },
      /* Beeren */
      () => { const v = stem(), n = 7; let d = v.d, g = ''; for (let i = 1; i <= n; i++) { const t = i / (n + 0.7), p = v.b(t), s = i % 2 ? -1 : 1, a = v.dir(t) + s * 0.75, l = 17 * (1.1 - t * 0.45), q = 3.5 - t * 0.9; for (const [x, k] of [[0, 1], [s * 0.62, 0.72], [-s * 0.5, 0.66]]) { const e = at(p, l * k, a + x); d += line([x ? at(p, l * 0.3, a) : p, at(e, q, a + x + PI)]); if (x) d += dot(e, q); else g += dot(e, q); } } const e = [v.b(1)[0], 14]; return [[d + line([v.b(1), [e[0], e[1] + 4]]), ''], [g + dot(e, 4), 'f']]; },
      /* Efeu: herzförmige Blätter */
      () => { const v = stem(), n = 7; let d = v.d; const heart = (p, a, l) => { const o = at(p, l * 0.28, a); return `M${pt(p)}L${pt(o)}M${pt(o)}C${pt(at(o, l * 0.75, a - 1.75))} ${pt(at(o, l * 0.95, a - 0.62))} ${pt(at(o, l, a))}C${pt(at(o, l * 0.95, a + 0.62))} ${pt(at(o, l * 0.75, a + 1.75))} ${pt(o)}` + line([o, at(o, l * 0.75, a)]) + [-1, 1].map(s => line([at(o, l * 0.22, a), at(o, l * 0.55, a + s * 0.62)])).join(''); }; for (let i = 1; i <= n; i++) { const t = i / (n + 0.6), p = v.b(t); d += heart(p, v.dir(t) + (i % 2 ? -1 : 1), 17 * (1.12 - t * 0.45)); } return [[d + curl(v.b(1), 5.5), '']]; },
    ];
    return { corner: i => svg('dc', 112, 112, CORNERS[i % CORNERS.length]()), vine: i => svg('dv', 60, 160, VINES[i % VINES.length]()) };
  }

  /* Fertiger Block für die App. day = JJJJ-MM-TT · small = nur die Ecke */
  function block(day, small) {
    const n = Math.round(Date.parse(day) / 86400000) || 0, d = create(day), c = d.corner(n);
    return `<div class="doodle ink${n % 4}${small ? ' small' : ''}" aria-hidden="true">${small ? '' : d.vine(n)}${c}</div>`;
  }
  const api = { block };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Doodle = api;
})(typeof self !== 'undefined' ? self : this);
