/* Compteur Shiny – onglet « Équipes » (Coup Critique) – © 2026 tullipine-bit, créé par tullipine-bit (GPL-3.0).
 * Les équipes stratégiques de coupcritique.fr : on cherche un Pokémon (ex. Amphinobi), la liste s'affiche, un double-clic
 * ouvre la fiche (objets, talents, natures, EVs, attaques) avec « Copier pour Showdown » et « Voir sur Coup Critique ».
 * Les données viennent de l'adresse que le site utilise lui-même (/api/teams), demandée sans bloquer la fenêtre (un
 * fil à part) ; JSON lu avec cJSON (licence MIT, cjson/LICENSE). Chaque fiche renvoie vers sa page d'origine. */
#include <winhttp.h>
#include "cjson/cJSON.h"

#define WM_EQ_LISTE (WM_APP + 41)
#define WM_EQ_FICHE (WM_APP + 42)

static HWND g_eqwin, g_eq_q, g_eq_gen, g_eq_list, g_eq_page, g_eq_prev, g_eq_next, g_eq_etat;
static HWND g_fiwin, g_fi_txt;
static int g_eq_p = 1, g_eq_np = 0, g_eq_ids[64], g_eq_n, g_fi_id;
static char *g_fi_export;
static volatile LONG g_eq_req;   /* numéro de la dernière demande : une réponse plus ancienne est ignorée */

/* GET https://www.coupcritique.fr/api/<chemin> : le corps (UTF-8, à libérer avec free) ou NULL */
static char *cc_get(const wchar_t *chemin) {
    char *out = NULL; size_t n = 0;
    HINTERNET s = WinHttpOpen(L"CompteurShiny (github.com/tullipine-bit/CompteurShiny)", WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
                              WINHTTP_NO_PROXY_NAME, WINHTTP_NO_PROXY_BYPASS, 0);
    if (!s) s = WinHttpOpen(L"CompteurShiny", WINHTTP_ACCESS_TYPE_DEFAULT_PROXY, WINHTTP_NO_PROXY_NAME, WINHTTP_NO_PROXY_BYPASS, 0);
    if (!s) return NULL;
    WinHttpSetTimeouts(s, 8000, 8000, 15000, 15000);
    HINTERNET c = WinHttpConnect(s, L"www.coupcritique.fr", INTERNET_DEFAULT_HTTPS_PORT, 0);
    wchar_t url[600]; swprintf(url, 600, L"/api/%ls", chemin);
    HINTERNET r = c ? WinHttpOpenRequest(c, L"GET", url, NULL, WINHTTP_NO_REFERER, WINHTTP_DEFAULT_ACCEPT_TYPES, WINHTTP_FLAG_SECURE) : NULL;
    if (r && WinHttpSendRequest(r, L"Accept: application/json\r\n", (DWORD)-1, WINHTTP_NO_REQUEST_DATA, 0, 0, 0) && WinHttpReceiveResponse(r, NULL)) {
        DWORD code = 0, sz = sizeof(code);
        WinHttpQueryHeaders(r, WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER, NULL, &code, &sz, NULL);
        if (code == 200) {
            DWORD dispo = 0;
            while (WinHttpQueryDataAvailable(r, &dispo) && dispo) {
                char *b = realloc(out, n + dispo + 1);
                if (!b) { free(out); out = NULL; break; }
                out = b;
                DWORD lu = 0;
                if (!WinHttpReadData(r, out + n, dispo, &lu)) break;
                n += lu;
                if (n > 4 * 1024 * 1024) break;
            }
            if (out) out[n] = 0;
        }
    }
    if (r) WinHttpCloseHandle(r);
    if (c) WinHttpCloseHandle(c);
    WinHttpCloseHandle(s);
    return out;
}

