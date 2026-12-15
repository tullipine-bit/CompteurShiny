/* Compteur Shiny v1.0 — © 2026 tullipine-bit, créé par tullipine-bit (licence GPL-3.0)
 * Pokémon Noir 2 / Blanc 2 / Boundless Black 2 (melonDS, DeSmuME, Souldew)
 * Petit programme Windows autonome : lit la mémoire de l'émulateur (sans rien modifier),
 * compte les Pokémon sauvages, devine la chasse en cours et signale les shinies.
 */
#define WIN32_LEAN_AND_MEAN
#ifndef UNICODE
#define UNICODE
#endif
#ifndef _UNICODE
#define _UNICODE
#endif
#include <windows.h>
#include <commdlg.h>
#include <windowsx.h>
#include <shellapi.h>
#include <tlhelp32.h>
#include <stdio.h>
#include <stdarg.h>
#include <stdlib.h>
#include <wchar.h>
#include <math.h>
#include <time.h>
#include <wctype.h>
#include <commctrl.h>
#include "decode.h"
#include "names.h"
#include "names_en.h"
/* langue de l'affichage : 0 français, 1 anglais (clic droit > Language / Langue) */
static int g_en;
#define T(fr, en) (g_en ? (en) : (fr))
#include "hack.h"

#define WM_RENCONTRE (WM_APP + 1)
#define WM_ETAT      (WM_APP + 2)
#define WM_POSSEDE   (WM_APP + 4)
/* Règle shiny du jeu, lue dans le code de Noire 2 / Blanche 2 ET de Boundless Black 2 :
   shiny si (TID ^ SID ^ PID haut ^ PID bas) < 8. Un meilleur taux (Charme Chroma, hack)
   vient de tirages supplémentaires, jamais d'une règle plus large. Le taux réglé ne sert
   donc qu'aux estimations. */
#define SEUIL_SHINY 8u
#define MAX_SHINY 2000

/* ------------------------------------------------------------------ couleurs */
#define C_BG    RGB(15, 19, 48)
#define C_PANEL RGB(30, 36, 78)
#define C_GOLD  RGB(255, 212, 71)
#define C_CYAN  RGB(59, 227, 255)
#define C_TEXT  RGB(233, 236, 255)
#define C_MUTED RGB(140, 147, 196)
#define C_GREEN RGB(71, 227, 138)
#define C_RED   RGB(255, 77, 106)

/* ------------------------------------------------------------------ données */
typedef struct { wchar_t date[24]; int sp, n, lvl, chasse; } Shiny;
static int g_total, g_chasse, g_verrou, g_compact, g_posx = -1, g_posy = -1;
static int g_esp[MAX_SPECIES + 1], g_dep[MAX_SPECIES + 1];
static int g_temps[MAX_SPECIES + 1];
static char g_possede[MAX_SPECIES + 1];         /* shiny présent dans la partie (équipe / boîtes) */          /* secondes de chasse de la chaîne en cours */
static int g_taux = 171;                        /* 1 chance sur g_taux */
static int g_pause, g_actif, g_session;
static int g_muet, g_nospoil;
static int g_mode_auto;          /* lancé avec Windows : la fenêtre n'apparaît que quand un jeu tourne */
static int g_auto_affiche;
#define CLE_RUN L"Software\\Microsoft\\Windows\\CurrentVersion\\Run"
static int demarrage_actif(void) {
    HKEY k; DWORD t, n = 0;
    if (RegOpenKeyExW(HKEY_CURRENT_USER, CLE_RUN, 0, KEY_READ, &k) != ERROR_SUCCESS) return 0;
    LONG r = RegQueryValueExW(k, L"CompteurShiny", NULL, &t, NULL, &n);
    RegCloseKey(k);
    return r == ERROR_SUCCESS;
}
static void demarrage_regler(int on) {
    HKEY k;
    if (RegCreateKeyExW(HKEY_CURRENT_USER, CLE_RUN, 0, NULL, 0, KEY_SET_VALUE, NULL, &k, NULL) != ERROR_SUCCESS) return;
    if (on) {
        wchar_t exe[MAX_PATH], val[MAX_PATH + 16];
        GetModuleFileNameW(NULL, exe, MAX_PATH);
        swprintf(val, MAX_PATH + 16, L"\"%ls\" /auto", exe);
        RegSetValueExW(k, L"CompteurShiny", 0, REG_SZ, (const BYTE *)val, (DWORD)((wcslen(val) + 1) * sizeof(wchar_t)));
    } else
        RegDeleteValueW(k, L"CompteurShiny");
    RegCloseKey(k);
}                  /* son coupé ; « no spoil » : shiny révélé avec un délai */
typedef struct { int actif, sp, lvl, n, chasse, fen; } Attente;
static Attente g_attente[8];
#define DELAI_NOSPOIL 8000                     /* ms : le temps que le jeu montre le shiny lui-même */
static DWORD g_der_renc;
static NOTIFYICONDATAW g_nid;
static void remplir_liste(void);
static Shiny g_sh[MAX_SHINY];
/* historique des dernières rencontres (aussi les +1 faits à la main) */
#define MAX_HIST 50
typedef struct { long long at; int sp, lvl, sh, main; } Hist;
static Hist g_hist[MAX_HIST];
static RECT g_pm[4];          /* boutons −1/+1 : rencontres −, +, chaîne −, + */
static RECT g_card_renc;      /* la carte RENCONTRES : ouvre l'historique */
static int g_pm_hover = -1;
static int g_nhist;
static HWND g_histwin;
static void hist_ajout(int sp, int lvl, int sh, int main_) {
    if (g_nhist == MAX_HIST) { memmove(g_hist, g_hist + 1, (MAX_HIST - 1) * sizeof(Hist)); g_nhist--; }
    g_hist[g_nhist++] = (Hist){(long long)time(NULL), sp, lvl, sh, main_};
}
static void hist_remplir(void);
static int g_nsh;
static int g_recents[30], g_nrec, g_derniere;
static wchar_t g_alerte[160];
static int g_flash;
static wchar_t g_etat[200] = L"…";
static COLORREF g_etat_col = C_MUTED;
static wchar_t g_fichier[MAX_PATH];
static HWND g_hwnd, g_gal, g_dex;
static int g_dpi = 96;
static HFONT f_titre, f_gros, f_mini, f_info, f_alerte, f_etat, f_btn;
static wchar_t g_noms[NB_NOMS + 1][40], g_noms_en[NB_NOMS + 1][40];
static wchar_t g_perso[MAX_SPECIES + 1][40];   /* noms donnés par l'utilisateur (Pokémon du hack) */

/* numéro interne du jeu -> numéro du Pokédex national (0 si inconnu) */
static int nat(int sp) {
    if (sp >= 1 && sp < NB_INTERNE) return HACK_NAT[sp];
    return 0;
}
static int g_inv[NB_NOMS + 1];   /* national -> interne */
static void init_inv(void) {
    for (int i = 1; i < NB_INTERNE; i++) if (HACK_NAT[i] && !g_inv[HACK_NAT[i]]) g_inv[HACK_NAT[i]] = i;
    for (int n = 1; n <= NB_NOMS; n++) if (!g_inv[n]) g_inv[n] = n;
}

static const wchar_t *nom(int sp) {
    static wchar_t tmp[4][24];
    static int k;
    if (sp >= 1 && sp <= MAX_SPECIES && g_perso[sp][0]) return g_perso[sp];
    if (nat(sp) >= 1 && nat(sp) <= NB_NOMS) return g_en ? g_noms_en[nat(sp)] : g_noms[nat(sp)];
    k = (k + 1) & 3;
    swprintf(tmp[k], 24, T(L"Pokémon n°%d", L"Pokémon no. %d"), sp);
    return tmp[k];
}

static int S(int v) { return MulDiv(v, g_dpi, 96); }

/* ------------------------------------------------------------------ sauvegarde (texte simple) */
static wchar_t g_save_path[MAX_PATH];
static int g_gseg = -1, g_gstep = 0;   /* le guide : la sauvegarde lue, où il en est */
static unsigned char g_gvu[64];       /* lieux déjà vus dans l'étape en cours (bits, index des noms) */
static void sauver(void) {
    FILE *f = _wfopen(g_fichier, L"w");
    if (!f) return;
    RECT r;
    if (g_hwnd && GetWindowRect(g_hwnd, &r)) { g_posx = r.left; g_posy = r.top; }
    fwprintf(f, L"total=%d\nchasse=%d\nverrou=%d\ncompact=%d\npos=%d,%d\ntauxv3=%d\nmuet=%d\nnospoil=%d\nlang=%d\n", g_total, g_chasse, g_verrou,
             g_compact, g_posx, g_posy, g_taux, g_muet, g_nospoil, g_en);
    for (int i = 1; i <= MAX_SPECIES; i++) {
        if (g_esp[i]) fwprintf(f, L"esp:%d=%d\n", i, g_esp[i]);
        if (g_dep[i]) fwprintf(f, L"dep:%d=%d\n", i, g_dep[i]);
        if (g_temps[i]) fwprintf(f, L"temps:%d=%d\n", i, g_temps[i]);
        if (g_possede[i]) fwprintf(f, L"possede3:%d=1\n", i);
    }
    for (int i = 0; i < g_nsh; i++)
        fwprintf(f, L"shiny=%ls|%d|%d|%d|%d\n", g_sh[i].date, g_sh[i].sp, g_sh[i].n, g_sh[i].lvl, g_sh[i].chasse);
    if (g_save_path[0]) fwprintf(f, L"savepath=%ls\n", g_save_path);
    fwprintf(f, L"guide=%d,%d\n", g_gseg, g_gstep);
    fwprintf(f, L"gvu=");
    for (int i = 0; i < 64; i++) fwprintf(f, L"%02x", g_gvu[i]);
    fwprintf(f, L"\n");
    for (int i = 0; i < g_nhist; i++)
        fwprintf(f, L"hist=%lld|%d|%d|%d|%d\n", g_hist[i].at, g_hist[i].sp, g_hist[i].lvl, g_hist[i].sh, g_hist[i].main);
    fclose(f);
    /* noms personnalisés en UTF-8 */
    wchar_t pn[MAX_PATH];
    wcscpy(pn, g_fichier);
    wcscpy(wcsrchr(pn, L'.'), L"_noms.txt");
    FILE *g = _wfopen(pn, L"wb");
    if (g) {
        for (int i = 1; i <= MAX_SPECIES; i++) if (g_perso[i][0]) {
            char u[160];
            WideCharToMultiByte(CP_UTF8, 0, g_perso[i], -1, u, sizeof(u), NULL, NULL);
            fprintf(g, "%d=%s\r\n", i, u);
        }
        fclose(g);
    }
}

static void charger(void) {
    wchar_t pn[MAX_PATH];
    wcscpy(pn, g_fichier);
    wcscpy(wcsrchr(pn, L'.'), L"_noms.txt");
    FILE *g = _wfopen(pn, L"rb");
    if (g) {
        char u[200];
        while (fgets(u, sizeof(u), g)) {
            int sp; char *eq = strchr(u, '=');
            if (!eq || sscanf(u, "%d=", &sp) != 1 || sp < 1 || sp > MAX_SPECIES) continue;
            char *e = eq + 1 + strcspn(eq + 1, "\r\n"); *e = 0;
            MultiByteToWideChar(CP_UTF8, 0, eq + 1, -1, g_perso[sp], 40);
        }
        fclose(g);
    }
    FILE *f = _wfopen(g_fichier, L"r");
    if (!f) return;
    wchar_t l[256];
    while (fgetws(l, 256, f)) {
        int a, b, c, d, e = 0;
        wchar_t date[24];
        if (swscanf(l, L"total=%d", &a) == 1) g_total = a;
        else if (swscanf(l, L"chasse=%d", &a) == 1) g_chasse = a;
        else if (swscanf(l, L"verrou=%d", &a) == 1) g_verrou = a;
        else if (swscanf(l, L"compact=%d", &a) == 1) g_compact = a;
        else if (swscanf(l, L"pos=%d,%d", &a, &b) == 2) { g_posx = a; g_posy = b; }
        else if (swscanf(l, L"tauxv3=%d", &a) == 1 && a > 1) g_taux = a;   /* (v3 : 1/171 par défaut, Charme Chroma) */
        else if (swscanf(l, L"muet=%d", &a) == 1) g_muet = a;
        else if (swscanf(l, L"nospoil=%d", &a) == 1) g_nospoil = a;
        else if (swscanf(l, L"lang=%d", &a) == 1) g_en = a ? 1 : 0;   /* taux choisi (version 2) */
        else if (swscanf(l, L"temps:%d=%d", &a, &b) == 2 && a >= 1 && a <= MAX_SPECIES) g_temps[a] = b;
        else if (swscanf(l, L"possede3:%d=%d", &a, &b) == 2 && a >= 1 && a <= MAX_SPECIES) g_possede[a] = 1;
        else if (swscanf(l, L"esp:%d=%d", &a, &b) == 2 && a >= 1 && a <= MAX_SPECIES) g_esp[a] = b;
        else if (swscanf(l, L"dep:%d=%d", &a, &b) == 2 && a >= 1 && a <= MAX_SPECIES) g_dep[a] = b;
        else if (wcsncmp(l, L"savepath=", 9) == 0) {
            wcsncpy(g_save_path, l + 9, MAX_PATH - 1); g_save_path[MAX_PATH - 1] = 0;
            g_save_path[wcscspn(g_save_path, L"\r\n")] = 0;
        }
        else if (swscanf(l, L"guide=%d,%d", &a, &b) == 2) { g_gseg = a; g_gstep = b; }
        else if (wcsncmp(l, L"gvu=", 4) == 0) {
            for (int i = 0; i < 64 && l[4 + 2 * i] && l[5 + 2 * i]; i++) { unsigned v; if (swscanf(l + 4 + 2 * i, L"%2x", &v) == 1) g_gvu[i] = (unsigned char)v; }
        }
        else if (wcsncmp(l, L"hist=", 5) == 0) {
            long long at; int s1, s2, s3, s4;
            if (swscanf(l, L"hist=%lld|%d|%d|%d|%d", &at, &s1, &s2, &s3, &s4) == 5 && s1 >= 1 && s1 <= MAX_SPECIES) {
                if (g_nhist == MAX_HIST) { memmove(g_hist, g_hist + 1, (MAX_HIST - 1) * sizeof(Hist)); g_nhist--; }
                g_hist[g_nhist++] = (Hist){at, s1, s2, s3, s4};
            }
        }
        else if (swscanf(l, L"shiny=%23[^|]|%d|%d|%d|%d", date, &b, &c, &d, &e) >= 4 && g_nsh < MAX_SHINY) {
            wcscpy(g_sh[g_nsh].date, date);
            g_sh[g_nsh].sp = b; g_sh[g_nsh].n = c; g_sh[g_nsh].lvl = d; g_sh[g_nsh].chasse = e;
            g_nsh++;
        }
    }
    fclose(f);
}

/* ------------------------------------------------------------------ logique de chasse */
static void choisir_chasse(void) {
    if (g_verrou) return;
    int best = 0, bn = 0;
    for (int i = 0; i < g_nrec; i++) {
        int c = 0;
        for (int j = 0; j < g_nrec; j++) c += g_recents[j] == g_recents[i];
        if (c > bn || (c == bn && g_recents[i] == g_derniere)) { bn = c; best = g_recents[i]; }
    }
    if (bn >= 3) g_chasse = best;   /* 3 rencontres de la même espèce = c'est votre chasse */
}

static DWORD WINAPI son(LPVOID p) {
    (void)p;
    /* « shiny.wav » à côté du programme = votre son ; sinon petite mélodie */
    wchar_t w[MAX_PATH];
    wcscpy(w, g_fichier);
    wcscpy(wcsrchr(w, L'\\') + 1, L"shiny.wav");
    if (GetFileAttributesW(w) != INVALID_FILE_ATTRIBUTES) {
        HMODULE mm = LoadLibraryW(L"winmm.dll");
        typedef BOOL(WINAPI * PSW)(LPCWSTR, HMODULE, DWORD);
        PSW ps = mm ? (PSW)(void *)GetProcAddress(mm, "PlaySoundW") : NULL;
        if (ps && ps(w, NULL, 0x00020000)) return 0;
    }
    int f[] = {1319, 1568, 2093, 2637};
    for (int i = 0; i < 4; i++) Beep(f[i], 110);
    return 0;
}

static void dex_liste(void);
static void redimensionner_ext(void);
static DWORD g_sess_pid[17];
static volatile LONG g_nb_actifs;
static int phases(int sp) {     /* shinies d'autres espèces depuis le dernier shiny de la chasse */
    int n = 0;
    for (int i = g_nsh - 1; i >= 0; i--) {
        if (g_sh[i].sp == sp) break;
        if (g_sh[i].chasse == sp) n++;
    }
    return n;
}

static void notifier(const wchar_t *titre, const wchar_t *texte) {
    g_nid.uFlags = NIF_INFO;
    wcsncpy(g_nid.szInfoTitle, titre, 63);
    wcsncpy(g_nid.szInfo, texte, 255);
    g_nid.dwInfoFlags = NIIF_INFO | (g_muet ? NIIF_NOSOUND : 0);
    Shell_NotifyIconW(NIM_MODIFY, &g_nid);
    FLASHWINFO fw = {sizeof(fw), g_hwnd, FLASHW_ALL | FLASHW_TIMERNOFG, 6, 0};
    FlashWindowEx(&fw);
}

/* Enregistre et annonce un shiny (alerte, son, notification). */
static BOOL CALLBACK cherche_fenetre(HWND w, LPARAM lp) {
    DWORD pid = 0;
    GetWindowThreadProcessId(w, &pid);
    if (pid == ((DWORD *)lp)[0] && IsWindowVisible(w) && GetWindowTextLengthW(w) > 0) { ((HWND *)(((DWORD *)lp) + 2))[0] = w; return FALSE; }
    return TRUE;
}
/* fait clignoter la fenêtre melonDS où le shiny est apparu */
static void clignoter_emulateur(DWORD pid) {
    struct { DWORD pid, pad; HWND w; } q = {pid, 0, NULL};
    EnumWindows(cherche_fenetre, (LPARAM)&q);
    if (q.w) { FLASHWINFO fw = {sizeof(fw), q.w, FLASHW_ALL | FLASHW_TIMERNOFG, 10, 0}; FlashWindowEx(&fw); }
}

static void reveler(int sp, int lvl, int n, int chasse, int fen) {
    if (g_nsh < MAX_SHINY) {
        SYSTEMTIME st;
        GetLocalTime(&st);
        Shiny *s = &g_sh[g_nsh++];
        swprintf(s->date, 24, L"%02d/%02d/%04d %02d:%02d", st.wDay, st.wMonth, st.wYear, st.wHour, st.wMinute);
        s->sp = sp; s->lvl = lvl; s->chasse = chasse; s->n = n;
    }
    wchar_t corps[200];
    if (chasse && chasse != sp) {   /* phase : shiny d'une autre espèce pendant la chasse */
        swprintf(g_alerte, 160, T(L"\u2728  PHASE !  %ls shiny (chasse : %ls)  \u2728", L"\u2728  PHASE!  shiny %ls (hunting %ls)  \u2728"), nom(sp), nom(chasse));
        swprintf(corps, 200, T(L"%ls shiny pendant votre chasse de %ls (%d rencontres)", L"Shiny %ls during your %ls hunt (%d encounters)"), nom(sp), nom(chasse), n);
    } else {
        swprintf(g_alerte, 160, T(L"\u2728  SHINY !  %ls après %d rencontre(s)  \u2728", L"\u2728  SHINY!  %ls after %d encounter(s)  \u2728"), nom(sp), n);
        swprintf(corps, 200, T(L"%ls shiny après %d rencontres !", L"Shiny %ls after %d encounters!"), nom(sp), n);
        g_temps[sp] = 0;
    }
    if (fen && g_nb_actifs > 1) {
        wchar_t suf[40];
        swprintf(suf, 40, T(L"  —  jeu n°%d", L"  —  game no. %d"), fen);
        wcsncat(g_alerte, suf, 159 - wcslen(g_alerte));
        wcsncat(corps, suf, 199 - wcslen(corps));
    }
    notifier(T(L"\u2728 Shiny trouvé !", L"\u2728 Shiny found!"), corps);
    if (fen >= 1 && fen <= 16 && g_sess_pid[fen]) clignoter_emulateur(g_sess_pid[fen]);
    /* la chaîne de cette espèce repart de zéro (en gardant les rencontres faites depuis) */
    {
        int depuis = (chasse && chasse != sp) ? 0 : g_dep[sp] - n;
        g_dep[sp] = depuis > 0 ? depuis : 0;
    }
    g_flash = 60;
    SetTimer(g_hwnd, 1, 150, NULL);
    ShowWindow(g_hwnd, SW_SHOWNOACTIVATE);
    if (!g_muet) CloseHandle(CreateThread(NULL, 0, son, NULL, 0, NULL));
    if (g_gal) InvalidateRect(g_gal, NULL, FALSE);
    if (g_dex) { dex_liste(); InvalidateRect(g_dex, NULL, FALSE); }
    sauver();
    if (g_hwnd) { redimensionner_ext(); }
}

static void rencontre(int sp, int shiny, int lvl, int fen) {
    if (sp < 1 || sp > MAX_SPECIES) return;
    if (sp >= 650 && sp <= 686 && !g_perso[sp][0]) return;   /* Œuf, objets du jeu : pas une rencontre */
    if (g_pause) return;             /* en pause : rien n'est compté */
    g_session++;
    g_der_renc = GetTickCount();
    g_total++;
    g_esp[sp]++;
    g_dep[sp]++;
    g_derniere = sp;
    if (g_nrec == 30) { memmove(g_recents, g_recents + 1, 29 * sizeof(int)); g_nrec--; }
    g_recents[g_nrec++] = sp;
    choisir_chasse();
    hist_ajout(sp, lvl, shiny ? 1 : 0, 0);
    if (g_histwin) hist_remplir();
    if (shiny) {
        int n = (g_chasse && g_chasse != sp) ? g_dep[g_chasse] : g_dep[sp];
        if (g_nospoil) {            /* « no spoil » : on attend que le jeu montre le shiny */
            for (int k = 0; k < 8; k++) if (!g_attente[k].actif) {
                g_attente[k] = (Attente){1, sp, lvl, n, g_chasse, fen};
                break;
            }
            SetTimer(g_hwnd, 6, DELAI_NOSPOIL, NULL);
        } else
            reveler(sp, lvl, n, g_chasse, fen);
    }
    sauver();
}

