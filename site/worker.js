// GTQC — Worker du site public (gtqc.net). Déployé par Cloudflare à chaque « Push origin » (Workers Builds).
// Adresses propres : gtqc.net/pilotes.html sert public/pilotes.html ; les images restent sous /assets/.
// Seuls public/ et assets/ sont servis : le reste du dépôt (workers, apps-script, notes) n'est jamais public.

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // www.gtqc.net → gtqc.net
    if (url.hostname.startsWith('www.')) {
      url.hostname = url.hostname.slice(4);
      return Response.redirect(url.toString(), 301);
    }
    let chemin;
    try { chemin = decodeURIComponent(url.pathname); } catch { return introuvable(); }
    if (chemin.includes('..')) return introuvable();
    // Anciens liens partagés (/maquette/… puis /public/…) : même page à l'adresse propre
    const ancien = /^\/(maquette|public)(\/|$)/.exec(chemin);
    if (ancien) { url.pathname = chemin.slice(ancien[1].length + 1) || '/'; return Response.redirect(url.toString(), 301); }
    if (chemin.startsWith('/assets/')) return servir(env, request, url, chemin);
    if (chemin === '/' || chemin.endsWith('/')) chemin += 'index.html';
    else if (!/\.[a-z0-9]+$/i.test(chemin)) chemin += '.html';   // gtqc.net/pilotes → pilotes.html
    return servir(env, request, url, '/public' + chemin);
  },
};

async function servir(env, request, url, chemin) {
  const cible = new URL(url);
  cible.pathname = chemin;
  const rep = await env.ASSETS.fetch(new Request(cible, request));
  if (rep.status === 404) return introuvable();
  const res = new Response(rep.body, rep);
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.headers.set('X-Frame-Options', 'SAMEORIGIN');
  // Images publiques : l'admin (autre domaine) en dessine son icône d'onglet
  if (chemin.startsWith('/assets/')) res.headers.set('Access-Control-Allow-Origin', '*');
  return res;
}

function introuvable() {
  return new Response(`<!doctype html><html lang="fr-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page introuvable · GTQC</title></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#00162B;color:#fff;font-family:system-ui,sans-serif;text-align:center">
<div><h1 style="margin:0 0 8px">Page introuvable</h1><p><a href="/" style="color:#E6FF00">Retour au calendrier GTQC</a></p></div></body></html>`,
    { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin' } });
}