/* demande en arrière-plan : la réponse arrive à la fenêtre par un message (lParam = le corps, ou NULL) */
typedef struct { wchar_t chemin[600]; HWND dest; UINT msg; LONG num; } EqReq;
static DWORD WINAPI eq_fil(LPVOID p) {
    EqReq *q = p;
    char *corps = cc_get(q->chemin);
    if (!IsWindow(q->dest) || !PostMessageW(q->dest, q->msg, (WPARAM)q->num, (LPARAM)corps)) free(corps);
    free(q);
    return 0;
}
static void eq_demander(HWND dest, UINT msg, const wchar_t *chemin) {
    EqReq *q = calloc(1, sizeof(EqReq));
    if (!q) return;
    wcsncpy(q->chemin, chemin, 599); q->dest = dest; q->msg = msg; q->num = InterlockedIncrement(&g_eq_req);
    HANDLE t = CreateThread(NULL, 0, eq_fil, q, 0, NULL);
    if (t) CloseHandle(t); else free(q);
}

/* UTF-8 → texte Windows */
static void u8w(const char *s, wchar_t *o, int max) {
    o[0] = 0;
    if (s) MultiByteToWideChar(CP_UTF8, 0, s, -1, o, max);
}
/* le nom en français (« nom ») ou en anglais (« name ») d'un objet { name, nom } */
static const char *cc_nom(const cJSON *o) {
    if (!cJSON_IsObject(o)) return NULL;
    const cJSON *fr = cJSON_GetObjectItemCaseSensitive(o, "nom"), *en = cJSON_GetObjectItemCaseSensitive(o, "name");
    if (!g_en && cJSON_IsString(fr) && fr->valuestring[0]) return fr->valuestring;
    return cJSON_IsString(en) ? en->valuestring : NULL;
}
static const char *cc_str(const cJSON *o, const char *k) {
    const cJSON *v = cJSON_GetObjectItemCaseSensitive(o, k);
    return cJSON_IsString(v) ? v->valuestring : "";
}