/* +1 / −1 à la main sur la chasse en cours (jamais sous 0) : quoi = 0 rencontres (et total, historique), 1 chaîne */
static void ajuster(int quoi, int delta) {
    int sp = g_chasse;
    if (sp < 1 || sp > MAX_SPECIES) return;
    if (quoi == 1) {
        if (delta < 0 && g_dep[sp] <= 0) return;
        g_dep[sp] += delta;
    } else {
        if (delta < 0 && g_esp[sp] <= 0) return;
        g_esp[sp] += delta;
        g_total += delta; if (g_total < 0) g_total = 0;
        if (delta > 0) hist_ajout(sp, 0, 0, 1);
        else for (int i = g_nhist - 1; i >= 0; i--) if (g_hist[i].sp == sp && !g_hist[i].sh) {
            memmove(g_hist + i, g_hist + i + 1, (g_nhist - i - 1) * sizeof(Hist)); g_nhist--; break;
        }
        if (g_histwin) hist_remplir();
    }
    sauver();
    if (g_hwnd) InvalidateRect(g_hwnd, NULL, FALSE);
}

/* ------------------------------------------------------------------ journal de diagnostic */
static wchar_t g_journal[MAX_PATH];
static int g_lignes;
static CRITICAL_SECTION g_verrou_cs;
static __thread int g_num_sess;      /* n° de la fenêtre d'émulateur surveillée par ce fil */
static void journal(const char *fmt, ...) {
    if (g_lignes > 20000) return;
    EnterCriticalSection(&g_verrou_cs);
    FILE *f = _wfopen(g_journal, L"a");
    if (!f) { LeaveCriticalSection(&g_verrou_cs); return; }
    if (g_num_sess) fprintf(f, "[jeu %d] ", g_num_sess);
    SYSTEMTIME st; GetLocalTime(&st);
    fprintf(f, "%02d:%02d:%02d  ", st.wHour, st.wMinute, st.wSecond);
    va_list ap; va_start(ap, fmt); vfprintf(f, fmt, ap); va_end(ap);
    fputc('\n', f);
    fclose(f);
    g_lignes++;
    LeaveCriticalSection(&g_verrou_cs);
}

/* ------------------------------------------------------------------ surveillance (fil séparé) */
static void etat(const wchar_t *txt, COLORREF col) {
    static wchar_t buf[200];
    wcsncpy(buf, txt, 199);
    PostMessage(g_hwnd, WM_ETAT, (WPARAM)col, (LPARAM)buf);
}

static const wchar_t *EMUS[] = {L"melonds", L"desmume", L"emuhawk", L"bizhawk", L"nocashgba", L"no$gba", L"souldew"};
#define NB_EMUS ((int)(sizeof(EMUS) / sizeof(EMUS[0])))

static DWORD trouver_emulateur(wchar_t *exe) {
    HANDLE snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
    PROCESSENTRY32W e;
    e.dwSize = sizeof(e);
    DWORD pid = 0;
    if (Process32FirstW(snap, &e)) do {
        wchar_t low[MAX_PATH];
        wcsncpy(low, e.szExeFile, MAX_PATH - 1);
        low[MAX_PATH - 1] = 0;
        _wcslwr(low);
        for (int i = 0; i < NB_EMUS && !pid; i++)
            if (wcsstr(low, EMUS[i])) { pid = e.th32ProcessID; wcscpy(exe, e.szExeFile); }
    } while (!pid && Process32NextW(snap, &e));
    CloseHandle(snap);
    return pid;
}

static int lister_emulateurs(DWORD *pids, wchar_t (*noms)[MAX_PATH], int max) {
    HANDLE snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
    PROCESSENTRY32W e;
    e.dwSize = sizeof(e);
    int n = 0;
    if (Process32FirstW(snap, &e)) do {
        wchar_t low[MAX_PATH];
        wcsncpy(low, e.szExeFile, MAX_PATH - 1);
        low[MAX_PATH - 1] = 0;
        _wcslwr(low);
        for (int i = 0; i < NB_EMUS; i++)
            if (wcsstr(low, EMUS[i])) {
                if (n < max) { pids[n] = e.th32ProcessID; wcscpy(noms[n], e.szExeFile); n++; }
                break;
            }
    } while (Process32NextW(snap, &e));
    CloseHandle(snap);
    return n;
}

typedef struct { Mon *v; size_t n, cap; } MonList;
static void add_mon(void *ctx, const Mon *m) {
    MonList *L = ctx;
    if (L->n == L->cap) {
        L->cap = L->cap ? L->cap * 2 : 256;
        L->v = realloc(L->v, L->cap * sizeof(Mon));
    }
    L->v[L->n++] = *m;
}

#define CHUNK (16u * 1024u * 1024u)
static __thread uint8_t *g_buf;

static void scan_zone(HANDLE h, uint64_t addr, uint64_t size, MonList *L) {
    for (uint64_t pos = 0; pos < size; pos += CHUNK) {
        SIZE_T want = (SIZE_T)((size - pos) < (uint64_t)CHUNK + PK_SIZE ? (size - pos) : (uint64_t)CHUNK + PK_SIZE);
        SIZE_T got = 0;
        if (!ReadProcessMemory(h, (LPCVOID)(uintptr_t)(addr + pos), g_buf, want, &got) || got < PK_SIZE) continue;
        size_t before = L->n;
        pk_scan(g_buf, got, addr + pos, add_mon, L);
        /* évite les doublons dans la zone de chevauchement */
        if (pos + CHUNK < size) {
            size_t k = before;
            for (size_t i = before; i < L->n; i++)
                if (L->v[i].addr < addr + pos + CHUNK) L->v[k++] = L->v[i];
            L->n = k;
        }
    }
}



typedef struct { uint64_t a, s; } Zone;

static int zone_connue(Zone *zones, int nz, uint64_t a) {
    for (int i = 0; i < nz; i++) if (a >= zones[i].a && a < zones[i].a + zones[i].s) return 1;
    return 0;
}

/* Parcourt toute la mémoire inscriptible de l'émulateur ; ajoute les régions contenant des Pokémon. */
static void balayage_complet(HANDLE h, MonList *L, Zone *zones, int *nz) {
    MEMORY_BASIC_INFORMATION mbi;
    uint64_t addr = 0;
    while (VirtualQueryEx(h, (LPCVOID)(uintptr_t)addr, &mbi, sizeof(mbi)) && addr < 0x7FFFFFFFFFFFull) {
        DWORD pr = mbi.Protect & 0xFF;
        uint64_t base = (uint64_t)(uintptr_t)mbi.BaseAddress, size = mbi.RegionSize;
        if (mbi.State == MEM_COMMIT && !(mbi.Protect & PAGE_GUARD) &&
            (pr == PAGE_READWRITE || pr == PAGE_WRITECOPY || pr == PAGE_EXECUTE_READWRITE ||
             pr == PAGE_EXECUTE_WRITECOPY) && size <= (4ull << 30)) {   /* jusqu a 4 Go : memoire WebAssembly de Souldew */
            size_t before = L->n;
            scan_zone(h, base, size, L);
            if (L->n > before && *nz < 64 && !zone_connue(zones, *nz, L->v[before].addr)) {
                uint64_t za = base, zb = base + size;
                if (size > (64ull << 20)) {   /* très grande région : fenêtre de ±16 Mo */
                    uint64_t lo = L->v[before].addr, hi = lo;
                    for (size_t i = before; i < L->n; i++) {
                        if (L->v[i].addr < lo) lo = L->v[i].addr;
                        if (L->v[i].addr > hi) hi = L->v[i].addr;
                    }
                    za = lo > base + (16u << 20) ? lo - (16u << 20) : base;
                    zb = hi + (16u << 20) < base + size ? hi + (16u << 20) : base + size;
                }
                zones[*nz].a = za; zones[*nz].s = zb - za; (*nz)++;
            }
        }
        addr = base + size;
    }
}


/* Copie brute des zones mémoire du jeu dans un fichier (pour analyse). */
static void vider_memoire(HANDLE h, Zone *zones, int nz, const wchar_t *nom_fichier) {
    wchar_t p[MAX_PATH];
    wcscpy(p, g_journal);
    wchar_t *sl = wcsrchr(p, L'\\');
    wcscpy(sl ? sl + 1 : p, nom_fichier);
    FILE *f = _wfopen(p, L"wb");
    if (!f) return;
    for (int z = 0; z < nz; z++) {
        uint64_t hdr[2] = {zones[z].a, zones[z].s};
        fwrite(hdr, 8, 2, f);
        for (uint64_t pos = 0; pos < zones[z].s; pos += CHUNK) {
            SIZE_T want = (SIZE_T)(zones[z].s - pos < CHUNK ? zones[z].s - pos : CHUNK), got = 0;
            memset(g_buf, 0, want);
            ReadProcessMemory(h, (LPCVOID)(uintptr_t)(zones[z].a + pos), g_buf, want, &got);
            fwrite(g_buf, 1, want, f);
        }
    }
    fclose(f);
    journal("Memoire copiee dans %ls", nom_fichier);
}

/* Shinies déjà possédés : on parcourt la RAM du jeu au format « boîte PC ». */
static char g_possede_signale[MAX_SPECIES + 1];
static __thread uint32_t g_id_joueur;          /* TID/SID du joueur */
static __thread uint16_t g_nom_joueur[8];      /* nom du joueur (dresseur d'origine) */
/* PID des Pokémon sauvages croisés : un sauvage qui s'enfuit n'est pas « possédé »
   (s'il est capturé, il est déjà dans les shinies du compteur). */
#define SAUV_BITS 16
static uint32_t g_sauvages[1u << SAUV_BITS];
static void sauvage_ajout(uint32_t pid) {
    EnterCriticalSection(&g_verrou_cs);
    uint32_t msk = (1u << SAUV_BITS) - 1, i = (pid * 2654435761u) & msk;
    while (g_sauvages[i] && g_sauvages[i] != pid) i = (i + 1) & msk;
    g_sauvages[i] = pid;
    LeaveCriticalSection(&g_verrou_cs);
}
static int sauvage_connu(uint32_t pid) {
    EnterCriticalSection(&g_verrou_cs);
    uint32_t msk = (1u << SAUV_BITS) - 1, i = (pid * 2654435761u) & msk;
    int r = 0;
    while (g_sauvages[i]) { if (g_sauvages[i] == pid) { r = 1; break; } i = (i + 1) & msk; }
    LeaveCriticalSection(&g_verrou_cs);
    return r;
}
static void cb_boite(void *ctx, const Mon *m) {
    (void)ctx;
    int sp = m->species;
    if (sauvage_connu(m->pid)) return;
    /* seulement VOS Pokémon : même ID et même nom de dresseur que vous
       (écarte les équipes des dresseurs adverses chargées en mémoire pendant les combats) */
    if (!g_id_joueur || (((uint32_t)m->tid << 16) | m->sid) != g_id_joueur) return;
    if (!g_nom_joueur[0] || memcmp(m->ot, g_nom_joueur, sizeof(g_nom_joueur)) != 0) return;
    if (m->oeuf || sp < 1 || sp > MAX_SPECIES || g_possede_signale[sp]) return;
    if (!(sp < NB_INTERNE && HACK_NAT[sp])) return;
    if (pk_valeur_shiny(m) >= SEUIL_SHINY) return;
    g_possede_signale[sp] = 1;
    PostMessage(g_hwnd, WM_POSSEDE, (WPARAM)sp, 0);
}
static void scan_possedes(HANDLE h, Zone *zones, int nz) {
    for (int z = 0; z < nz; z++)
        for (uint64_t pos = 0; pos < zones[z].s; pos += CHUNK) {
            SIZE_T want = (SIZE_T)(zones[z].s - pos < (uint64_t)CHUNK + 136 ? zones[z].s - pos : (uint64_t)CHUNK + 136), got = 0;
            if (ReadProcessMemory(h, (LPCVOID)(uintptr_t)(zones[z].a + pos), g_buf, want, &got) && got >= 136)
                pk_scan_boite(g_buf, got, zones[z].a + pos, cb_boite, NULL);
        }
}

/* ensemble de PID déjà vus */
#define SET_BITS 20
static __thread uint32_t *g_set;
static __thread uint32_t *g_carte;     /* Pokémon vus sur la carte (déjà notés dans le journal) */
static int set_add(uint32_t pid) {   /* 1 si nouveau */
    uint32_t m = (1u << SET_BITS) - 1, i = (pid * 2654435761u) & m;
    while (g_set[i]) {
        if (g_set[i] == pid) return 0;
        i = (i + 1) & m;
    }
    g_set[i] = pid;
    return 1;
}
static int set_contient(uint32_t pid) {
    uint32_t msk = (1u << SET_BITS) - 1, i = (pid * 2654435761u) & msk;
    while (g_set[i]) { if (g_set[i] == pid) return 1; i = (i + 1) & msk; }
    return 0;
}
static int carte_ajout(uint32_t pid) {   /* 1 si nouveau */
    uint32_t msk = (1u << 16) - 1, i = (pid * 2654435761u) & msk;
    int n = 0;
    while (g_carte[i]) { if (g_carte[i] == pid) return 0; i = (i + 1) & msk; if (++n > 60000) return 0; }
    g_carte[i] = pid;
    return 1;
}

#define MAX_SESS 16
typedef struct {
    DWORD pid;
    wchar_t exe[MAX_PATH];
    int num;                  /* 1, 2, 3… : n° de la fenêtre */
    volatile LONG etat;       /* 1 recherche, 2 actif, 3 jeu introuvable, 4 accès refusé, 9 terminé */
    volatile LONG utilise;
} Session;
static Session g_sess[MAX_SESS];

static DWORD WINAPI session_run(LPVOID arg) {
    Session *S = arg;
    g_num_sess = S->num;
    g_buf = malloc(CHUNK + PK_SIZE);
    g_set = calloc(1u << SET_BITS, sizeof(uint32_t));
    g_carte = calloc(1u << 16, sizeof(uint32_t));
    MonList L = {0};
    const wchar_t *exe = S->exe;
    DWORD pid = S->pid;
    for (;;) {
        journal("Emulateur trouve : %ls (processus %lu)", exe, pid);
        HANDLE h = OpenProcess(PROCESS_QUERY_INFORMATION | PROCESS_VM_READ | SYNCHRONIZE, FALSE, pid);
        if (!h) { S->etat = 4; Sleep(4000); HANDLE t = OpenProcess(SYNCHRONIZE, FALSE, pid); if (!t) break; CloseHandle(t); continue; }
        S->etat = 1;
        /* 1) premier balayage de toute la mémoire de l'émulateur */
        Zone zones[64];
        int nz = 0;
        L.n = 0;
        balayage_complet(h, &L, zones, &nz);
        journal("Balayage initial : %u Pokemon trouves, %d zone(s)", (unsigned)L.n, nz);
        for (size_t i = 0; i < L.n && i < 60; i++)
            journal("   %012llx  espece %u (%ls)  TID %u SID %u  niv %u  flags %u", (unsigned long long)L.v[i].addr,
                    L.v[i].species, nom(L.v[i].species), L.v[i].tid, L.v[i].sid, L.v[i].level, L.v[i].flags);
        if (L.n == 0) {
            S->etat = 3;
            int vivant = WaitForSingleObject(h, 0) == WAIT_TIMEOUT;
            CloseHandle(h);
            if (!vivant) break;
            wchar_t low[MAX_PATH];
            wcsncpy(low, exe, MAX_PATH - 1); low[MAX_PATH - 1] = 0; _wcslwr(low);
            Sleep(wcsstr(low, L"souldew") ? 15000 : 3000);
            continue;
        }
        /* 2) référence : équipe déjà en mémoire, ID et nom du joueur */
        memset(g_set, 0, (1u << SET_BITS) * sizeof(uint32_t));
        uint32_t joueur = 0; int bn = 0;
        for (size_t i = 0; i < L.n; i++) {
            set_add(L.v[i].pid);
            int copies = 0;
            for (size_t j = 0; j < L.n; j++) if (L.v[j].pid == L.v[i].pid) copies++;
            if (copies < 2) sauvage_ajout(L.v[i].pid);
            uint32_t id = ((uint32_t)L.v[i].tid << 16) | L.v[i].sid;
            int c = 0;
            for (size_t j = 0; j < L.n; j++) c += (((uint32_t)L.v[j].tid << 16) | L.v[j].sid) == id;
            if (c > bn) { bn = c; joueur = id; }
        }
        journal("ID du joueur retenu : TID %u SID %u (%d fois)", joueur >> 16, joueur & 0xFFFF, bn);
        uint16_t ot_joueur[8] = {0};
        for (size_t i = 0; i < L.n; i++)
            if ((((uint32_t)L.v[i].tid << 16) | L.v[i].sid) == joueur) { memcpy(ot_joueur, L.v[i].ot, sizeof(ot_joueur)); break; }
        g_id_joueur = joueur;
        memcpy(g_nom_joueur, ot_joueur, sizeof(g_nom_joueur));
        scan_possedes(h, zones, nz);
        DWORD dern_complet = GetTickCount(), dern = 0;
        S->etat = 2;
        /* 3) surveillance */
        int vide = 0;
        while (WaitForSingleObject(h, 0) == WAIT_TIMEOUT) {
            DWORD t0 = GetTickCount();
            L.n = 0;
            int faire_boites = 0;
            if (GetTickCount() - dern_complet > 10000) {      /* filet de sécurité : toute la mémoire */
                dern_complet = GetTickCount();
                balayage_complet(h, &L, zones, &nz);
                faire_boites = 1;
            } else {
                for (int z = 0; z < nz; z++) scan_zone(h, zones[z].a, zones[z].s, &L);
            }
            if (L.n == 0) { if (++vide > 40) break; } else vide = 0;
            if (GetTickCount() - dern > 30000) { dern = GetTickCount(); journal("Surveillance : %u Pokemon visibles", (unsigned)L.n); }
            /* Combien d'exemplaires de chaque Pokémon en mémoire ?
               Pokémon COMBATTU : au moins 2 (équipe adverse + combat).
               Pokémon visible sur la carte (patch Overworld Encounters) : 1 seul -> pas une rencontre. */
            for (size_t i = 0; i < L.n; i++) {
                Mon *mo = &L.v[i];
                if (set_contient(mo->pid)) continue;            /* déjà compté (ou présent au lancement) */
                /* un Pokémon qui a une date ou un lieu de capture est déjà à quelqu'un (ton équipe qui se charge avec la
                   sauvegarde, un dresseur) : jamais une rencontre sauvage – un sauvage en combat n'en a pas */
                if (mo->met_a || mo->met_m || mo->met_j || mo->met_lieu) {
                    set_add(mo->pid);
                    journal("Ignore (Pokemon deja capture, date %02u/%02u/%02u) : %ls niv %u", mo->met_j, mo->met_m, mo->met_a,
                            nom(mo->species), mo->level);
                    continue;
                }
                /* exemplaires dans une MÊME zone de mémoire (les copies de sauvegarde de
                   l'émulateur, rangées ailleurs, ne comptent pas) */
                int copies = 0;
                for (int z = 0; z < nz; z++) {
                    int c = 0;
                    for (size_t j = 0; j < L.n; j++)
                        if (L.v[j].pid == mo->pid && L.v[j].addr >= zones[z].a && L.v[j].addr < zones[z].a + zones[z].s) c++;
                    if (c > copies) copies = c;
                }
                int meme_id = (((uint32_t)mo->tid << 16) | mo->sid) == joueur;
                int nom_vide = !mo->ot[0] || mo->ot[0] == 0xFFFF;
                int meme_nom = !ot_joueur[0] || nom_vide || memcmp(mo->ot, ot_joueur, sizeof(ot_joueur)) == 0;
                if (meme_id && meme_nom && !mo->oeuf) sauvage_ajout(mo->pid);   /* jamais « possédé » */
                if (copies < 2) {                                /* sur la carte : on attend un éventuel combat */
                    if (carte_ajout(mo->pid))
                        journal("Pokemon sur la carte (pas de combat) : %ls niv %u", nom(mo->species), mo->level);
                    continue;
                }
                set_add(mo->pid);
                journal("Combat : %ls (espece %u) niv %u  TID %u SID %u  shiny %d  -> %s",
                        nom(mo->species), mo->species, mo->level, mo->tid, mo->sid, (pk_valeur_shiny(mo) < SEUIL_SHINY),
                        !meme_id ? "ignore (Pokemon de dresseur : autre ID)" : !meme_nom ? "ignore (Pokemon de dresseur : autre nom)" :
                        mo->oeuf ? "ignore (Oeuf)" : "RENCONTRE SAUVAGE COMPTEE");
                if (meme_id && meme_nom && !mo->oeuf)
                    PostMessage(g_hwnd, WM_RENCONTRE, (WPARAM)(mo->species |
                                ((pk_valeur_shiny(mo) < SEUIL_SHINY) << 16) | (S->num << 20)), mo->level);
            }
            if (faire_boites) scan_possedes(h, zones, nz);
            DWORD dt = GetTickCount() - t0;
            Sleep(dt < 600 ? 700 - dt : 100);
        }
        int vivant = WaitForSingleObject(h, 0) == WAIT_TIMEOUT;
        CloseHandle(h);
        if (!vivant) break;
        S->etat = 1;
        Sleep(1500);
    }
    free(g_buf); free(g_set); free(g_carte); free(L.v);
    journal("Emulateur ferme");
    S->etat = 9;
    return 0;
}

