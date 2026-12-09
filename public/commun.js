/* GTQC – fonctions communes aux pages du site (données, calculs du classement, drapeaux, en-tête/pied).
   Les données viennent de data.js (export du Google Sheet). */
window.GT = (() => {
  const D = window.GTQC;
  // Onglets ajoutés pour l'admin : absents des anciens exports
  for (const k of ["Vods", "Photos", "Grilles", "Remplacements"]) D[k] = D[k] || [];
  const IMG = /\/public\//.test(location.pathname) || location.protocol === "file:" ? "../assets/img/" : "assets/img/";
  const yes = v => v === true || v === "TRUE";
  const no = v => v === false || v === "FALSE";
  const cfg = Object.fromEntries(D.Config.map(r => [r.cle, r.valeur]));
  const idx = (rows, k) => Object.fromEntries(rows.map(r => [r[k], r]));
  const circuits = idx(D.Circuits, "circuit_id");
  const gt7 = idx(D.Circuits_GT7, "layout_id");
  const pilots = idx(D.Pilotes, "pilote_id");
  const teams = idx(D.Equipe, "equipe_id");
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const name = id => (pilots[id] && pilots[id].pseudo) || id;
  const asDate = (d, h = "12:00") => new Date(`${d}T${String(h).replace("~", "")}:00`);
  const fmtLong = new Intl.DateTimeFormat("fr-CA", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const fmtShort = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short" });
  const fmtMon = new Intl.DateTimeFormat("fr-CA", { month: "short" });
  // ---------- Thème de couleurs (admin, onglet Site → Config.theme_accent / theme_fond / theme_bleu / theme_fin)
  // Couleur absente ou invalide, ou date de fin passée : les couleurs par défaut de style.css restent.
  const theme = (() => {
    const hex = v => /^#[0-9a-f]{6}$/i.test(String(v || "").trim()) ? String(v).trim() : "";
    const fin = String(cfg.theme_fin || "").slice(0, 10);
    if (fin && fin < new Date().toISOString().slice(0, 10)) return {};
    const t = { accent: hex(cfg.theme_accent), fond: hex(cfg.theme_fond), bleu: hex(cfg.theme_bleu) };
    const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const lum = h => { const [r, g, b] = rgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
    const css = document.documentElement.style;
    if (t.fond) { css.setProperty("--navy", t.fond); css.setProperty("--navy-rgb", rgb(t.fond).join(", ")); css.setProperty("--navy-2", `color-mix(in srgb, ${t.fond} 92%, #ffffff)`); }
    if (t.accent) {
      css.setProperty("--accent", t.accent); css.setProperty("--accent-rgb", rgb(t.accent).join(", "));
      // Texte posé sur l'accent : le fond ou le blanc, celui qui a le meilleur contraste
      const fondEncre = t.fond || "#00162B", cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
      css.setProperty("--accent-ink", cr(fondEncre, t.accent) >= cr("#FFFFFF", t.accent) ? fondEncre : "#ffffff");
    }
    if (t.bleu) { css.setProperty("--blue", t.bleu); css.setProperty("--blue-rgb", rgb(t.bleu).join(", ")); }
    return t;
  })();
  const COLORS = [theme.accent || "#E6FF00","#3D7BFF", "#3DDC97", "#FF8A3D", "#FF5FA2", "#A98BFF", "#5CE1E6", "#FFFFFF", "#FFD166", "#8BC34A"];
  const num = v => String(Math.round(v * 10) / 10).replace(".", ",");

  // ---------- Drapeaux simplifiés (SVG)
  const FLAGS = {
    IT: '<rect width="3" height="2" fill="#fff"/><rect width="1" height="2" fill="#009246"/><rect x="2" width="1" height="2" fill="#CE2B37"/>',
    FR: '<rect width="3" height="2" fill="#fff"/><rect width="1" height="2" fill="#0055A4"/><rect x="2" width="1" height="2" fill="#EF4135"/>',
    BE: '<rect width="1" height="2" fill="#000"/><rect x="1" width="1" height="2" fill="#FAE042"/><rect x="2" width="1" height="2" fill="#ED2939"/>',
    DE: '<rect width="3" height=".67" fill="#000"/><rect y=".67" width="3" height=".67" fill="#DD0000"/><rect y="1.33" width="3" height=".67" fill="#FFCE00"/>',
    AT: '<rect width="3" height="2" fill="#ED2939"/><rect y=".67" width="3" height=".67" fill="#fff"/>',
    HR: '<rect width="3" height=".67" fill="#FF0000"/><rect y=".67" width="3" height=".67" fill="#fff"/><rect y="1.33" width="3" height=".67" fill="#171796"/><rect x="1.2" y=".5" width=".6" height=".8" fill="#FF0000"/>',
    ES: '<rect width="3" height="2" fill="#AA151B"/><rect y=".5" width="3" height="1" fill="#F1BF00"/>',
    JP: '<rect width="3" height="2" fill="#fff"/><circle cx="1.5" cy="1" r=".6" fill="#BC002D"/>',
    CH: '<rect width="3" height="2" fill="#D52B1E"/><rect x="1.3" y=".45" width=".4" height="1.1" fill="#fff"/><rect x=".95" y=".8" width="1.1" height=".4" fill="#fff"/>',
    CA: '<rect width="3" height="2" fill="#fff"/><rect width=".75" height="2" fill="#D80621"/><rect x="2.25" width=".75" height="2" fill="#D80621"/><path d="M1.5 .45l.15.35.3-.1-.1.4.2.1-.35.25.05.3h-.5l.05-.3-.35-.25.2-.1-.1-.4.3.1z" fill="#D80621"/>',
    US: '<rect width="3" height="2" fill="#fff"/>' + [0, 2, 4, 6, 8, 10, 12].map(i => `<rect y="${i * 2 / 13}" width="3" height="${2 / 13}" fill="#B22234"/>`).join("") + '<rect width="1.3" height="1.08" fill="#3C3B6E"/>',
    AE: '<rect width="3" height=".67" fill="#00732F"/><rect y=".67" width="3" height=".67" fill="#fff"/><rect y="1.33" width="3" height=".67" fill="#000"/><rect width=".75" height="2" fill="#FF0000"/>',
    GB: '<rect width="3" height="2" fill="#012169"/><path d="M0 0L3 2M3 0L0 2" stroke="#fff" stroke-width=".4"/><path d="M0 0L3 2M3 0L0 2" stroke="#C8102E" stroke-width=".15"/><rect x="1.25" width=".5" height="2" fill="#fff"/><rect y=".75" width="3" height=".5" fill="#fff"/><rect x="1.35" width=".3" height="2" fill="#C8102E"/><rect y=".85" width="3" height=".3" fill="#C8102E"/>',
    AU: '<rect width="3" height="2" fill="#012169"/><path d="M0 0L1.5 1M1.5 0L0 1" stroke="#fff" stroke-width=".2"/><rect x=".65" width=".2" height="1" fill="#fff"/><rect y=".4" width="1.5" height=".2" fill="#fff"/><rect x=".7" width=".1" height="1" fill="#C8102E"/><rect y=".45" width="1.5" height=".1" fill="#C8102E"/><circle cx="2.2" cy="1.3" r=".15" fill="#fff"/><circle cx=".75" cy="1.5" r=".2" fill="#fff"/>',
    BR: '<rect width="3" height="2" fill="#009C3B"/><path d="M1.5 .2L2.7 1 1.5 1.8.3 1z" fill="#FFDF00"/><circle cx="1.5" cy="1" r=".42" fill="#002776"/>',
  };
  const flag = cc => FLAGS[cc] ? `<svg class="flag" viewBox="0 0 3 2" preserveAspectRatio="none" aria-label="${esc(cc)}">${FLAGS[cc]}</svg>` : "";

  // ---------- Saisons et manches
  const seasons = D.Saisons.filter(s => yes(s.publier)).sort((a, b) => b.saison_id.localeCompare(a.saison_id));
  const current = cfg.saison_courante || seasons[0].saison_id;
  const isCurrent = s => s === current;
  const rounds = s => D.Manches.filter(m => m.saison_id === s && yes(m.publier)).sort((a, b) => a.manche - b.manche);
  const counted = s => rounds(s).filter(m => m.type === "Course" || m.type === "Finale");
  const results = cid => D.Resultats.filter(r => r.course_id === cid);
  const pens = cid => D.Penalites.filter(p => p.course_id === cid && yes(p.publier));
  /** Manches courues : celles qui ont des résultats saisis (et non la date). */
  const done = s => counted(s).filter(m => results(m.course_id).length);
  /** Manches qui comptent pour le total des pilotes (Manches.points_pilotes ≠ FALSE). */
  const pilotRounds = s => done(s).filter(m => !no(m.points_pilotes));
  const isPast = m => asDate(m.date_fin || m.date, "23:59") < new Date();
  const nextRound = s => counted(s).find(m => !results(m.course_id).length && !isPast(m));
  const circ = m => circuits[m.circuit_id] || {};
  const layout = m => gt7[circ(m).gt7_layout_id] || {};
  const traceSrc = m => circ(m).gt7_layout_id ? `${IMG}circuits/traces/${circ(m).gt7_layout_id.replace(/-reverse$/, "")}.png` : "";
  const startOf = (m, cat = "D2") => (D.Manches_Categories.find(x => x.course_id === m.course_id && x.categorie_id === cat) || {}).heure_depart || m.heure || "19:00";
  const label = m => m.type === "Tryout" ? "Tryouts" : m.type === "Spéciale" ? "Course ouverte au public" : m.type === "Finale" ? `Manche ${m.manche} · Finale` : `Manche ${m.manche}`;
  // Icônes du site : un seul trait (2 px, bouts arrondis), dessinées en SVG plutôt qu'en caractères
  const ICONS = {
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    prev: '<path d="M15 6l-6 6 6 6"/>',
    next: '<path d="M9 6l6 6-6 6"/>',
    flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>'
  };
  const icon = (n, s = 18) => `<svg class="ico" viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]}</svg>`;
  const hm = h =>String(h).replace(/^~\s*/, "≈ ").replace(":", " h ");
  /** Lobbys d'une manche, D1 puis D2 : départ (Manches_Categories, sinon Horaire), ouverture du lobby, tours. */
  const lobbies = m => ["D1", "D2"].map(cat => {
    const info = D.Manches_Categories.find(x => x.course_id === m.course_id && x.categorie_id === cat);
    if (!info) return null;
    const h = etape => ((D.Horaire || []).find(x => x.categorie_id === cat && x.etape === etape) || {}).heure;
    return { cat, depart: info.heure_depart || h("Course"), ouverture: h("Ouverture du lobby"), tours: info.tours };
  }).filter(l => l && l.depart);
  /** Captures d'une manche (onglet Photos, envoyées depuis l'admin, fichiers dans Drive). w = largeur voulue. */
  const photos = cid => D.Photos.filter(p => p.course_id === cid && p.url && !no(p.publier)).sort((a, b) => (a.ordre || 0) - (b.ordre || 0));
  const photoSrc = (p, w) => /^https:\/\/lh3\./.test(p.url) ? `${p.url}=w${w}` : p.url;
  /** Rediffusions d'une manche (onglet Vods, géré dans l'admin) : YouTube ou Twitch. */
  const vods = cid => D.Vods.filter(v => v.course_id === cid && v.url && !no(v.publier)).sort((a, b) => (a.ordre || 0) - (b.ordre || 0))
    .map(v => ({ ...v, plateforme: v.plateforme || (/youtu\.?be/i.test(v.url) ? "YouTube" : /twitch\.tv/i.test(v.url) ? "Twitch" : "Vidéo") }));

  // ---------- Points et classement
  // Points d'une ligne : barème + meilleur tour + points extra (raison dans extra_motif)
  const ptsLigne = r => (Number(r.points) || 0) + (Number(r.points_bonus) || 0) + (Number(r.points_extra) || 0);
  const roundPts = (id, cid) => {
    let p = 0;
    for (const r of results(cid)) if (r.pilote_id === id) p += ptsLigne(r);
    for (const x of pens(cid)) if (x.pilote_id === id && typeof x.points === "number") p += x.points;
    return p;
  };
  const totals = list => {
    const t = {};
    for (const m of list) {
      for (const r of results(m.course_id)) t[r.pilote_id] = (t[r.pilote_id] || 0) + ptsLigne(r);
      for (const x of pens(m.course_id)) if (typeof x.points === "number") t[x.pilote_id] = (t[x.pilote_id] || 0) + x.points;
    }
    return t;
  };
  /** Rang avec égalités, comme le classement officiel de la ligue : 8, 8, puis 9 (rang « dense »). */
  const ranked = tot => {
    const list = Object.entries(tot).map(([id, pts]) => ({ id, pts: Math.round(pts * 10) / 10 })).sort((a, b) => b.pts - a.pts);
    const levels = [...new Set(list.map(r => r.pts))];
    list.forEach(r => { r.rank = String(levels.indexOf(r.pts) + 1); });
    return list;
  };
  const official = (s, type = "Pilote") => D.Classement_Final.filter(r => r.saison_id === s && r.type === type);
  /** Pilotes classés pour le graphique / les rangs : saison en cours = tous ; archives = rang officiel numérique (sans host ni réserves). */
  const eligible = s => isCurrent(s)
    ? (D.Engagements.some(e => e.saison_id === s && e.classement === "masque") ? new Set(Object.keys(totals(pilotRounds(s))).filter(id => classementDe(id, s) !== "masque")) : null)
    : new Set(official(s).filter(r => /^\d+$/.test(String(r.rang))).map(r => r.id));
  const lastLobby = (id, s) => {
    // Grille publiée par l'admin (aux 2 manches) : elle prime sur le lobby de la dernière course
    const g = D.Grilles.filter(x => x.saison_id === s && x.pilote_id === id).sort((a, b) => (b.a_partir_de || 0) - (a.a_partir_de || 0))[0];
    if (g && g.categorie_id) return g.categorie_id;
    let c = "";
    for (const m of done(s)) for (const r of results(m.course_id)) if (r.pilote_id === id && r.categorie_id) c = r.categorie_id;
    return c;
  };
  function standings(s, mode = "pilotes") {
    if (!isCurrent(s)) {
      return official(s, mode === "pilotes" ? "Pilote" : "Equipe").map(r => ({ id: r.id, rank: String(r.rang), pts: r.total_officiel, tag: r.role === "Réserve" ? "R" : "", note: r.note || "" }));
    }
    // Réglage de l'admin (Engagements.classement) : « masque » retire le pilote du classement public,
    // « D1 » / « D2 » impose sa division ; sinon la division du dernier lobby couru
    const tot = Object.fromEntries(Object.entries(totals(pilotRounds(s))).filter(([id]) => classementDe(id, s) !== "masque"));
    return ranked(tot).map(r => ({ ...r, tag: /^D\d$/.test(classementDe(r.id, s)) ? classementDe(r.id, s) : lastLobby(r.id, s) }));
  }
  const classementDe = (id, s) => (D.Engagements.find(e => e.saison_id === s && e.pilote_id === id) || {}).classement || "";
  /** Rang au classement après chaque manche comptée. */
  function positions(s) {
    const rs = pilotRounds(s), el = eligible(s), out = {};
    rs.forEach((m, i) => {
      const tot = totals(rs.slice(0, i + 1));
      const filtered = Object.fromEntries(Object.entries(tot).filter(([id]) => !el || el.has(id)));
      for (const r of ranked(filtered)) (out[r.id] = out[r.id] || [])[i] = +r.rank;
    });
    return { rs, out };
  }
  const teamOf = (id, s) => {
    const e = D.Engagements.find(x => x.saison_id === s && x.pilote_id === id);
    return e && e.equipe_id && teams[e.equipe_id] ? teams[e.equipe_id] : null;
  };
  /** Statistiques d'un pilote pour une saison. */
  function pilotStats(id, s) {
    const st = standings(s).find(r => r.id === id);
    const rows = done(s).map(m => {
      const r = results(m.course_id).find(x => x.pilote_id === id);
      const p = pens(m.course_id).filter(x => x.pilote_id === id);
      return { m, r, pens: p, pts: roundPts(id, m.course_id), counts: !no(m.points_pilotes) };
    }).filter(x => x.r || x.pens.length);
    const pos = rows.map(x => x.r && x.r.position).filter(Boolean);
    return {
      rank: st ? st.rank : "–", pts: st ? st.pts : 0, tag: st ? st.tag : "",
      races: rows.filter(x => x.r).length,
      wins: pos.filter(p => p === 1).length, podiums: pos.filter(p => p <= 3).length,
      best: pos.length ? Math.min(...pos) : null,
      fastest: rows.filter(x => x.r && yes(x.r.meilleur_tour)).length,
      penalties: rows.reduce((n, x) => n + x.pens.length, 0),
      rows,
    };
  }
  const seasonsOf = id => seasons.filter(s => D.Engagements.some(e => e.saison_id === s.saison_id && e.pilote_id === id) || D.Resultats.some(r => r.pilote_id === id && r.course_id.startsWith(s.saison_id)));

  // ---------- Icône de l'onglet : le logo choisi dans l'admin, centré dans un carré aux couleurs du site.
  // Logo par défaut (classique) : l'icône écrite dans les pages reste, c'est le même logo. L'icône est mémorisée pour chargeur.js (pages suivantes).
  function iconeOnglet(src) {
    const garder = v => { try { v ? localStorage.setItem("gtqcIcone", v) : localStorage.removeItem("gtqcIcone"); } catch (e) {} };
    if (!src) {
      garder("");
      document.querySelectorAll('link[rel="icon"]').forEach(l => { l.href = IMG + "logo/gtqc-logo-carre-512.png"; });
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";   // logo dans Drive : sans ça, le dessin ne peut pas être relu
    img.onload = () => {
      try {
        const n = 128, c = document.createElement("canvas"), g = c.getContext("2d");
        c.width = c.height = n;
        g.fillStyle = theme.fond || "#00162B";
        g.beginPath(); g.roundRect(0, 0, n, n, 24); g.fill();
        const k = Math.min((n - 8) / img.naturalWidth, (n - 8) / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
        g.drawImage(img, (n - w) / 2, (n - h) / 2, w, h);
        const url = c.toDataURL("image/png");
        document.querySelectorAll('link[rel="icon"]').forEach(l => { l.type = "image/png"; l.href = url; });
        garder(url);
      } catch (e) { console.warn("Icône d'onglet :", e.message); }
    };
    img.src = src;
  }

  // ---------- En-tête et pied de page
  function chrome() {
    // Sur fond marine : version sans fond blanc, avec halo jaune (outils/logo_gtqc_fonce.py)
    // Logo choisi dans l'admin (onglet Site : adresse Drive) ou fichier du site
    const LOGO_DEFAUT = "logo/gtqc-logo-classique-web.webp", logoCfg = cfg.logo_fond_fonce || LOGO_DEFAUT;
    $("logo").src = /^https:\/\/lh3\./.test(logoCfg) ? logoCfg + "=s0" : /^https?:/.test(logoCfg) ? logoCfg : IMG + logoCfg;
    if ($("logo2")) $("logo2").src = $("logo").src;
    iconeOnglet(logoCfg === LOGO_DEFAUT ? "" : $("logo").src);
    if ($("partners")) $("partners").innerHTML = D.Sponsors.filter(s => yes(s.afficher)).sort((a, b) => a.ordre - b.ordre).map(s => {
      const logo = s.logo_fond_fonce || s.logo;
      const inner = logo ? `<img src="${IMG + esc(logo)}" alt="${esc(s.nom)}">` : `<span class="txt">${esc(s.nom)}</span>`;
      return s.site_web ? `<a href="${esc(s.site_web)}" target="_blank" rel="noopener" title="${esc(s.nom)}">${inner}</a>` : `<span title="${esc(s.nom)}">${inner}</span>`;
    }).join("");
    if ($("horaire")) $("horaire").innerHTML = ["D1", "D2"].map(cat => `<div class="sched-h">Division ${cat.slice(1)} (${cat})</div><dl class="sched">${(D.Horaire || []).filter(h => h.categorie_id === cat).sort((a, b) => a.ordre - b.ordre).map(h => `<dt>${esc(hm(h.heure))}</dt><dd>${esc(h.etape)}${h.duree ? " (" + esc(h.duree) + ")" : ""}</dd>`).join("")}</dl>`).join("");
    if ($("links")) $("links").innerHTML = [["Discord", cfg.discord_url], ["Facebook", cfg.facebook_url], ["Instagram", cfg.instagram_url], ["YouTube", cfg.youtube_url]].filter(l => l[1]).map(([n, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${n}</a></li>`).join("");
    if ($("mail")) { const m = cfg.courriel_contact || ""; $("mail").innerHTML = m ? `<a href="mailto:${esc(m)}">${esc(m)}</a>` : ""; }
    const bar = $("topbar"); const onScroll = () => bar.classList.toggle("solid", scrollY > 40);
    addEventListener("scroll", onScroll, { passive: true }); onScroll();
    // Menu mobile : le bouton ouvre la navigation en panneau sous l'en-tête
    const btn = bar.querySelector(".menu-btn"), nav = bar.querySelector(".nav");
    nav.id = nav.id || "mainNav";
    btn.setAttribute("aria-controls", nav.id);
    const setOpen = open => {
      bar.classList.toggle("open", open);
      btn.setAttribute("aria-expanded", open);
      btn.innerHTML = open ? icon("close") + " Fermer" : icon("menu") + " Menu";
    };
    setOpen(false);
    btn.addEventListener("click", () => setOpen(!bar.classList.contains("open")));
    nav.addEventListener("click", e => { if (e.target.closest("a")) setOpen(false); });
    addEventListener("keydown", e => { if (e.key === "Escape") setOpen(false); });
    liveBar();
  }

  // ---------- Bandeau « en direct » : pilotes qui diffusent avec le tag GTQC pendant une soirée de course.
  // Source : API /twitch (Worker gtqc-api, clés Twitch côté serveur). Pas d'API = pas de bandeau.
  const API = window.GTQC_API || cfg.api_url || "";
  async function twitchStatus() {
    const rep = await fetch(API + "/twitch", { cache: "no-store" });
    return rep.json();
  }
  function liveBar() {
    if (!API || document.body.dataset.page === "tv") return;
    const bar = document.createElement("a");
    bar.className = "live-bar"; bar.href = "tv.html"; bar.hidden = true;
    $("topbar").after(bar);
    const refresh = async () => {
      try {
        const d = await twitchStatus();
        const live = (d.chaines || []).filter(c => c.live && c.gtqc).sort((a, b) => (b.spectateurs || 0) - (a.spectateurs || 0));
        bar.hidden = !(d.pendant_course && live.length);
        if (bar.hidden) return;
        const noms = live.slice(0, 3).map(c => esc(c.pseudo || c.chaine)).join(", ") + (live.length > 3 ? ` +${live.length - 3}` : "");
        bar.innerHTML = `<span class="live-dot" aria-hidden="true"></span><b>En direct</b><span class="live-names">${noms}</span><span class="live-cta">Regarder sur LIVE ›</span>`;
      } catch (err) { bar.hidden = true; }
    };
    refresh();
    setInterval(() => { if (!document.hidden) refresh(); }, 60000);
  }

  if (document.body && document.body.dataset.page === "legal") chrome();

  return { D, IMG, yes, no, cfg, circuits, gt7, pilots, teams, $, esc, name, asDate, fmtLong, fmtShort, fmtMon, COLORS, num, flag,
    seasons, current, isCurrent, rounds, counted, results, pens, done, pilotRounds, isPast, nextRound, circ, layout, traceSrc,
    startOf, label, hm, lobbies, icon, ptsLigne, roundPts, totals, ranked, official, standings, positions, teamOf, pilotStats, seasonsOf, chrome, vods, photos, photoSrc, API, twitchStatus };
})();