/* ------------------------------------------------------------------ la liste */
static void eq_chercher(int page) {
    if (!g_eqwin) return;
    wchar_t q[130] = L"", enc[400] = L"", ch[600];
    GetWindowTextW(g_eq_q, q, 128);
    /* encodage d'URL en UTF-8 */
    char u[400]; WideCharToMultiByte(CP_UTF8, 0, q, -1, u, sizeof(u), NULL, NULL);
    int k = 0;
    for (unsigned char *p = (unsigned char *)u; *p && k < 390; p++) {
        if (isalnum(*p) || *p == '-' || *p == '_' || *p == '.') enc[k++] = *p;
        else k += swprintf(enc + k, 400 - k, L"%%%02X", *p);
    }
    enc[k] = 0;
    int gen = (int)SendMessageW(g_eq_gen, CB_GETCURSEL, 0, 0);   /* 0 = toutes, 1 = gén. 9 … 9 = gén. 1 */
    swprintf(ch, 600, L"teams?page=%d%ls%ls", page, enc[0] ? L"&search=" : L"", enc);
    if (gen > 0) swprintf(ch + wcslen(ch), 600 - wcslen(ch), L"&gen=%d", 10 - gen);
    g_eq_p = page;
    SetWindowTextW(g_eq_etat, T(L"Recherche sur Coup Critique…", L"Searching Coup Critique…"));
    eq_demander(g_eqwin, WM_EQ_LISTE, ch);
}
static void eq_liste_recue(LONG num, char *corps) {
    if (num != g_eq_req) { free(corps); return; }
    SendMessageW(g_eq_list, LB_RESETCONTENT, 0, 0);
    g_eq_n = 0;
    cJSON *j = corps ? cJSON_Parse(corps) : NULL;
    free(corps);
    if (!j) {
        SetWindowTextW(g_eq_etat, T(L"Coup Critique ne répond pas. Vérifie ta connexion internet et réessaie.", L"Coup Critique is not answering. Check your internet connection and try again."));
        EnableWindow(g_eq_prev, FALSE); EnableWindow(g_eq_next, FALSE); SetWindowTextW(g_eq_page, L"");
        return;
    }
    const cJSON *np = cJSON_GetObjectItemCaseSensitive(j, "nbPages"), *ts = cJSON_GetObjectItemCaseSensitive(j, "teams");
    g_eq_np = cJSON_IsNumber(np) ? np->valueint : 0;
    const cJSON *t;
    cJSON_ArrayForEach(t, ts) {
        if (g_eq_n >= 64) break;
        const cJSON *id = cJSON_GetObjectItemCaseSensitive(t, "id");
        if (!cJSON_IsNumber(id)) continue;
        wchar_t nom[160], tier[60], user[60], mons[400] = L"", w[80], ligne[800];
        u8w(cc_str(t, "name"), nom, 160);
        const cJSON *ti = cJSON_GetObjectItemCaseSensitive(t, "tier");
        u8w(cJSON_IsObject(ti) ? cc_str(ti, "shortName") : "", tier, 60);
        const cJSON *us = cJSON_GetObjectItemCaseSensitive(t, "user");
        u8w(cJSON_IsObject(us) ? cc_str(us, "username") : "", user, 60);
        for (int i = 1; i <= 6; i++) {
            char k[16]; snprintf(k, sizeof(k), "pkm_inst_%d", i);
            const cJSON *pi = cJSON_GetObjectItemCaseSensitive(t, k);
            const cJSON *pk = cJSON_IsObject(pi) ? cJSON_GetObjectItemCaseSensitive(pi, "pokemon") : NULL;
            if (!pk) continue;
            u8w(cc_nom(pk), w, 80);
            if (mons[0]) wcscat(mons, L", ");
            wcsncat(mons, w, 399 - wcslen(mons));
        }
        const cJSON *ge = cJSON_GetObjectItemCaseSensitive(t, "gen"), *ce = cJSON_GetObjectItemCaseSensitive(t, "certified");
        swprintf(ligne, 800, L"%ls%ls   [%ls · %ls%d]   %ls %ls\n      %ls", cJSON_IsTrue(ce) ? L"✔ " : L"", nom, tier, T(L"G", L"G"),
                 cJSON_IsNumber(ge) ? ge->valueint : 0, T(L"par", L"by"), user, mons);
        /* une ligne par équipe : nom, tier, auteur, puis les 6 Pokémon */
        for (wchar_t *p = ligne; *p; p++) if (*p == L'\n') *p = L' ';
        SendMessageW(g_eq_list, LB_ADDSTRING, 0, (LPARAM)ligne);
        g_eq_ids[g_eq_n++] = id->valueint;
    }
    cJSON_Delete(j);
    wchar_t buf[120];
    if (!g_eq_n) SetWindowTextW(g_eq_etat, T(L"Aucune équipe trouvée.", L"No team found."));
    else {
        swprintf(buf, 120, T(L"%d équipes sur cette page · double-clic pour ouvrir la fiche", L"%d teams on this page · double-click to open the sheet"), g_eq_n);
        SetWindowTextW(g_eq_etat, buf);
    }
    swprintf(buf, 120, L"%d / %d", g_eq_p, g_eq_np > 0 ? g_eq_np : 1);
    SetWindowTextW(g_eq_page, buf);
    EnableWindow(g_eq_prev, g_eq_p > 1);
    EnableWindow(g_eq_next, g_eq_p < g_eq_np);
}