/* Chef d'orchestre : repère chaque fenêtre melonDS / DeSmuME et lui confie un fil de surveillance. */
static DWORD WINAPI surveillance(LPVOID p) {
    (void)p;
    wchar_t dernier[200] = L"";
    for (;;) {
        DWORD pids[MAX_SESS];
        wchar_t noms[MAX_SESS][MAX_PATH];
        int n = lister_emulateurs(pids, noms, MAX_SESS);
        for (int s = 0; s < MAX_SESS; s++)
            if (g_sess[s].utilise && g_sess[s].etat == 9) { g_sess_pid[g_sess[s].num] = 0; g_sess[s].utilise = 0; }
        for (int i = 0; i < n; i++) {
            int connu = 0;
            for (int s = 0; s < MAX_SESS; s++) if (g_sess[s].utilise && g_sess[s].pid == pids[i]) connu = 1;
            if (connu) continue;
            for (int s = 0; s < MAX_SESS; s++) if (!g_sess[s].utilise) {
                int num = 1;           /* plus petit n° libre */
                for (;; num++) { int pris = 0; for (int t = 0; t < MAX_SESS; t++) if (g_sess[t].utilise && g_sess[t].num == num) pris = 1; if (!pris) break; }
                g_sess[s] = (Session){pids[i], {0}, num, 1, 1};
                wcscpy(g_sess[s].exe, noms[i]);
                g_sess_pid[num] = pids[i];
                CloseHandle(CreateThread(NULL, 0, session_run, &g_sess[s], 0, NULL));
                break;
            }
        }
        /* état affiché */
        int act = 0, rech = 0, intr = 0, ref = 0;
        const wchar_t *nomexe = L"";
        for (int s = 0; s < MAX_SESS; s++) if (g_sess[s].utilise) {
            switch (g_sess[s].etat) { case 1: rech++; break; case 2: act++; nomexe = g_sess[s].exe; break; case 3: intr++; break; case 4: ref++; break; }
        }
        g_nb_actifs = act;
        wchar_t msg[200];
        COLORREF col;
        if (act == 1) { swprintf(msg, 200, T(L"Surveillance active — %ls", L"Watching your game — %ls"), nomexe); col = C_GREEN; }
        else if (act) { swprintf(msg, 200, T(L"Surveillance active — %d jeux surveillés", L"Watching — %d games"), act); col = C_GREEN; }
        else if (rech) { wcscpy(msg, T(L"Émulateur trouvé — recherche du jeu…", L"Emulator found — looking for the game…")); col = C_CYAN; }
        else if (intr) { wcscpy(msg, T(L"Chargez votre partie (jeu introuvable)", L"Load your save (game not found)")); col = C_MUTED; }
        if (act == 1) {
            int vrais = 0;   /* les processus annexes de Souldew ne comptent pas comme « en chargement » */
            for (int s = 0; s < MAX_SESS; s++) if (g_sess[s].utilise && g_sess[s].etat == 2) vrais++;
            (void)vrais;
        }
        else if (ref) { wcscpy(msg, T(L"Accès refusé à l'émulateur (lancez le compteur en administrateur)", L"Access to the emulator denied (run the counter as administrator)")); col = C_RED; }
        else { wcscpy(msg, T(L"Lancez melonDS ou DeSmuME…", L"Start melonDS or DeSmuME…")); col = C_MUTED; }
        if (wcscmp(msg, dernier)) { wcscpy(dernier, msg); etat(msg, col); }
        Sleep(1500);
    }
    return 0;
}

/* ================================================================== GDI+ (formes lissées, images PNG) */
typedef struct { UINT32 GdiplusVersion; void *DebugEventCallback; BOOL SuppressBackgroundThread, SuppressExternalCodecs; } GpStartupInput;
typedef void GpGraphics, GpBrush, GpPen, GpPath, GpImage;
typedef struct { INT X, Y; } GpPointI;
__declspec(dllimport) int WINAPI GdiplusStartup(ULONG_PTR *, const GpStartupInput *, void *);
__declspec(dllimport) int WINAPI GdipCreateFromHDC(HDC, GpGraphics **);
__declspec(dllimport) int WINAPI GdipDeleteGraphics(GpGraphics *);
__declspec(dllimport) int WINAPI GdipSetSmoothingMode(GpGraphics *, int);
__declspec(dllimport) int WINAPI GdipSetInterpolationMode(GpGraphics *, int);
__declspec(dllimport) int WINAPI GdipSetPixelOffsetMode(GpGraphics *, int);
__declspec(dllimport) int WINAPI GdipCreateSolidFill(UINT32, GpBrush **);
__declspec(dllimport) int WINAPI GdipCreateLineBrushI(const GpPointI *, const GpPointI *, UINT32, UINT32, int, GpBrush **);
__declspec(dllimport) int WINAPI GdipDeleteBrush(GpBrush *);
__declspec(dllimport) int WINAPI GdipCreatePen1(UINT32, float, int, GpPen **);
__declspec(dllimport) int WINAPI GdipDeletePen(GpPen *);
__declspec(dllimport) int WINAPI GdipCreatePath(int, GpPath **);
__declspec(dllimport) int WINAPI GdipDeletePath(GpPath *);
__declspec(dllimport) int WINAPI GdipAddPathArcI(GpPath *, INT, INT, INT, INT, float, float);
__declspec(dllimport) int WINAPI GdipClosePathFigure(GpPath *);
__declspec(dllimport) int WINAPI GdipFillPath(GpGraphics *, GpBrush *, GpPath *);
__declspec(dllimport) int WINAPI GdipSetClipRectI(GpGraphics *, int, int, int, int, int);
__declspec(dllimport) int WINAPI GdipResetClip(GpGraphics *);
__declspec(dllimport) int WINAPI GdipDrawPath(GpGraphics *, GpPen *, GpPath *);
__declspec(dllimport) int WINAPI GdipFillEllipseI(GpGraphics *, GpBrush *, INT, INT, INT, INT);
__declspec(dllimport) int WINAPI GdipDrawEllipseI(GpGraphics *, GpPen *, INT, INT, INT, INT);
__declspec(dllimport) int WINAPI GdipFillPolygonI(GpGraphics *, GpBrush *, const GpPointI *, INT, int);
__declspec(dllimport) int WINAPI GdipDrawLineI(GpGraphics *, GpPen *, INT, INT, INT, INT);
__declspec(dllimport) int WINAPI GdipLoadImageFromFile(const WCHAR *, GpImage **);
__declspec(dllimport) int WINAPI GdipDisposeImage(GpImage *);
__declspec(dllimport) int WINAPI GdipDrawImageRectI(GpGraphics *, GpImage *, INT, INT, INT, INT);

#define ARGB(a, c) ((UINT32)(a) << 24 | (UINT32)GetRValue(c) << 16 | (UINT32)GetGValue(c) << 8 | (UINT32)GetBValue(c))
#define C_MAGENTA RGB(255, 79, 216)

static void gp_rrect_path(GpPath *p, int x, int y, int w, int h, int r) {
    int d = r * 2;
    GdipAddPathArcI(p, x, y, d, d, 180, 90);
    GdipAddPathArcI(p, x + w - d, y, d, d, 270, 90);
    GdipAddPathArcI(p, x + w - d, y + h - d, d, d, 0, 90);
    GdipAddPathArcI(p, x, y + h - d, d, d, 90, 90);
    GdipClosePathFigure(p);
}
static void gp_rrect(GpGraphics *g, int x, int y, int w, int h, int r, UINT32 fill, UINT32 line, float lw) {
    GpPath *p; GdipCreatePath(0, &p);
    gp_rrect_path(p, x, y, w, h, r);
    if (fill) { GpBrush *b; GdipCreateSolidFill(fill, &b); GdipFillPath(g, b, p); GdipDeleteBrush(b); }
    if (line) { GpPen *pn; GdipCreatePen1(line, lw, 2, &pn); GdipDrawPath(g, pn, p); GdipDeletePen(pn); }
    GdipDeletePath(p);
}
static void gp_rrect_grad(GpGraphics *g, int x, int y, int w, int h, int r, UINT32 c1, UINT32 c2) {
    GpPath *p; GdipCreatePath(0, &p);
    gp_rrect_path(p, x, y, w, h, r);
    GpPointI a = {x, y}, b = {x, y + h};
    GpBrush *br; GdipCreateLineBrushI(&a, &b, c1, c2, 0, &br);
    GdipFillPath(g, br, p);
    GdipDeleteBrush(br); GdipDeletePath(p);
}
static void gp_star(GpGraphics *g, int cx, int cy, int ro, UINT32 col) {
    GpPointI pt[8];
    int ri = ro * 3 / 10;
    for (int i = 0; i < 8; i++) {
        double a = -3.14159265 / 2 + i * 3.14159265 / 4;
        int r = (i % 2) ? ri : ro;
        pt[i].X = cx + (int)(r * cos(a)); pt[i].Y = cy + (int)(r * sin(a));
    }
    GpBrush *b; GdipCreateSolidFill(col, &b); GdipFillPolygonI(g, b, pt, 8, 0); GdipDeleteBrush(b);
}

/* ================================================================== images des Pokémon (PokeAPI) */
static GpImage *g_img[MAX_SPECIES + 1][2];
static char g_img_etat[MAX_SPECIES + 1][2];   /* 0 inconnu, 1 en téléchargement, 2 chargé, 3 introuvable */
static wchar_t g_dossier_sprites[MAX_PATH];
static volatile LONG g_dl_actifs;
typedef HRESULT(WINAPI *URLDL)(void *, LPCWSTR, LPCWSTR, DWORD, void *);

static void chemin_sprite(int sp, int shiny, wchar_t *out) {
    swprintf(out, MAX_PATH, L"%ls\\%d%ls.png", g_dossier_sprites, sp, shiny ? L"_shiny" : L"");
}

static DWORD WINAPI telecharger_sprite(LPVOID arg) {
    int sp = (int)(INT_PTR)arg & 0xFFFF, shiny = (int)(INT_PTR)arg >> 16;
    HMODULE um = LoadLibraryW(L"urlmon.dll");
    URLDL dl = um ? (URLDL)(void *)GetProcAddress(um, "URLDownloadToFileW") : NULL;
    wchar_t url[200], dst[MAX_PATH];
    swprintf(url, 200, L"https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/%ls%d.png",
             shiny ? L"shiny/" : L"", sp);
    chemin_sprite(sp, shiny, dst);
    int ok = dl && dl(NULL, url, dst, 0, NULL) == S_OK;
    g_img_etat[sp][shiny] = ok ? 0 : 3;
    InterlockedDecrement(&g_dl_actifs);
    if (ok) { InvalidateRect(g_hwnd, NULL, FALSE); if (g_gal) InvalidateRect(g_gal, NULL, FALSE); }
    if (g_dex) InvalidateRect(g_dex, NULL, FALSE);
    return 0;
}

static GpImage *sprite(int sp, int shiny) {
    sp = nat(sp);                                         /* images rangées par numéro national */
    if (sp < 1 || sp > NB_NOMS) return NULL;
    if (g_img[sp][shiny]) return g_img[sp][shiny];
    if (g_img_etat[sp][shiny] == 1 || g_img_etat[sp][shiny] == 3) return NULL;
    wchar_t p[MAX_PATH];
    chemin_sprite(sp, shiny, p);
    if (GetFileAttributesW(p) != INVALID_FILE_ATTRIBUTES && GdipLoadImageFromFile(p, &g_img[sp][shiny]) == 0)
        return g_img[sp][shiny];
    g_img[sp][shiny] = NULL;
    if (g_dl_actifs >= 6) return NULL;       /* au plus 6 téléchargements à la fois */
    InterlockedIncrement(&g_dl_actifs);
    g_img_etat[sp][shiny] = 1;
    CreateDirectoryW(g_dossier_sprites, NULL);
    CloseHandle(CreateThread(NULL, 0, telecharger_sprite, (LPVOID)(INT_PTR)(sp | (shiny << 16)), 0, NULL));
    return NULL;
}

/* Pokéball dessinée (Pokémon sans image) */
static void pokeball(GpGraphics *g, int x, int y, int d) {
    GpBrush *b; GpPen *pn;
    GdipCreateSolidFill(ARGB(255, RGB(232, 64, 87)), &b); GdipFillEllipseI(g, b, x, y, d, d); GdipDeleteBrush(b);
    GpPath *p; GdipCreatePath(0, &p); GdipAddPathArcI(p, x, y, d, d, 0, 180); GdipClosePathFigure(p);
    GdipCreateSolidFill(ARGB(255, RGB(240, 240, 250)), &b); GdipFillPath(g, b, p); GdipDeleteBrush(b); GdipDeletePath(p);
    GdipCreatePen1(ARGB(255, RGB(20, 22, 40)), (float)d / 14, 2, &pn);
    GdipDrawEllipseI(g, pn, x, y, d, d);
    GdipDrawLineI(g, pn, x, y + d / 2, x + d, y + d / 2);
    GdipCreateSolidFill(ARGB(255, RGB(240, 240, 250)), &b);
    GdipFillEllipseI(g, b, x + d * 3 / 8, y + d * 3 / 8, d / 4, d / 4); GdipDeleteBrush(b);
    GdipDrawEllipseI(g, pn, x + d * 3 / 8, y + d * 3 / 8, d / 4, d / 4);
    GdipDeletePen(pn);
}

/* ================================================================== interface */
typedef struct { const wchar_t *txt; RECT r; } Btn;
#define NB_BTN 7
static Btn g_btn[NB_BTN] = {{L"Choisir", {0}}, {L"Pokédex", {0}}, {L"Mes shinies", {0}}, {L"Son", {0}}, {L"No spoil", {0}}, {L"Mini", {0}}, {L"Guide", {0}}};
static void ouvrir_choix(void);
static int g_hover = -1;
static int g_anim;    /* compteur d'animation des étoiles */

static HFONT police(int pt, int gras) {
    return CreateFontW(-MulDiv(pt, g_dpi, 72), 0, 0, 0, gras ? FW_HEAVY : FW_NORMAL, 0, 0, 0, DEFAULT_CHARSET,
                       0, 0, CLEARTYPE_QUALITY, 0, L"Segoe UI");
}

#define LARGEUR (g_compact ? 280 : 470)
static int hauteur_client(void) {
    if (g_compact) return S(92);
    return S(g_alerte[0] ? 424 : 374);
}

static void redimensionner(void) {
    RECT r = {0, 0, S(LARGEUR), hauteur_client()};
    AdjustWindowRectEx(&r, GetWindowLong(g_hwnd, GWL_STYLE), FALSE, GetWindowLong(g_hwnd, GWL_EXSTYLE));
    SetWindowPos(g_hwnd, NULL, 0, 0, r.right - r.left, r.bottom - r.top, SWP_NOMOVE | SWP_NOZORDER | SWP_NOACTIVATE);
    InvalidateRect(g_hwnd, NULL, FALSE);
}

static void redimensionner_ext(void) { redimensionner(); }

static void texte(HDC dc, HFONT f, COLORREF c, int x, int y, int w, int h, const wchar_t *s, UINT fl) {
    RECT r = {x, y, x + w, y + h};
    SelectObject(dc, f);
    SetTextColor(dc, c);
    DrawTextW(dc, s, -1, &r, fl | DT_NOPREFIX);
}

static int nb_shiny(int sp);
static HFONT f_carte_lbl, f_carte_val, f_nom;
static RECT g_card_shiny;

static void peindre(HWND hwnd) {
    PAINTSTRUCT ps;
    HDC wdc = BeginPaint(hwnd, &ps);
    RECT rc;
    GetClientRect(hwnd, &rc);
    int W = rc.right, H = rc.bottom;
    HDC dc = CreateCompatibleDC(wdc);
    HBITMAP bmp = CreateCompatibleBitmap(wdc, W, H);
    HGDIOBJ old = SelectObject(dc, bmp);
    int flash = g_flash && (g_flash & 2);
    int sp = g_chasse;
    wchar_t buf[200];

    /* ---------------- formes (GDI+) */
    GpGraphics *g;
    GdipCreateFromHDC(dc, &g);
    GdipSetSmoothingMode(g, 4);
    GdipSetInterpolationMode(g, 5);    /* pixels nets pour les sprites */
    GdipSetPixelOffsetMode(g, 4);
    GpPointI a = {0, 0}, b = {0, H};
    GpBrush *bg;
    GdipCreateLineBrushI(&a, &b, ARGB(255, RGB(24, 30, 72)), ARGB(255, RGB(10, 12, 28)), 0, &bg);
    RECT all = {0, 0, W, H};
    (void)all;
    GpPath *full; GdipCreatePath(0, &full);
    gp_rrect_path(full, -2, -2, W + 4, H + 4, 1);
    GdipFillPath(g, bg, full); GdipDeletePath(full); GdipDeleteBrush(bg);
    gp_rrect(g, S(3), S(3), W - S(6), H - S(6), S(14), 0, ARGB(255, flash ? C_GOLD : RGB(52, 70, 150)), (float)S(2));

    int pad = S(14);
    int img = g_compact ? S(64) : S(96);
    int ix = pad, iy = g_compact ? S(14) : S(14);
    /* halo derrière le Pokémon */
    GpBrush *halo;
    GdipCreateSolidFill(ARGB(flash ? 120 : 70, flash ? C_GOLD : C_CYAN), &halo);
    GdipFillEllipseI(g, halo, ix + S(4), iy + S(4), img - S(8), img - S(8));
    GdipDeleteBrush(halo);
    GpPen *ring; GdipCreatePen1(ARGB(200, flash ? C_GOLD : C_CYAN), (float)S(2), 2, &ring);
    GdipDrawEllipseI(g, ring, ix + S(4), iy + S(4), img - S(8), img - S(8));
    GdipDeletePen(ring);
    int shiny_vu = sp && nb_shiny(sp) > 0;
    GpImage *im = sp ? sprite(sp, g_alerte[0] || shiny_vu ? 1 : 0) : NULL;
    if (im) GdipDrawImageRectI(g, im, ix - S(6), iy - S(10), img + S(12), img + S(12));
    else pokeball(g, ix + img / 4, iy + img / 4, img / 2);

    if (!g_compact) {
        /* bannière shiny */
        int cy = S(124);
        if (g_alerte[0]) {
            gp_rrect_grad(g, pad, S(122), W - 2 * pad, S(42), S(12), ARGB(255, RGB(255, 222, 110)), ARGB(255, RGB(255, 170, 40)));
            for (int i = 0; i < 7; i++) {
                int sx = pad + S(18) + i * (W - 2 * pad - S(36)) / 6;
                int sy = S(122) + (i % 2 ? S(10) : S(31));
                int r = S(4) + (int)(S(3) * (1 + sin((g_anim + i * 3) * 0.6)));
                gp_star(g, sx, sy, r, ARGB(230, RGB(255, 255, 255)));
            }
            cy += S(50);
        }
        /* trois cartes */
        int cw = (W - 2 * pad - 2 * S(10)) / 3, ch = S(108);
        COLORREF cols[3] = {C_CYAN, C_MAGENTA, C_GOLD};
        for (int i = 0; i < 3; i++) {
            int x = pad + i * (cw + S(10));
            gp_rrect(g, x, cy, cw, ch, S(14), ARGB(255, RGB(28, 34, 76)), ARGB(255, RGB(48, 58, 120)), 1.0f);
            gp_rrect(g, x + S(14), cy + S(8), cw - S(28), S(4), S(2), ARGB(255, cols[i]), 0, 0);
            if (i == 2) SetRect(&g_card_shiny, x, cy, x + cw, cy + ch);
            if (i == 0) SetRect(&g_card_renc, x, cy, x + cw, cy + ch);
            if (i < 2) {
                /* −1 / +1 de chaque côté du chiffre */
                int bwp = S(34), bhp = S(24), py = cy + S(76);
                for (int k = 0; k < 2; k++) {
                    int px = x + (cw - 2 * bwp - S(8)) / 2 + k * (bwp + S(8));
                    int id = i * 2 + k;
                    SetRect(&g_pm[id], px, py, px + bwp, py + bhp);
                    if (sp) {
                        int hv = g_pm_hover == id;
                        gp_rrect(g, px, py, bwp, bhp, S(12), ARGB(255, hv ? cols[i] : RGB(24, 30, 66)), ARGB(160, cols[i]), 1.0f);
                    } else SetRectEmpty(&g_pm[id]);
                }
            }
        }
        /* boutons */
        int bx = pad, by = H - S(44);
        g_btn[0].txt = T(L"Choisir", L"Choose"); g_btn[1].txt = L"Pokédex"; g_btn[2].txt = T(L"Mes shinies", L"My shinies");
        g_btn[5].txt = L"Mini"; g_btn[6].txt = L"Guide";
        g_btn[3].txt = g_muet ? T(L"Son coupé", L"Muted") : T(L"Son", L"Sound");
        g_btn[4].txt = g_nospoil ? L"No spoil \u2713" : L"No spoil";
        SelectObject(dc, f_btn);
        for (int i = 0; i < NB_BTN; i++) {
            SIZE sz;
            GetTextExtentPoint32W(dc, g_btn[i].txt, (int)wcslen(g_btn[i].txt), &sz);
            int bw = sz.cx + S(14);
            SetRect(&g_btn[i].r, bx, by, bx + bw, by + S(28));
            int actif = (i == 3 && g_muet) || (i == 4 && g_nospoil);
            gp_rrect(g, bx, by, bw, S(28), S(14), ARGB(255, g_hover == i ? RGB(50, 62, 140) : actif ? RGB(60, 44, 90) : RGB(30, 36, 80)),
                     ARGB(255, g_hover == i ? C_CYAN : actif ? C_MAGENTA : RGB(52, 64, 130)), actif ? 1.6f : 1.0f);
            bx += bw + S(5);
        }
    } else {
        for (int i = 0; i < NB_BTN; i++) SetRectEmpty(&g_btn[i].r);
        SetRectEmpty(&g_card_shiny);
        SetRectEmpty(&g_card_renc);
        for (int i = 0; i < 4; i++) SetRectEmpty(&g_pm[i]);
    }
    GdipDeleteGraphics(g);

    /* ---------------- textes (GDI, ClearType) */
    SetBkMode(dc, TRANSPARENT);
    int tx = ix + img + S(12), tw = W - tx - pad;
    const wchar_t *titre = sp ? nom(sp) : T(L"Aucune chasse", L"No hunt yet");
    wcscpy(buf, titre);
    _wcsupr(buf);
    if (g_compact) {
        texte(dc, f_btn, C_GOLD, tx, S(14), tw, S(20), buf, DT_SINGLELINE | DT_END_ELLIPSIS);
        swprintf(buf, 200, L"%d", sp ? g_dep[sp] : 0);
        texte(dc, f_gros, flash ? C_GOLD : C_MAGENTA, tx, S(30), tw, S(50), buf, DT_SINGLELINE);
        swprintf(buf, 200, L"%ls", g_pause ? L"PAUSE" : L"");
        texte(dc, f_btn, g_pause ? C_GOLD : C_MUTED, tx, S(44), tw, S(24), buf, DT_SINGLELINE | DT_RIGHT);
    } else {
        texte(dc, f_nom, C_GOLD, tx, S(22), tw, S(34), buf, DT_SINGLELINE | DT_END_ELLIPSIS);
        if (sp) swprintf(buf, 200, L"%ls", g_verrou ? T(L"Chasse en cours", L"Current hunt") : T(L"Chasse détectée automatiquement", L"Hunt detected automatically"));
        else wcscpy(buf, T(L"Cliquez sur « Choisir » ou sur le nom", L"Click \"Choose\" or the name"));
        texte(dc, f_info, C_MUTED, tx, S(56), tw, S(18), buf, DT_SINGLELINE | DT_END_ELLIPSIS);
        swprintf(buf, 200, T(L"Total : %d rencontres  ·  %d shiny", L"Total: %d encounters  ·  %d shiny"), g_total, g_nsh);
        texte(dc, f_info, C_TEXT, tx, S(78), tw, S(18), buf, DT_SINGLELINE | DT_END_ELLIPSIS);
        /* statut avec pastille */
        HBRUSH dot = CreateSolidBrush(g_etat_col);
        HGDIOBJ ob = SelectObject(dc, dot);
        HGDIOBJ op2 = SelectObject(dc, GetStockObject(NULL_PEN));
        Ellipse(dc, tx, S(102), tx + S(8), S(110));
        SelectObject(dc, op2); SelectObject(dc, ob); DeleteObject(dot);
        texte(dc, f_etat, g_pause ? C_GOLD : g_etat_col, tx + S(13), S(98), tw - S(13), S(16),
              g_pause ? T(L"EN PAUSE — Ctrl+F11 pour reprendre", L"PAUSED — Ctrl+F11 to resume") : g_etat, DT_SINGLELINE | DT_END_ELLIPSIS);

        int cy = S(124);
        if (g_alerte[0]) {
            texte(dc, f_alerte, RGB(40, 24, 0), pad + S(10), S(122), W - 2 * pad - S(20), S(42), g_alerte,
                  DT_SINGLELINE | DT_CENTER | DT_VCENTER | DT_END_ELLIPSIS);
            cy += S(50);
        }
        int cw = (W - 2 * pad - 2 * S(10)) / 3, ch = S(108);
        const wchar_t *lbl[3] = {T(L"RENCONTRES", L"ENCOUNTERS"), T(L"CHAÎNE", L"CHAIN"), T(L"SHINY TROUVÉS", L"SHINIES FOUND")};
        int val[3] = {sp ? g_esp[sp] : 0, sp ? g_dep[sp] : 0, sp ? nb_shiny(sp) : 0};
        COLORREF cols[3] = {C_CYAN, C_MAGENTA, C_GOLD};
        for (int i = 0; i < 3; i++) {
            int x = pad + i * (cw + S(10));
            texte(dc, f_carte_lbl, C_MUTED, x, cy + S(18), cw, S(16), lbl[i], DT_SINGLELINE | DT_CENTER);
            swprintf(buf, 200, L"%d", val[i]);
            texte(dc, f_carte_val, (flash && i == 2) ? C_TEXT : cols[i], x, cy + S(34), cw, S(44), buf,
                  DT_SINGLELINE | DT_CENTER);
            if (i < 2 && sp) for (int k = 0; k < 2; k++) {
                int id = i * 2 + k;
                RECT rr = g_pm[id];
                SelectObject(dc, f_btn);
                SetTextColor(dc, g_pm_hover == id ? RGB(16, 18, 40) : cols[i]);
                DrawTextW(dc, k == 0 ? L"\u22121" : L"+1", -1, &rr, DT_CENTER | DT_VCENTER | DT_SINGLELINE);
            }
        }
        {
            int by2 = cy + ch + S(30);
            {
                int n = sp ? g_dep[sp] : 0;
                double deja = 100.0 * (1.0 - pow(1.0 - 1.0 / g_taux, n));
                if (n > 0) swprintf(buf, 200, T(L"Chance shiny : 1 sur %d   ·   %.1f %% de l'avoir déjà eu", L"Shiny odds: 1 in %d   ·   %.1f%% chance you should have it"), g_taux, deja);
                else swprintf(buf, 200, T(L"Chance shiny : 1 sur %d", L"Shiny odds: 1 in %d"), g_taux);
                for (wchar_t *q = buf; *q; q++) if (*q == L'.' && q[1] >= L'0' && q[1] <= L'9' && q > buf && q[-1] >= L'0' && q[-1] <= L'9') *q = L',';
            }
            texte(dc, f_btn, C_GOLD, pad, by2 - S(14), W - 2 * pad, S(20), buf, DT_SINGLELINE | DT_CENTER);
            int t = sp ? g_temps[sp] : 0;
            double h = t / 3600.0, vit = h > 0.01 ? g_dep[sp] / h : 0;
            wchar_t est[48];
            if (vit > 0) {
                double r = g_taux / vit;   /* rencontres restantes attendues = taux (sans mémoire) */
                if (r < 1) swprintf(est, 48, L"< 1 h"); else swprintf(est, 48, L"≈ %.0f h", r);
            } else wcscpy(est, L"—");
            int ph = sp ? phases(sp) : 0;
            swprintf(buf, 200, T(L"Temps %dh%02d   ·   %.0f renc./h   ·   shiny estimé %ls   ·   session %d%ls", L"Time %dh%02d   ·   %.0f enc./h   ·   shiny expected %ls   ·   session %d%ls"),
                     t / 3600, (t / 60) % 60, vit, est, g_session, L"");
            texte(dc, f_etat, C_MUTED, pad, by2 + S(16), W - 2 * pad, S(16), buf, DT_SINGLELINE | DT_END_ELLIPSIS);
            if (ph) {
                swprintf(buf, 200, T(L"Phases : %d", L"Phases: %d"), ph);
                texte(dc, f_etat, C_MAGENTA, pad, by2 + S(16), W - 2 * pad, S(16), buf, DT_SINGLELINE | DT_RIGHT);
            }
        }
        SelectObject(dc, f_btn);
        for (int i = 0; i < NB_BTN; i++) {
            SetTextColor(dc, g_hover == i ? C_GOLD : C_TEXT);
            DrawTextW(dc, g_btn[i].txt, -1, &g_btn[i].r, DT_CENTER | DT_VCENTER | DT_SINGLELINE);
        }
    }
    BitBlt(wdc, 0, 0, W, H, dc, 0, 0, SRCCOPY);
    SelectObject(dc, old);
    DeleteObject(bmp);
    DeleteDC(dc);
    EndPaint(hwnd, &ps);
}

