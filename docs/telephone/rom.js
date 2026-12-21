// Compteur Shiny (téléphone) – lecture des rencontres d'une ROM Gen 5 – © 2026 tullipine-bit (GPL-3.0)
// Même lecture que l'onglet « Où trouver » de Souldew et du BetaCompteur : en-têtes de zones a/0/1/2, rencontres
// a/1/2/7 (Noir/Blanc : a/1/2/6), noms des lieux a/0/0/2. Le fichier est lu par morceaux (pas besoin de charger 512 Mo)
// et n'est jamais modifié ni envoyé : tout reste sur le téléphone.

const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

async function part(file, off, n) {
  return new Uint8Array(await file.slice(off, off + n).arrayBuffer());
}

function fileId(fnt, path) {
  let dir = 0xf000;
  const parts = path.split('/');
  for (let d = 0; d < parts.length; d++) {
    const last = d === parts.length - 1;
    const e = (dir & 0xfff) * 8;
    if (e + 8 > fnt.length) return -1;
    let q = u32(fnt, e), fid = u16(fnt, e + 4), found = false;
    while (q < fnt.length) {
      const len = fnt[q++];
      if (!len) break;
      const n = len & 0x7f, isDir = len & 0x80;
      const name = String.fromCharCode(...fnt.subarray(q, q + n));
      q += n;
      if (isDir) {
        const sub = u16(fnt, q); q += 2;
        if (!last && name === parts[d]) { dir = sub; found = true; break; }
      } else {
        if (last && name === parts[d]) return fid;
        fid++;
      }
    }
    if (!found) return -1;
  }
  return -1;
}

function narc(b) {
  if (b.length < 16 || u32(b, 0) !== 0x4352414e) return null;
  let p = u16(b, 12), fatb = -1, fimg = -1;
  while (p + 8 <= b.length) {
    const mg = u32(b, p), sz = u32(b, p + 4);
    if (mg === 0x46415442) fatb = p;
    if (mg === 0x46494d47) fimg = p;
    if (sz < 8) break;
    p += sz;
  }
  if (fatb < 0 || fimg < 0) return null;
  const c = u32(b, fatb + 8), out = [];
  for (let i = 0; i < c; i++) {
    const s = u32(b, fatb + 12 + i * 8), e = u32(b, fatb + 16 + i * 8);
    out.push(b.subarray(fimg + 8 + s, fimg + 8 + e));
  }
  return out;
}

function text5(b, i) {
  if (!b || b.length < 16) return '';
  const nb = u16(b, 2), sec = u32(b, 12);
  if (i >= nb) return '';
  const e = sec + 4 + i * 8;
  if (e + 8 > b.length) return '';
  const off = sec + u32(b, e), len = u16(b, e + 4);
  if (!len || off + len * 2 > b.length) return '';
  const cs = new Array(len);
  let key = u16(b, off + (len - 1) * 2) ^ 0xffff;
  for (let j = len - 1; j >= 0; j--) {
    cs[j] = u16(b, off + j * 2) ^ key;
    key = ((key >> 3) | (key << 13)) & 0xffff;
  }
  let s = '';
  for (const c0 of cs) {
    let c = c0;
    if (c === 0xffff) break;
    if (c === 0xf000) return '';
    if (c === 0xfffe) c = 32;
    if (c >= 0x20 && c < 0xd800) s += String.fromCharCode(c);
  }
  return s.replace(/\s+/g, ' ').trim();
}

const BL = [[0, 12], [12, 12], [24, 12], [36, 5], [41, 5], [46, 5], [51, 5]];
const GR = [20, 20, 10, 10, 10, 10, 5, 5, 4, 4, 1, 1], WA = [60, 30, 5, 4, 1];

export class RomError extends Error {}

/** → { game, places: [{ name, johto, mons: [[sp, method, lo, hi, pct]] }] } – sp = numéro interne du jeu */
export async function readEncounters(file) {
  const h = await part(file, 0, 0x60);
  const code = String.fromCharCode(...h.subarray(12, 16));
  const bw1 = /^IR[AB]/.test(code);
  if (/^(IP|AD|CP|Y|A[PL])/.test(code)) throw new RomError('notgen5');
  const fnt = await part(file, u32(h, 0x40), u32(h, 0x44));
  const fat = await part(file, u32(h, 0x48), u32(h, 0x4c));
  const ids = ['a/0/1/2', bw1 ? 'a/1/2/6' : 'a/1/2/7', 'a/0/0/2'].map((p) => fileId(fnt, p));
  if (ids.some((i) => i < 0 || i * 8 + 8 > fat.length)) throw new RomError('notgen5');
  const get = (id) => part(file, u32(fat, id * 8), u32(fat, id * 8 + 4) - u32(fat, id * 8));
  const [zn, en, ms] = await Promise.all(ids.map(get));
  const zs = narc(zn), es = narc(en), mss = narc(ms);
  const mfile = bw1 ? 89 : 109;
  if (!zs || !es || !mss || !zs[0] || mss.length <= mfile) throw new RomError('damaged');
  const z = zs[0];
  if (z.length % 48 || z.length < 48 * 50) throw new RomError('damaged');
  const seen = new Set(), places = new Map();
  for (let zi = 0; zi < z.length / 48; zi++) {
    const o = zi * 48, set = z[o + 0x14];
    if (set === 255 || set >= es.length) continue;
    const t = es[set];
    if (t.length !== 232 && t.length !== 928) continue;
    const loc = z[o + 0x1a] | ((z[o + 0x1b] & 3) << 8);
    const name = text5(mss[mfile], loc) || `Zone ${zi}`;
    const key = set + '|' + loc;
    if (seen.has(key)) continue;
    seen.add(key);
    let P = places.get(name);
    if (!P) places.set(name, (P = { name, johto: loc >= 256, mons: [] }));
    for (let s = 0; s + 232 <= t.length; s += 232) {
      for (let bk = 0; bk < 7; bk++) {
        if (!t[s + bk]) continue;
        const [start, n] = BL[bk], tmp = new Map();
        for (let k = 0; k < n; k++) {
          const q = s + 8 + (start + k) * 4, sp = u16(t, q) & 0x7ff;
          if (!sp) continue;
          let e = tmp.get(sp);
          if (!e) tmp.set(sp, (e = [sp, bk, t[q + 2], t[q + 3], 0]));
          e[2] = Math.min(e[2], t[q + 2]); e[3] = Math.max(e[3], t[q + 3]);
          e[4] += n === 12 ? GR[k] : WA[k];
        }
        for (const e of tmp.values()) {
          const w = P.mons.find((x) => x[0] === e[0] && x[1] === e[1]);
          if (!w) P.mons.push(e);
          else { w[2] = Math.min(w[2], e[2]); w[3] = Math.max(w[3], e[3]); w[4] = Math.max(w[4], e[4]); }
        }
      }
    }
  }
  const out = [...places.values()].filter((p) => p.mons.length);
  for (const p of out) p.mons.sort((a, b) => a[1] - b[1] || b[4] - a[4]);
  if (!out.length) throw new RomError('empty');
  const title = String.fromCharCode(...h.subarray(0, 12)).replace(/\0/g, '').trim();
  return { game: title + ' (' + code + ')', places: out };
}