/* ------------------------------------------------------------------ la fiche */
static void ouvrir_fiche(int id);
static void fiche_recue(char *corps) {
    if (!g_fiwin) { free(corps); return; }
    cJSON *j = corps ? cJSON_Parse(corps) : NULL;
    free(corps);
    const cJSON *t = j ? cJSON_GetObjectItemCaseSensitive(j, "team") : NULL;
    if (!cJSON_IsObject(t)) {
        SetWindowTextW(g_fi_txt, T(L"Impossible de charger cette équipe.", L"Could not load this team."));
        cJSON_Delete(j);
        return;
    }
    size_t cap = 32768, n = 0;
    wchar_t *o = calloc(cap, sizeof(wchar_t)), w[400], w2[200];
    if (!o) { cJSON_Delete(j); return; }
#define AJ(...) do { if (n < cap - 600) n += swprintf(o + n, cap - n, __VA_ARGS__); } while (0)
    u8w(cc_str(t, "name"), w, 400);
    SetWindowTextW(g_fiwin, w);
    const cJSON *ti = cJSON_GetObjectItemCaseSensitive(t, "tier"), *us = cJSON_GetObjectItemCaseSensitive(t, "user");
    const cJSON *ge = cJSON_GetObjectItemCaseSensitive(t, "gen");
    AJ(L"%ls\r\n", w);
    u8w(cJSON_IsObject(ti) ? cc_str(ti, "name") : "", w, 400);
    u8w(cJSON_IsObject(us) ? cc_str(us, "username") : "", w2, 200);
    AJ(L"%ls · %ls %d · %ls %ls\r\n", w, T(L"Gén.", L"Gen"), cJSON_IsNumber(ge) ? ge->valueint : 0, T(L"par", L"by"), w2);
    const char *ds = cc_str(t, "description");
    while (*ds == ' ' || *ds == '\n' || *ds == '\r') ds++;
    if (*ds) {
        int l = MultiByteToWideChar(CP_UTF8, 0, ds, -1, NULL, 0);
        wchar_t *d = malloc((l + 1) * sizeof(wchar_t));
        if (d) {
            MultiByteToWideChar(CP_UTF8, 0, ds, -1, d, l);
            AJ(L"\r\n");
            for (wchar_t *p = d; *p && n < cap - 600; p++) { if (*p == L'\n') o[n++] = L'\r'; o[n++] = *p; }
            o[n] = 0;
            AJ(L"\r\n");
            free(d);
        }
    }
    static const char *ST[6] = {"hp", "atk", "def", "spa", "spd", "spe"};
    static const wchar_t *SF[6] = {L"PV", L"Atq", L"Déf", L"Atq Spé", L"Déf Spé", L"Vit"}, *SE[6] = {L"HP", L"Atk", L"Def", L"SpA", L"SpD", L"Spe"};
    for (int i = 1; i <= 6; i++) {
        char k[16]; snprintf(k, sizeof(k), "pkm_inst_%d", i);
        const cJSON *p = cJSON_GetObjectItemCaseSensitive(t, k);
        const cJSON *pk = cJSON_IsObject(p) ? cJSON_GetObjectItemCaseSensitive(p, "pokemon") : NULL;
        if (!pk) continue;
        u8w(cc_nom(pk), w, 400);
        AJ(L"\r\n── %ls", w);
        const cJSON *t1 = cJSON_GetObjectItemCaseSensitive(pk, "type_1"), *t2 = cJSON_GetObjectItemCaseSensitive(pk, "type_2");
        if (cc_nom(t1)) { u8w(cc_nom(t1), w, 400); AJ(L"  (%ls", w); if (cc_nom(t2)) { u8w(cc_nom(t2), w, 400); AJ(L" / %ls", w); } AJ(L")"); }
        const cJSON *lv = cJSON_GetObjectItemCaseSensitive(p, "level");
        if (cJSON_IsNumber(lv) && lv->valueint != 100) AJ(L"  %ls %d", T(L"niv.", L"Lv."), lv->valueint);
        if (cJSON_IsTrue(cJSON_GetObjectItemCaseSensitive(p, "shiny"))) AJ(L"  ★ shiny");
        AJ(L"\r\n");
        const char *champs[4] = {"item", "ability", "nature", "tera"};
        const wchar_t *lf[4] = {L"Objet", L"Talent", L"Nature", L"Tera"}, *le[4] = {L"Item", L"Ability", L"Nature", L"Tera"};
        for (int c = 0; c < 4; c++) {
            const char *v = cc_nom(cJSON_GetObjectItemCaseSensitive(p, champs[c]));
            if (v) { u8w(v, w, 400); AJ(L"   %ls : %ls\r\n", g_en ? le[c] : lf[c], w); }
        }
        for (int kind = 0; kind < 2; kind++) {   /* EVs (≠ 0), puis IVs (≠ 31) */
            wchar_t lst[200] = L""; int m = 0;
            for (int s = 0; s < 6; s++) {
                char kk[16]; snprintf(kk, sizeof(kk), "%s_%s", ST[s], kind ? "iv" : "ev");
                const cJSON *v = cJSON_GetObjectItemCaseSensitive(p, kk);
                int val = cJSON_IsNumber(v) ? v->valueint : (kind ? 31 : 0);
                if (val != (kind ? 31 : 0)) m += swprintf(lst + m, 200 - m, L"%ls%d %ls", m ? L" / " : L"", val, g_en ? SE[s] : SF[s]);
            }
            if (m) AJ(L"   %ls : %ls\r\n", kind ? L"IVs" : L"EVs", lst);
        }
        for (int mv = 1; mv <= 4; mv++) {
            char kk[16]; snprintf(kk, sizeof(kk), "move_%d", mv);
            const char *v = cc_nom(cJSON_GetObjectItemCaseSensitive(p, kk));
            if (v) { u8w(v, w, 400); AJ(L"   - %ls\r\n", w); }
        }
    }
    AJ(L"\r\n%ls coupcritique.fr/entity/teams/%d\r\n", T(L"Source :", L"Source:"), g_fi_id);
#undef AJ
    SetWindowTextW(g_fi_txt, o);
    free(o);
    free(g_fi_export);
    g_fi_export = _strdup(cc_str(t, "export"));
    cJSON_Delete(j);
}
static void fiche_copier(HWND h) {
    if (!g_fi_export || !g_fi_export[0] || !OpenClipboard(h)) return;
    int l = MultiByteToWideChar(CP_UTF8, 0, g_fi_export, -1, NULL, 0);
    HGLOBAL m = GlobalAlloc(GMEM_MOVEABLE, (l + 1) * sizeof(wchar_t) * 2);
    if (m) {
        wchar_t *d = GlobalLock(m), *tmp = malloc((l + 1) * sizeof(wchar_t));
        if (tmp) {
            MultiByteToWideChar(CP_UTF8, 0, g_fi_export, -1, tmp, l);
            int k = 0;   /* \n → \r\n pour le presse-papiers */
            for (wchar_t *p = tmp; *p; p++) { if (*p == L'\n' && (p == tmp || p[-1] != L'\r')) d[k++] = L'\r'; d[k++] = *p; }
            d[k] = 0;
            free(tmp);
        }
        GlobalUnlock(m);
        EmptyClipboard();
        if (!SetClipboardData(CF_UNICODETEXT, m)) GlobalFree(m);
    }
    CloseClipboard();
    MessageBoxW(h, T(L"Équipe copiée : colle-la dans Showdown (Teambuilder → Import from text).", L"Team copied: paste it into Showdown (Teambuilder → Import from text)."), L"Compteur Shiny", MB_OK | MB_ICONINFORMATION);
}
static LRESULT CALLBACK FicheProc(HWND h, UINT msg, WPARAM wp, LPARAM lp) {
    switch (msg) {
    case WM_CTLCOLORSTATIC: case WM_CTLCOLOREDIT: SetTextColor((HDC)wp, C_TEXT); SetBkColor((HDC)wp, C_PANEL); return (LRESULT)g_br_panel;
    case WM_ERASEBKGND: { RECT r; GetClientRect(h, &r); FillRect((HDC)wp, &r, g_br_bg); return 1; }
    case WM_SIZE: {
        RECT c; GetClientRect(h, &c);
        MoveWindow(GetDlgItem(h, 202), S(10), S(8), S(190), S(28), TRUE);
        MoveWindow(GetDlgItem(h, 203), S(208), S(8), S(190), S(28), TRUE);
        MoveWindow(g_fi_txt, S(10), S(44), c.right - S(20), c.bottom - S(54), TRUE);
        return 0;
    }
    case WM_COMMAND:
        if (LOWORD(wp) == 202) fiche_copier(h);
        else if (LOWORD(wp) == 203) {
            wchar_t u[120]; swprintf(u, 120, L"https://www.coupcritique.fr/entity/teams/%d", g_fi_id);
            ShellExecuteW(h, L"open", u, NULL, NULL, SW_SHOWNORMAL);
        }
        return 0;
    case WM_EQ_FICHE: fiche_recue((char *)lp); return 0;
    case WM_CLOSE: DestroyWindow(h); return 0;
    case WM_DESTROY: g_fiwin = NULL; g_fi_txt = NULL; return 0;
    }
    return DefWindowProcW(h, msg, wp, lp);
}
static void ouvrir_fiche(int id) {
    HINSTANCE hi = GetModuleHandleW(NULL);
    static int reg = 0;
    if (!reg) {
        WNDCLASSEXW wc = {sizeof(wc)};
        wc.lpfnWndProc = FicheProc; wc.hInstance = hi;
        wc.hIcon = LoadIconW(hi, MAKEINTRESOURCEW(1)); wc.hCursor = LoadCursor(NULL, IDC_ARROW);
        wc.lpszClassName = L"CompteurShinyFiche";
        RegisterClassExW(&wc);
        reg = 1;
    }
    g_fi_id = id;
    free(g_fi_export); g_fi_export = NULL;
    if (!g_fiwin) {
        RECT pr; GetWindowRect(g_eqwin ? g_eqwin : g_hwnd, &pr);
        g_fiwin = CreateWindowExW(WS_EX_TOPMOST, L"CompteurShinyFiche", L"Coup Critique", WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_THICKFRAME,
                                  pr.right + S(8), pr.top, S(460), S(600), g_hwnd, NULL, hi, NULL);
        HWND b1 = CreateWindowExW(0, L"BUTTON", T(L"📋 Copier pour Showdown", L"📋 Copy for Showdown"), WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON, 0, 0, 10, 10, g_fiwin, (HMENU)202, hi, NULL);
        HWND b2 = CreateWindowExW(0, L"BUTTON", T(L"Voir sur Coup Critique ↗", L"Open on Coup Critique ↗"), WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON, 0, 0, 10, 10, g_fiwin, (HMENU)203, hi, NULL);
        g_fi_txt = CreateWindowExW(0, L"EDIT", L"", WS_CHILD | WS_VISIBLE | WS_VSCROLL | ES_MULTILINE | ES_READONLY | ES_AUTOVSCROLL, 0, 0, 10, 10, g_fiwin, (HMENU)201, hi, NULL);
        SendMessageW(b1, WM_SETFONT, (WPARAM)f_info, TRUE);
        SendMessageW(b2, WM_SETFONT, (WPARAM)f_info, TRUE);
        SendMessageW(g_fi_txt, WM_SETFONT, (WPARAM)f_info, TRUE);
        RECT c; GetClientRect(g_fiwin, &c);
        SendMessageW(g_fiwin, WM_SIZE, 0, MAKELPARAM(c.right, c.bottom));
    }
    SetWindowTextW(g_fi_txt, T(L"Chargement de la fiche…", L"Loading the team…"));
    ShowWindow(g_fiwin, SW_SHOWNORMAL); SetForegroundWindow(g_fiwin);
    wchar_t ch[40]; swprintf(ch, 40, L"teams/%d", id);
    eq_demander(g_fiwin, WM_EQ_FICHE, ch);
}