/* ================================================================== galerie « Mes shinies » */
static int g_gal_scroll, g_gal_hover = -1;
#define GAL_COLS 3
#define GAL_CW 168
#define GAL_CH 206
#define GAL_GAP 12
#define GAL_TOP 92

static int gal_contenu(void) {
    int rows = (g_nsh + GAL_COLS - 1) / GAL_COLS;
    return S(GAL_TOP) + rows * S(GAL_CH + GAL_GAP) + S(16);
}

static void gal_scrollbar(HWND h) {
    RECT rc; GetClientRect(h, &rc);
    SCROLLINFO si = {sizeof(si), SIF_RANGE | SIF_PAGE | SIF_POS, 0, gal_contenu(), (UINT)rc.bottom, g_gal_scroll, 0};
    SetScrollInfo(h, SB_VERT, &si, TRUE);
}

static int gal_hit(int x, int y) {      /* index dans g_sh, ou -1 */
    y += g_gal_scroll;
    int x0 = S(16);
    for (int k = 0; k < g_nsh; k++) {
        int col = k % GAL_COLS, row = k / GAL_COLS;
        int cx = x0 + col * S(GAL_CW + GAL_GAP), cy = S(GAL_TOP) + row * S(GAL_CH + GAL_GAP);
        if (x >= cx && x < cx + S(GAL_CW) && y >= cy && y < cy + S(GAL_CH)) return g_nsh - 1 - k;
    }
    return -1;
}

static void gal_peindre(HWND h) {
    PAINTSTRUCT ps;
    HDC wdc = BeginPaint(h, &ps);
    RECT rc; GetClientRect(h, &rc);
    int W = rc.right, H = rc.bottom;
    HDC dc = CreateCompatibleDC(wdc);
    HBITMAP bmp = CreateCompatibleBitmap(wdc, W, H);
    HGDIOBJ old = SelectObject(dc, bmp);
    GpGraphics *g;
    GdipCreateFromHDC(dc, &g);
    GdipSetSmoothingMode(g, 4);
    GdipSetInterpolationMode(g, 5);
    GdipSetPixelOffsetMode(g, 4);
    GpPointI a = {0, 0}, b = {0, H};
    GpBrush *bg;
    GdipCreateLineBrushI(&a, &b, ARGB(255, RGB(24, 30, 72)), ARGB(255, RGB(10, 12, 28)), 0, &bg);
    GpPath *full; GdipCreatePath(0, &full);
    gp_rrect_path(full, -2, -2, W + 4, H + 4, 1);
    GdipFillPath(g, bg, full); GdipDeletePath(full); GdipDeleteBrush(bg);

    int x0 = S(16), sc = g_gal_scroll;
    for (int k = 0; k < g_nsh; k++) {
        int i = g_nsh - 1 - k;                      /* le plus récent en premier */
        int col = k % GAL_COLS, row = k / GAL_COLS;
        int cx = x0 + col * S(GAL_CW + GAL_GAP), cy = S(GAL_TOP) + row * S(GAL_CH + GAL_GAP) - sc;
        if (cy > H || cy + S(GAL_CH) < S(GAL_TOP) - S(10)) continue;
        int hv = g_gal_hover == i;
        gp_rrect_grad(g, cx, cy, S(GAL_CW), S(GAL_CH), S(16), ARGB(255, hv ? RGB(46, 44, 96) : RGB(36, 38, 86)),
                      ARGB(255, RGB(24, 26, 60)));
        gp_rrect(g, cx, cy, S(GAL_CW), S(GAL_CH), S(16), 0, ARGB(hv ? 255 : 170, C_GOLD), hv ? (float)S(2) : 1.5f);
        int d = S(104), ix = cx + (S(GAL_CW) - d) / 2, iy = cy + S(12);
        GpBrush *halo; GdipCreateSolidFill(ARGB(60, C_GOLD), &halo);
        GdipFillEllipseI(g, halo, ix, iy, d, d); GdipDeleteBrush(halo);
        GpImage *im = sprite(g_sh[i].sp, 1);
        if (im) GdipDrawImageRectI(g, im, ix - S(8), iy - S(10), d + S(16), d + S(16));
        else pokeball(g, ix + d / 4, iy + d / 4, d / 2);
        gp_star(g, cx + S(GAL_CW) - S(18), cy + S(18), S(7), ARGB(255, C_GOLD));
        gp_star(g, cx + S(GAL_CW) - S(32), cy + S(30), S(4), ARGB(200, RGB(255, 255, 255)));
    }
    /* bandeau du haut (par-dessus les cartes qui défilent) */
    gp_rrect_grad(g, -2, -2, W + 4, S(GAL_TOP) - S(6), 1, ARGB(255, RGB(30, 36, 86)), ARGB(255, RGB(20, 24, 58)));
    GpPen *ln; GdipCreatePen1(ARGB(200, C_GOLD), 1.0f, 2, &ln);
    GdipDrawLineI(g, ln, 0, S(GAL_TOP) - S(8), W, S(GAL_TOP) - S(8)); GdipDeletePen(ln);
    gp_star(g, S(26), S(30), S(10), ARGB(255, C_GOLD));
    GdipDeleteGraphics(g);

    SetBkMode(dc, TRANSPARENT);
    wchar_t buf[200];
    swprintf(buf, 200, T(L"MES SHINIES  ·  %d trouvé%ls", L"MY SHINIES  ·  %d found%ls"), g_nsh, g_nsh > 1 ? L"s" : L"");
    texte(dc, f_nom, C_GOLD, S(44), S(14), W - S(60), S(34), buf, DT_SINGLELINE);
    long long somme = 0; int mini = 0, maxi = 0;
    for (int i = 0; i < g_nsh; i++) {
        somme += g_sh[i].n;
        if (!mini || g_sh[i].n < mini) mini = g_sh[i].n;
        if (g_sh[i].n > maxi) maxi = g_sh[i].n;
    }
    if (g_nsh) swprintf(buf, 200, T(L"Moyenne : %lld rencontres   ·   Plus rapide : %d   ·   Plus long : %d", L"Average: %lld encounters   ·   Fastest: %d   ·   Longest: %d"),
                        somme / g_nsh, mini, maxi);
    else wcscpy(buf, T(L"Aucun shiny pour l'instant — bonne chasse !", L"No shiny yet — good luck!"));
    texte(dc, f_info, C_MUTED, S(44), S(52), W - S(60), S(20), buf, DT_SINGLELINE | DT_END_ELLIPSIS);

    for (int k = 0; k < g_nsh; k++) {
        int i = g_nsh - 1 - k;
        int col = k % GAL_COLS, row = k / GAL_COLS;
        int cx = x0 + col * S(GAL_CW + GAL_GAP), cy = S(GAL_TOP) + row * S(GAL_CH + GAL_GAP) - sc;
        if (cy > H || cy + S(GAL_CH) < S(GAL_TOP)) continue;
        if (cy < S(GAL_TOP) - S(6)) continue;          /* masqué par le bandeau */
        texte(dc, f_btn, C_TEXT, cx + S(6), cy + S(122), S(GAL_CW) - S(12), S(20), nom(g_sh[i].sp),
              DT_SINGLELINE | DT_CENTER | DT_END_ELLIPSIS);
        swprintf(buf, 200, L"%d", g_sh[i].n);
        texte(dc, f_carte_val, C_GOLD, cx, cy + S(140), S(GAL_CW), S(36), buf, DT_SINGLELINE | DT_CENTER);
        if (g_sh[i].chasse && g_sh[i].chasse != g_sh[i].sp) {
            swprintf(buf, 200, T(L"PHASE · chasse %ls", L"PHASE · hunting %ls"), nom(g_sh[i].chasse));
            texte(dc, f_carte_lbl, C_MAGENTA, cx + S(4), cy + S(174), S(GAL_CW) - S(8), S(14), buf,
                  DT_SINGLELINE | DT_CENTER | DT_END_ELLIPSIS);
        } else
            texte(dc, f_carte_lbl, C_MUTED, cx, cy + S(174), S(GAL_CW), S(14), T(L"RENCONTRES", L"ENCOUNTERS"), DT_SINGLELINE | DT_CENTER);
        swprintf(buf, 200, L"%ls  ·  niv. %d", g_sh[i].date, g_sh[i].lvl);
        texte(dc, f_etat, C_MUTED, cx, cy + S(188), S(GAL_CW), S(14), buf, DT_SINGLELINE | DT_CENTER);
    }
    BitBlt(wdc, 0, 0, W, H, dc, 0, 0, SRCCOPY);
    SelectObject(dc, old); DeleteObject(bmp); DeleteDC(dc);
    EndPaint(h, &ps);
}

static void gal_defiler(HWND h, int pos) {
    RECT rc; GetClientRect(h, &rc);
    int maxp = gal_contenu() - rc.bottom;
    if (pos > maxp) pos = maxp;
    if (pos < 0) pos = 0;
    g_gal_scroll = pos;
    gal_scrollbar(h);
    InvalidateRect(h, NULL, FALSE);
}

static LRESULT CALLBACK GalProc(HWND h, UINT msg, WPARAM wp, LPARAM lp) {
    switch (msg) {
    case WM_PAINT: gal_peindre(h); return 0;
    case WM_ERASEBKGND: return 1;
    case WM_SIZE: gal_defiler(h, g_gal_scroll); return 0;
    case WM_MOUSEWHEEL: gal_defiler(h, g_gal_scroll - GET_WHEEL_DELTA_WPARAM(wp) * S(60) / WHEEL_DELTA); return 0;
    case WM_VSCROLL: {
        SCROLLINFO si = {sizeof(si), SIF_ALL};
        GetScrollInfo(h, SB_VERT, &si);
        int p = g_gal_scroll;
        switch (LOWORD(wp)) {
        case SB_LINEUP: p -= S(40); break;
        case SB_LINEDOWN: p += S(40); break;
        case SB_PAGEUP: p -= (int)si.nPage; break;
        case SB_PAGEDOWN: p += (int)si.nPage; break;
        case SB_THUMBTRACK: case SB_THUMBPOSITION: p = si.nTrackPos; break;
        }
        gal_defiler(h, p);
        return 0;
    }
    case WM_MOUSEMOVE: {
        int hv = GET_Y_LPARAM(lp) < S(GAL_TOP) ? -1 : gal_hit(GET_X_LPARAM(lp), GET_Y_LPARAM(lp));
        if (hv != g_gal_hover) { g_gal_hover = hv; InvalidateRect(h, NULL, FALSE); }
        return 0;
    }
    case WM_RBUTTONUP: {
        int i = GET_Y_LPARAM(lp) < S(GAL_TOP) ? -1 : gal_hit(GET_X_LPARAM(lp), GET_Y_LPARAM(lp));
        if (i < 0) return 0;
        HMENU m = CreatePopupMenu();
        AppendMenuW(m, MF_STRING, 1, T(L"Supprimer ce shiny (erreur)", L"Delete this shiny (mistake)"));
        POINT p = {GET_X_LPARAM(lp), GET_Y_LPARAM(lp)};
        ClientToScreen(h, &p);
        if (TrackPopupMenu(m, TPM_RETURNCMD, p.x, p.y, 0, h, NULL) == 1) {
            wchar_t q[160];
            swprintf(q, 160, T(L"Supprimer %ls (%ls) de vos shinies ?", L"Delete %ls (%ls) from your shinies?"), nom(g_sh[i].sp), g_sh[i].date);
            if (MessageBoxW(h, q, T(L"Supprimer", L"Delete"), MB_YESNO | MB_ICONQUESTION) == IDYES) {
                memmove(&g_sh[i], &g_sh[i + 1], (g_nsh - i - 1) * sizeof(Shiny));
                g_nsh--;
                sauver();
                gal_defiler(h, g_gal_scroll);
                InvalidateRect(g_hwnd, NULL, FALSE);
            }
        }
        DestroyMenu(m);
        return 0;
    }
    case WM_DESTROY: g_gal = NULL; return 0;
    }
    return DefWindowProcW(h, msg, wp, lp);
}

static void ouvrir_galerie(void) {
    if (g_gal) { ShowWindow(g_gal, SW_SHOWNORMAL); SetForegroundWindow(g_gal); InvalidateRect(g_gal, NULL, FALSE); return; }
    HINSTANCE hi = GetModuleHandleW(NULL);
    static int reg = 0;
    if (!reg) {
        WNDCLASSEXW wc = {sizeof(wc)};
        wc.lpfnWndProc = GalProc; wc.hInstance = hi;
        wc.hIcon = LoadIconW(hi, MAKEINTRESOURCEW(1));
        wc.hCursor = LoadCursor(NULL, IDC_ARROW);
        wc.lpszClassName = L"CompteurShinyGalerie";
        RegisterClassExW(&wc);
        reg = 1;
    }
    DWORD st = WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX | WS_THICKFRAME | WS_VSCROLL;
    int cw = S(16) * 2 + GAL_COLS * S(GAL_CW) + (GAL_COLS - 1) * S(GAL_GAP) + GetSystemMetrics(SM_CXVSCROLL);
    RECT r = {0, 0, cw, S(GAL_TOP) + 2 * S(GAL_CH + GAL_GAP) + S(16)};
    AdjustWindowRectEx(&r, st, FALSE, WS_EX_TOPMOST);
    RECT pr; GetWindowRect(g_hwnd, &pr);
    g_gal_scroll = 0;
    g_gal = CreateWindowExW(WS_EX_TOPMOST, L"CompteurShinyGalerie", T(L"✨ Mes shinies", L"✨ My shinies"), st,
                            pr.right + S(8), pr.top, r.right - r.left, r.bottom - r.top, g_hwnd, NULL, hi, NULL);
    HMODULE dwm = GetModuleHandleW(L"dwmapi.dll");
    if (dwm) {
        typedef HRESULT(WINAPI * DSWA)(HWND, DWORD, LPCVOID, DWORD);
        DSWA f = (DSWA)(void *)GetProcAddress(dwm, "DwmSetWindowAttribute");
        BOOL on = TRUE;
        if (f) { f(g_gal, 20, &on, sizeof(on)); f(g_gal, 19, &on, sizeof(on)); }
    }
    gal_scrollbar(g_gal);
    ShowWindow(g_gal, SW_SHOW);
}

/* ================================================================== Pokédex (tous les Pokémon, étoile = shiny obtenu) */
static int g_dex_scroll, g_dex_hover = -1, g_dex_filtre;   /* 0 tous, 1 shiny obtenus */
static int g_dex_ids[MAX_SPECIES + 1], g_dex_n;
static RECT g_dex_btn[2];
#define DEX_COLS 6
#define DEX_CW 104
#define DEX_CH 118
#define DEX_GAP 8
#define DEX_TOP 96

static void dex_liste(void) {
    g_dex_n = 0;
    for (int n = 1; n <= NB_NOMS; n++) {          /* ordre du Pokédex national */
        int i = g_inv[n];
        if (g_dex_filtre && !nb_shiny(i) && !g_possede[i]) continue;
        g_dex_ids[g_dex_n++] = i;
    }
}
static int dex_contenu(void) { return S(DEX_TOP) + ((g_dex_n + DEX_COLS - 1) / DEX_COLS) * S(DEX_CH + DEX_GAP) + S(12); }
static void dex_defiler(HWND h, int pos) {
    RECT rc; GetClientRect(h, &rc);
    int maxp = dex_contenu() - rc.bottom;
    if (pos > maxp) pos = maxp;
    if (pos < 0) pos = 0;
    g_dex_scroll = pos;
    SCROLLINFO si = {sizeof(si), SIF_RANGE | SIF_PAGE | SIF_POS, 0, dex_contenu(), (UINT)rc.bottom, pos, 0};
    SetScrollInfo(h, SB_VERT, &si, TRUE);
    InvalidateRect(h, NULL, FALSE);
}
static int dex_hit(int x, int y) {
    if (y < S(DEX_TOP)) return -1;
    y += g_dex_scroll;
    int col = (x - S(14)) / S(DEX_CW + DEX_GAP), row = (y - S(DEX_TOP)) / S(DEX_CH + DEX_GAP);
    if (x < S(14) || col >= DEX_COLS || row < 0) return -1;
    int k = row * DEX_COLS + col;
    return k < g_dex_n ? k : -1;
}

