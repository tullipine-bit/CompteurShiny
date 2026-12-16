/* Compteur Shiny – fenêtre « Où trouver » – © 2026 tullipine-bit, créé par tullipine-bit (GPL-3.0).
 * Lit les tables de rencontres de TA ROM (.nds, choisie une fois) : un jeu randomisé donne donc SES Pokémon, route par
 * route, avant même d'y être allé. Gen 5 (Noir/Blanc 1 et 2, Boundless). Même lecture que l'onglet de Souldew
 * (shared/live/romloc.mjs) : en-têtes de zones a/0/1/2, rencontres a/1/2/7 (B/W : a/1/2/6), noms des lieux a/0/0/2.
 * La ROM est seulement lue (jamais modifiée). */



typedef struct { unsigned short sp; unsigned char m, lo, hi, p; } WEnc;      /* une espèce d'un lieu */
typedef struct { wchar_t nom[40]; int johto, n, deb; } WLieu;                /* deb : index dans g_w_enc */
static WLieu *g_w_lieux; static int g_w_nl;
static WEnc *g_w_enc; static int g_w_ne;
static wchar_t g_w_err[200];
static wchar_t g_w_charge[MAX_PATH];

static HWND g_wwin, g_w_mode, g_w_q, g_w_g, g_w_d, g_w_info, g_w_btn;
static int g_w_par_lieu, g_w_gids[2100], g_w_gn, g_w_dids[300], g_w_dn;

static const wchar_t *W_METH_FR[7] = {L"Herbe", L"Herbe sombre", L"Herbe bruissante", L"Surf", L"Surf (remous)", L"Pêche", L"Pêche (remous)"};
static const wchar_t *W_METH_EN[7] = {L"Grass", L"Dark grass", L"Rustling grass", L"Surf", L"Surf (ripples)", L"Fishing", L"Fishing (ripples)"};
#define WMETH(m) ((g_en ? W_METH_EN : W_METH_FR)[(m) < 7 ? (m) : 0])

/* ---------------------------------------------------------------- lecture de la ROM (fichier par fichier, sans tout charger) */
static unsigned wr32(const unsigned char *b) { return b[0] | (b[1] << 8) | (b[2] << 16) | ((unsigned)b[3] << 24); }
static unsigned wr16(const unsigned char *b) { return b[0] | (b[1] << 8); }

static unsigned char *lire_bloc(FILE *f, unsigned long long off, unsigned n) {
    if (n > 64u * 1024 * 1024) return NULL;
    unsigned char *b = malloc(n ? n : 1);
    if (!b) return NULL;
    if (_fseeki64(f, (long long)off, SEEK_SET) || fread(b, 1, n, f) != n) { free(b); return NULL; }
    return b;
}

/* l'id du fichier au chemin donné ("a/0/1/2"), ou -1 */
static int nds_id(const unsigned char *fnt, unsigned fsz, const char *chemin) {
    unsigned dir = 0xf000;
    const char *p = chemin;
    for (int prof = 0; prof < 16; prof++) {
        const char *fin = strchr(p, '/');
        int lon = fin ? (int)(fin - p) : (int)strlen(p);
        unsigned e = (dir & 0xfff) * 8;
        if (e + 8 > fsz) return -1;
        unsigned q = wr32(fnt + e), fid = wr16(fnt + e + 4);
        int trouve = 0;
        while (q < fsz) {
            unsigned len = fnt[q++];
            if (!len) break;
            unsigned n = len & 0x7f, isdir = len & 0x80;
            if (q + n + (isdir ? 2 : 0) > fsz) return -1;
            int egal = (int)n == lon && !memcmp(fnt + q, p, n);
            q += n;
            if (isdir) {
                unsigned sub = wr16(fnt + q); q += 2;
                if (egal && fin) { dir = sub; trouve = 1; break; }
            } else {
                if (egal && !fin) return (int)fid;
                fid++;
            }
        }
        if (!trouve) return -1;
        p = fin + 1;
    }
    return -1;
}

