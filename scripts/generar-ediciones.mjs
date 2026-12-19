// Genera una página propia para cada edición (/ediciones/<slug>/index.html) y el sitemap.xml.
// Los datos salen de js/app.js (ediciones pasadas) y del bloque ld+json de index.html (próxima edición),
// para que haya una sola fuente. Uso: node scripts/generar-ediciones.mjs
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SITE = "https://www.elgranbartenderspain.com";
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

// 1. Datos de las ediciones pasadas: el bloque de datos de app.js, sin tocar la página.
const app = read("js/app.js");
const start = app.indexOf("var A=[");
const endMark = "forEach(function(g){g[0].forEach(function(e){var k=g[1]+\" \"+e.n;if(VID[k])e.vid=VID[k]})});";
const end = app.indexOf(endMark) + endMark.length;
if (start < 0 || end < endMark.length) throw new Error("No encuentro los datos de las ediciones en js/app.js");
const ctx = {};
vm.createContext(ctx);
vm.runInContext(app.slice(start, end) + ";this.A=A;this.I=I;this.M=M;", ctx);

// 2. Próxima edición: el evento del ld+json de la portada.
const html = read("index.html");
const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
const next = ld["@graph"].find((x) => x["@type"] === "Event");

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const slugify = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

// "29 y 30 de septiembre de 2026" -> ["2026-09-29", "2026-09-30"]
function isoDates(texto) {
  const m = String(texto).match(/^(\d{1,2})(?:\s*y\s*(\d{1,2}))?\s+de\s+([a-záéíóú]+)\s+de\s+(\d{4})$/i);
  if (!m) return [];
  const mes = String(MESES.indexOf(m[3].toLowerCase()) + 1).padStart(2, "0");
  const d = (x) => `${m[4]}-${mes}-${String(x).padStart(2, "0")}`;
  return m[2] ? [d(m[1]), d(m[2])] : [d(m[1])];
}

const REGION = { Gijón: "Asturias", Oviedo: "Asturias", "Pola de Siero": "Asturias", Ibiza: "Islas Baleares", Villamañán: "León" };
const GRUPOS = [[ctx.I, "Ibiza"], [ctx.A, "Asturias"], [ctx.M, "Mini Gran Bartender"]];

// Lista ordenada de páginas: la próxima edición primero, después las pasadas (más reciente primero).
const pages = [];
const proxN = (next.name.match(/·\s*([IVX]+)\s+edición/i) || [])[1] || "III";
pages.push({
  futura: true, slug: `ibiza-${proxN.toLowerCase()}`, titulo: `Ibiza ${proxN}`, g: "Ibiza", n: proxN,
  c: next.location.address.addressLocality, v: next.location.name,
  fechas: [next.startDate, next.endDate].filter(Boolean), precio: next.offers?.price,
});
for (const [lista, g] of GRUPOS) {
  for (const e of lista) {
    const titulo = g === "Mini Gran Bartender" ? `Mini Gran Bartender ${e.n}` : `${g} ${e.n}`;
    pages.push({ ...e, g, titulo, slug: slugify(g === "Mini Gran Bartender" ? e.n : titulo), fechas: isoDates(e.f) });
  }
}
// Orden por fecha para "anterior / siguiente".
const cronologico = [...pages].sort((a, b) => (a.fechas[0] || "").localeCompare(b.fechas[0] || ""));

const fechaLarga = (p) => p.f || (p.fechas.length ? (() => {
  const [y, m, d] = p.fechas[0].split("-");
  const d2 = p.fechas[1] ? p.fechas[1].split("-")[2] : null;
  return `${+d}${d2 ? " y " + +d2 : ""} de ${MESES[+m - 1]} de ${y}`;
})() : "");

function lista(items) {
  return '<ol class="cmp">' + items.map((s) => {
    const [nombre, nota, extra] = s.split("|");
    return `<li><span>${esc(nombre)}</span><em>${esc(nota || "")}${extra ? ` <small>(${esc(extra)})</small>` : ""}</em></li>`;
  }).join("") + "</ol>";
}