static void dex_peindre(HWND h) {
    PAINTSTRUCT ps;
    HDC wdc = BeginPaint(h, &ps);
    RECT rc; GetClientRect(h, &rc);
    int W = rc.right, H = rc.bottom;
    HDC dc = CreateCompatibleDC(wdc);
    HBITMAP bmp = CreateCompatibleBitmap(wdc, W, H);
    HGDIOBJ old = SelectObject(dc, bmp);
    GpGraphics *g;
    GdipCreateFromHDC(dc, &g);
    GdipSetSmoothingMode(g, 4); GdipSetInterpolationMode(g, 5); GdipSetPixelOffsetMode(g, 4);
    GpPointI a = {0, 0}, b = {0, H};
    GpBrush *bg;
    GdipCreateLineBrushI(&a, &b, ARGB(255, RGB(24, 30, 72)), ARGB(255, RGB(10, 12, 28)), 0, &bg);
    GpPath *full; GdipCreatePath(0, &full); gp_rrect_path(full, -2, -2, W + 4, H + 4, 1);
    GdipFillPath(g, bg, full); GdipDeletePath(full); GdipDeleteBrush(bg);
    int first = (g_dex_scroll / S(DEX_CH + DEX_GAP)) * DEX_COLS;
    for (int k = first; k < g_dex_n; k++) {
        int sp = g_dex_ids[k], col = k % DEX_COLS, row = k / DEX_COLS;
        int cx = S(14) + col * S(DEX_CW + DEX_GAP), cy = S(DEX_TOP) + row * S(DEX_CH + DEX_GAP) - g_dex_scroll;
        if (cy > H) break;
        int sh = nb_shiny(sp) > 0 || g_possede[sp], hv = g_dex_hover == k, ch = sp == g_chasse;
        gp_rrect(g, cx, cy, S(DEX_CW), S(DEX_CH), S(12), ARGB(255, hv ? RGB(44, 52, 110) : sh ? RGB(44, 40, 84) : RGB(28, 34, 76)),
                 sh ? ARGB(255, C_GOLD) : ch ? ARGB(255, C_CYAN) : ARGB(255, RGB(48, 58, 120)), sh || ch ? 1.6f : 1.0f);
        int d = S(80), ix = cx + (S(DEX_CW) - d) / 2, iy = cy + S(4);
        GpImage *im = sprite(sp, sh);
        if (im) GdipDrawImageRectI(g, im, ix - S(4), iy - S(4), d + S(8), d + S(8));
        else pokeball(g, ix + d / 4, iy + d / 4, d / 2);
        if (sh) gp_star(g, cx + S(DEX_CW) - S(13), cy + S(13), S(8), ARGB(255, C_GOLD));
    }
    /* bandeau + filtres */
    gp_rrect_grad(g, -2, -2, W + 4, S(DEX_TOP) - S(6), 1, ARGB(255, RGB(30, 36, 86)), ARGB(255, RGB(20, 24, 58)));
    GpPen *ln; GdipCreatePen1(ARGB(200, C_CYAN), 1.0f, 2, &ln);
    GdipDrawLineI(g, ln, 0, S(DEX_TOP) - S(8), W, S(DEX_TOP) - S(8)); GdipDeletePen(ln);
    pokeball(g, S(16), S(14), S(30));
    const wchar_t *lb[2] = {T(L"Tous", L"All"), T(L"★ Shiny obtenus", L"★ Caught shiny")};
    int bx = W - S(16);
    for (int i = 1; i >= 0; i--) {
        SIZE sz; SelectObject(dc, f_btn);
        GetTextExtentPoint32W(dc, lb[i], (int)wcslen(lb[i]), &sz);
        int bw = sz.cx + S(20);
        bx -= bw;
        SetRect(&g_dex_btn[i], bx, S(52), bx + bw, S(80));
        gp_rrect(g, bx, S(52), bw, S(28), S(14), ARGB(255, g_dex_filtre == i ? RGB(60, 70, 150) : RGB(30, 36, 80)),
                 ARGB(255, g_dex_filtre == i ? C_GOLD : RGB(52, 64, 130)), 1.0f);
        bx -= S(6);
    }
    GdipDeleteGraphics(g);

    SetBkMode(dc, TRANSPARENT);
    wchar_t buf[200];
    int nsh = 0;
    for (int n = 1; n <= NB_NOMS; n++) nsh += nb_shiny(g_inv[n]) > 0 || g_possede[g_inv[n]];
    texte(dc, f_nom, C_TEXT, S(54), S(12), W - S(70), S(34), L"POKÉDEX", DT_SINGLELINE);
    swprintf(buf, 200, T(L"★ %d / %d en shiny", L"★ %d / %d shiny"), nsh, NB_NOMS);
    texte(dc, f_btn, C_GOLD, S(16), S(58), S(260), S(20), buf, DT_SINGLELINE);
    for (int i = 0; i < 2; i++) {
        SetTextColor(dc, g_dex_filtre == i ? C_GOLD : C_TEXT);
        SelectObject(dc, f_btn);
        DrawTextW(dc, lb[i], -1, &g_dex_btn[i], DT_CENTER | DT_VCENTER | DT_SINGLELINE);
    }
    for (int k = first; k < g_dex_n; k++) {
        int sp = g_dex_ids[k], col = k % DEX_COLS, row = k / DEX_COLS;
        int cx = S(14) + col * S(DEX_CW + DEX_GAP), cy = S(DEX_TOP) + row * S(DEX_CH + DEX_GAP) - g_dex_scroll;
        if (cy > H) break;
        if (cy < S(DEX_TOP) - S(4)) continue;
        int sh = nb_shiny(sp) > 0 || g_possede[sp];
        swprintf(buf, 200, L"#%04d", nat(sp) ? nat(sp) : sp);
        texte(dc, f_etat, C_MUTED, cx + S(8), cy + S(4), S(60), S(14), buf, DT_SINGLELINE);
        texte(dc, f_etat, sh ? C_GOLD : C_TEXT, cx + S(4), cy + S(88), S(DEX_CW) - S(8), S(16), nom(sp),
              DT_SINGLELINE | DT_CENTER | DT_END_ELLIPSIS);
        if (g_possede[sp] && !g_esp[sp]) {
            texte(dc, f_etat, C_GOLD, cx, cy + S(102), S(DEX_CW), S(14), T(L"dans votre partie", L"in your game"), DT_SINGLELINE | DT_CENTER);
        } else if (g_esp[sp]) {
            swprintf(buf, 200, T(L"%d renc.", L"%d enc."), g_esp[sp]);
            texte(dc, f_etat, C_MUTED, cx, cy + S(102), S(DEX_CW), S(14), buf, DT_SINGLELINE | DT_CENTER);
        }
    }
    BitBlt(wdc, 0, 0, W, H, dc, 0, 0, SRCCOPY);
    SelectObject(dc, old); DeleteObject(bmp); DeleteDC(dc);
    EndPaint(h, &ps);
}

static LRESULT CALLBACK DexProc(HWND h, UINT msg, WPARAM wp, LPARAM lp) {
    switch (msg) {
    case WM_PAINT: dex_peindre(h); return 0;
    case WM_ERASEBKGND: return 1;
    case WM_SIZE: dex_defiler(h, g_dex_scroll); return 0;
    case WM_MOUSEWHEEL: dex_defiler(h, g_dex_scroll - GET_WHEEL_DELTA_WPARAM(wp) * S(DEX_CH + DEX_GAP) / WHEEL_DELTA); return 0;
    case WM_VSCROLL: {
        SCROLLINFO si = {sizeof(si), SIF_ALL};
        GetScrollInfo(h, SB_VERT, &si);
        int p = g_dex_scroll;
        switch (LOWORD(wp)) {
        case SB_LINEUP: p -= S(40); break;
        case SB_LINEDOWN: p += S(40); break;
        case SB_PAGEUP: p -= (int)si.nPage; break;
        case SB_PAGEDOWN: p += (int)si.nPage; break;
        case SB_THUMBTRACK: case SB_THUMBPOSITION: p = si.nTrackPos; break;
        }
        dex_defiler(h, p);
        return 0;
    }
    case WM_MOUSEMOVE: {
        int hv = dex_hit(GET_X_LPARAM(lp), GET_Y_LPARAM(lp));
        if (hv != g_dex_hover) { g_dex_hover = hv; InvalidateRect(h, NULL, FALSE); }
        return 0;
    }
    case WM_LBUTTONDOWN: {
        POINT p = {GET_X_LPARAM(lp), GET_Y_LPARAM(lp)};
        for (int i = 0; i < 2; i++)
            if (PtInRect(&g_dex_btn[i], p)) { g_dex_filtre = i; dex_liste(); dex_defiler(h, 0); return 0; }
        return 0;
    }
    case WM_LBUTTONDBLCLK: {   /* double-clic = chasser ce Pokémon */
        int k = dex_hit(GET_X_LPARAM(lp), GET_Y_LPARAM(lp));
        if (k >= 0) {
            g_chasse = g_dex_ids[k]; g_verrou = 1; sauver();
            InvalidateRect(g_hwnd, NULL, FALSE); InvalidateRect(h, NULL, FALSE);
        }
        return 0;
    }
    case WM_DESTROY: g_dex = NULL; return 0;
    }
    return DefWindowProcW(h, msg, wp, lp);
}

static void ouvrir_dex(void) {
    dex_liste();
    if (g_dex) { ShowWindow(g_dex, SW_SHOWNORMAL); SetForegroundWindow(g_dex); InvalidateRect(g_dex, NULL, FALSE); return; }
    HINSTANCE hi = GetModuleHandleW(NULL);
    static int reg = 0;
    if (!reg) {
        WNDCLASSEXW wc = {sizeof(wc)};
        wc.style = CS_DBLCLKS;
        wc.lpfnWndProc = DexProc; wc.hInstance = hi;
        wc.hIcon = LoadIconW(hi, MAKEINTRESOURCEW(1));
        wc.hCursor = LoadCursor(NULL, IDC_ARROW);
        wc.lpszClassName = L"CompteurShinyDex";
        RegisterClassExW(&wc);
        reg = 1;
    }
    DWORD st = WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX | WS_THICKFRAME | WS_VSCROLL;
    int cw = S(14) * 2 + DEX_COLS * S(DEX_CW) + (DEX_COLS - 1) * S(DEX_GAP) + GetSystemMetrics(SM_CXVSCROLL);
    RECT r = {0, 0, cw, S(DEX_TOP) + 4 * S(DEX_CH + DEX_GAP) + S(12)};
    AdjustWindowRectEx(&r, st, FALSE, 0);
    RECT pr; GetWindowRect(g_hwnd, &pr);
    g_dex_scroll = 0;
    g_dex = CreateWindowExW(0, L"CompteurShinyDex", L"Pokédex", st, pr.right + S(8), pr.top,
                            r.right - r.left, r.bottom - r.top, NULL, NULL, hi, NULL);
    HMODULE dwm = GetModuleHandleW(L"dwmapi.dll");
    if (dwm) {
        typedef HRESULT(WINAPI * DSWA)(HWND, DWORD, LPCVOID, DWORD);
        DSWA f = (DSWA)(void *)GetProcAddress(dwm, "DwmSetWindowAttribute");
        BOOL on = TRUE;
        if (f) { f(g_dex, 20, &on, sizeof(on)); f(g_dex, 19, &on, sizeof(on)); }
    }
    dex_defiler(g_dex, 0);
    ShowWindow(g_dex, SW_SHOW);
}

static void liste_shinies(void) {
    static wchar_t txt[8192];
    txt[0] = 0;
    if (!g_nsh) wcscpy(txt, T(L"Aucun shiny pour l'instant — bonne chasse !", L"No shiny yet — good luck!"));
    for (int i = g_nsh - 1, k = 0; i >= 0 && k < 40; i--, k++) {
        wchar_t l[160];
        swprintf(l, 160, T(L"%ls   %ls   (%d rencontres, niv. %d)\n", L"%ls   %ls   (%d encounters, Lv. %d)\n"), g_sh[i].date, nom(g_sh[i].sp), g_sh[i].n,
                 g_sh[i].lvl);
        wcscat(txt, l);
    }
    wcscat(txt, T(L"\nPour corriger : compteur_shiny.txt, à côté du programme.", L"\nTo fix: compteur_shiny.txt, next to the program."));
    MessageBoxW(g_hwnd, txt, T(L"✨ Mes shinies", L"✨ My shinies"), MB_OK | MB_TOPMOST);
}

/* ================================================================== guide de l'aventure (lu dans la sauvegarde .sav) */
#include "guide.h"
static int g_sv_ok, g_sv_badges = -1, g_sv_zone = -1, g_sv_top;
static wchar_t g_sv_err[160], g_sv_nom[24];
static ULONGLONG g_sv_mtime;
static HWND g_guide;
static RECT g_g_btn;                          /* « Choisir ma sauvegarde » */
static int g_g_hover;
static int g_g_scroll, g_g_max;
static int g_g_tout;          /* « Toute l'histoire » ouverte */
static RECT g_g_tout_btn;   /* le guide défile à la molette quand les étapes dépassent */

static uint16_t sv_crc16(const uint8_t *d, int n) {
    uint16_t c = 0xFFFF;
    for (int i = 0; i < n; i++) {
        c ^= (uint16_t)d[i] << 8;
        for (int k = 0; k < 8; k++) c = (c & 0x8000) ? (uint16_t)((c << 1) ^ 0x1021) : (uint16_t)(c << 1);
    }
    return c;
}

/* Lit badges, lieu et équipe dans le .sav (blocs de PKHeX SAV5B2W2 : équipe 0x18E00, dresseur 0x19400,
   position 0x19500 (+4 : la zone), divers 0x21100 (+4 : les badges)). 1 si la sauvegarde est lisible. */
static int lire_save(void) {
    g_sv_ok = 0;
    if (!g_save_path[0]) { wcscpy(g_sv_err, T(L"Aucune sauvegarde choisie.", L"No save file chosen.")); return 0; }
    WIN32_FILE_ATTRIBUTE_DATA fa;
    if (!GetFileAttributesExW(g_save_path, GetFileExInfoStandard, &fa)) { wcscpy(g_sv_err, T(L"Fichier de sauvegarde introuvable.", L"Save file not found.")); return 0; }
    g_sv_mtime = ((ULONGLONG)fa.ftLastWriteTime.dwHighDateTime << 32) | fa.ftLastWriteTime.dwLowDateTime;
    FILE *f = _wfopen(g_save_path, L"rb");
    if (!f) { wcscpy(g_sv_err, T(L"Impossible d'ouvrir la sauvegarde (le jeu l'écrit peut-être).", L"Can't open the save (the game may be writing it).")); return 0; }
    static uint8_t b[0x26000];
    size_t n = fread(b, 1, sizeof(b), f);
    fclose(f);
    if (n < sizeof(b)) { wcscpy(g_sv_err, T(L"Ce fichier n'est pas une sauvegarde de Black 2 / Boundless.", L"This file is not a Black 2 / Boundless save.")); return 0; }
    uint16_t stored = (uint16_t)(b[0x19336] | b[0x19337] << 8);
    if (sv_crc16(b + 0x18E00, 0x534) != stored) { wcscpy(g_sv_err, T(L"Ce fichier n'est pas une sauvegarde de Black 2 / Boundless.", L"This file is not a Black 2 / Boundless save.")); return 0; }
    uint32_t cnt = (uint32_t)(b[0x18E04] | b[0x18E05] << 8 | b[0x18E06] << 16 | (uint32_t)b[0x18E07] << 24);
    if (cnt == 0 || cnt > 6) { wcscpy(g_sv_err, T(L"La sauvegarde est vide : sauvegarde une fois dans le jeu.", L"The save is empty: save once in the game.")); return 0; }
    for (int i = 0; i < 8; i++) {
        uint16_t c = (uint16_t)(b[0x19404 + 2 * i] | b[0x19405 + 2 * i] << 8);
        g_sv_nom[i] = c == 0xFFFF ? 0 : c;
        if (!c || c == 0xFFFF) break;
    }
    g_sv_nom[8] = 0;
    int bad = 0;
    for (int k = 0; k < 8; k++) bad += (b[0x21104] >> k) & 1;
    g_sv_badges = bad;
    g_sv_zone = b[0x19504] | b[0x19505] << 8;
    g_sv_top = 0;
    for (uint32_t i = 0; i < cnt; i++) {
        Mon m;
        if (pk_parse(b + 0x18E08 + i * 220, &m) && !m.oeuf && m.level > g_sv_top) g_sv_top = m.level;
    }
    g_sv_ok = 1;
    return 1;
}

/* les types et noms du guide en anglais */
static const wchar_t *type_txt(const wchar_t *t) {
    static const wchar_t *fr[] = {L"Acier", L"Combat", L"Eau", L"Glace", L"Insecte", L"Sol", L"Spectre", L"Vol", L"\u00c9lectrik"};
    static const wchar_t *en[] = {L"Steel", L"Fighting", L"Water", L"Ice", L"Bug", L"Ground", L"Ghost", L"Flying", L"Electric"};
    if (!g_en || !t) return t;
    for (int i = 0; i < 9; i++) if (!wcscmp(t, fr[i])) return en[i];
    return t;
}
static const wchar_t *boss_txt(const wchar_t *b) { return g_en && b && !wcscmp(b, L"Ligue de Johto") ? L"Johto League" : b; }
static int sv_lieu_idx(void) { return g_sv_zone < 0 || g_sv_zone >= NB_ZONES ? 0 : ZONE_LIEU[g_sv_zone]; }
static const wchar_t *sv_lieu(void) {
    int l = sv_lieu_idx();
    return l > 0 && l < NB_LIEUX ? LIEUX[l] : L"";
}
static int lieu_vu(const wchar_t *nomlieu) {   /* ce lieu a-t-il été vu dans cette partie du guide ? */
    for (int i = 1; i < NB_LIEUX && i < 512; i++)
        if ((g_gvu[i >> 3] >> (i & 7)) & 1 && LIEUX[i][0] && !_wcsicmp(LIEUX[i], nomlieu)) return 1;
    return 0;
}
static int g_lieu_egal(const wchar_t *lieu, const wchar_t *at) {
    size_t n = wcslen(at);
    return _wcsicmp(lieu, at) == 0 || (_wcsnicmp(lieu, at, n) == 0 && lieu[n] == L' ');
}
/* comme web/lib/shinyguide.mjs advance : nouveau badge → 1re étape ; un lieu plus loin y avance (jamais en arrière) */
static void guide_avancer(void) {
    if (!g_sv_ok || g_sv_badges < 0) return;
    /* Johto : un lieu dont l'index de nom passe 255 ; ensuite tant que le guide y était (8 badges d'Unys) */
    int johto = sv_lieu_idx() >= 256 || (g_gseg == SEG_JOHTO && g_sv_badges >= 8);
    int seg = johto ? SEG_JOHTO : (g_sv_badges < SEG_JOHTO - 1 ? g_sv_badges : SEG_JOHTO - 1);
    if (seg != g_gseg) { g_gseg = seg; g_gstep = 0; memset(g_gvu, 0, sizeof(g_gvu)); }
    const Segment *S_ = &HISTOIRE[seg];
    const wchar_t *lieu = sv_lieu();
    int li = sv_lieu_idx();
    if (li > 0 && li < 512) g_gvu[li >> 3] |= (unsigned char)(1 << (li & 7));
    if (lieu[0])
        for (int i = g_gstep; i < S_->n; i++) {
            int ok = 0;
            for (int k = 0; k < 12 && S_->e[i].at[k]; k++) if (g_lieu_egal(lieu, S_->e[i].at[k])) ok = 1;
            if (ok && S_->e[i].after && !lieu_vu(S_->e[i].after)) ok = 0;
            if (ok) { g_gstep = i; break; }
        }
    if (g_gstep >= S_->n) g_gstep = 0;
}

static void guide_choisir_save(HWND h) {
    wchar_t p[MAX_PATH];
    wcscpy(p, g_save_path);
    OPENFILENAMEW o = {sizeof(o)};
    o.hwndOwner = h;
    o.lpstrFilter = T(L"Sauvegarde du jeu (*.sav, *.dsv)\0*.sav;*.dsv\0Tous les fichiers\0*.*\0", L"Game save (*.sav, *.dsv)\0*.sav;*.dsv\0All files\0*.*\0");
    o.lpstrFile = p; o.nMaxFile = MAX_PATH;
    o.lpstrTitle = T(L"Choisis la sauvegarde de ta partie (.sav)", L"Pick your game's save file (.sav)");
    o.Flags = OFN_NOCHANGEDIR | OFN_FILEMUSTEXIST;
    if (!GetOpenFileNameW(&o)) return;
    wcscpy(g_save_path, p);
    g_gseg = -1;
    if (lire_save()) guide_avancer();
    sauver();
    if (g_guide) InvalidateRect(g_guide, NULL, FALSE);
}

static int texte_h(HDC dc, HFONT f, const wchar_t *s, int w) {   /* hauteur d'un texte sur plusieurs lignes */
    RECT r = {0, 0, w, 0};
    SelectObject(dc, f);
    DrawTextW(dc, s, -1, &r, DT_WORDBREAK | DT_CALCRECT | DT_NOPREFIX);
    return r.bottom;
}

/* Les sous-étapes d'une étape (« n.1 », « n.2 »…) : dessinées si `draw`, renvoie leur hauteur. */
static int subs_peindre(HDC dc, int x, int y, int w, const Etape *e, int n, int fait, int draw) {
    int hh = 0; wchar_t lb[16];
    for (int k = 0; k < e->ns && k < 6; k++) {
        const wchar_t *t = T(e->sub[k], e->sub_en[k]);
        if (!t) continue;
        int th = texte_h(dc, f_etat, t, w - S(34));
        if (draw) {
            if (fait) wcscpy(lb, L"✓"); else swprintf(lb, 16, L"%d.%d", n, k + 1);
            texte(dc, f_etat, fait ? C_GREEN : C_CYAN, x, y + hh, S(32), S(16), lb, DT_SINGLELINE);
            texte(dc, f_etat, fait ? RGB(110, 116, 160) : RGB(200, 205, 232), x + S(34), y + hh, w - S(34), th + S(2), t, DT_WORDBREAK);
        }
        hh += th + S(3);
    }
    return hh;
}
/* La frise des étapes d'un segment (badge) : renvoie le nouveau y. Les sous-étapes sont sous chaque étape, sauf
   sous l'étape en cours (déjà détaillée dans « À faire maintenant ») quand `sauf_cur`. */
