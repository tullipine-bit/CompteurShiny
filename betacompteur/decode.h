/* Décodage des structures Pokémon de combat (format officiel Gen 4/5, 220 octets). */
#include <stdint.h>
#include <string.h>

#define PK_SIZE 220
#define MAX_SPECIES 2047

typedef struct { uint64_t addr; uint32_t pid; uint16_t species, tid, sid; uint8_t level, flags, oeuf; uint16_t ot[8]; uint8_t met_a, met_m, met_j; uint16_t met_lieu; } Mon;

static const char *PK_ORDERS[24] = {"ABCD","ABDC","ACBD","ACDB","ADBC","ADCB","BACD","BADC","BCAD","BCDA","BDAC","BDCA",
                                    "CABD","CADB","CBAD","CBDA","CDAB","CDBA","DABC","DACB","DBAC","DBCA","DCAB","DCBA"};

static int pk_pos_a(uint32_t pid) {
    const char *s = PK_ORDERS[((pid & 0x3E000) >> 13) % 24];
    return (int)(strchr(s, 'A') - s);
}

static inline uint16_t rd16(const uint8_t *p) { return (uint16_t)(p[0] | (p[1] << 8)); }

/* Essaie de lire un Pokémon à p (au moins PK_SIZE octets disponibles). 1 si valide. */
static int pk_parse(const uint8_t *p, Mon *m) {
    uint32_t pid = (uint32_t)rd16(p) | ((uint32_t)rd16(p + 2) << 16);
    uint16_t flags = rd16(p + 4);
    /* flags 0 = chiffré ; bits 0/1 = « mode rapide » : le jeu a déchiffré le Pokémon (en combat) */
    if (pid == 0 || flags > 3) return 0;
    int clair = flags != 0;
    uint16_t chk = rd16(p + 6);
    if (chk == 0) return 0;
    uint16_t w[64];
    uint32_t seed = chk, sum = 0;
    for (int i = 0; i < 64; i++) {
        seed = seed * 0x41C64E6Du + 0x6073u;
        w[i] = rd16(p + 8 + 2 * i) ^ (clair ? 0 : (uint16_t)(seed >> 16));
        sum += w[i];
    }
    if ((sum & 0xFFFF) != chk) return 0;
    int a = pk_pos_a(pid) * 16;
    uint16_t sp = w[a];
    if (sp < 1 || sp > MAX_SPECIES) return 0;
    uint16_t e[5];
    seed = pid;
    for (int i = 0; i < 5; i++) {
        seed = seed * 0x41C64E6Du + 0x6073u;
        e[i] = rd16(p + 0x88 + 2 * i) ^ (clair ? 0 : (uint16_t)(seed >> 16));
    }
    unsigned lvl = e[2] & 0xFF, hp = e[3], maxhp = e[4];
    if (lvl < 1 || lvl > 100 || maxhp < 1 || maxhp > 999 || hp > maxhp) return 0;
    m->pid = pid; m->species = sp; m->tid = w[a + 2]; m->sid = w[a + 3]; m->level = (uint8_t)lvl;
    {   /* bloc B : IV + drapeau « Œuf » (bit 30 du mot de 32 bits à l'octet 0x10 du bloc) */
        const char *s = PK_ORDERS[((pid & 0x3E000) >> 13) % 24];
        int b = (int)(strchr(s, 'B') - s) * 16;
        m->oeuf = (uint8_t)((w[b + 9] >> 14) & 1);
        int dd = (int)(strchr(s, 'D') - s) * 16;   /* bloc D : nom du dresseur d'origine (8 caractères) */
        for (int k = 0; k < 8; k++) m->ot[k] = w[dd + k];
        /* bloc D : date de capture (année/mois/jour à +0x13..0x15) et lieu (+0x18) – vides pour un Pokémon sauvage */
        m->met_a = (uint8_t)(w[dd + 9] >> 8); m->met_m = (uint8_t)(w[dd + 10] & 0xFF); m->met_j = (uint8_t)(w[dd + 10] >> 8);
        m->met_lieu = w[dd + 12];
    }
    m->flags = (uint8_t)flags;
    return 1;
}

/* valeur shiny : shiny si < 65536 / taux (8 pour 1/8192, 128 pour 1/512) */
static unsigned pk_valeur_shiny(const Mon *m) {
    return (m->tid ^ m->sid ^ (m->pid >> 16) ^ (m->pid & 0xFFFF)) & 0xFFFF;
}

/* Parcourt buf[0..n) (pas de 4 octets) ; appelle cb pour chaque Pokémon trouvé. */
typedef void (*pk_cb)(void *ctx, const Mon *m);
static void pk_scan(const uint8_t *buf, size_t n, uint64_t base, pk_cb cb, void *ctx) {
    if (n < PK_SIZE) return;
    size_t end = n - PK_SIZE;
    for (size_t o = 0; o <= end; o += 4) {
        const uint8_t *p = buf + o;
        if (p[5] || p[4] > 3) continue;
        if (!(p[6] | p[7])) continue;
        if (!(p[0] | p[1] | p[2] | p[3])) continue;
        Mon m;
        if (pk_parse(p, &m)) { m.addr = base + o; cb(ctx, &m); }
    }
}

/* Format « boîte PC » (136 octets, sans l'extension de combat) : sert à retrouver
   les Pokémon que le joueur possède déjà (équipe + boîtes). */
static int pk_parse_boite(const uint8_t *p, Mon *m) {
    uint32_t pid = (uint32_t)rd16(p) | ((uint32_t)rd16(p + 2) << 16);
    uint16_t flags = rd16(p + 4);
    if (pid == 0 || flags > 3) return 0;
    int clair = flags != 0;
    uint16_t chk = rd16(p + 6);
    if (chk == 0) return 0;
    uint16_t w[64];
    uint32_t seed = chk, sum = 0;
    for (int i = 0; i < 64; i++) {
        seed = seed * 0x41C64E6Du + 0x6073u;
        w[i] = rd16(p + 8 + 2 * i) ^ (clair ? 0 : (uint16_t)(seed >> 16));
        sum += w[i];
    }
    if ((sum & 0xFFFF) != chk) return 0;
    const char *s = PK_ORDERS[((pid & 0x3E000) >> 13) % 24];
    int a = (int)(strchr(s, 'A') - s) * 16, b = (int)(strchr(s, 'B') - s) * 16;
    uint16_t sp = w[a];
    if (sp < 1 || sp > MAX_SPECIES) return 0;
    m->pid = pid; m->species = sp; m->tid = w[a + 2]; m->sid = w[a + 3]; m->level = 0;
    m->flags = (uint8_t)flags; m->oeuf = (uint8_t)((w[b + 9] >> 14) & 1);
    int dd = (int)(strchr(s, 'D') - s) * 16;          /* nom du dresseur d'origine */
    for (int k = 0; k < 8; k++) m->ot[k] = w[dd + k];
    return 1;
}
static void pk_scan_boite(const uint8_t *buf, size_t n, uint64_t base, pk_cb cb, void *ctx) {
    if (n < 136) return;
    size_t end = n - 136;
    for (size_t o = 0; o <= end; o += 4) {
        const uint8_t *p = buf + o;
        if (p[5] || p[4] > 3) continue;
        if (!(p[6] | p[7])) continue;
        if (!(p[0] | p[1] | p[2] | p[3])) continue;
        Mon m;
        if (pk_parse_boite(p, &m)) { m.addr = base + o; cb(ctx, &m); }
    }
}