function ytId(u) { const m = String(u).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/); return m && m[1]; }

function videos(p) {
  const v = (p.vid || []).map(([url, cap]) => {
    const id = ytId(url);
    if (!id) return "";
    return `<figure class="vd"><a class="vp" href="https://youtu.be/${id}" data-yt="${id}" aria-label="Reproducir: ${esc(cap)}"><img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" loading="lazy" width="480" height="360"><span aria-hidden="true">▶</span></a><figcaption>${esc(cap)}</figcaption></figure>`;
  }).join("");
  return v ? `<section><h2>Vídeos</h2><div class="vgrid">${v}</div></section>` : "";
}

function fotos(p) {
  const todas = [...(p.fotos || []), ...(p.gal || [])];
  if (!todas.length) return "";
  return `<section><h2>Fotos</h2><div class="gal">` + todas.map(([src, cap, pos]) =>
    `<figure><a href="/${esc(src)}"><img src="/${esc(src)}" alt="${esc(cap || "Foto de " + p.titulo)}" loading="lazy"${pos ? ` style="object-position:${esc(pos)}"` : ""}></a>${cap && !/^Foto \d+ de/.test(cap) ? `<figcaption>${esc(cap)}</figcaption>` : ""}</figure>`
  ).join("") + "</div></section>";
}

function descripcion(p) {
  if (p.futura) return `El Gran Bartender ${p.titulo}: ${fechaLarga(p)} en ${p.v}, ${p.c}. Competición de coctelería Clásico y Flair dentro de la Ibiza Cocktail Week. Inscripción abierta.`;
  const camp = [p.cl && `${p.cl} (Clásico)`, p.fl && `${p.fl} (Flair)`].filter(Boolean).join(" y ");
  return `El Gran Bartender ${p.titulo} · ${p.c}${p.v ? ", " + p.v : ""}, ${fechaLarga(p)}. Campeones: ${camp}. Clasificación completa, fotos y vídeos.`;
}

function jsonLd(p, url, img) {
  const ev = {
    "@type": "Event", name: `El Gran Bartender ${p.titulo}`, description: descripcion(p),
    startDate: p.fechas[0], endDate: p.fechas[1] || p.fechas[0],
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode", eventStatus: "https://schema.org/EventScheduled",
    image: [img], url,
    location: { "@type": "Place", name: p.v || p.c, address: { "@type": "PostalAddress", addressLocality: p.c, addressRegion: REGION[p.c] || "", addressCountry: "ES" } },
    organizer: { "@id": `${SITE}/#org` },
  };
  if (p.futura && p.precio) ev.offers = { "@type": "Offer", name: "Inscripción de competidor", price: p.precio, priceCurrency: "EUR", url: `${SITE}/#inscripcion`, availability: "https://schema.org/InStock" };
  const crumbs = { "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Inicio", item: `${SITE}/` },
    { "@type": "ListItem", position: 2, name: "Ediciones", item: `${SITE}/#ediciones` },
    { "@type": "ListItem", position: 3, name: p.titulo, item: url },
  ] };
  const org = ld["@graph"].find((x) => x["@type"] === "Organization");
  return JSON.stringify({ "@context": "https://schema.org", "@graph": [org, ev, crumbs] }).replace(/</g, "\\u003c");
}