static int etapes_peindre(GpGraphics *g, HDC dc, int p, int y, int w, int seg, int sauf_cur) {
    const Segment *S_ = &HISTOIRE[seg];
    int jo = S_->johto; wchar_t buf[300];
    for (int i = 0; i < S_->n; i++) {
        const Etape *e = &S_->e[i];
        int fait = seg < g_gseg || (seg == g_gseg && i < g_gstep), cur = seg == g_gseg && i == g_gstep;
        int d = S(20);
        int txh = texte_h(dc, f_info, T(e->txt, e->en), w - S(34));
        int sh = (cur && sauf_cur) ? 0 : subs_peindre(dc, 0, 0, w - S(30), e, i + 1, fait, 0);
        int lh = txh + S(18) + (sh ? sh + S(4) : 0);
        if (i < S_->n - 1) {
            GpPen *ln; GdipCreatePen1(ARGB(255, RGB(48, 57, 122)), (float)S(2), 2, &ln);
            GdipDrawLineI(g, ln, p + d / 2, y + d, p + d / 2, y + lh + S(4)); GdipDeletePen(ln);
        }
        gp_rrect(g, p, y, d, d, d / 2, ARGB(255, fait ? C_GREEN : cur ? C_CYAN : RGB(28, 34, 80)),
                 ARGB(255, fait ? C_GREEN : cur ? C_CYAN : RGB(74, 83, 144)), 1.5f);
        if (fait) wcscpy(buf, L"✓"); else swprintf(buf, 300, L"%d", i + 1);
        texte(dc, f_carte_lbl, fait || cur ? RGB(10, 20, 30) : C_MUTED, p, y + S(3), d, S(14), buf, DT_SINGLELINE | DT_CENTER);
        COLORREF ct = fait ? RGB(110, 116, 160) : cur ? C_CYAN : RGB(200, 205, 232);
        if (jo) swprintf(buf, 300, L"%ls · %ls%ls", e->ou, boss_txt(e->boss), e->opt ? T(L"  (facultatif)", L"  (optional)") : L"");
        else swprintf(buf, 300, L"%ls%ls", e->at[0], e->opt ? T(L"  (facultatif)", L"  (optional)") : L"");
        texte(dc, f_etat, ct, p + S(30), y + S(1), w - S(34), S(16), buf, DT_SINGLELINE | DT_END_ELLIPSIS);
        texte(dc, f_info, fait ? RGB(110, 116, 160) : cur ? C_TEXT : RGB(200, 205, 232), p + S(30), y + S(17), w - S(34), txh + S(2),
              T(e->txt, e->en), DT_WORDBREAK);
        if (sh) subs_peindre(dc, p + S(30), y + S(17) + txh + S(4), w - S(30), e, i + 1, fait, 1);
        y += lh + S(6);
    }
    return y;
}

static void guide_peindre(HWND h) {
    PAINTSTRUCT ps;
    HDC wdc = BeginPaint(h, &ps);
    RECT rc; GetClientRect(h, &rc);
    int W = rc.right, H = rc.bottom;
    HDC dc = CreateCompatibleDC(wdc);
    HBITMAP bmp = CreateCompatibleBitmap(wdc, W, H);
    HGDIOBJ old = SelectObject(dc, bmp);
    GpGraphics *g;
    GdipCreateFromHDC(dc, &g);
    GdipSetSmoothingMode(g, 4);
    GdipSetPixelOffsetMode(g, 4);
    GpPointI a = {0, 0}, bpt = {0, H};
    GpBrush *bg;
    GdipCreateLineBrushI(&a, &bpt, ARGB(255, RGB(24, 30, 72)), ARGB(255, RGB(10, 12, 28)), 0, &bg);
    GpPath *full; GdipCreatePath(0, &full);
    gp_rrect_path(full, -2, -2, W + 4, H + 4, 1);
    GdipFillPath(g, bg, full); GdipDeletePath(full); GdipDeleteBrush(bg);
    SetBkMode(dc, TRANSPARENT);
    int p = S(16), w = W - 2 * p, y = S(14);
    wchar_t buf[300];

    texte(dc, f_nom, C_TEXT, p, y, w, S(30), g_sv_ok && g_gseg == SEG_JOHTO ? L"Guide · Johto" : L"Guide", DT_SINGLELINE);
    if (g_sv_ok) {
        for (int i = 0; i < 8; i++) {   /* 8 pastilles de badges */
            int d = S(12), x = W - p - (8 - i) * (d + S(5));
            int nbd = g_gseg == SEG_JOHTO ? (g_gstep < 8 ? g_gstep : 8) : g_sv_badges;
            if (i < nbd) gp_rrect(g, x, y + S(9), d, d, d / 2, ARGB(255, C_GOLD), 0, 0);
            else gp_rrect(g, x, y + S(9), d, d, d / 2, 0, ARGB(255, RGB(74, 83, 144)), 1.5f);
        }
    }
    y += S(40);
    /* la zone qui défile : sous le titre, au-dessus du bas (sauvegarde + bouton) */
    int top0 = y, fy0 = H - S(78);
    if (g_g_scroll > g_g_max) g_g_scroll = g_g_max;
    if (g_g_scroll < 0) g_g_scroll = 0;
    int sdc = SaveDC(dc);
    IntersectClipRect(dc, 0, top0, W, fy0 - S(4));
    GdipSetClipRectI(g, 0, top0, W, fy0 - S(4) - top0, 0);
    y -= g_g_scroll;

    if (!g_sv_ok) {
        texte(dc, f_info, C_MUTED, p, y, w, S(80),
              g_save_path[0] ? g_sv_err : T(L"Le guide lit ta progression (badges, lieu, équipe) dans la sauvegarde de ta partie.\n\n"
                                          L"Choisis ton fichier .sav : celui à côté de ta ROM (melonDS, DeSmuME).",
                                          L"The guide reads your progress (badges, place, team) from your game's save file.\n\n"
                                          L"Pick your .sav file: the one next to your game file (melonDS, DeSmuME)."),
              DT_WORDBREAK);
        y += S(96);
    } else {
        const Segment *S_ = &HISTOIRE[g_gseg < 0 ? 0 : g_gseg];
        const Etape *ce = &S_->e[g_gstep];
        int jo = S_->johto;
        int champ = !wcscmp(jo ? ce->type : S_->type, L"Champion");
        int cap = S_->cap, over = jo ? (ce->lv && g_sv_top && g_sv_top < ce->lv - 5) : g_sv_top > cap;
        int defi = jo && !wcscmp(ce->type, L"D\u00e9fi");
        /* objectif */
        int oh = S(70);
        gp_rrect(g, p, y, w, oh, S(12), ARGB(255, RGB(28, 34, 80)), ARGB(255, RGB(48, 57, 122)), 1.0f);
        int cw = S(74);
        gp_rrect(g, p + w - cw - S(10), y + S(10), cw, oh - S(20), S(10), ARGB(255, RGB(16, 20, 58)),
                 ARGB(160, over ? C_RED : C_GREEN), 1.2f);
        if (jo) { if (champ) wcscpy(buf, T(L"LIGUE DE JOHTO", L"JOHTO LEAGUE")); else if (defi) wcscpy(buf, T(L"D\u00c9FI FINAL", L"FINAL CHALLENGE")); else swprintf(buf, 300, T(L"BADGE DE JOHTO %d", L"JOHTO BADGE %d"), g_gstep + 1); }
        else if (champ) wcscpy(buf, T(L"OBJECTIF FINAL", L"FINAL GOAL")); else swprintf(buf, 300, L"BADGE %d", g_sv_badges + 1);
        texte(dc, f_carte_lbl, C_MUTED, p + S(12), y + S(10), w - cw - S(30), S(14), buf, DT_SINGLELINE);
        if (jo) { if (champ) wcscpy(buf, T(L"Conseil 4 \u00b7 Lance", L"Elite Four \u00b7 Lance")); else if (defi) wcscpy(buf, L"Red"); else swprintf(buf, 300, L"%ls · %ls", ce->boss, type_txt(ce->type)); }
        else if (champ) wcscpy(buf, T(L"Ligue Pokémon · Iris", L"Pokémon League · Iris")); else swprintf(buf, 300, L"%ls · %ls", S_->boss, type_txt(S_->type));
        texte(dc, f_titre, C_GOLD, p + S(12), y + S(25), w - cw - S(30), S(22), buf, DT_SINGLELINE | DT_END_ELLIPSIS);
        texte(dc, f_info, RGB(200, 205, 232), p + S(12), y + S(47), w - cw - S(30), S(16), jo ? ce->ou : champ ? L"Victory Road" : S_->ou,
              DT_SINGLELINE | DT_END_ELLIPSIS);
        int cx = p + w - cw - S(10);
        texte(dc, f_carte_lbl, C_MUTED, cx, y + S(14), cw, S(12), jo ? (ce->lv ? T(L"SON AS", L"THEIR ACE") : T(L"TON ÉQUIPE", L"YOUR TEAM")) : T(L"NIV. MAX", L"LEVEL CAP"), DT_SINGLELINE | DT_CENTER);
        swprintf(buf, 300, L"%d", jo ? (ce->lv ? ce->lv : g_sv_top) : cap);
        texte(dc, f_titre, over ? C_RED : C_GREEN, cx, y + S(26), cw, S(20), buf, DT_SINGLELINE | DT_CENTER);
        if (jo && !ce->lv) texte(dc, f_etat, C_MUTED, cx, y + S(44), cw, S(14), T(L"niv. max", L"top level"), DT_SINGLELINE | DT_CENTER);
        else if (g_sv_top) {
            swprintf(buf, 300, L"%lstoi : %d", over ? L"⚠ " : L"", g_sv_top);
            texte(dc, f_etat, over ? C_RED : C_MUTED, cx, y + S(44), cw, S(14), buf, DT_SINGLELINE | DT_CENTER);
        }
        y += oh + S(10);

        /* à faire maintenant */
        const Etape *e = &S_->e[g_gstep];
        int tw = w - S(24);
        int th = texte_h(dc, f_btn, T(e->txt, e->en), tw);
        int ssh = subs_peindre(dc, 0, 0, tw, e, g_gstep + 1, 0, 0);
        int nh = S(74) + th + (ssh ? ssh + S(10) : 0);
        gp_rrect_grad(g, p, y, w, nh, S(12), ARGB(255, RGB(23, 58, 88)), ARGB(255, RGB(18, 42, 68)));
        gp_rrect(g, p, y, w, nh, S(12), 0, ARGB(110, C_CYAN), 1.0f);
        texte(dc, f_carte_lbl, C_MUTED, p + S(12), y + S(10), tw, S(14), T(L"À FAIRE MAINTENANT", L"DO THIS NOW"), DT_SINGLELINE);
        swprintf(buf, 300, L"%d / %d", g_gstep + 1, S_->n);
        texte(dc, f_carte_lbl, C_CYAN, p + S(12), y + S(10), tw, S(14), buf, DT_SINGLELINE | DT_RIGHT);
        swprintf(buf, 300, L"\u25cf %ls", jo ? e->ou : e->at[0]);
        SIZE sz; SelectObject(dc, f_etat); GetTextExtentPoint32W(dc, buf, (int)wcslen(buf), &sz);
        gp_rrect(g, p + S(12), y + S(28), sz.cx + S(18), S(20), S(10), ARGB(40, C_CYAN), 0, 0);
        texte(dc, f_etat, C_CYAN, p + S(21), y + S(30), sz.cx + S(4), S(16), buf, DT_SINGLELINE);
        texte(dc, f_btn, C_TEXT, p + S(12), y + S(54), tw, th + S(4), T(e->txt, e->en), DT_WORDBREAK);
        if (ssh) {
            GpPen *sp; GdipCreatePen1(ARGB(50, C_CYAN), 1.0f, 2, &sp);
            GdipDrawLineI(g, sp, p + S(12), y + S(58) + th, p + S(12) + tw, y + S(58) + th); GdipDeletePen(sp);
            subs_peindre(dc, p + S(12), y + S(64) + th, tw, e, g_gstep + 1, 0, 1);
        }
        int by = y + nh - S(12), bw = w - S(24);
        gp_rrect(g, p + S(12), by, bw, S(4), S(2), ARGB(30, RGB(255, 255, 255)), 0, 0);
        if (g_gstep) gp_rrect(g, p + S(12), by, bw * g_gstep / S_->n, S(4), S(2), ARGB(255, C_CYAN), 0, 0);
        y += nh + S(14);

        /* toutes les étapes, en frise */
        texte(dc, f_carte_lbl, C_MUTED, p, y, w, S(14), jo ? T(L"ÉTAPES DE JOHTO", L"JOHTO STEPS") : T(L"ÉTAPES JUSQU'AU BADGE", L"STEPS TO THE BADGE"), DT_SINGLELINE);
        y += S(20);
        y = etapes_peindre(g, dc, p, y, w, g_gseg < 0 ? 0 : g_gseg, 1);

        /* « Toute l'histoire » : tous les badges d'Unys, la Ligue, puis Johto */
        SetRect(&g_g_tout_btn, p, y + S(2), p + w, y + S(26));
        gp_rrect(g, p, y + S(2), w, S(24), S(12), ARGB(255, RGB(28, 34, 80)), ARGB(255, g_g_tout ? C_CYAN : RGB(52, 64, 130)), 1.0f);
        texte(dc, f_etat, g_g_tout ? C_CYAN : C_TEXT, p, y + S(6), w, S(16),
              g_g_tout ? T(L"▴  Masquer toute l'histoire", L"▴  Hide the whole story") : T(L"▾  Toute l'histoire de BB2", L"▾  The whole BB2 story"),
              DT_SINGLELINE | DT_CENTER);
        y += S(34);
        if (g_g_tout) {
            for (int si = 0; si < NB_SEG; si++) {
                const Segment *T_ = &HISTOIRE[si];
                if (T_->johto) wcscpy(buf, T(L"JOHTO (BOUNDLESS BLACK 2)", L"JOHTO (BOUNDLESS BLACK 2)"));
                else if (si == SEG_JOHTO - 1) swprintf(buf, 300, T(L"LIGUE POKÉMON · IRIS · NIV. MAX %d", L"POKÉMON LEAGUE · IRIS · CAP %d"), T_->cap);
                else swprintf(buf, 300, T(L"BADGE %d · %ls (%ls) · NIV. MAX %d", L"BADGE %d · %ls (%ls) · CAP %d"), si + 1, T_->boss, type_txt(T_->type), T_->cap);
                texte(dc, f_carte_lbl, si < g_gseg ? C_GREEN : si == g_gseg ? C_CYAN : C_GOLD, p, y, w, S(14), buf, DT_SINGLELINE | DT_END_ELLIPSIS);
                y += S(20);
                y = etapes_peindre(g, dc, p, y, w, si, 0);
                y += S(6);
            }
        }
        {
            const wchar_t *pied = jo
                ? T(L"Johto de Boundless Black 2 : ordre, champions et niveaux (mode Normal) de la documentation officielle du hack. "
                    L"Johto n'a pas de niveau max. Le guide avance avec les lieux où tu sauvegardes.",
                    L"Boundless Black 2 Johto: order, leaders and levels (Normal mode) from the hack's official documentation. "
                    L"Johto has no level cap. The guide moves on with the places where you save.")
                : g_sv_badges >= 8
                ? T(L"Après la Ligue, Boundless ouvre Johto. D'après des joueurs : va chez Hilbert/Hilda (N t'attend dehors), appelle Bianca, "
                    L"puis N t'appelle : rejoins-le à la grande roue de Nimbasa City et prends le bateau au port de Castelia City. "
                    L"Le guide passe à Johto dès que tu y sauvegardes.",
                    L"After the League, Boundless opens Johto. According to players: go to Hilbert/Hilda's house (N is waiting outside), call Bianca, "
                    L"then N calls you: meet him at the Nimbasa City Ferris wheel and take the boat at the Castelia City port. "
                    L"The guide switches to Johto as soon as you save there.")
                : NULL;
            if (pied) {
                int ph = texte_h(dc, f_etat, pied, w) + S(6);
                texte(dc, f_etat, C_MUTED, p, y, w, ph, pied, DT_WORDBREAK);
                y += ph;
            }
        }
    }

    g_g_max = y + g_g_scroll + S(6) - (fy0 - S(4));
    if (g_g_max < 0) g_g_max = 0;
    if (g_g_max > 0) {   /* une petite barre de défilement */
        int vh = fy0 - S(4) - top0, bh = vh * vh / (vh + g_g_max);
        if (bh < S(24)) bh = S(24);
        gp_rrect(g, W - S(6), top0 + (vh - bh) * g_g_scroll / g_g_max, S(4), bh, S(2), ARGB(110, C_CYAN), 0, 0);
    }
    GdipResetClip(g);
    RestoreDC(dc, sdc);

    /* bas : la sauvegarde lue + bouton */
    int fy = H - S(78);
    GpPen *sep; GdipCreatePen1(ARGB(120, RGB(74, 83, 144)), 1.0f, 2, &sep);
    GdipDrawLineI(g, sep, p, fy, W - p, fy); GdipDeletePen(sep);
    SetRect(&g_g_btn, p, fy + S(36), p + S(230), fy + S(66));
    gp_rrect(g, g_g_btn.left, g_g_btn.top, S(230), S(30), S(15), ARGB(255, g_g_hover ? RGB(50, 62, 140) : RGB(30, 36, 80)),
             ARGB(255, g_g_hover ? C_CYAN : RGB(52, 64, 130)), 1.0f);
    GdipDeleteGraphics(g);
    if (g_save_path[0]) {
        const wchar_t *fn = wcsrchr(g_save_path, L'\\'); fn = fn ? fn + 1 : g_save_path;
        if (g_sv_ok) {
            FILETIME ft = {(DWORD)g_sv_mtime, (DWORD)(g_sv_mtime >> 32)}, lt; SYSTEMTIME st;
            FileTimeToLocalFileTime(&ft, &lt); FileTimeToSystemTime(&lt, &st);
            swprintf(buf, 300, T(L"%ls%ls%ls · %ls · sauvée le %02d/%02d à %02d:%02d", L"%ls%ls%ls · %ls · saved %02d/%02d at %02d:%02d"), g_sv_nom[0] ? g_sv_nom : L"", g_sv_nom[0] ? L" · " : L"",
                     sv_lieu()[0] ? sv_lieu() : T(L"lieu inconnu", L"unknown place"), fn, st.wDay, st.wMonth, st.wHour, st.wMinute);
        } else swprintf(buf, 300, L"%ls", fn);
        texte(dc, f_etat, C_MUTED, p, fy + S(8), w, S(16), buf, DT_SINGLELINE | DT_END_ELLIPSIS);
        texte(dc, f_etat, C_MUTED, p + S(240), fy + S(36), w - S(240), S(30), T(L"Se met à jour à chaque sauvegarde en jeu.", L"Updates every time you save in game."),
              DT_WORDBREAK);
    }
    texte(dc, f_btn, g_g_hover ? C_GOLD : C_TEXT, g_g_btn.left, g_g_btn.top, S(230), S(30),
          g_save_path[0] ? T(L"Changer de sauvegarde…", L"Change save file…") : T(L"Choisir ma sauvegarde (.sav)…", L"Choose my save file (.sav)…"), DT_SINGLELINE | DT_CENTER | DT_VCENTER);
    BitBlt(wdc, 0, 0, W, H, dc, 0, 0, SRCCOPY);
    SelectObject(dc, old); DeleteObject(bmp); DeleteDC(dc);
    EndPaint(h, &ps);
}

static LRESULT CALLBACK GuideProc(HWND h, UINT msg, WPARAM wp, LPARAM lp) {
    switch (msg) {
    case WM_PAINT: guide_peindre(h); return 0;
    case WM_ERASEBKGND: return 1;
    case WM_SIZE: InvalidateRect(h, NULL, FALSE); return 0;
    case WM_TIMER: {   /* la sauvegarde a changé (sauvegarde en jeu) : on relit */
        WIN32_FILE_ATTRIBUTE_DATA fa;
        if (g_save_path[0] && GetFileAttributesExW(g_save_path, GetFileExInfoStandard, &fa)) {
            ULONGLONG t = ((ULONGLONG)fa.ftLastWriteTime.dwHighDateTime << 32) | fa.ftLastWriteTime.dwLowDateTime;
            if (t != g_sv_mtime || !g_sv_ok) {
                if (lire_save()) guide_avancer();
                else if (t != g_sv_mtime) g_sv_mtime = t;   /* (écriture en cours : on réessaiera) */
                sauver();
                InvalidateRect(h, NULL, FALSE);
            }
        }
        return 0;
    }
    case WM_MOUSEMOVE: {
        POINT pt = {GET_X_LPARAM(lp), GET_Y_LPARAM(lp)};
        int hv = PtInRect(&g_g_btn, pt);
        if (hv != g_g_hover) { g_g_hover = hv; InvalidateRect(h, NULL, FALSE); TRACKMOUSEEVENT t = {sizeof(t), TME_LEAVE, h, 0}; TrackMouseEvent(&t); }
        SetCursor(LoadCursor(NULL, hv ? IDC_HAND : IDC_ARROW));
        return 0;
    }
    case WM_MOUSELEAVE: g_g_hover = 0; InvalidateRect(h, NULL, FALSE); return 0;
    case WM_MOUSEWHEEL: g_g_scroll -= GET_WHEEL_DELTA_WPARAM(wp) * S(60) / WHEEL_DELTA; InvalidateRect(h, NULL, FALSE); return 0;
    case WM_LBUTTONDOWN: {
        POINT pt = {GET_X_LPARAM(lp), GET_Y_LPARAM(lp)};
        if (PtInRect(&g_g_btn, pt)) guide_choisir_save(h);
        else if (g_sv_ok && PtInRect(&g_g_tout_btn, pt)) { g_g_tout = !g_g_tout; InvalidateRect(h, NULL, FALSE); }
        return 0;
    }
    case WM_CLOSE: DestroyWindow(h); return 0;
    case WM_DESTROY: KillTimer(h, 1); g_guide = NULL; return 0;
    }
    return DefWindowProcW(h, msg, wp, lp);
}

