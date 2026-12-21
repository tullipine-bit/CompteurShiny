// Compteur Shiny (téléphone) – lecture d'une sauvegarde Gen 5 (.sav, .dsv de DeSmuME/DraStic…) – © 2026 tullipine-bit (GPL-3.0)
// Équipe (0x18E00) et 24 boîtes (0x400 + i × 0x1000) : chaque Pokémon est déchiffré (format officiel PK5), puis on
// garde son espèce et s'il est shiny (TID ^ SID ^ PID haut ^ PID bas < 8). Rien n'est modifié ni envoyé.

const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const ORDERS = ['ABCD', 'ABDC', 'ACBD', 'ACDB', 'ADBC', 'ADCB', 'BACD', 'BADC', 'BCAD', 'BCDA', 'BDAC', 'BDCA',
  'CABD', 'CADB', 'CBAD', 'CBDA', 'CDAB', 'CDBA', 'DABC', 'DACB', 'DBAC', 'DBCA', 'DCAB', 'DCBA'];

function pk5(b, o) {
  const pid = u32(b, o), chk = u16(b, o + 6);
  if (!pid || !chk || u16(b, o + 4) > 3) return null;
  const w = new Array(64);
  let seed = chk, sum = 0;
  for (let i = 0; i < 64; i++) {
    seed = (Math.imul(seed, 0x41c64e6d) + 0x6073) >>> 0;
    w[i] = (u16(b, o + 8 + i * 2) ^ (seed >>> 16)) & 0xffff;
    sum += w[i];
  }
  if ((sum & 0xffff) !== chk) return null;
  const ord = ORDERS[((pid >>> 13) & 31) % 24], A = ord.indexOf('A') * 16, B = ord.indexOf('B') * 16;
  const sp = w[A];
  if (!sp || sp > 2047) return null;
  const ivs = (w[B + 8] | (w[B + 9] << 16)) >>> 0;
  if (ivs & 0x40000000) return null; // œuf
  const tid = w[A + 6], sid = w[A + 7];
  const shiny = (tid ^ sid ^ (pid >>> 16) ^ (pid & 0xffff)) < 8;
  return { sp, shiny };
}

/** ArrayBuffer d'une sauvegarde → { mons: [{ sp, shiny, where }], party, boxes } ou null si ce n'est pas une save Gen 5 */
export function readSave(buf) {
  let b = new Uint8Array(buf);
  if (b.length < 0x80000) return null;
  b = b.subarray(0, 0x80000); // un .dsv a un petit bloc en plus à la fin
  const mons = [];
  const n = u32(b, 0x18e04);
  if (n > 6) return null;
  for (let i = 0; i < n; i++) {
    const m = pk5(b, 0x18e08 + i * 220);
    if (m) mons.push({ ...m, where: 0 });
  }
  for (let box = 0; box < 24; box++) {
    for (let s = 0; s < 30; s++) {
      const m = pk5(b, 0x400 + box * 0x1000 + s * 136);
      if (m) mons.push({ ...m, where: box + 1 });
    }
  }
  if (!mons.length) return null;
  return { mons, party: mons.filter((m) => !m.where).length, boxes: mons.filter((m) => m.where).length };
}
