/* GTQC – page Courses (calquée sur redbullracing.com/races). Les calculs sont dans commun.js. */
(() => {
  const G = window.GT, D = G.D, { $, esc } = G;
  let season = G.current, sel = 0, mode = "pilotes", showAll = false, picked = null;

  // ---------- Saisons
  function renderSeasons() {
    $("seasonSwitch").innerHTML = G.seasons.map(s => `<button type="button" aria-pressed="${s.saison_id === season}" data-s="${s.saison_id}">${esc(s.nom)}</button>`).join("");
  }
  $("seasonSwitch").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    season = b.dataset.s; mode = "pilotes"; showAll = false; picked = null; renderAll();
  });

  // ---------- Rail de dates (vertical, centré sur la manche choisie)
  const STEP = 104;
  const mobile = () => matchMedia("(max-width: 860px)").matches;
  function renderRail() {
    $("rail").innerHTML = G.rounds(season).map((m, i) => {
      const d = G.asDate(m.date);
      return `<li data-i="${i}" class="${m.type !== "Course" && m.type !== "Finale" ? "special" : ""}"><button type="button" aria-label="${esc(G.label(m))}, ${esc(G.circ(m).nom)}">
        <span class="d">${String(d.getDate()).padStart(2, "0")}</span>
        <span class="m">${G.flag(G.circ(m).code_pays)} ${esc(G.fmtMon.format(d).replace(".", ""))}</span></button></li>`;
    }).join("");
    placeRail();
  }
  function placeRail() {
    [...$("rail").children].forEach(li => {
      const dist = +li.dataset.i - sel, a = Math.abs(dist);
      li.classList.toggle("on", dist === 0);
      // Une seule date dans l'ordre de tabulation ; les flèches du clavier passent aux autres
      const b = li.querySelector("button");
      b.tabIndex = dist === 0 ? 0 : -1;
      if (dist === 0) b.setAttribute("aria-current", "date"); else b.removeAttribute("aria-current");
      if (mobile()) { li.style.transform = li.style.opacity = li.style.pointerEvents = ""; return; }
      li.style.transform = `translateY(calc(-50% + ${dist * STEP}px))`;
      // 2 dates de chaque côté : la 3e passerait sous les flèches
      li.style.opacity = [1, .72, .4][a] ?? 0;
      li.style.pointerEvents = a > 2 ? "none" : "";
    });
    if (mobile()) { const on = $("rail").querySelector(".on"); on && on.scrollIntoView({ inline: "center", block: "nearest" }); }
  }
  const go = i => {
    const n = Math.max(0, Math.min(G.rounds(season).length - 1, i));
    if (n === sel) return false;
    sel = n; placeRail(); renderEvent();
    const m = G.rounds(season)[sel];
    $("eventSr").textContent = `${G.label(m)}, ${G.circ(m).nom || m.circuit_id}, ${G.fmtLong.format(G.asDate(m.date))}.`;
    return true;
  };
  $("rail").addEventListener("click", e => { const li = e.target.closest("li"); if (li) go(+li.dataset.i); });
  $("railUp").addEventListener("click", () => go(sel - 1));
  $("railDown").addEventListener("click", () => go(sel + 1));
  let wheelLock = 0;
  document.querySelector(".rail-wrap").addEventListener("wheel", e => {
    if (mobile()) return;
    // Au bout du calendrier, la molette fait défiler la page normalement
    const dir = e.deltaY > 0 ? 1 : -1, last = G.rounds(season).length - 1;
    if ((dir > 0 && sel >= last) || (dir < 0 && sel <= 0)) return;
    e.preventDefault();
    const t = Date.now(); if (t - wheelLock < 280) return; wheelLock = t;
    go(sel + dir);
  }, { passive: false });
  document.addEventListener("keydown", e => {
    if (!$("drawer").hidden && e.key === "Escape") return closeDrawer();
    if (document.activeElement && document.activeElement.closest(".rail-wrap")) {
      const d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      if (go(sel + d) && document.activeElement.closest(".rail")) $("rail").querySelector(".on button").focus();
    }
  });

  // ---------- Manche en vedette
  let timer;
  function renderEvent() {
    const m = G.rounds(season)[sel], c = G.circ(m), res = G.results(m.course_id), nxt = G.nextRound(season);
    const over = res.length > 0 || G.isPast(m);
    const seasonImg = (D.Saisons.find(s => s.saison_id === season) || {}).image;
    // Photo recadrée sans texte (outils/photos_manches.py) quand elle existe, sinon l'image de la saison
    const bg = m.image && /^manches\//.test(m.image) ? m.image.replace("manches/", "manches/photo/") : (m.image || seasonImg);
    $("heroBg").style.backgroundImage = bg ? `url("${G.IMG + bg}")` : "";
    let extra = "";
    if (res.length) {
      const cats = [...new Set(res.map(r => r.categorie_id || ""))];
      extra = `<div class="winners">${cats.map(cat => {
        const w = res.filter(r => (r.categorie_id || "") === cat).sort((a, b) => (a.position || 99) - (b.position || 99) || b.points - a.points)[0];
        return `<div><small>Vainqueur${cat ? " " + esc(cat) : ""}</small><strong>${esc(G.name(w.pilote_id))}</strong></div>`;
      }).join("")}</div>`;
    }
    // Deux lobbys le même soir : chaque division voit son heure. Le compte à rebours vise le premier départ.
    const lobs = m.type === "Tryout" ? [] : G.lobbies(m);
    const first = lobs.slice().sort((a, b) => String(a.depart).localeCompare(String(b.depart)))[0];
    const lobbyRow = lobs.length && !res.length ? `<dl class="lobbies">${lobs.map(l => `<div>
        <dt><span class="div-tag ${l.cat}">${l.cat}</span></dt>
        <dd><b>${esc(G.hm(l.depart))}</b><span>${esc([l.ouverture && "lobby ouvert à " + G.hm(l.ouverture), l.tours && l.tours + " tours"].filter(Boolean).join(" · "))}</span></dd></div>`).join("")}</dl>` : "";
    if (!res.length && !over && m.type !== "Tryout") extra = `<div class="count-wrap"><p class="count-lbl">${first ? `Départ ${first.cat} dans` : "Départ dans"}</p><div class="count" id="count" aria-hidden="true"></div><p class="sr-only" id="countSr"></p></div>`;
    const reveal = m.reglages_reveles_le ? G.fmtShort.format(G.asDate(m.reglages_reveles_le)).replace(".", "") : "";
    const setNote = res.length || over || m.type === "Tryout" ? ""
      : m.reglages_caches ? `<p class="set-note">Réglages dévoilés ${reveal ? "le " + esc(reveal) : "quelques jours avant"}</p>`
      : `<p class="set-note on">Réglages disponibles</p>`;
    const badge = res.length || (over && m.type === "Tryout") ? `<span class="badge">Terminée</span>`
      : over ? `<span class="badge">Résultats à venir</span>`
      : nxt && nxt.course_id === m.course_id ? `<span class="badge next">Prochaine course</span>` : `<span class="badge">À venir</span>`;
    const src = G.traceSrc(m);
    $("event").innerHTML = `
      ${src ? `<img class="trace" src="${src}" alt="Tracé de ${esc(c.nom || m.circuit_id)}" onerror="this.classList.add('missing')">` : ""}
      <p class="tagline">Gran Turismo Québec · Ligue PS5 Gran Turismo 7</p>
      <div class="badges"><span class="badge">${esc(G.label(m))}</span>${badge}</div>
      <h1>${esc(c.nom || m.circuit_id)}</h1>
      <div class="where">${G.flag(c.code_pays)} ${esc(c.layout && c.layout !== "Complet" ? c.layout : c.pays || "")}</div>
      <div class="when">${esc(G.fmtLong.format(G.asDate(m.date)))}${m.date_fin ? " au " + esc(G.fmtLong.format(G.asDate(m.date_fin))) : ""}${m.type !== "Tryout" && !lobbyRow ? " · " + esc(G.hm(first ? first.depart : G.startOf(m))) : ""}</div>
      ${lobbyRow}
      ${extra}
      <div class="ctas"><button class="pill-btn" type="button" id="openDrawer">${res.length ? "Voir les résultats" : setNote && !m.reglages_caches ? "Voir les réglages" : "Voir la manche"}</button>
      ${(() => { const v = G.vods(m.course_id)[0]; return v ? `<a class="pill-btn ghost" href="${esc(v.url)}" target="_blank" rel="noopener">Revoir la course</a>` : `<a class="pill-btn ghost" href="rejoindre.html">Rejoindre la ligue</a>`; })()}
      ${setNote}</div>`;
    $("openDrawer").addEventListener("click", openDrawer);
    clearInterval(timer);
    if ($("count")) {
      const target = G.asDate(m.date, first ? first.depart : G.startOf(m));
      const tick = () => {
        const s = Math.max(0, Math.floor((target - new Date()) / 1000));
        $("count").innerHTML = [["jours", s / 86400], ["heures", s % 86400 / 3600], ["min", s % 3600 / 60], ["sec", s % 60]]
          .map(([l, v]) => `<div><b>${String(Math.floor(v)).padStart(2, "0")}</b><span>${l}</span></div>`).join("");
      };
      tick(); timer = setInterval(tick, 1000);
      // Les chiffres changent chaque seconde : les lecteurs d'écran lisent une phrase fixe à la place
      const s0 = Math.max(0, (target - new Date()) / 1000), j = Math.floor(s0 / 86400), h = Math.floor(s0 % 86400 / 3600);
      $("countSr").textContent = `${first ? "Départ " + first.cat : "Départ"} dans ${j} jour${j > 1 ? "s" : ""} et ${h} heure${h > 1 ? "s" : ""}.`;
    }
  }

  // ---------- Fiche de la manche (panneau)
  function openDrawer() {
    const m = G.rounds(season)[sel], c = G.circ(m), g = G.layout(m), src = G.traceSrc(m);
    const stats = [["km", c.longueur_km], ["virages", c.virages], ["m de ligne droite", g.ligne_droite_m]].filter(s => s[1]);
    const cars = D.Voitures.filter(v => v.saison_id === season && v.groupe === m.groupe_voiture).map(v => v.voiture);
    const kv = [["Voitures", [m.groupe_voiture, cars.join(", ")].filter(Boolean).join(" : ")],["Moment de la journée", [m.heure_du_jour, m.vitesse_temps].filter(Boolean).join(" ")],
      ["Conditions", m.conditions], ["Consommation", m.conso_carburant], ["Usure des pneus", m.usure_pneus],
      ["Arrêt obligatoire", m.arret_pit_min ? m.arret_pit_min + " arrêt" : ""], ["Carburant au départ", m.carburant_initial_l ? m.carburant_initial_l + " L" : ""],
      ["Ravitaillement", m.ravitaillement], ["Temps au stand", m.temps_pit_s ? "≈ " + m.temps_pit_s + " s" : ""]].filter(x => x[1]);
    const res = G.results(m.course_id), pen = G.pens(m.course_id), vodList = G.vods(m.course_id);
    shots = G.photos(m.course_id);
    const cats = D.Manches_Categories.filter(x => x.course_id === m.course_id);
    const ids = [...new Set([...cats.map(x => x.categorie_id || ""), ...res.map(r => r.categorie_id || "")])].sort();
    const lobs = G.lobbies(m);
    const cards = ids.map(cat => {
      const info = cats.find(x => (x.categorie_id || "") === cat) || {};
      const rows = res.filter(r => (r.categorie_id || "") === cat).sort((a, b) => (a.position || 99) - (b.position || 99) || b.points - a.points);
      const lob = lobs.find(l => l.cat === cat) || {};
      const meta = [info.tours ? info.tours + " tours" : info.duree, lob.ouverture && "lobby " + G.hm(lob.ouverture), (lob.depart || info.heure_depart) && "départ " + G.hm(lob.depart || info.heure_depart)].filter(Boolean).join(" · ");
      const pl = pen.filter(x => rows.some(r => r.pilote_id === x.pilote_id));
      return `<div class="card"><h3>${cat ? `Division ${cat.slice(1)} (${cat})` : "Résultats"} <small>${esc(meta)}</small></h3>
        ${rows.length ? `<table class="mini">${rows.map((r, i) => `<tr><td>${r.position || i + 1}</td><td><a class="plink" href="pilotes.html#${esc(r.pilote_id)}">${esc(G.name(r.pilote_id))}</a>${G.yes(r.meilleur_tour) ? '<span class="fl">MT</span>' : ""}</td><td>${G.ptsLigne(r)}${Number(r.points_extra) ? `<sup class="extra" title="${esc((r.points_extra > 0 ? "+" : "") + r.points_extra + " : " + (r.extra_motif || ""))}">*</sup>` : ""}</td></tr>`).join("")}</table>
          ${rows.filter(r => Number(r.points_extra)).map(r => `<p class="extra-note">* ${esc(G.name(r.pilote_id))} : ${r.points_extra > 0 ? "+" : ""}${esc(r.points_extra)} pt${Math.abs(r.points_extra) > 1 ? "s" : ""}${r.extra_motif ? " (" + esc(r.extra_motif) + ")" : ""}</p>`).join("")}`
          : `<p class="muted">${G.isPast(m) ? "Aucun résultat saisi." : "Résultats après la course."}</p>`}
        ${pl.map(x => `<div class="pen">${G.icon("flag", 16)} ${esc(G.name(x.pilote_id))} : ${esc(x.type === "Points" ? `${x.points} pt${Math.abs(x.points) > 1 ? "s" : ""}` : x.type === "Temps" ? "+" + x.secondes + " s" : "avertissement")}</div>`).join("")}</div>`;
    }).join("");
    $("drawerBody").innerHTML = `
      <div class="dr-head"><span class="badge" style="justify-self:start">${esc(G.label(m))}</span><h2 id="drawerTitle">${esc(c.nom)}</h2>
        <div class="where">${G.flag(c.code_pays)} ${esc([c.pays, c.layout].filter(Boolean).join(" · "))}</div>
        <div class="muted">${esc(G.fmtLong.format(G.asDate(m.date)))}</div></div>
      ${src ? `<div class="dr-trace"><img src="${src}" alt="Tracé de ${esc(c.nom)}"></div>` : ""}
      ${stats.length ? `<div class="stats">${stats.map(s => `<div><b>${esc(String(s[1]).replace(".", ","))}</b><span>${s[0]}</span></div>`).join("")}</div>` : ""}
      ${kv.length || m.reglages_caches ? `<div class="dr-set"><h3>Réglages de course</h3>
        ${kv.length ? `<dl class="kv">${kv.map(([k, v]) => `<div${v.length > 40 ? ' class="wide"' : ""}><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}
        ${m.reglages_caches ? `<p class="secret">Les autres réglages seront dévoilés ${m.reglages_reveles_le ? "le " + esc(G.fmtLong.format(G.asDate(m.reglages_reveles_le))) : "quelques jours avant la manche"}.</p>` : ""}</div>` : ""}
      ${shots.length ? `<div class="shots"><h3>Captures <small>${shots.length}</small></h3><div class="shot-grid">${shots.map((p, i) => `<button type="button" class="shot" data-shot="${i}" aria-label="Agrandir la capture ${i + 1}${p.legende ? " : " + esc(p.legende) : ""}"><img src="${esc(G.photoSrc(p, 480))}" alt="" loading="lazy"></button>`).join("")}</div></div>` : ""}
      ${vodList.length ? `<div class="vods"><h3>Revoir la course</h3>${vodList.map(v => `<a class="vod ${v.plateforme.toLowerCase()}" href="${esc(v.url)}" target="_blank" rel="noopener"><span>${esc(v.plateforme)}</span>${esc(v.titre || (v.categorie_id ? "Division " + v.categorie_id.slice(1) : "Rediffusion"))}</a>`).join("")}</div>` : ""}
      ${m.note_publique ? `<p class="muted">${esc(m.note_publique)}</p>` : ""}
      <div class="cards">${cards}</div>`;
    $("drawer").hidden = false;
    // Le reste de la page devient inerte : le focus et les lecteurs d'écran restent dans la fiche
    document.querySelectorAll("body > header, body > main, body > footer").forEach(el => { el.inert = true; });
    document.querySelector(".drawer-close").focus();
  }
  // ---------- Captures en grand (visionneuse)
  let shots = [], shotAt = 0;
  const viewer = document.createElement("dialog");
  viewer.className = "viewer";
  viewer.innerHTML = `<button type="button" class="v-close" aria-label="Fermer">${G.icon("close", 22)}</button><button type="button" class="v-nav prev" aria-label="Capture précédente">${G.icon("prev", 26)}</button>
    <figure><img alt=""><figcaption></figcaption></figure><button type="button" class="v-nav next" aria-label="Capture suivante">${G.icon("next", 26)}</button>`;
  document.body.append(viewer);
  const showShot = i => {
    shotAt = (i + shots.length) % shots.length;
    const p = shots[shotAt];
    viewer.querySelector("img").src = G.photoSrc(p, 1920);
    viewer.querySelector("figcaption").textContent = [p.legende, `${shotAt + 1} / ${shots.length}`].filter(Boolean).join(" · ");
    viewer.querySelectorAll(".v-nav").forEach(b => { b.hidden = shots.length < 2; });
  };
  viewer.addEventListener("click", e => {
    if (e.target.closest(".prev")) showShot(shotAt - 1);
    else if (e.target.closest(".next")) showShot(shotAt + 1);
    else if (e.target.closest(".v-close") || e.target === viewer) viewer.close();
  });
  viewer.addEventListener("keydown", e => { if (e.key === "ArrowLeft") showShot(shotAt - 1); if (e.key === "ArrowRight") showShot(shotAt + 1); });
  $("drawerBody").addEventListener("click", e => { const b = e.target.closest("[data-shot]"); if (!b) return; showShot(+b.dataset.shot); viewer.showModal(); });

  function closeDrawer() {
    $("drawer").hidden = true;
    document.querySelectorAll("body > header, body > main, body > footer").forEach(el => { el.inert = false; });
    const b = $("openDrawer"); b && b.focus();
  }
  // Tab boucle dans la fiche (le navigateur peut sinon sortir vers sa propre barre)
  $("drawer").addEventListener("keydown", e => {
    if (e.key !== "Tab") return;
    const f = [...$("drawer").querySelectorAll("button, a[href], [tabindex]:not([tabindex='-1'])")].filter(el => el.offsetParent);
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  });
  $("drawer").addEventListener("click", e => { if (e.target.closest("[data-close]")) closeDrawer(); });

  // ---------- Classement (2 colonnes)
  function renderStandings() {
    const hasTeams = !G.isCurrent(season) && G.official(season, "Equipe").length;
    $("toggle").className = "toggle" + (hasTeams ? "" : " single");
    $("toggle").innerHTML = `<button type="button" class="opt ${mode === "pilotes" ? "on" : ""}" data-m="pilotes">Pilotes</button>
      <button type="button" class="sw" role="switch" aria-checked="${mode === "equipes"}" aria-label="Pilotes ou équipes" data-m="flip"></button>
      <button type="button" class="opt ${mode === "equipes" ? "on" : ""}" data-m="equipes">Équipes</button>`;
    const list = G.standings(season, mode);
    const shown = showAll ? list : list.slice(0, 8);
    $("rows").innerHTML = shown.map((r, i) => {
      const team = mode === "equipes";
      const nm = team ? (G.teams[r.id] || {}).nom || r.id : G.name(r.id);
      const tag = r.tag ? `<span class="div-tag ${r.tag}">${r.tag === "R" ? "Rés." : r.tag}</span>` : "<span></span>";
      const t = G.teamOf(r.id, season);
      const sub = team ? D.Equipe_Membres.filter(x => x.equipe_id === r.id && x.pilote_id).map(x => G.name(x.pilote_id)).join(" · ")
        : G.isCurrent(season) ? "" :[t && t.nom, r.note].filter(Boolean).join(" · ");
      const n = team ? `<span class="n">${esc(nm)}</span>` : `<a class="n plink" href="pilotes.html#${esc(r.id)}">${esc(nm)}</a>`;
      return `<li class="${i === 0 ? "lead" : ""}"><span class="p">${esc(r.rank)}</span>${n}${tag}<span class="t">${esc(sub)}</span><span class="pts">${esc(G.num(+r.pts))}</span></li>`;
    }).join("");
    $("moreWrap").hidden = list.length <= 8;
    $("moreWrap").classList.toggle("open", showAll);
    $("moreBtn").textContent = showAll ? "Voir moins" : "Voir plus";
    $("stNote").textContent = G.isCurrent(season)
      ? `Après ${G.pilotRounds(season).length} manches. Les points des divisions 1 et 2 s'additionnent ; les lobbys changent aux 2 manches selon ce classement.`
      : mode === "pilotes" ? "Classement officiel tel qu'annoncé. Le total des pilotes ne compte pas la manche 10." : "Les points des remplaçants comptent pour les équipes.";
  }
  $("toggle").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    mode = b.dataset.m === "flip" ? (mode === "pilotes" ? "equipes" : "pilotes") : b.dataset.m; showAll = false; renderStandings();
  });
  $("moreBtn").addEventListener("click", () => { showAll = !showAll; renderStandings(); if (!showAll) $("classement").scrollIntoView(); });

  // ---------- Résultats : position à l'arrivée de chaque course, ou position au classement général après chaque manche
  let chartMode = "arrivee";
  const MAX_PICK = 10;
  function finishes() {
    const rs = G.pilotRounds(season), out = {}, cat = {};
    rs.forEach((m, i) => G.results(m.course_id).forEach(r => {
      if (r.position) { (out[r.pilote_id] = out[r.pilote_id] || [])[i] = r.position; (cat[r.pilote_id] = cat[r.pilote_id] || [])[i] = r.categorie_id; }
    }));
    return { rs, out, cat };
  }
  function renderChart() {
    const canFinish = G.isCurrent(season);  // la S1 n'a que des points, pas de positions
    if (!canFinish) chartMode = "classement";
    $("chartMode").innerHTML = canFinish ? [["arrivee", "Arrivée de la course"], ["classement", "Classement général"]]
      .map(([k, l]) => `<button type="button" aria-pressed="${k === chartMode}" data-c="${k}">${l}</button>`).join("") : "";
    $("chartSub").textContent = chartMode === "arrivee"
      ? "Position à l'arrivée dans le lobby du pilote (D1 ou D2) à chaque manche."
      : "Position au classement général (points cumulés) après chaque manche.";
    const ranking = G.positions(season);
    const { rs, out, cat } = chartMode === "arrivee" ? finishes() : { ...ranking, cat: {} };
    const last = rs.length - 1;
    const rk = ranking.out, rl = ranking.rs.length - 1;
    // Liste des pilotes triée par classement général, quel que soit le mode
    const all = Object.keys(rk).filter(id => out[id]).sort((a, b) => (rk[a][rl] || 99) - (rk[b][rl] || 99));
    if (!picked) picked = all.slice(0, 5);
    const full = picked.length >= MAX_PICK;
    $("pickerPop").innerHTML = (full ? `<p class="max">Maximum ${MAX_PICK} pilotes : décoche-en un pour en ajouter un autre.</p>` : "")
      + all.map(id => `<label><input type="checkbox" value="${esc(id)}" ${picked.includes(id) ? "checked" : full ? "disabled" : ""}> ${esc(G.name(id))}</label>`).join("");
    // Le graphique se dessine à la largeur réelle de sa boîte : le texte garde sa taille, rien ne déborde sur mobile
    const W = Math.max(300, Math.round($("chart").parentElement.clientWidth || 1100)), small = W < 640;
    const H = small ? 320 : 460, L = small ? 30 : 40, R = small ? 14 : 24, T = 18, B = small ? 38 : 46;
    $("chart").style.height = H + "px";
    const maxPos = Math.max(5, ...picked.flatMap(id => (out[id] || []).filter(Boolean)));
    const x = i => L + (rs.length <= 1 ? (W - L - R) / 2 : i * (W - L - R) / (rs.length - 1));
    const y = p => T + (p - 1) * (H - T - B) / Math.max(1, maxPos - 1);
    let s = `<g class="g">`;
    const stepY = maxPos > 20 ? 5 : maxPos > (small ? 8 : 10) ? 2 : 1;
    for (let p = 1; p <= maxPos; p += stepY) s += `<line x1="${L}" x2="${W - R}" y1="${y(p)}" y2="${y(p)}"/><text x="${L - 12}" y="${y(p) + 4}" text-anchor="end">${p}</text>`;
    rs.forEach((m, i) => { s += `<line x1="${x(i)}" x2="${x(i)}" y1="${T}" y2="${H - B}" stroke-dasharray="2 6"/><text x="${x(i)}" y="${H - 18}" text-anchor="middle">M${m.manche}</text>`; });
    s += `</g>`;
    picked.forEach((id, k) => {
      const col = G.COLORS[k % G.COLORS.length], pts = (out[id] || []).map((p, i) => p ? [x(i), y(p), p, i] : null).filter(Boolean);
      if (!pts.length) return;
      // Une ligne sur deux en pointillé : les pilotes se distinguent aussi sans la couleur
      s += `<polyline fill="none" stroke="${col}" stroke-width="3"${k % 2 ? ' stroke-dasharray="9 6"' : ""}stroke-linejoin="round" stroke-linecap="round" points="${pts.map(p => p[0] + "," + p[1]).join(" ")}"/>`;
      pts.forEach(p => {
        const lob = (cat[id] || [])[p[3]];
        const ord = p[2] === 1 ? "1er" : p[2] + "e";
        const what = chartMode === "arrivee" ? `${ord} à l'arrivée${lob ? " (" + lob + ")" : ""}` : `${ord} au classement`;
        const info = `${G.name(id)} · M${rs[p[3]].manche} : ${what}`;
        // Point visible + zone de toucher plus large (doigt) qui affiche le détail sous le graphique
        s += `<circle cx="${p[0]}" cy="${p[1]}" r="5" fill="${col}"/><circle class="hit" cx="${p[0]}" cy="${p[1]}" r="14" data-info="${esc(info)}" data-c="${col}"><title>${esc(info)}</title></circle>`;
      });
    });
    const c = $("chart");
    c.setAttribute("viewBox", `0 0 ${W} ${H}`);
    c.innerHTML = rs.length ? s : `<text x="20" y="40">Aucune manche terminée.</text>`;
    $("legend").innerHTML = picked.map((id, k) => `<span style="--c:${G.COLORS[k % G.COLORS.length]}"><i${k % 2 ? ' class="dash"' : ""}></i>${esc(G.name(id))} · ${rk[id] && rk[id][rl] ? (rk[id][rl] === 1 ? "1er" : rk[id][rl] + "e") : "–"}</span>`).join("");
  }
  const showTip = e => {
    const h = e.target.closest && e.target.closest(".hit");
    if (!h) return;
    $("chartTip").innerHTML = `<i style="--c:${esc(h.dataset.c)}"></i>${esc(h.dataset.info)}`;
  };
  if (matchMedia("(hover: hover)").matches) $("chartTip").textContent = "Survole un point du graphique pour voir le détail.";
  $("chart").addEventListener("click", showTip);
  $("chart").addEventListener("pointerover", e => { if (e.pointerType === "mouse") showTip(e); });
  let chartW = 0;
  addEventListener("resize", () => {
    const w = $("chart").parentElement.clientWidth;
    if (Math.abs(w - chartW) > 40) { chartW = w; renderChart(); }
  });
  $("chartMode").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; chartMode = b.dataset.c; renderChart(); });
  $("pickerBtn").addEventListener("click", () => { const p = $("pickerPop"); p.hidden = !p.hidden; $("pickerBtn").setAttribute("aria-expanded", String(!p.hidden)); });
  document.addEventListener("click", e => { if (!e.target.closest("#picker")) { $("pickerPop").hidden = true; $("pickerBtn").setAttribute("aria-expanded", "false"); } });
  $("pickerPop").addEventListener("change", e => {
    const id = e.target.value;
    picked = e.target.checked ? [...picked, id].slice(0, MAX_PICK) : picked.filter(v => v !== id);
    renderChart();
  });

  function renderAll() {
    const rs = G.rounds(season), nxt = G.nextRound(season), last = G.done(season).slice(-1)[0];
    sel = Math.max(0, rs.findIndex(m => m.course_id === (nxt || last || rs[0]).course_id));
    renderSeasons(); renderRail(); renderEvent(); renderStandings(); renderChart();
  }
  G.chrome(); addEventListener("resize", placeRail); renderAll();
})();