typedef struct { const unsigned char *d; unsigned n; } Sous;
/* NARC → ses sous-fichiers (tableau à libérer) */
static Sous *narc_fichiers(const unsigned char *b, unsigned n, int *nb) {
    *nb = 0;
    if (n < 16 || wr32(b) != 0x4352414e) return NULL;
    unsigned p = wr16(b + 12), fatb = 0, fimg = 0;
    int vu_fatb = 0, vu_fimg = 0;
    while (p + 8 <= n) {
        unsigned mg = wr32(b + p), sz = wr32(b + p + 4);
        if (mg == 0x46415442) { fatb = p; vu_fatb = 1; }
        if (mg == 0x46494d47) { fimg = p; vu_fimg = 1; }
        if (sz < 8) break;
        p += sz;
    }
    if (!vu_fatb || !vu_fimg) return NULL;
    unsigned c = wr32(b + fatb + 8);
    if (c > (n - fatb) / 8) c = (n - fatb) / 8;
    Sous *o = calloc(c ? c : 1, sizeof(Sous));
    if (!o) return NULL;
    for (unsigned i = 0; i < c; i++) {
        unsigned s = wr32(b + fatb + 12 + i * 8), e = wr32(b + fatb + 16 + i * 8);
        if (fimg + 8 + e > n || e < s) { s = e = 0; }
        o[i].d = b + fimg + 8 + s; o[i].n = e - s;
    }
    *nb = (int)c;
    return o;
}

/* les textes d'un fichier de messages Gen 5 */
static int gen5_texte(const unsigned char *b, unsigned n, int i, wchar_t *out, int max) {
    out[0] = 0;
    if (n < 16) return 0;
    unsigned nb = wr16(b + 2), sec = wr32(b + 12);
    if ((unsigned)i >= nb) return 0;
    unsigned e = sec + 4 + i * 8;
    if (e + 8 > n) return 0;
    unsigned off = sec + wr32(b + e), len = wr16(b + e + 4);
    if (!len || off + len * 2 > n || len > 200) return 0;
    unsigned short cs[200];
    unsigned key = wr16(b + off + (len - 1) * 2) ^ 0xffff;
    for (int j = (int)len - 1; j >= 0; j--) {
        cs[j] = (unsigned short)(wr16(b + off + j * 2) ^ key);
        key = ((key >> 3) | (key << 13)) & 0xffff;
    }
    int k = 0;
    for (unsigned j = 0; j < len && k < max - 1; j++) {
        unsigned c = cs[j];
        if (c == 0xffff) break;
        if (c == 0xf000) { k = 0; break; }
        if (c == 0xfffe) c = ' ';
        if (c >= 0x20 && c < 0xd800) {
            if (c == ' ' && (k == 0 || out[k - 1] == L' ')) continue;
            out[k++] = (wchar_t)c;
        }
    }
    while (k && out[k - 1] == L' ') k--;
    out[k] = 0;
    return k;
}

static void where_vider(void) {
    free(g_w_lieux); free(g_w_enc);
    g_w_lieux = NULL; g_w_enc = NULL; g_w_nl = g_w_ne = 0; g_w_charge[0] = 0;
}