static void ouvrir_guide(void) {
    if (g_guide) { ShowWindow(g_guide, SW_SHOWNORMAL); SetForegroundWindow(g_guide); return; }
    HINSTANCE hi = GetModuleHandleW(NULL);
    static int reg = 0;
    if (!reg) {
        WNDCLASSEXW wc = {sizeof(wc)};
        wc.lpfnWndProc = GuideProc; wc.hInstance = hi;
        wc.hIcon = LoadIconW(hi, MAKEINTRESOURCEW(1));
        wc.hCursor = LoadCursor(NULL, IDC_ARROW);
        wc.lpszClassName = L"CompteurShinyGuide";
        RegisterClassExW(&wc);
        reg = 1;
    }
    RECT pr; GetWindowRect(g_hwnd, &pr);
    RECT wa; SystemParametersInfoW(SPI_GETWORKAREA, 0, &wa, 0);
    int hh = S(780); if (hh > wa.bottom - wa.top - S(60)) hh = wa.bottom - wa.top - S(60);
    RECT r = {0, 0, S(420), hh};
    DWORD st = WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX | WS_THICKFRAME;
    AdjustWindowRectEx(&r, st, FALSE, WS_EX_TOPMOST);
    g_guide = CreateWindowExW(WS_EX_TOPMOST, L"CompteurShinyGuide", T(L"Guide de l'aventure", L"Adventure guide"), st,
                              pr.right + S(8), pr.top, r.right - r.left, r.bottom - r.top, g_hwnd, NULL, hi, NULL);
    HMODULE dwm = GetModuleHandleW(L"dwmapi.dll");
    if (dwm) {
        typedef HRESULT(WINAPI * DSWA)(HWND, DWORD, LPCVOID, DWORD);
        DSWA f = (DSWA)(void *)GetProcAddress(dwm, "DwmSetWindowAttribute");
        BOOL on = TRUE;
        if (f) { f(g_guide, 20, &on, sizeof(on)); f(g_guide, 19, &on, sizeof(on)); }
    }
    if (g_save_path[0] && lire_save()) guide_avancer();
    SetTimer(g_guide, 1, 2000, NULL);
    ShowWindow(g_guide, SW_SHOW);
    if (!g_save_path[0]) guide_choisir_save(g_guide);
}

static void bouton(int i) {   /* 0 Choisir, 1 Pokédex, 2 Mes shinies, 3 Son, 4 No spoil, 5 Mini, 6 Guide */
    switch (i) {
    case 0: ouvrir_choix(); return;
    case 1: ouvrir_dex(); return;
    case 2: ouvrir_galerie(); return;
    case 3: g_muet = !g_muet; break;
    case 4: g_nospoil = !g_nospoil; break;
    case 5: g_compact = !g_compact; redimensionner(); break;
    case 6: ouvrir_guide(); return;



    }
    sauver();
    InvalidateRect(g_hwnd, NULL, FALSE);
}


/* ------------------------------------------------------------------ fenêtre « Choisir mon Pokémon » */
#define ID_RECH 101
#define ID_LISTE 102
#define ID_OK 103
#define ID_GEN 104
#define ID_AUTO 105
#define ID_NOM 106
#define ID_NOMOK 107
static HWND g_choix, g_rech, g_liste, g_gen;
static HBRUSH g_br_bg, g_br_panel;
static const int GEN_FIN[] = {0, 151, 251, 386, 493, 649, 721, 809, 905, 1025};

static void sans_accent(wchar_t *s) {
    static const wchar_t *de = L"àâäáãåçéèêëíìîïñóòôöõúùûüýÿœæ", *vers = L"aaaaaaceeeeiiiinooooouuuuyyoa";
    for (; *s; s++) {
        *s = towlower(*s);
        const wchar_t *p = wcschr(de, *s);
        if (p) *s = vers[p - de];
    }
}

static int nb_shiny(int sp) {
    int n = 0;
    for (int i = 0; i < g_nsh; i++) n += g_sh[i].sp == sp;
    return n;
}

static void remplir_liste(void) {
    wchar_t q[64], nm[64], ligne[160];
    GetWindowTextW(g_rech, q, 64);
    sans_accent(q);
    int gen = (int)SendMessageW(g_gen, CB_GETCURSEL, 0, 0);
    int num = _wtoi(q[0] == L'#' ? q + 1 : q);
    SendMessageW(g_liste, WM_SETREDRAW, FALSE, 0);
    SendMessageW(g_liste, LB_RESETCONTENT, 0, 0);
    int sel = -1;
    for (int n = 1; n <= NB_NOMS; n++) {
        int i = g_inv[n];
        if (gen > 0 && (n <= GEN_FIN[gen - 1] || n > GEN_FIN[gen])) continue;
        if (q[0]) {
            wcsncpy(nm, nom(i), 63); nm[63] = 0;
            sans_accent(nm);
            if (!(num > 0 && num == n) && !wcsstr(nm, q)) continue;
        }
        int ns = nb_shiny(i);
        swprintf(ligne, 160, L"#%04d   %ls%ls", n, nom(i), i == g_chasse ? T(L"   ◄ chasse en cours", L"   ◄ current hunt") : L"");
        if (g_esp[i] || ns) {
            wchar_t extra[64];
            swprintf(extra, 64, T(L"   ·  %d renc.%ls", L"   ·  %d enc.%ls"), g_esp[i], ns ? L"  ★" : L"");
            wcscat(ligne, extra);
        }
        int k = (int)SendMessageW(g_liste, LB_ADDSTRING, 0, (LPARAM)ligne);
        SendMessageW(g_liste, LB_SETITEMDATA, k, i);
        if (i == g_chasse) sel = k;
    }
    if (sel >= 0) SendMessageW(g_liste, LB_SETCURSEL, sel, 0);
    SendMessageW(g_liste, WM_SETREDRAW, TRUE, 0);
    InvalidateRect(g_liste, NULL, TRUE);
}

static HWND g_nomwin, g_nomedit;
static int g_nomsp;
static LRESULT CALLBACK NomProc(HWND h, UINT msg, WPARAM wp, LPARAM lp) {
    if (msg == WM_COMMAND && LOWORD(wp) == ID_NOMOK) {
        GetWindowTextW(g_nomedit, g_perso[g_nomsp], 39);
        sauver();
        remplir_liste();
        InvalidateRect(g_hwnd, NULL, FALSE);
        DestroyWindow(h);
        return 0;
    }
    if (msg == WM_CTLCOLOREDIT) { SetTextColor((HDC)wp, C_TEXT); SetBkColor((HDC)wp, C_PANEL); return (LRESULT)g_br_panel; }
    if (msg == WM_CTLCOLORSTATIC) { SetTextColor((HDC)wp, C_GOLD); SetBkColor((HDC)wp, C_BG); return (LRESULT)g_br_bg; }
    if (msg == WM_ERASEBKGND) { RECT r; GetClientRect(h, &r); FillRect((HDC)wp, &r, g_br_bg); return 1; }
    if (msg == WM_DESTROY) g_nomwin = NULL;
    return DefWindowProcW(h, msg, wp, lp);
}

static void nommer(void) {
    int k = (int)SendMessageW(g_liste, LB_GETCURSEL, 0, 0);
    if (k < 0) { MessageBoxW(g_choix, T(L"Sélectionnez d'abord un Pokémon dans la liste.", L"Select a Pokémon in the list first."), T(L"Nommer", L"Rename"), MB_OK); return; }
    g_nomsp = (int)SendMessageW(g_liste, LB_GETITEMDATA, k, 0);
    HINSTANCE hi = GetModuleHandleW(NULL);
    static int reg = 0;
    if (!reg) {
        WNDCLASSEXW wc = {sizeof(wc)};
        wc.lpfnWndProc = NomProc; wc.hInstance = hi; wc.hCursor = LoadCursor(NULL, IDC_ARROW);
        wc.lpszClassName = L"CompteurShinyNom";
        RegisterClassExW(&wc);
        reg = 1;
    }
    if (g_nomwin) DestroyWindow(g_nomwin);
    RECT pr; GetWindowRect(g_choix, &pr);
    g_nomwin = CreateWindowExW(WS_EX_TOPMOST, L"CompteurShinyNom", T(L"Nommer ce Pokémon", L"Rename this Pokémon"), WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU,
                               pr.left + S(20), pr.top + S(120), S(320), S(140), g_choix, NULL, hi, NULL);
    wchar_t t[80];
    swprintf(t, 80, T(L"Nom du Pokémon n°%d :", L"Name of Pokémon no. %d:"), g_nomsp);
    HWND l = CreateWindowExW(0, L"STATIC", t, WS_CHILD | WS_VISIBLE, S(10), S(10), S(290), S(20), g_nomwin, NULL, hi, NULL);
    g_nomedit = CreateWindowExW(0, L"EDIT", g_perso[g_nomsp][0] ? g_perso[g_nomsp] : (g_nomsp <= NB_NOMS ? g_noms[g_nomsp] : L""),
                                WS_CHILD | WS_VISIBLE | WS_BORDER | ES_AUTOHSCROLL, S(10), S(34), S(290), S(26), g_nomwin, NULL, hi, NULL);
    HWND b = CreateWindowExW(0, L"BUTTON", T(L"Enregistrer", L"Save"), WS_CHILD | WS_VISIBLE | BS_DEFPUSHBUTTON,
                             S(10), S(68), S(290), S(28), g_nomwin, (HMENU)ID_NOMOK, hi, NULL);
    SendMessageW(l, WM_SETFONT, (WPARAM)f_btn, TRUE);
    SendMessageW(g_nomedit, WM_SETFONT, (WPARAM)f_info, TRUE);
    SendMessageW(b, WM_SETFONT, (WPARAM)f_info, TRUE);
    ShowWindow(g_nomwin, SW_SHOW);
    SetFocus(g_nomedit);
    SendMessageW(g_nomedit, EM_SETSEL, 0, -1);
}

static void valider_choix(void) {
    int k = (int)SendMessageW(g_liste, LB_GETCURSEL, 0, 0);
    if (k < 0) return;
    g_chasse = (int)SendMessageW(g_liste, LB_GETITEMDATA, k, 0);
    g_verrou = 1;
    sauver();
    InvalidateRect(g_hwnd, NULL, FALSE);
    DestroyWindow(g_choix);
}

static LRESULT CALLBACK ChoixProc(HWND h, UINT msg, WPARAM wp, LPARAM lp) {
    switch (msg) {
    case WM_COMMAND:
        if (LOWORD(wp) == ID_RECH && HIWORD(wp) == EN_CHANGE) remplir_liste();
        else if (LOWORD(wp) == ID_GEN && HIWORD(wp) == CBN_SELCHANGE) remplir_liste();
        else if (LOWORD(wp) == ID_LISTE && HIWORD(wp) == LBN_DBLCLK) valider_choix();
        else if (LOWORD(wp) == ID_OK) valider_choix();
        else if (LOWORD(wp) == ID_NOM) nommer();
        else if (LOWORD(wp) == ID_AUTO) {
            g_verrou = 0; g_chasse = 0; choisir_chasse(); sauver();
            InvalidateRect(g_hwnd, NULL, FALSE);
            DestroyWindow(h);
        }
        return 0;
    case WM_CTLCOLOREDIT: case WM_CTLCOLORLISTBOX:
        SetTextColor((HDC)wp, C_TEXT); SetBkColor((HDC)wp, C_PANEL);
        return (LRESULT)g_br_panel;
    case WM_CTLCOLORSTATIC:
        SetTextColor((HDC)wp, C_GOLD); SetBkColor((HDC)wp, C_BG);
        return (LRESULT)g_br_bg;
    case WM_ERASEBKGND: {
        RECT r; GetClientRect(h, &r); FillRect((HDC)wp, &r, g_br_bg); return 1;
    }
    case WM_DESTROY: g_choix = NULL; return 0;
    }
    return DefWindowProcW(h, msg, wp, lp);
}

static void ouvrir_choix(void) {
    if (g_choix) { SetForegroundWindow(g_choix); return; }
    HINSTANCE hi = GetModuleHandleW(NULL);
    static int reg = 0;
    if (!reg) {
        WNDCLASSEXW wc = {sizeof(wc)};
        wc.lpfnWndProc = ChoixProc;
        wc.hInstance = hi;
        wc.hIcon = LoadIconW(hi, MAKEINTRESOURCEW(1));
        wc.hCursor = LoadCursor(NULL, IDC_ARROW);
        wc.lpszClassName = L"CompteurShinyChoix";
        RegisterClassExW(&wc);
        g_br_bg = CreateSolidBrush(C_BG);
        g_br_panel = CreateSolidBrush(C_PANEL);
        reg = 1;
    }
    RECT pr; GetWindowRect(g_hwnd, &pr);
    int W = S(380), H = S(520);
    g_choix = CreateWindowExW(WS_EX_TOPMOST, L"CompteurShinyChoix", T(L"Choisir mon Pokémon à chasser", L"Choose the Pokémon to hunt"),
                              WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU, pr.right + S(8), pr.top, W, H, g_hwnd, NULL, hi, NULL);
    HMODULE dwm = GetModuleHandleW(L"dwmapi.dll");
    if (dwm) {
        typedef HRESULT(WINAPI * DSWA)(HWND, DWORD, LPCVOID, DWORD);
        DSWA f = (DSWA)(void *)GetProcAddress(dwm, "DwmSetWindowAttribute");
        BOOL on = TRUE;
        if (f) { f(g_choix, 20, &on, sizeof(on)); f(g_choix, 19, &on, sizeof(on)); }
    }
    RECT c; GetClientRect(g_choix, &c);
    int m = S(10), w = c.right - 2 * m;
    HWND t = CreateWindowExW(0, L"STATIC", T(L"Cliquez sur le Pokémon que vous chassez :", L"Click the Pokémon you are hunting:"), WS_CHILD | WS_VISIBLE,
                             m, m, w, S(20), g_choix, NULL, hi, NULL);
    g_rech = CreateWindowExW(0, L"EDIT", L"", WS_CHILD | WS_VISIBLE | WS_BORDER | ES_AUTOHSCROLL,
                             m, m + S(24), w - S(130), S(26), g_choix, (HMENU)ID_RECH, hi, NULL);
    SendMessageW(g_rech, EM_SETCUEBANNER, TRUE, (LPARAM)T(L"Rechercher (nom ou n°)…", L"Search (name or no.)…"));
    g_gen = CreateWindowExW(0, L"COMBOBOX", L"", WS_CHILD | WS_VISIBLE | CBS_DROPDOWNLIST | WS_VSCROLL,
                            m + w - S(124), m + S(24), S(124), S(300), g_choix, (HMENU)ID_GEN, hi, NULL);
    const wchar_t *gens[] = {T(L"Toutes", L"All"), T(L"Gén. 1", L"Gen. 1"), T(L"Gén. 2", L"Gen. 2"), T(L"Gén. 3", L"Gen. 3"), T(L"Gén. 4", L"Gen. 4"), T(L"Gén. 5", L"Gen. 5"), T(L"Gén. 6", L"Gen. 6"),
                             T(L"Gén. 7", L"Gen. 7"), T(L"Gén. 8", L"Gen. 8"), T(L"Gén. 9", L"Gen. 9")};
    for (int i = 0; i < 10; i++) SendMessageW(g_gen, CB_ADDSTRING, 0, (LPARAM)gens[i]);
    SendMessageW(g_gen, CB_SETCURSEL, 0, 0);
    g_liste = CreateWindowExW(0, L"LISTBOX", L"", WS_CHILD | WS_VISIBLE | WS_VSCROLL | LBS_NOTIFY | LBS_NOINTEGRALHEIGHT,
                              m, m + S(58), w, c.bottom - m - S(58) - S(44), g_choix, (HMENU)ID_LISTE, hi, NULL);
    HWND ok = CreateWindowExW(0, L"BUTTON", T(L"Chasser ce Pokémon", L"Hunt this Pokémon"), WS_CHILD | WS_VISIBLE | BS_DEFPUSHBUTTON,
                              m, c.bottom - S(38), w - S(130) - S(86), S(30), g_choix, (HMENU)ID_OK, hi, NULL);
    HWND nm = CreateWindowExW(0, L"BUTTON", T(L"Nommer…", L"Rename…"), WS_CHILD | WS_VISIBLE,
                              m + w - S(130) - S(80), c.bottom - S(38), S(80), S(30), g_choix, (HMENU)ID_NOM, hi, NULL);
    SendMessageW(nm, WM_SETFONT, (WPARAM)f_info, TRUE);
    HWND au = CreateWindowExW(0, L"BUTTON", T(L"Mode automatique", L"Automatic mode"), WS_CHILD | WS_VISIBLE,
                              m + w - S(124), c.bottom - S(38), S(124), S(30), g_choix, (HMENU)ID_AUTO, hi, NULL);
    HWND ctl[] = {t, g_rech, g_gen, g_liste, ok, au};
    for (int i = 0; i < 6; i++) SendMessageW(ctl[i], WM_SETFONT, (WPARAM)(i == 0 ? f_btn : f_info), TRUE);
    SendMessageW(g_liste, LB_SETITEMHEIGHT, 0, S(22));
    remplir_liste();
    ShowWindow(g_choix, SW_SHOW);
    SetFocus(g_rech);
}

/* ================================================================== historique */
static HWND g_histlist;
static void hist_remplir(void) {
    if (!g_histlist) return;
    SendMessageW(g_histlist, WM_SETREDRAW, FALSE, 0);
    SendMessageW(g_histlist, LB_RESETCONTENT, 0, 0);
    for (int i = g_nhist - 1; i >= 0; i--) {
        Hist *x = &g_hist[i];
        time_t t = (time_t)x->at;
        struct tm *lt = localtime(&t);
        wchar_t l[160], niv[24] = L"";
        if (x->main) wcscpy(niv, T(L"ajouté à la main", L"added by hand"));
        else if (x->lvl > 0) swprintf(niv, 24, T(L"niv. %d", L"Lv. %d"), x->lvl);
        int n = nat(x->sp);
        swprintf(l, 160, L"%02d:%02d:%02d    #%04d  %ls%ls    %ls", lt ? lt->tm_hour : 0, lt ? lt->tm_min : 0, lt ? lt->tm_sec : 0,
                 n ? n : x->sp, nom(x->sp), x->sh ? L"   \u2605 SHINY" : L"", niv);
        SendMessageW(g_histlist, LB_ADDSTRING, 0, (LPARAM)l);
    }
    if (!g_nhist) SendMessageW(g_histlist, LB_ADDSTRING, 0, (LPARAM)T(L"Aucune rencontre pour l'instant.", L"No encounter yet."));
    SendMessageW(g_histlist, WM_SETREDRAW, TRUE, 0);
    InvalidateRect(g_histlist, NULL, TRUE);
}
static LRESULT CALLBACK HistProc(HWND h, UINT msg, WPARAM wp, LPARAM lp) {
    switch (msg) {
    case WM_CTLCOLORLISTBOX: SetTextColor((HDC)wp, C_TEXT); SetBkColor((HDC)wp, C_PANEL); return (LRESULT)g_br_panel;
    case WM_CTLCOLORSTATIC: SetTextColor((HDC)wp, C_GOLD); SetBkColor((HDC)wp, C_BG); return (LRESULT)g_br_bg;
    case WM_ERASEBKGND: { RECT r; GetClientRect(h, &r); FillRect((HDC)wp, &r, g_br_bg); return 1; }
    case WM_SIZE: {
        RECT c; GetClientRect(h, &c);
        if (g_histlist) MoveWindow(g_histlist, S(10), S(36), c.right - S(20), c.bottom - S(46), TRUE);
        return 0;
    }
    case WM_CLOSE: DestroyWindow(h); return 0;
    case WM_DESTROY: g_histwin = NULL; g_histlist = NULL; return 0;
    }
    return DefWindowProcW(h, msg, wp, lp);
}
static void ouvrir_historique(void) {
    if (g_histwin) { ShowWindow(g_histwin, SW_SHOWNORMAL); SetForegroundWindow(g_histwin); return; }
    HINSTANCE hi = GetModuleHandleW(NULL);
    static int reg = 0;
    if (!reg) {
        WNDCLASSEXW wc = {sizeof(wc)};
        wc.lpfnWndProc = HistProc; wc.hInstance = hi;
        wc.hIcon = LoadIconW(hi, MAKEINTRESOURCEW(1));
        wc.hCursor = LoadCursor(NULL, IDC_ARROW);
        wc.lpszClassName = L"CompteurShinyHist";
        RegisterClassExW(&wc);
        if (!g_br_bg) g_br_bg = CreateSolidBrush(C_BG);
        if (!g_br_panel) g_br_panel = CreateSolidBrush(C_PANEL);
        reg = 1;
    }
    RECT pr; GetWindowRect(g_hwnd, &pr);
    g_histwin = CreateWindowExW(WS_EX_TOPMOST, L"CompteurShinyHist", T(L"Historique des rencontres", L"Encounter history"),
                                WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_THICKFRAME, pr.right + S(8), pr.top, S(420), S(480),
                                g_hwnd, NULL, hi, NULL);
    HMODULE dwm = GetModuleHandleW(L"dwmapi.dll");
    if (dwm) {
        typedef HRESULT(WINAPI * DSWA)(HWND, DWORD, LPCVOID, DWORD);
        DSWA f = (DSWA)(void *)GetProcAddress(dwm, "DwmSetWindowAttribute");
        BOOL on = TRUE;
        if (f) { f(g_histwin, 20, &on, sizeof(on)); f(g_histwin, 19, &on, sizeof(on)); }
    }
    HWND t = CreateWindowExW(0, L"STATIC", T(L"Les 50 dernières rencontres comptées (les dresseurs ne comptent pas) :", L"The last 50 encounters counted (trainers never count):"),
                             WS_CHILD | WS_VISIBLE | SS_ENDELLIPSIS, S(10), S(10), S(390), S(20), g_histwin, NULL, hi, NULL);
    SendMessageW(t, WM_SETFONT, (WPARAM)f_info, TRUE);
    g_histlist = CreateWindowExW(0, L"LISTBOX", L"", WS_CHILD | WS_VISIBLE | WS_VSCROLL | LBS_NOINTEGRALHEIGHT | LBS_NOSEL,
                                 0, 0, 10, 10, g_histwin, NULL, hi, NULL);
    SendMessageW(g_histlist, WM_SETFONT, (WPARAM)f_info, TRUE);
    SendMessageW(g_histlist, LB_SETITEMHEIGHT, 0, S(22));
    RECT c; GetClientRect(g_histwin, &c);
    SendMessageW(g_histwin, WM_SIZE, 0, MAKELPARAM(c.right, c.bottom));
    hist_remplir();
    ShowWindow(g_histwin, SW_SHOW);
}