function pagina(p) {
  const url = `${SITE}/ediciones/${p.slug}/`;
  const primera = [...(p.fotos || []), ...(p.gal || [])][0];
  const img = primera ? `${SITE}/${primera[0]}` : `${SITE}/og.png`;
  const titulo = p.futura ? `${p.titulo} · ${fechaLarga(p)} · El Gran Bartender Spain` : `${p.titulo} (${(p.fechas[0] || "").slice(0, 4)}) · Campeones y clasificación · El Gran Bartender Spain`;
  const i = cronologico.indexOf(p), ant = cronologico[i - 1], sig = cronologico[i + 1];
  const campeones = p.futura ? "" : `<dl class="chmp">${p.cl ? `<dt>Clásico</dt><dd>${esc(p.cl)}</dd>` : ""}${p.fl ? `<dt>Flair</dt><dd>${esc(p.fl)}</dd>` : ""}</dl>`;
  let cuerpo = "";
  if (p.futura) {
    cuerpo = `<section><h2>Cómo participar</h2><p>Dos categorías, Clásico y Flair, detrás de la misma barra, dentro de la Ibiza Cocktail Week. Para competir necesitas una cuenta de socio y la inscripción en la edición.</p>${p.precio ? `<p class="precio">Cuota de inscripción: <b>${esc(String(p.precio).replace(".", ","))} €</b></p>` : ""}<p><a class="btn" href="/#inscripcion">Quiero competir</a></p></section>`;
  } else {
    if (p.comp?.length) cuerpo += `<section><h2>Clasificación Clásico</h2>${lista(p.comp)}</section>`;
    if (p.compF?.length) cuerpo += `<section><h2>${esc(p.tF || "Clasificación Flair")}</h2>${lista(p.compF)}</section>`;
    if (p.compQ?.length) cuerpo += `<section><h2>${esc(p.tQ || "Clasificatoria")}</h2>${lista(p.compQ)}</section>`;
    if (p.otros?.length) cuerpo += `<section><h2>Otros participantes</h2><ul class="cmp otr">${p.otros.map((n) => `<li><span>${esc(n)}</span></li>`).join("")}</ul></section>`;
    if (p.nota) cuerpo += `<p class="dm">${esc(p.nota)}</p>`;
    cuerpo += videos(p) + fotos(p);
  }
  const nav = `<nav class="pn" aria-label="Otras ediciones">${ant ? `<a href="/ediciones/${ant.slug}/">← ${esc(ant.titulo)}</a>` : "<span></span>"}${sig ? `<a href="/ediciones/${sig.slug}/">${esc(sig.titulo)} →</a>` : ""}</nav>`;
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descripcion(p))}">
<link rel="canonical" href="${url}">
<link rel="icon" type="image/png" href="/favicon.png">
<meta property="og:type" content="website">
<meta property="og:locale" content="es_ES">
<meta property="og:site_name" content="El Gran Bartender Spain">
<meta property="og:title" content="${esc(p.titulo)} · El Gran Bartender Spain">
<meta property="og:description" content="${esc(descripcion(p))}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:url" content="${url}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="/fonts/big-shoulders-display.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/edicion.css">
<script type="application/ld+json">${jsonLd(p, url, img)}</script>
</head>
<body>
<header><div class="wrap"><a class="brand" href="/" aria-label="El Gran Bartender Spain, inicio"><img src="/logo.png" width="363" height="152" alt="El Gran Bartender"></a><a class="back" href="/#ediciones">Todas las ediciones</a></div></header>
<main class="wrap">
<p class="crumbs"><a href="/">Inicio</a> / <a href="/#ediciones">Ediciones</a> / <span>${esc(p.titulo)}</span></p>
<h1>${p.futura ? "Próxima edición · " : ""}${esc(p.titulo)}</h1>
<p class="meta">${esc([p.c, p.v, fechaLarga(p)].filter(Boolean).join(" · "))}</p>
${campeones}
${cuerpo}
${nav}
</main>
<footer><div class="wrap"><span>© ${new Date().getFullYear()} El Gran Bartender Spain · Bebe con responsabilidad</span><span><a href="/#contacto">Contacto</a> · <a href="https://www.instagram.com/elgranbartenderspain/">Instagram</a></span></div></footer>
<script src="/js/edicion.js" defer></script>
</body>
</html>
`;
}

for (const p of pages) {
  const dir = path.join(ROOT, "ediciones", p.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), pagina(p));
}

const hoy = new Date().toISOString().slice(0, 10);
const urls = [`${SITE}/`, ...pages.map((p) => `${SITE}/ediciones/${p.slug}/`)];
fs.writeFileSync(path.join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url>\n    <loc>${u}</loc>\n    <lastmod>${hoy}</lastmod>\n  </url>`).join("\n")}
</urlset>
`);
console.log(`${pages.length} páginas generadas:`, pages.map((p) => p.slug).join(", "));