/* lit la ROM : 1 si tout va bien, sinon 0 et g_w_err dit pourquoi */
static int where_charger(const wchar_t *chemin) {
    where_vider();
    g_w_err[0] = 0;
    FILE *f = _wfopen(chemin, L"rb");
    if (!f) { swprintf(g_w_err, 200, T(L"Impossible d'ouvrir ce fichier.", L"Cannot open this file.")); return 0; }
    unsigned char h[0x60];
    unsigned char *fnt = NULL, *fat = NULL, *zn = NULL, *en = NULL, *ms = NULL;
    Sous *zs = NULL, *es = NULL, *mss = NULL;
    int ok = 0;
    char code[5] = {0};
    if (fread(h, 1, sizeof(h), f) != sizeof(h)) goto fin;
    memcpy(code, h + 12, 4);
    /* IRE/IRD : Noir 2 / Blanc 2 ; IMWE : Boundless Black 2 (son code à lui) ; IRB/IRA : Noir / Blanc.
       Un autre hack de Noir 2 avec son propre code est essayé comme Noir 2 (refusé si ses fichiers ne collent pas). */
    int b1 = !strncmp(code, "IRB", 3) || !strncmp(code, "IRA", 3), b2 = !b1;
    if (!strncmp(code, "IP", 2) || !strncmp(code, "IPK", 3) || h[0] == 0) {
        swprintf(g_w_err, 200, T(L"Ce n'est pas une ROM Pokémon Noir/Blanc (1 ou 2). « Où trouver » marche avec la Gen 5.", L"This is not a Pokémon Black/White (1 or 2) ROM. \"Where to find\" works with Gen 5."));
        goto fin;
    }
    unsigned fnt_o = wr32(h + 0x40), fnt_n = wr32(h + 0x44), fat_o = wr32(h + 0x48), fat_n = wr32(h + 0x4c);
    fnt = lire_bloc(f, fnt_o, fnt_n); fat = lire_bloc(f, fat_o, fat_n);
    if (!fnt || !fat) goto abime;
    int iz = nds_id(fnt, fnt_n, "a/0/1/2"), ie = nds_id(fnt, fnt_n, b2 ? "a/1/2/7" : "a/1/2/6"), im = nds_id(fnt, fnt_n, "a/0/0/2");
    if (iz < 0 || ie < 0 || im < 0 || (unsigned)(iz > ie ? (iz > im ? iz : im) : (ie > im ? ie : im)) * 8 + 8 > fat_n) goto abime;
#define LIRE(id, dst, nn) unsigned nn = wr32(fat + (id) * 8 + 4) - wr32(fat + (id) * 8); dst = lire_bloc(f, wr32(fat + (id) * 8), nn)
    LIRE(iz, zn, zn_n); LIRE(ie, en, en_n); LIRE(im, ms, ms_n);
#undef LIRE
    if (!zn || !en || !ms) goto abime;
    int nzf, nef, nmf;
    zs = narc_fichiers(zn, zn_n, &nzf); es = narc_fichiers(en, en_n, &nef); mss = narc_fichiers(ms, ms_n, &nmf);
    int mfile = b2 ? 109 : 89;
    if (!zs || !es || !mss || nzf < 1 || nmf <= mfile) goto abime;
    const unsigned char *z = zs[0].d; unsigned zl = zs[0].n;
    if (zl < 48 * 50 || zl % 48) goto abime;
    int nz = (int)(zl / 48);
    g_w_lieux = calloc(nz, sizeof(WLieu));
    g_w_enc = calloc((size_t)nz * 60, sizeof(WEnc));
    if (!g_w_lieux || !g_w_enc) goto abime;
    static const int BL[7][2] = {{0, 12}, {12, 12}, {24, 12}, {36, 5}, {41, 5}, {46, 5}, {51, 5}};
    static const int GR[12] = {20, 20, 10, 10, 10, 10, 5, 5, 4, 4, 1, 1}, WA[5] = {60, 30, 5, 4, 1};
    static unsigned char fait[256][2048 / 8];   /* (table, lieu) déjà compté */
    memset(fait, 0, sizeof(fait));
    for (int zi = 0; zi < nz; zi++) {
        int set = z[zi * 48 + 0x14];
        if (set == 255 || set >= nef || !es[set].n) continue;
        const unsigned char *t = es[set].d; unsigned tn = es[set].n;
        if (tn != 232 && tn != 928) continue;
        int loc = z[zi * 48 + 0x1a] | ((z[zi * 48 + 0x1b] & 3) << 8);
        wchar_t nom[40];
        if (!gen5_texte(mss[mfile].d, mss[mfile].n, loc, nom, 40)) swprintf(nom, 40, L"Zone %d", zi);
        if (loc < 2048 && (fait[set][loc >> 3] >> (loc & 7)) & 1) continue;
        if (loc < 2048) fait[set][loc >> 3] |= 1 << (loc & 7);
        int li = -1;
        for (int k = 0; k < g_w_nl; k++) if (!wcscmp(g_w_lieux[k].nom, nom)) { li = k; break; }
        if (li < 0) {
            li = g_w_nl++;
            wcscpy(g_w_lieux[li].nom, nom);
            g_w_lieux[li].johto = loc >= 256;
            g_w_lieux[li].deb = li * 60;
        }
        WLieu *L = &g_w_lieux[li];
        for (unsigned s = 0; s + 232 <= tn; s += 232)
            for (int bk = 0; bk < 7; bk++) {
                if (!t[s + bk]) continue;
                int n = BL[bk][1];
                WEnc tmp[12]; int nt = 0;
                for (int k = 0; k < n; k++) {
                    const unsigned char *o = t + s + 8 + (BL[bk][0] + k) * 4;
                    int v = o[0] | (o[1] << 8), sp = v & 0x7ff;
                    if (!sp) continue;
                    int j = 0;
                    while (j < nt && tmp[j].sp != sp) j++;
                    if (j == nt) tmp[nt++] = (WEnc){(unsigned short)sp, (unsigned char)bk, o[2], o[3], 0};
                    if (o[2] < tmp[j].lo) tmp[j].lo = o[2];
                    if (o[3] > tmp[j].hi) tmp[j].hi = o[3];
                    tmp[j].p += (unsigned char)(n == 12 ? GR[k] : WA[k]);
                }
                for (int j = 0; j < nt; j++) {
                    int x = 0;
                    while (x < L->n && !(g_w_enc[L->deb + x].sp == tmp[j].sp && g_w_enc[L->deb + x].m == tmp[j].m)) x++;
                    if (x == L->n) { if (L->n >= 60) continue; g_w_enc[L->deb + L->n++] = tmp[j]; continue; }
                    WEnc *w = &g_w_enc[L->deb + x];
                    if (tmp[j].lo < w->lo) w->lo = tmp[j].lo;
                    if (tmp[j].hi > w->hi) w->hi = tmp[j].hi;
                    if (tmp[j].p > w->p) w->p = tmp[j].p;
                }
            }
    }
    /* on enlève les lieux vides, et chaque lieu est trié : méthode, puis % */
    int k2 = 0;
    for (int k = 0; k < g_w_nl; k++) {
        WLieu *L = &g_w_lieux[k];
        if (!L->n) continue;
        for (int a = 1; a < L->n; a++) {
            WEnc v = g_w_enc[L->deb + a]; int b = a - 1;
            while (b >= 0 && (g_w_enc[L->deb + b].m > v.m || (g_w_enc[L->deb + b].m == v.m && g_w_enc[L->deb + b].p < v.p))) { g_w_enc[L->deb + b + 1] = g_w_enc[L->deb + b]; b--; }
            g_w_enc[L->deb + b + 1] = v;
        }
        g_w_lieux[k2++] = *L;
    }
    g_w_nl = k2;
    if (!g_w_nl) { swprintf(g_w_err, 200, T(L"Aucune rencontre trouvée dans cette ROM.", L"No encounter found in this ROM.")); goto fin; }
    wcsncpy(g_w_charge, chemin, MAX_PATH - 1);
    ok = 1;
    goto fin;
abime:
    swprintf(g_w_err, 200, T(L"Les données de cette ROM sont illisibles (fichier abîmé ?).", L"This ROM's data can't be read (damaged file?)."));
fin:
    if (!ok) where_vider();
    free(zs); free(es); free(mss); free(zn); free(en); free(ms); free(fnt); free(fat);
    fclose(f);
    return ok;
}