/* ------------------------------------------------------------------ la fenêtre Équipes */
static WNDPROC g_eq_editproc;
static LRESULT CALLBACK EqEditProc(HWND h, UINT msg, WPARAM wp, LPARAM lp) {
    if (msg == WM_KEYDOWN && wp == VK_RETURN) { eq_chercher(1); return 0; }
    if (msg == WM_CHAR && (wp == L'\r' || wp == L'\n')) return 0;
    return CallWindowProcW(g_eq_editproc, h, msg, wp, lp);
}
static LRESULT CALLBACK EquipesProc(HWND h, UINT msg, WPARAM wp, LPARAM lp) {
    switch (msg) {
    case WM_CTLCOLORLISTBOX: case WM_CTLCOLOREDIT: SetTextColor((HDC)wp, C_TEXT); SetBkColor((HDC)wp, C_PANEL); return (LRESULT)g_br_panel;
    case WM_CTLCOLORSTATIC: SetTextColor((HDC)wp, (HWND)lp == g_eq_etat ? C_MUTED : C_GOLD); SetBkColor((HDC)wp, C_BG); return (LRESULT)g_br_bg;
    case WM_ERASEBKGND: { RECT r; GetClientRect(h, &r); FillRect((HDC)wp, &r, g_br_bg); return 1; }
    case WM_SIZE: {
        RECT c; GetClientRect(h, &c);
        int w = c.right;
        MoveWindow(g_eq_q, S(10), S(10), w - S(250), S(26), TRUE);
        MoveWindow(g_eq_gen, w - S(232), S(10), S(110), S(300), TRUE);
        MoveWindow(GetDlgItem(h, 103), w - S(114), S(9), S(104), S(28), TRUE);
        MoveWindow(g_eq_etat, S(10), S(42), w - S(20), S(20), TRUE);
        MoveWindow(g_eq_list, S(10), S(64), w - S(20), c.bottom - S(64) - S(66), TRUE);
        MoveWindow(g_eq_prev, S(10), c.bottom - S(58), S(44), S(26), TRUE);
        MoveWindow(g_eq_page, S(60), c.bottom - S(54), S(80), S(20), TRUE);
        MoveWindow(g_eq_next, S(146), c.bottom - S(58), S(44), S(26), TRUE);
        MoveWindow(GetDlgItem(h, 108), S(10), c.bottom - S(26), w - S(20), S(20), TRUE);
        return 0;
    }
    case WM_COMMAND:
        switch (LOWORD(wp)) {
        case 103: eq_chercher(1); return 0;
        case 105: if (g_eq_p > 1) eq_chercher(g_eq_p - 1); return 0;
        case 107: if (g_eq_p < g_eq_np) eq_chercher(g_eq_p + 1); return 0;
        case 102: if (HIWORD(wp) == CBN_SELCHANGE) eq_chercher(1); return 0;
        case 104:
            if (HIWORD(wp) == LBN_DBLCLK) {
                int i = (int)SendMessageW(g_eq_list, LB_GETCURSEL, 0, 0);
                if (i >= 0 && i < g_eq_n) ouvrir_fiche(g_eq_ids[i]);
            }
            return 0;
        case 108: if (HIWORD(wp) == STN_CLICKED) ShellExecuteW(h, L"open", L"https://www.coupcritique.fr/entity/teams", NULL, NULL, SW_SHOWNORMAL); return 0;
        }
        break;
    case WM_EQ_LISTE: eq_liste_recue((LONG)wp, (char *)lp); return 0;
    case WM_CLOSE: DestroyWindow(h); return 0;
    case WM_DESTROY: g_eqwin = NULL; g_eq_list = NULL; return 0;
    }
    return DefWindowProcW(h, msg, wp, lp);
}
static void ouvrir_equipes(void) {
    if (g_eqwin) { ShowWindow(g_eqwin, SW_SHOWNORMAL); SetForegroundWindow(g_eqwin); return; }
    HINSTANCE hi = GetModuleHandleW(NULL);
    static int reg = 0;
    if (!reg) {
        WNDCLASSEXW wc = {sizeof(wc)};
        wc.lpfnWndProc = EquipesProc; wc.hInstance = hi;
        wc.hIcon = LoadIconW(hi, MAKEINTRESOURCEW(1)); wc.hCursor = LoadCursor(NULL, IDC_ARROW);
        wc.lpszClassName = L"CompteurShinyEquipes";
        RegisterClassExW(&wc);
        if (!g_br_bg) g_br_bg = CreateSolidBrush(C_BG);
        if (!g_br_panel) g_br_panel = CreateSolidBrush(C_PANEL);
        reg = 1;
    }
    RECT pr; GetWindowRect(g_hwnd, &pr);
    g_eqwin = CreateWindowExW(WS_EX_TOPMOST, L"CompteurShinyEquipes", T(L"Équipes · Coup Critique", L"Teams · Coup Critique"),
                              WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_THICKFRAME | WS_MINIMIZEBOX, pr.right + S(8), pr.top, S(560), S(560),
                              g_hwnd, NULL, hi, NULL);
    HMODULE dwm = GetModuleHandleW(L"dwmapi.dll");
    if (dwm) {
        typedef HRESULT(WINAPI * DSWA)(HWND, DWORD, LPCVOID, DWORD);
        DSWA f = (DSWA)(void *)GetProcAddress(dwm, "DwmSetWindowAttribute");
        BOOL on = TRUE;
        if (f) { f(g_eqwin, 20, &on, sizeof(on)); f(g_eqwin, 19, &on, sizeof(on)); }
    }
    g_eq_q = CreateWindowExW(WS_EX_CLIENTEDGE, L"EDIT", L"", WS_CHILD | WS_VISIBLE | WS_TABSTOP | ES_AUTOHSCROLL, 0, 0, 10, 10, g_eqwin, (HMENU)101, hi, NULL);
    SendMessageW(g_eq_q, EM_SETCUEBANNER, TRUE, (LPARAM)T(L"Un Pokémon, ex. Amphinobi (virgules pour cumuler)", L"A Pokémon, e.g. Greninja (commas to combine)"));
    g_eq_editproc = (WNDPROC)SetWindowLongPtrW(g_eq_q, GWLP_WNDPROC, (LONG_PTR)EqEditProc);
    g_eq_gen = CreateWindowExW(0, L"COMBOBOX", L"", WS_CHILD | WS_VISIBLE | WS_TABSTOP | CBS_DROPDOWNLIST | WS_VSCROLL, 0, 0, 10, 10, g_eqwin, (HMENU)102, hi, NULL);
    SendMessageW(g_eq_gen, CB_ADDSTRING, 0, (LPARAM)T(L"Toutes gén.", L"All gens"));
    for (int g = 9; g >= 1; g--) { wchar_t s[20]; swprintf(s, 20, T(L"Gén. %d", L"Gen %d"), g); SendMessageW(g_eq_gen, CB_ADDSTRING, 0, (LPARAM)s); }
    SendMessageW(g_eq_gen, CB_SETCURSEL, 0, 0);
    HWND bt = CreateWindowExW(0, L"BUTTON", T(L"Chercher", L"Search"), WS_CHILD | WS_VISIBLE | WS_TABSTOP | BS_DEFPUSHBUTTON, 0, 0, 10, 10, g_eqwin, (HMENU)103, hi, NULL);
    g_eq_etat = CreateWindowExW(0, L"STATIC", L"", WS_CHILD | WS_VISIBLE | SS_ENDELLIPSIS, 0, 0, 10, 10, g_eqwin, (HMENU)106, hi, NULL);
    g_eq_list = CreateWindowExW(0, L"LISTBOX", L"", WS_CHILD | WS_VISIBLE | WS_VSCROLL | WS_HSCROLL | LBS_NOINTEGRALHEIGHT | LBS_NOTIFY, 0, 0, 10, 10, g_eqwin, (HMENU)104, hi, NULL);
    SendMessageW(g_eq_list, LB_SETHORIZONTALEXTENT, S(1400), 0);
    SendMessageW(g_eq_list, LB_SETITEMHEIGHT, 0, S(24));
    g_eq_prev = CreateWindowExW(0, L"BUTTON", L"◀", WS_CHILD | WS_VISIBLE | WS_DISABLED, 0, 0, 10, 10, g_eqwin, (HMENU)105, hi, NULL);
    g_eq_page = CreateWindowExW(0, L"STATIC", L"", WS_CHILD | WS_VISIBLE | SS_CENTER, 0, 0, 10, 10, g_eqwin, (HMENU)109, hi, NULL);
    g_eq_next = CreateWindowExW(0, L"BUTTON", L"▶", WS_CHILD | WS_VISIBLE | WS_DISABLED, 0, 0, 10, 10, g_eqwin, (HMENU)107, hi, NULL);
    HWND src = CreateWindowExW(0, L"STATIC", T(L"Source : coupcritique.fr (clic pour ouvrir le site) — merci à leurs auteurs", L"Source: coupcritique.fr (click to open the site) — thanks to their authors"),
                               WS_CHILD | WS_VISIBLE | SS_NOTIFY | SS_ENDELLIPSIS, 0, 0, 10, 10, g_eqwin, (HMENU)108, hi, NULL);
    HWND ctl[] = {g_eq_q, g_eq_gen, bt, g_eq_etat, g_eq_list, g_eq_prev, g_eq_page, g_eq_next, src};
    for (unsigned i = 0; i < sizeof(ctl) / sizeof(ctl[0]); i++) SendMessageW(ctl[i], WM_SETFONT, (WPARAM)f_info, TRUE);
    /* le Pokémon chassé en premier */
    if (g_chasse > 0) SetWindowTextW(g_eq_q, nom(g_chasse));
    RECT c; GetClientRect(g_eqwin, &c);
    SendMessageW(g_eqwin, WM_SIZE, 0, MAKELPARAM(c.right, c.bottom));
    ShowWindow(g_eqwin, SW_SHOW);
    eq_chercher(1);
}