/* ================================================================== sauvegarde / restauration des chiffres */
static int choisir_fichier(HWND h, wchar_t *out, int enregistrer) {
    OPENFILENAMEW o = {sizeof(o)};
    o.hwndOwner = h;
    o.lpstrFilter = T(L"Sauvegarde du compteur (*.txt)\0*.txt\0Tous les fichiers\0*.*\0", L"Counter backup (*.txt)\0*.txt\0All files\0*.*\0");
    o.lpstrFile = out; o.nMaxFile = MAX_PATH;
    o.lpstrDefExt = L"txt";
    o.Flags = OFN_NOCHANGEDIR | (enregistrer ? OFN_OVERWRITEPROMPT : OFN_FILEMUSTEXIST);
    return enregistrer ? GetSaveFileNameW(&o) : GetOpenFileNameW(&o);
}
static void sauvegarde_export(HWND h) {
    wchar_t dst[MAX_PATH];
    SYSTEMTIME st; GetLocalTime(&st);
    swprintf(dst, MAX_PATH, L"compteur-shiny-%04d-%02d-%02d.txt", st.wYear, st.wMonth, st.wDay);
    sauver();
    if (!choisir_fichier(h, dst, 1)) return;
    if (CopyFileW(g_fichier, dst, FALSE))
        MessageBoxW(h, T(L"Chiffres sauvegardés. Gardez ce fichier : « Restaurer une sauvegarde » les remet.", L"Numbers backed up. Keep this file: \"Restore a backup\" brings them back."), L"Compteur Shiny", MB_OK | MB_ICONINFORMATION);
    else MessageBoxW(h, T(L"La sauvegarde a échoué (dossier protégé ?).", L"The backup failed (protected folder?)."), L"Compteur Shiny", MB_OK | MB_ICONWARNING);
}
static void sauvegarde_import(HWND h) {
    wchar_t src[MAX_PATH] = L"";
    if (!choisir_fichier(h, src, 0)) return;
    FILE *f = _wfopen(src, L"r");
    wchar_t l[64] = L"";
    int ok = f && fgetws(l, 64, f) && wcsncmp(l, L"total=", 6) == 0;
    if (f) fclose(f);
    if (!ok) { MessageBoxW(h, T(L"Ce fichier n'est pas une sauvegarde du compteur.", L"This file is not a counter backup."), L"Compteur Shiny", MB_OK | MB_ICONWARNING); return; }
    if (MessageBoxW(h, T(L"Remplacer tous les chiffres actuels par ceux de cette sauvegarde ?", L"Replace all current numbers with the ones from this backup?"), L"Compteur Shiny",
                    MB_YESNO | MB_ICONQUESTION) != IDYES) return;
    wchar_t bak[MAX_PATH]; wcscpy(bak, g_fichier); wcscat(bak, L".avant_restauration");
    CopyFileW(g_fichier, bak, FALSE);   /* (au cas où) */
    if (!CopyFileW(src, g_fichier, FALSE)) { MessageBoxW(h, T(L"La restauration a échoué.", L"The restore failed."), L"Compteur Shiny", MB_OK | MB_ICONWARNING); return; }
    memset(g_esp, 0, sizeof(g_esp)); memset(g_dep, 0, sizeof(g_dep)); memset(g_temps, 0, sizeof(g_temps));
    memset(g_possede, 0, sizeof(g_possede));
    g_total = 0; g_nsh = 0; g_nhist = 0; g_chasse = 0; g_verrou = 0;
    charger();
    if (g_histwin) hist_remplir();
    if (g_gal) InvalidateRect(g_gal, NULL, FALSE);
    MessageBoxW(h, T(L"Chiffres restaurés.", L"Numbers restored."), L"Compteur Shiny", MB_OK | MB_ICONINFORMATION);
}

static LRESULT CALLBACK WndProc(HWND h, UINT msg, WPARAM wp, LPARAM lp) {
    switch (msg) {
    case WM_PAINT: peindre(h); return 0;
    case WM_ERASEBKGND: return 1;
    case WM_RENCONTRE:
        rencontre((int)(wp & 0xFFFF), (int)((wp >> 16) & 1), (int)lp, (int)((wp >> 20) & 31));
        redimensionner();
        return 0;
    case WM_POSSEDE:
        if ((int)wp >= 1 && (int)wp <= MAX_SPECIES && !g_possede[wp]) {
            g_possede[wp] = 1;
            sauver();
            if (g_dex) { dex_liste(); InvalidateRect(g_dex, NULL, FALSE); }
        }
        return 0;
    case WM_ETAT:
        wcsncpy(g_etat, (const wchar_t *)lp, 199);
        g_etat_col = (COLORREF)wp;
        g_actif = (g_etat_col == C_GREEN);
        if (g_mode_auto) {   /* apparaît avec le jeu, disparaît quand il se ferme */
            if (g_actif && !IsWindowVisible(h)) { ShowWindow(h, SW_SHOWNOACTIVATE); g_auto_affiche = 1; }
            else if (!g_actif && g_auto_affiche && wcsstr(g_etat, L"Lancez")) { ShowWindow(h, SW_HIDE); g_auto_affiche = 0; }
        }
        InvalidateRect(h, NULL, FALSE);
        return 0;
    case WM_HOTKEY:
        switch ((int)wp) {
        
        
        case 13: g_pause = !g_pause; InvalidateRect(h, NULL, FALSE); break;   /* Ctrl+F11 */
        case 14: bouton(5); break;                     /* Ctrl+F12 : mini */
        }
        return 0;
    case WM_APP + 3:   /* icône près de l'horloge */
        if (LOWORD(lp) == WM_LBUTTONUP || LOWORD(lp) == NIN_BALLOONUSERCLICK) {
            ShowWindow(h, SW_SHOWNORMAL); SetForegroundWindow(h);
        }
        return 0;
    case WM_RBUTTONUP: {
        HMENU m = CreatePopupMenu(), mt = CreatePopupMenu();
        int taux[] = {171, 512, 8192, 2731, 4096, 1365};
        const wchar_t *lt[] = {T(L"1/171  (Boundless + Charme Chroma)", L"1/171  (Boundless + Shiny Charm)"), T(L"1/512  (Boundless sans charme)", L"1/512  (Boundless without charm)"), T(L"1/8192  (jeu original)", L"1/8192  (original game)"),
                               T(L"1/2731  (jeu original + Charme Chroma)", L"1/2731  (original game + Shiny Charm)"), L"1/4096", T(L"1/1365  (1/4096 + Charme Chroma)", L"1/1365  (1/4096 + Shiny Charm)")};
        for (int i = 0; i < 6; i++) AppendMenuW(mt, MF_STRING | (g_taux == taux[i] ? MF_CHECKED : 0), 100 + i, lt[i]);
        AppendMenuW(m, MF_STRING, 12, g_en ? L"Langue : Français" : L"Language: English");
        AppendMenuW(m, MF_SEPARATOR, 0, NULL);
        AppendMenuW(m, MF_POPUP, (UINT_PTR)mt, T(L"Taux shiny de votre jeu", L"Shiny odds of your game"));
        AppendMenuW(m, MF_STRING | (g_pause ? MF_CHECKED : 0), 1, L"Pause\tCtrl+F11");
        AppendMenuW(m, MF_STRING | (g_muet ? MF_CHECKED : 0), 5, T(L"Couper le son", L"Mute"));
        AppendMenuW(m, MF_STRING | (g_nospoil ? MF_CHECKED : 0), 6, T(L"No spoil (shiny révélé après 8 s)", L"No spoil (shiny revealed after 8 s)"));
        
        AppendMenuW(m, MF_SEPARATOR, 0, NULL);
        AppendMenuW(m, MF_STRING, 8, T(L"Historique des rencontres…", L"Encounter history…"));
        AppendMenuW(m, MF_STRING, 9, T(L"Sauvegarder mes chiffres…", L"Back up my numbers…"));
        AppendMenuW(m, MF_STRING, 10, T(L"Restaurer une sauvegarde…", L"Restore a backup…"));
        AppendMenuW(m, MF_SEPARATOR, 0, NULL);
        AppendMenuW(m, MF_STRING, 3, T(L"Raccourcis clavier…", L"Keyboard shortcuts…"));
        AppendMenuW(m, MF_STRING | (demarrage_actif() ? MF_CHECKED : 0), 7,
                    T(L"S'ouvrir tout seul avec mes jeux (Souldew, melonDS…)", L"Open by itself with my games (Souldew, melonDS…)"));
        AppendMenuW(m, MF_STRING, 4, T(L"Ouvrir le dossier du compteur", L"Open the counter folder"));
        AppendMenuW(m, MF_STRING, 11, T(L"À propos…", L"About…"));
        POINT p = {GET_X_LPARAM(lp), GET_Y_LPARAM(lp)};
        ClientToScreen(h, &p);
        int c = TrackPopupMenu(m, TPM_RETURNCMD, p.x, p.y, 0, h, NULL);
        DestroyMenu(m);
        if (c >= 100 && c < 106) g_taux = taux[c - 100];
        else if (c == 1) g_pause = !g_pause;
        else if (c == 5) g_muet = !g_muet;
        else if (c == 6) g_nospoil = !g_nospoil;
        else if (c == 2 && g_chasse && MessageBoxW(h, T(L"Remettre la chaîne et le temps de cette chasse à zéro ?", L"Reset the chain and time of this hunt to zero?"),
                                                     L"Compteur Shiny", MB_YESNO | MB_ICONQUESTION) == IDYES) {
            g_dep[g_chasse] = 0; g_temps[g_chasse] = 0;
        } else if (c == 3)
            MessageBoxW(h, T(L"Le comptage est 100 % automatique. Raccourcis utilisables en jeu :\n\n"
                           L"Ctrl+F11\tPause / reprise\nCtrl+F12\tMode mini\n\n"
                           L"Son : mettez un fichier « shiny.wav » à côté du programme pour remplacer la mélodie.",
                           L"Counting is 100% automatic. Shortcuts you can use in game:\n\n"
                           L"Ctrl+F11\tPause / resume\nCtrl+F12\tMini mode\n\n"
                           L"Sound: put a \"shiny.wav\" file next to the program to replace the tune."),
                        T(L"Raccourcis clavier", L"Keyboard shortcuts"), MB_OK | MB_ICONINFORMATION);
        else if (c == 7) {
            int on = !demarrage_actif();
            demarrage_regler(on);
            MessageBoxW(h, on ? T(L"C'est activé !\n\nLe compteur démarre discrètement avec Windows (icône près de l'horloge) "
                                L"et sa fenêtre apparaît toute seule dès que vous lancez Souldew, melonDS ou DeSmuME. "
                                L"Elle se cache quand vous fermez le jeu.",
                                L"It's on!\n\nThe counter starts quietly with Windows (icon next to the clock) "
                                L"and its window shows up by itself as soon as you start Souldew, melonDS or DeSmuME. "
                                L"It hides when you close the game.")
                              : T(L"Désactivé : le compteur ne démarre plus avec Windows.", L"Off: the counter no longer starts with Windows."),
                        L"Compteur Shiny", MB_OK | MB_ICONINFORMATION);
        } else if (c == 11)
            MessageBoxW(h, T(L"Compteur Shiny v1.4\n\nCréé par tullipine-bit.\n© 2026 tullipine-bit — licence GPL-3.0\n\ngithub.com/tullipine-bit/CompteurShiny", L"Shiny Counter v1.4\n\nMade by tullipine-bit.\n© 2026 tullipine-bit — GPL-3.0 license\n\ngithub.com/tullipine-bit/CompteurShiny"),
                        T(L"À propos", L"About"), MB_OK | MB_ICONINFORMATION);
        else if (c == 12) {
            g_en = !g_en;
            if (g_gal) InvalidateRect(g_gal, NULL, FALSE);
            if (g_dex) InvalidateRect(g_dex, NULL, FALSE);
            if (g_guide) { SetWindowTextW(g_guide, T(L"Guide de l'aventure", L"Adventure guide")); InvalidateRect(g_guide, NULL, FALSE); }
            if (g_histwin) { SetWindowTextW(g_histwin, T(L"Historique des rencontres", L"Encounter history")); hist_remplir(); }
            if (g_choix) { DestroyWindow(g_choix); }
        }
        else if (c == 8) ouvrir_historique();
        else if (c == 9) sauvegarde_export(h);
        else if (c == 10) { sauvegarde_import(h); InvalidateRect(h, NULL, FALSE); return 0; }
        else if (c == 4) {
            wchar_t d[MAX_PATH]; wcscpy(d, g_fichier); *wcsrchr(d, L'\\') = 0;
            ShellExecuteW(NULL, L"open", d, NULL, NULL, SW_SHOWNORMAL);
        }
        sauver();
        InvalidateRect(h, NULL, FALSE);
        return 0;
    }
    case WM_TIMER:
        if (wp == 6) {   /* « no spoil » : révéler les shinies en attente */
            KillTimer(h, 6);
            for (int k = 0; k < 8; k++) if (g_attente[k].actif) {
                g_attente[k].actif = 0;
                reveler(g_attente[k].sp, g_attente[k].lvl, g_attente[k].n, g_attente[k].chasse, g_attente[k].fen);
            }
            return 0;
        }
        if (wp == 5) {   /* chrono : compte le temps de jeu actif (rencontre dans les 10 dernières minutes) */
            static int n;
            if (g_actif && !g_pause && g_chasse && g_der_renc && GetTickCount() - g_der_renc < 600000) {
                g_temps[g_chasse]++;
                if (++n % 30 == 0) sauver();
                if (!g_compact) InvalidateRect(h, NULL, FALSE);
            }
            return 0;
        }
        if (wp == 1) {
            g_anim++;
            if (g_flash > 0) g_flash--;
            if (!g_flash) { KillTimer(h, 1); SetTimer(h, 3, 120, NULL); SetTimer(h, 2, 30000, NULL); }
            InvalidateRect(h, NULL, FALSE);
        } else if (wp == 3) {
            g_anim++;
            InvalidateRect(h, NULL, FALSE);
        } else if (wp == 2) {   /* le message shiny disparaît après 30 s */
            KillTimer(h, 2);
            KillTimer(h, 3);
            g_alerte[0] = 0;
            redimensionner();
        }
        return 0;
    case WM_MOUSEMOVE: {
        POINT p = {GET_X_LPARAM(lp), GET_Y_LPARAM(lp)};
        int hv = -1;
        for (int i = 0; i < NB_BTN; i++) if (PtInRect(&g_btn[i].r, p)) hv = i;
        int ph = -1;
        for (int i = 0; i < 4; i++) if (PtInRect(&g_pm[i], p)) ph = i;
        if (ph != g_pm_hover) {
            g_pm_hover = ph;
            InvalidateRect(h, NULL, FALSE);
            TRACKMOUSEEVENT t = {sizeof(t), TME_LEAVE, h, 0};
            TrackMouseEvent(&t);
        }
        if (ph >= 0) { SetCursor(LoadCursor(NULL, IDC_HAND)); return 0; }
        if (hv < 0 && (PtInRect(&g_card_shiny, p) || PtInRect(&g_card_renc, p))) { SetCursor(LoadCursor(NULL, IDC_HAND)); return 0; }
        if (hv != g_hover) {
            g_hover = hv;
            InvalidateRect(h, NULL, FALSE);
            TRACKMOUSEEVENT t = {sizeof(t), TME_LEAVE, h, 0};
            TrackMouseEvent(&t);
        }
        SetCursor(LoadCursor(NULL, hv >= 0 ? IDC_HAND : IDC_ARROW));
        return 0;
    }
    case WM_MOUSELEAVE: g_hover = -1; g_pm_hover = -1; InvalidateRect(h, NULL, FALSE); return 0;
    case WM_LBUTTONDOWN: {
        POINT p = {GET_X_LPARAM(lp), GET_Y_LPARAM(lp)};
        for (int i = 0; i < NB_BTN; i++) if (PtInRect(&g_btn[i].r, p)) { bouton(i); return 0; }
        for (int i = 0; i < 4; i++) if (PtInRect(&g_pm[i], p)) { ajuster(i / 2, i % 2 ? 1 : -1); return 0; }
        if (!g_compact && PtInRect(&g_card_shiny, p)) { ouvrir_galerie(); return 0; }
        if (!g_compact && PtInRect(&g_card_renc, p)) { ouvrir_historique(); return 0; }
        if (!g_compact && p.y < S(96)) { ouvrir_choix(); return 0; }
        /* glisser la fenêtre en cliquant n'importe où */
        ReleaseCapture();
        SendMessage(h, WM_NCLBUTTONDOWN, HTCAPTION, 0);
        return 0;
    }
    case WM_LBUTTONDBLCLK: {
        POINT p = {GET_X_LPARAM(lp), GET_Y_LPARAM(lp)};
        for (int i = 0; i < 4; i++) if (PtInRect(&g_pm[i], p)) { ajuster(i / 2, i % 2 ? 1 : -1); return 0; }   /* clic rapide = 2 clics */
        for (int i = 0; i < NB_BTN; i++) if (PtInRect(&g_btn[i].r, p)) { bouton(i); return 0; }
        if (!g_compact && (PtInRect(&g_card_shiny, p) || PtInRect(&g_card_renc, p))) return 0;
        bouton(5); return 0;
    }
    case WM_NCLBUTTONDBLCLK: bouton(5); return 0;
    case WM_SETCURSOR:
        if (LOWORD(lp) == HTCLIENT) return TRUE;
        break;
    case WM_CLOSE: sauver(); Shell_NotifyIconW(NIM_DELETE, &g_nid); DestroyWindow(h); return 0;
    case WM_DESTROY: PostQuitMessage(0); return 0;
    }
    return DefWindowProcW(h, msg, wp, lp);
}

int WINAPI wWinMain(HINSTANCE hi, HINSTANCE hp, PWSTR cmd, int show) {
    (void)hp;
    SetProcessDPIAware();
    HDC sdc = GetDC(NULL);
    g_dpi = GetDeviceCaps(sdc, LOGPIXELSY);
    ReleaseDC(NULL, sdc);
    for (int i = 0; i < NB_NOMS; i++) {
        MultiByteToWideChar(CP_UTF8, 0, NOMS_UTF8[i], -1, g_noms[i + 1], 40);
        MultiByteToWideChar(CP_UTF8, 0, NOMS_EN_UTF8[i], -1, g_noms_en[i + 1], 40);
    }
    GetModuleFileNameW(NULL, g_fichier, MAX_PATH);
    wchar_t *sl = wcsrchr(g_fichier, L'\\');
    wcscpy(sl ? sl + 1 : g_fichier, L"compteur_shiny.txt");
    wcscpy(g_journal, g_fichier);
    wcscpy(wcsrchr(g_journal, L'\\') ? wcsrchr(g_journal, L'\\') + 1 : g_journal, L"diagnostic.txt");
    DeleteFileW(g_journal);
    InitializeCriticalSection(&g_verrou_cs);
    init_inv();
    charger();
    f_titre = police(11, 1); f_gros = police(30, 1); f_mini = police(20, 1); f_info = police(9, 0);
    f_alerte = police(12, 1); f_etat = police(8, 0); f_btn = police(9, 1);
    f_carte_lbl = police(8, 1); f_carte_val = police(24, 1); f_nom = police(17, 1);
    f_gros = police(26, 1);
    ULONG_PTR tok; GpStartupInput gsi = {1, NULL, FALSE, FALSE};
    GdiplusStartup(&tok, &gsi, NULL);
    wcscpy(g_dossier_sprites, g_fichier);
    wcscpy(wcsrchr(g_dossier_sprites, L'\\'), L"\\images");

    WNDCLASSEXW wc = {sizeof(wc)};
    wc.style = CS_DBLCLKS;
    wc.lpfnWndProc = WndProc;
    wc.hInstance = hi;
    wc.hIcon = LoadIconW(hi, MAKEINTRESOURCEW(1));
    wc.hIconSm = wc.hIcon;
    wc.hCursor = LoadCursor(NULL, IDC_ARROW);
    wc.lpszClassName = L"CompteurShiny";
    RegisterClassExW(&wc);
    DWORD style = WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX;
    RECT r = {0, 0, S(LARGEUR), hauteur_client()};
    AdjustWindowRectEx(&r, style, FALSE, WS_EX_TOPMOST);
    int x = g_posx, y = g_posy;
    POINT pt = {x + 40, y + 20};
    if (x == -1 || !MonitorFromPoint(pt, MONITOR_DEFAULTTONULL)) { x = CW_USEDEFAULT; y = CW_USEDEFAULT; }
    g_hwnd = CreateWindowExW(WS_EX_TOPMOST, L"CompteurShiny", L"Compteur Shiny", style, x, y,
                             r.right - r.left, r.bottom - r.top, NULL, NULL, hi, NULL);
    /* barre de titre sombre (Windows 10/11) */
    HMODULE dwm = LoadLibraryW(L"dwmapi.dll");
    if (dwm) {
        typedef HRESULT(WINAPI * DSWA)(HWND, DWORD, LPCVOID, DWORD);
        DSWA f = (DSWA)(void *)GetProcAddress(dwm, "DwmSetWindowAttribute");
        BOOL on = TRUE;
        if (f) { f(g_hwnd, 20, &on, sizeof(on)); f(g_hwnd, 19, &on, sizeof(on)); }
    }
    g_mode_auto = cmd && wcsstr(cmd, L"/auto") != NULL;
    if (g_mode_auto) {
        /* lancé avec Windows : le chemin enregistré suit le programme s'il a été déplacé */
        demarrage_regler(1);
    } else
        ShowWindow(g_hwnd, show);
    UpdateWindow(g_hwnd);
    CloseHandle(CreateThread(NULL, 0, surveillance, NULL, 0, NULL));
    for (int i = 2; i < 4; i++) RegisterHotKey(g_hwnd, 11 + i, MOD_CONTROL | 0x4000 /* NOREPEAT */, VK_F9 + i);
    SetTimer(g_hwnd, 5, 1000, NULL);
    g_nid.cbSize = sizeof(g_nid);
    g_nid.hWnd = g_hwnd;
    g_nid.uID = 1;
    g_nid.uFlags = NIF_ICON | NIF_TIP | NIF_MESSAGE;
    g_nid.uCallbackMessage = WM_APP + 3;
    g_nid.hIcon = LoadIconW(hi, MAKEINTRESOURCEW(1));
    wcscpy(g_nid.szTip, L"Compteur Shiny");
    Shell_NotifyIconW(NIM_ADD, &g_nid);
    MSG m;
    while (GetMessageW(&m, NULL, 0, 0) > 0) {
        if (g_choix && IsDialogMessageW(g_choix, &m)) continue;
        TranslateMessage(&m);
        DispatchMessageW(&m);
    }
    return 0;
}