/* ---------------------------------------------------------------- la fenêtre */
static void w_minuscule(const wchar_t *s, wchar_t *o, int max) {   /* sans accents, en minuscules */
    wchar_t t[160];
    FoldStringW(MAP_COMPOSITE, s, -1, t, 160);
    int k = 0;
    for (wchar_t *p = t; *p && k < max - 1; p++) if (*p < 0x300 || *p > 0x36f) o[k++] = towlower(*p);
    o[k] = 0;
}
static void w_details(void);
static void w_remplir(void) {
    if (!g_wwin) return;
    SendMessageW(g_w_g, LB_RESETCONTENT, 0, 0);
    SendMessageW(g_w_d, LB_RESETCONTENT, 0, 0);
    g_w_gn = 0; g_w_dn = 0;
    if (!g_w_nl) {
        SetWindowTextW(g_w_info, g_w_err[0] ? g_w_err : T(L"Choisis ta ROM (.nds) : le compteur y lit les Pokémon de chaque route.", L"Pick your ROM (.nds): the counter reads each route's Pokémon from it."));
        return;
    }
    wchar_t q[100], qn[100], buf[200], nn[160];
    GetWindowTextW(g_w_q, q, 100);
    w_minuscule(q, qn, 100);
    if (g_w_par_lieu) {
        for (int k = 0; k < g_w_nl && g_w_gn < 2100; k++) {
            w_minuscule(g_w_lieux[k].nom, nn, 160);
            if (qn[0] && !wcsstr(nn, qn)) continue;
            swprintf(buf, 200, L"%ls%ls   (%d)", g_w_lieux[k].nom, g_w_lieux[k].johto ? L"   · JOHTO" : L"", g_w_lieux[k].n);
            SendMessageW(g_w_g, LB_ADDSTRING, 0, (LPARAM)buf);
            g_w_gids[g_w_gn++] = k;
        }
    } else {
        static char vu[2048];
        memset(vu, 0, sizeof(vu));
        for (int e = 0; e < g_w_nl; e++) for (int i = 0; i < g_w_lieux[e].n; i++) vu[g_w_enc[g_w_lieux[e].deb + i].sp & 2047] = 1;
        /* par numéro du Pokédex */
        static int ord[2048]; int no = 0;
        for (int sp = 1; sp < 2048; sp++) if (vu[sp]) ord[no++] = sp;
        for (int a = 1; a < no; a++) {
            int v = ord[a], b = a - 1, kv = nat(v) ? nat(v) : 5000 + v;
            while (b >= 0 && (nat(ord[b]) ? nat(ord[b]) : 5000 + ord[b]) > kv) { ord[b + 1] = ord[b]; b--; }
            ord[b + 1] = v;
        }
        for (int a = 0; a < no && g_w_gn < 2100; a++) {
            int sp = ord[a], nl = 0;
            w_minuscule(nom(sp), nn, 160);
            if (qn[0] && !wcsstr(nn, qn)) continue;
            for (int e = 0; e < g_w_nl; e++) for (int i = 0; i < g_w_lieux[e].n; i++) if (g_w_enc[g_w_lieux[e].deb + i].sp == sp) { nl++; break; }
            if (nat(sp)) swprintf(buf, 200, L"#%04d  %ls%ls   (%d %ls)", nat(sp), nom(sp), sp == g_chasse ? L"  🎯" : L"", nl, nl > 1 ? T(L"lieux", L"places") : T(L"lieu", L"place"));
            else swprintf(buf, 200, L"#—  %ls%ls   (%d %ls)", nom(sp), sp == g_chasse ? L"  🎯" : L"", nl, nl > 1 ? T(L"lieux", L"places") : T(L"lieu", L"place"));
            SendMessageW(g_w_g, LB_ADDSTRING, 0, (LPARAM)buf);
            g_w_gids[g_w_gn++] = sp;
        }
    }
    swprintf(buf, 200, g_w_par_lieu ? T(L"%d lieux · clique un lieu pour voir ses Pokémon", L"%d places · click a place to see its Pokémon")
                                     : T(L"%d Pokémon · clique un Pokémon pour voir où il apparaît", L"%d Pokémon · click a Pokémon to see where it appears"), g_w_gn);
    SetWindowTextW(g_w_info, buf);
    /* sélection : la chasse en cours si elle est dans la liste */
    int sel = 0;
    if (!g_w_par_lieu) for (int i = 0; i < g_w_gn; i++) if (g_w_gids[i] == g_chasse) { sel = i; break; }
    if (g_w_gn) { SendMessageW(g_w_g, LB_SETCURSEL, sel, 0); w_details(); }
}
static void w_details(void) {
    SendMessageW(g_w_d, LB_RESETCONTENT, 0, 0);
    g_w_dn = 0;
    int k = (int)SendMessageW(g_w_g, LB_GETCURSEL, 0, 0);
    if (k < 0 || k >= g_w_gn) { EnableWindow(g_w_btn, FALSE); return; }
    wchar_t buf[200];
    if (g_w_par_lieu) {
        WLieu *L = &g_w_lieux[g_w_gids[k]];
        for (int i = 0; i < L->n && g_w_dn < 300; i++) {
            WEnc *e = &g_w_enc[L->deb + i];
            swprintf(buf, 200, L"%ls   ·   %ls   ·   %ls %d%ls%d   ·   %d %%%ls", nom(e->sp), WMETH(e->m), T(L"niv.", L"Lv."), e->lo,
                     e->hi != e->lo ? L"–" : L"", e->hi != e->lo ? e->hi : 0, e->p, e->sp == g_chasse ? L"   🎯" : L"");
            if (e->hi == e->lo) swprintf(buf, 200, L"%ls   ·   %ls   ·   %ls %d   ·   %d %%%ls", nom(e->sp), WMETH(e->m), T(L"niv.", L"Lv."), e->lo, e->p, e->sp == g_chasse ? L"   🎯" : L"");
            SendMessageW(g_w_d, LB_ADDSTRING, 0, (LPARAM)buf);
            g_w_dids[g_w_dn++] = e->sp;
        }
        EnableWindow(g_w_btn, FALSE);
    } else {
        int sp = g_w_gids[k];
        /* les lieux, du % le plus haut au plus bas */
        typedef struct { int l, i; } R; static R r[600]; int nr = 0;
        for (int e = 0; e < g_w_nl; e++) for (int i = 0; i < g_w_lieux[e].n && nr < 600; i++) if (g_w_enc[g_w_lieux[e].deb + i].sp == sp) r[nr++] = (R){e, i};
        for (int a = 1; a < nr; a++) {
            R v = r[a]; int b = a - 1, pv = g_w_enc[g_w_lieux[v.l].deb + v.i].p;
            while (b >= 0 && g_w_enc[g_w_lieux[r[b].l].deb + r[b].i].p < pv) { r[b + 1] = r[b]; b--; }
            r[b + 1] = v;
        }
        for (int a = 0; a < nr && g_w_dn < 300; a++) {
            WLieu *L = &g_w_lieux[r[a].l]; WEnc *e = &g_w_enc[L->deb + r[a].i];
            if (e->hi != e->lo) swprintf(buf, 200, L"%ls%ls   ·   %ls   ·   %ls %d–%d   ·   %d %%", L->nom, L->johto ? L" (Johto)" : L"", WMETH(e->m), T(L"niv.", L"Lv."), e->lo, e->hi, e->p);
            else swprintf(buf, 200, L"%ls%ls   ·   %ls   ·   %ls %d   ·   %d %%", L->nom, L->johto ? L" (Johto)" : L"", WMETH(e->m), T(L"niv.", L"Lv."), e->lo, e->p);
            SendMessageW(g_w_d, LB_ADDSTRING, 0, (LPARAM)buf);
            g_w_dids[g_w_dn++] = sp;
        }
        EnableWindow(g_w_btn, sp != g_chasse);
    }
}
static void w_chasser(int sp) {
    if (sp <= 0) return;
    g_chasse = sp; g_verrou = 1;
    sauver();
    InvalidateRect(g_hwnd, NULL, FALSE);
    w_remplir();
}
static void w_choisir_rom(HWND h) {
    wchar_t p[MAX_PATH]; wcscpy(p, g_rom_path);
    OPENFILENAMEW o = {sizeof(o)};
    o.hwndOwner = h;
    o.lpstrFilter = T(L"ROM Nintendo DS (*.nds)\0*.nds\0Tous les fichiers\0*.*\0", L"Nintendo DS ROM (*.nds)\0*.nds\0All files\0*.*\0");
    o.lpstrFile = p; o.nMaxFile = MAX_PATH;
    o.lpstrTitle = T(L"Choisis ta ROM (celle que tu joues)", L"Pick your ROM (the one you play)");
    o.Flags = OFN_NOCHANGEDIR | OFN_FILEMUSTEXIST;
    if (!GetOpenFileNameW(&o)) return;
    HCURSOR c = SetCursor(LoadCursor(NULL, IDC_WAIT));
    if (where_charger(p)) { wcscpy(g_rom_path, p); sauver(); }
    SetCursor(c);
    w_remplir();
}
static LRESULT CALLBACK WhereProc(HWND h, UINT msg, WPARAM wp, LPARAM lp) {
    switch (msg) {
    case WM_CTLCOLORLISTBOX: case WM_CTLCOLOREDIT: SetTextColor((HDC)wp, C_TEXT); SetBkColor((HDC)wp, C_PANEL); return (LRESULT)g_br_panel;
    case WM_CTLCOLORSTATIC: SetTextColor((HDC)wp, (HWND)lp == g_w_info ? C_MUTED : C_GOLD); SetBkColor((HDC)wp, C_BG); return (LRESULT)g_br_bg;
    case WM_ERASEBKGND: { RECT r; GetClientRect(h, &r); FillRect((HDC)wp, &r, g_br_bg); return 1; }
    case WM_SIZE: {
        RECT c; GetClientRect(h, &c);
        int w = c.right, gw = (w - S(30)) * 42 / 100;
        MoveWindow(g_w_mode, S(10), S(10), S(150), S(300), TRUE);
        MoveWindow(g_w_q, S(168), S(10), w - S(168) - S(128), S(26), TRUE);
        MoveWindow(GetDlgItem(h, 305), w - S(120), S(9), S(110), S(28), TRUE);
        MoveWindow(g_w_info, S(10), S(42), w - S(20), S(20), TRUE);
        MoveWindow(g_w_g, S(10), S(64), gw, c.bottom - S(64) - S(48), TRUE);
        MoveWindow(g_w_d, S(20) + gw, S(64), w - S(30) - gw, c.bottom - S(64) - S(48), TRUE);
        MoveWindow(g_w_btn, S(10), c.bottom - S(40), S(190), S(30), TRUE);
        MoveWindow(GetDlgItem(h, 307), S(210), c.bottom - S(36), w - S(220), S(24), TRUE);
        return 0;
    }
    case WM_COMMAND:
        switch (LOWORD(wp)) {
        case 301: if (HIWORD(wp) == CBN_SELCHANGE) { g_w_par_lieu = (int)SendMessageW(g_w_mode, CB_GETCURSEL, 0, 0); SetWindowTextW(g_w_q, L""); w_remplir(); } return 0;
        case 302: if (HIWORD(wp) == EN_CHANGE) w_remplir(); return 0;
        case 303:
            if (HIWORD(wp) == LBN_SELCHANGE) w_details();
            else if (HIWORD(wp) == LBN_DBLCLK && !g_w_par_lieu) { int k = (int)SendMessageW(g_w_g, LB_GETCURSEL, 0, 0); if (k >= 0 && k < g_w_gn) w_chasser(g_w_gids[k]); }
            return 0;
        case 304:
            if (HIWORD(wp) == LBN_DBLCLK && g_w_par_lieu) { int k = (int)SendMessageW(g_w_d, LB_GETCURSEL, 0, 0); if (k >= 0 && k < g_w_dn) w_chasser(g_w_dids[k]); }
            else if (HIWORD(wp) == LBN_SELCHANGE && g_w_par_lieu) {
                int k = (int)SendMessageW(g_w_d, LB_GETCURSEL, 0, 0);
                EnableWindow(g_w_btn, k >= 0 && k < g_w_dn && g_w_dids[k] != g_chasse);
            }
            return 0;
        case 305: w_choisir_rom(h); return 0;
        case 306: {
            int sp = 0;
            if (g_w_par_lieu) { int k = (int)SendMessageW(g_w_d, LB_GETCURSEL, 0, 0); if (k >= 0 && k < g_w_dn) sp = g_w_dids[k]; }
            else { int k = (int)SendMessageW(g_w_g, LB_GETCURSEL, 0, 0); if (k >= 0 && k < g_w_gn) sp = g_w_gids[k]; }
            w_chasser(sp);
            return 0;
        }
        }
        break;
    case WM_CLOSE: DestroyWindow(h); return 0;
    case WM_DESTROY: g_wwin = NULL; return 0;
    }
    return DefWindowProcW(h, msg, wp, lp);
}
static void ouvrir_ou_trouver(void) {
    if (g_wwin) { ShowWindow(g_wwin, SW_SHOWNORMAL); SetForegroundWindow(g_wwin); return; }
    HINSTANCE hi = GetModuleHandleW(NULL);
    static int reg = 0;
    if (!reg) {
        WNDCLASSEXW wc = {sizeof(wc)};
        wc.lpfnWndProc = WhereProc; wc.hInstance = hi;
        wc.hIcon = LoadIconW(hi, MAKEINTRESOURCEW(1)); wc.hCursor = LoadCursor(NULL, IDC_ARROW);
        wc.lpszClassName = L"CompteurShinyOu";
        RegisterClassExW(&wc);
        if (!g_br_bg) g_br_bg = CreateSolidBrush(C_BG);
        if (!g_br_panel) g_br_panel = CreateSolidBrush(C_PANEL);
        reg = 1;
    }
    RECT pr; GetWindowRect(g_hwnd, &pr);
    g_wwin = CreateWindowExW(WS_EX_TOPMOST, L"CompteurShinyOu", T(L"Où trouver · les Pokémon de ta ROM", L"Where to find · your ROM's Pokémon"),
                             WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_THICKFRAME | WS_MINIMIZEBOX, pr.right + S(8), pr.top, S(720), S(540), g_hwnd, NULL, hi, NULL);
    HMODULE dwm = GetModuleHandleW(L"dwmapi.dll");
    if (dwm) {
        typedef HRESULT(WINAPI * DSWA)(HWND, DWORD, LPCVOID, DWORD);
        DSWA f = (DSWA)(void *)GetProcAddress(dwm, "DwmSetWindowAttribute");
        BOOL on = TRUE;
        if (f) { f(g_wwin, 20, &on, sizeof(on)); f(g_wwin, 19, &on, sizeof(on)); }
    }
    g_w_mode = CreateWindowExW(0, L"COMBOBOX", L"", WS_CHILD | WS_VISIBLE | CBS_DROPDOWNLIST, 0, 0, 10, 10, g_wwin, (HMENU)301, hi, NULL);
    SendMessageW(g_w_mode, CB_ADDSTRING, 0, (LPARAM)T(L"Par Pokémon", L"By Pokémon"));
    SendMessageW(g_w_mode, CB_ADDSTRING, 0, (LPARAM)T(L"Par lieu", L"By place"));
    SendMessageW(g_w_mode, CB_SETCURSEL, g_w_par_lieu, 0);
    g_w_q = CreateWindowExW(WS_EX_CLIENTEDGE, L"EDIT", L"", WS_CHILD | WS_VISIBLE | ES_AUTOHSCROLL, 0, 0, 10, 10, g_wwin, (HMENU)302, hi, NULL);
    SendMessageW(g_w_q, EM_SETCUEBANNER, TRUE, (LPARAM)T(L"Rechercher…", L"Search…"));
    HWND br = CreateWindowExW(0, L"BUTTON", T(L"Choisir la ROM…", L"Pick the ROM…"), WS_CHILD | WS_VISIBLE, 0, 0, 10, 10, g_wwin, (HMENU)305, hi, NULL);
    g_w_info = CreateWindowExW(0, L"STATIC", L"", WS_CHILD | WS_VISIBLE | SS_ENDELLIPSIS, 0, 0, 10, 10, g_wwin, NULL, hi, NULL);
    g_w_g = CreateWindowExW(0, L"LISTBOX", L"", WS_CHILD | WS_VISIBLE | WS_VSCROLL | LBS_NOINTEGRALHEIGHT | LBS_NOTIFY, 0, 0, 10, 10, g_wwin, (HMENU)303, hi, NULL);
    g_w_d = CreateWindowExW(0, L"LISTBOX", L"", WS_CHILD | WS_VISIBLE | WS_VSCROLL | WS_HSCROLL | LBS_NOINTEGRALHEIGHT | LBS_NOTIFY, 0, 0, 10, 10, g_wwin, (HMENU)304, hi, NULL);
    SendMessageW(g_w_d, LB_SETHORIZONTALEXTENT, S(700), 0);
    g_w_btn = CreateWindowExW(0, L"BUTTON", T(L"🎯 Chasser ce Pokémon", L"🎯 Hunt this Pokémon"), WS_CHILD | WS_VISIBLE | WS_DISABLED, 0, 0, 10, 10, g_wwin, (HMENU)306, hi, NULL);
    HWND aide = CreateWindowExW(0, L"STATIC", T(L"Lu dans ta ROM : même randomisée, ce sont TES Pokémon. Double-clic = chasser.", L"Read from your ROM: even randomized, these are YOUR Pokémon. Double-click = hunt."),
                                WS_CHILD | WS_VISIBLE | SS_ENDELLIPSIS, 0, 0, 10, 10, g_wwin, (HMENU)307, hi, NULL);
    HWND ctl[] = {g_w_mode, g_w_q, br, g_w_info, g_w_g, g_w_d, g_w_btn, aide};
    for (unsigned i = 0; i < sizeof(ctl) / sizeof(ctl[0]); i++) SendMessageW(ctl[i], WM_SETFONT, (WPARAM)f_info, TRUE);
    SendMessageW(g_w_g, LB_SETITEMHEIGHT, 0, S(22));
    SendMessageW(g_w_d, LB_SETITEMHEIGHT, 0, S(22));
    RECT c; GetClientRect(g_wwin, &c);
    SendMessageW(g_wwin, WM_SIZE, 0, MAKELPARAM(c.right, c.bottom));
    ShowWindow(g_wwin, SW_SHOW);
    if (g_rom_path[0] && wcscmp(g_w_charge, g_rom_path)) {
        HCURSOR cu = SetCursor(LoadCursor(NULL, IDC_WAIT));
        where_charger(g_rom_path);
        SetCursor(cu);
    }
    w_remplir();
    if (!g_w_nl && !g_rom_path[0]) w_choisir_rom(g_wwin);
}
