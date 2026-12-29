// Genera una página propia para cada edición (/ediciones/<slug>/index.html), las páginas
// /inscripcion/ y /marcas/, la versión en inglés (/en/, /en/registration/, /en/brands/) y el sitemap.xml.
// Los datos salen de js/app.js (ediciones pasadas) y del bloque ld+json de index.html (próxima edición),
// para que haya una sola fuente. Uso: node scripts/generar-ediciones.mjs
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import crypto from "node:crypto";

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
let html = read("index.html");

// 0. Huellas del código (auditoría E3): cada archivo de js/ y css/ se pide como archivo.js?v=<huella>.
// La huella cambia solo si cambia el archivo, así vercel.json puede dejar que el navegador lo guarde un año.
const huella = (f) => crypto.createHash("sha1").update(fs.readFileSync(path.join(ROOT, f))).digest("hex").slice(0, 10);
const H = {};
for (const f of fs.readdirSync(path.join(ROOT, "js")).filter((x) => x.endsWith(".js") && x !== "carga.js")) H[`js/${f}`] = huella(`js/${f}`);
H["css/edicion.css"] = huella("css/edicion.css");
{
  const carga = read("js/carga.js");
  const nueva = carga.replace(/var V = \{[^}]*\};/, `var V = ${JSON.stringify(Object.fromEntries(Object.entries(H).filter(([k]) => k.startsWith("js/") && !["js/edicion.js", "js/paginas.js"].includes(k))))};`);
  if (nueva === carga && !/var V = \{/.test(carga)) throw new Error("No encuentro 'var V = {...};' en js/carga.js");
  if (nueva !== carga) fs.writeFileSync(path.join(ROOT, "js/carga.js"), nueva);
  H["js/carga.js"] = huella("js/carga.js");
  const h2 = html.replace(/<script src="js\/carga\.js(\?v=[0-9a-f]+)?" defer><\/script>/, `<script src="js/carga.js?v=${H["js/carga.js"]}" defer></script>`);
  if (!h2.includes(`js/carga.js?v=${H["js/carga.js"]}`)) throw new Error("No encuentro el <script> de js/carga.js en index.html");
  if (h2 !== html) { fs.writeFileSync(path.join(ROOT, "index.html"), h2); html = h2; }
}
const v = (f) => `/${f}?v=${H[f]}`;

// 1b. Preguntas frecuentes para Google (FAQPage): salen de la sección #faq de la portada y se escriben
// en el bloque <script id="ld-faq"> de index.html, para que siempre digan lo mismo que la página.
const quitaEtiquetas = (t) => t.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
function faqLd(tr = (x) => x) {
  const sec = ((html.match(/<section[^>]*id="faq"[\s\S]*?<\/section>/) || [""])[0]).replace(/(<span id="faq-np">)[^<]*/, "$1" + CF.paises);
  const items = [...sec.matchAll(/<details><summary>([\s\S]*?)<\/summary><p[^>]*>([\s\S]*?)<\/p><\/details>/g)];
  if (!items.length) throw new Error("No encuentro las preguntas frecuentes en index.html");
  // Las partes de una respuesta (texto y enlaces) se traducen por separado, como hace js/en.js en la página.
  const texto = (h) => h.split(/(<[^>]+>)/).map((x) => (x.startsWith("<") ? "" : tr(x.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")))).join("").replace(/\s+/g, " ").trim();
  return JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map(([, q, a]) => ({
    "@type": "Question", name: texto(q), acceptedAnswer: { "@type": "Answer", text: texto(a) },
  })) }).replace(/</g, "\\u003c");
}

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

// Copias WebP creadas por scripts/fotos-webp.py (X.s.webp pequeña, X.webp grande). Si falta la copia, se usa el JPG.
const MEDIDAS = fs.existsSync(path.join(ROOT, "fotos-medidas.json")) ? JSON.parse(read("fotos-medidas.json")) : {};
const webp = (src, peq) => { const w = src.replace(/\.jpg$/i, peq ? ".s.webp" : ".webp"); return w !== src && fs.existsSync(path.join(ROOT, w)) ? w : src; };
const medida = (src) => { const m = MEDIDAS[src]; if (!m) return ""; const w = Math.min(480, m[0]); return ` width="${w}" height="${Math.round((m[1] * w) / m[0])}"`; };
function fotos(p) {
  const todas = [...(p.fotos || []), ...(p.gal || [])];
  if (!todas.length) return "";
  return `<section><h2>Fotos</h2><div class="gal">` + todas.map(([src, cap, pos]) =>
    `<figure><a href="/${esc(webp(src))}"><img src="/${esc(webp(src, true))}"${medida(src)} alt="${esc(cap || "Foto de " + p.titulo)}" loading="lazy"${pos ? ` style="object-position:${esc(pos)}"` : ""}></a>${cap && !/^Foto \d+ de/.test(cap) ? `<figcaption>${esc(cap)}</figcaption>` : ""}</figure>`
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
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:locale" content="es_ES">
<meta property="og:site_name" content="El Gran Bartender Spain">
<meta property="og:title" content="${esc(p.titulo)} · El Gran Bartender Spain">
<meta property="og:description" content="${esc(descripcion(p))}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:url" content="${url}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="/fonts/big-shoulders-display.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${v("css/edicion.css")}">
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
<script src="${v("js/edicion.js")}" defer></script>
</body>
</html>
`;
}

for (const p of pages) {
  const dir = path.join(ROOT, "ediciones", p.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), pagina(p));
}

// 3. Páginas propias de inscripción y de marcas (/inscripcion/ y /marcas/).
// Las cifras se calculan con el mismo código de la portada (js/app.js), ejecutado con un "document" de mentira.
function cifras() {
  const stub = () => {
    const st = { dataset: {}, style: { setProperty() {} } };
    const P = new Proxy(function () {}, {
      get: (o, k) => (k in st ? st[k] : k === Symbol.toPrimitive ? () => "" : k === "length" ? 0 : P),
      set: (o, k, v) => ((st[k] = v), true),
      apply: () => P,
    });
    return P;
  };
  const els = {};
  const doc0 = { getElementById: (i) => els[i] || (els[i] = stub()), querySelectorAll: () => [], querySelector: () => stub(), createElement: () => stub(), addEventListener() {} };
  const document = new Proxy(doc0, { get: (o, k) => (k in o ? o[k] : stub()) });
  const noop = () => {};
  const c = { document, addEventListener: noop, matchMedia: () => ({ matches: false, addEventListener: noop }), requestAnimationFrame: noop, setTimeout: noop, setInterval: noop, clearInterval: noop, clearTimeout: noop, fetch: () => new Promise(noop), localStorage: { getItem: () => null, setItem: noop }, location: { hash: "" }, history: {} };
  c.window = c;
  vm.createContext(c);
  const mk = 'document.getElementById("wn-b").textContent=tot;';
  const fin = app.indexOf(mk);
  if (fin < 0) throw new Error("No encuentro el cálculo de países en js/app.js");
  vm.runInContext(app.slice(0, fin + mk.length) + "})();", c);
  const marcas = (html.match(/<div class="mt">([\s\S]*?)<\/div>/)[1].match(/<span>[^<]+<\/span>/g) || []).map((x) => x.replace(/<\/?span>/g, ""));
  const r = { bartenders: +els.nbart.dataset.n, paises: +els["wn-p"].textContent, ediciones: ctx.A.length + ctx.I.length + ctx.M.length, marcas };
  if (!r.bartenders || !r.paises) throw new Error("Las cifras han salido a cero: revisa js/app.js");
  return r;
}
const CF = cifras();
const nuevoHtml = html.replace(/(<script type="application\/ld\+json" id="ld-faq">)[\s\S]*?(<\/script>)/, (m, a, b) => a + faqLd() + b);
if (nuevoHtml === html && !html.includes('id="ld-faq">' + faqLd())) throw new Error("No encuentro el bloque ld-faq en index.html");
if (nuevoHtml !== html) { fs.writeFileSync(path.join(ROOT, "index.html"), nuevoHtml); html = nuevoHtml; }
const SB = (app.match(/var SB_URL="([^"]+)",SB_KEY="([^"]+)"/) || []).slice(1);
const proxFecha = fechaLarga(pages[0]);
const proxCuota = next.offers?.price ? `${String(next.offers.price).replace(".", ",")} € (IVA incl.)` : "";

const org = ld["@graph"].find((x) => x["@type"] === "Organization");
// Textos de las páginas propias en los dos idiomas. Las rutas en inglés: /en/registration/ y /en/brands/.
const RUTAS = { es: { insc: "/inscripcion/", marcas: "/marcas/", home: "/" }, en: { insc: "/en/registration/", marcas: "/en/brands/", home: "/en/" } };
const MESES_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const fechaEn = (fs2) => { const [y, m, d] = fs2[0].split("-"); const d2 = fs2[1] ? fs2[1].split("-")[2] : null; return `${MESES_EN[+m - 1]} ${+d}${d2 ? "–" + +d2 : ""}, ${y}`; };
const cuotaEn = next.offers?.price ? `€${next.offers.price} (VAT incl.)` : "";
const T = {
  es: {
    locale: "es_ES", volver: "Volver a la web", inicio: "Inicio", otro: "EN", otroLabel: "English version",
    pie: ["Inscripción", "Para marcas", "Contacto"], beber: "Bebe con responsabilidad", contacto: "/#contacto",
    insc: {
      miga: "Inscripción", h1: "Quiero competir",
      titulo: `Inscripción · ${pages[0].titulo} · El Gran Bartender Spain`, og: `Inscripción · El Gran Bartender ${pages[0].titulo}`,
      desc: `Inscríbete en El Gran Bartender ${pages[0].titulo}: ${proxFecha} en ${pages[0].v}, ${pages[0].c}. Categorías Clásico y Flair. Cuota ${proxCuota}.`,
      nombre: `${proxN} edición · El Gran Bartender ${pages[0].c}`, fechas: "Fechas", fecha: proxFecha, lugar: "Lugar", sede: `${pages[0].v}, ${pages[0].c} ciudad`, cuota: "Cuota", cuotaV: proxCuota,
      empezar: "Empezar mi inscripción", entrar: "Ya soy socio, entrar", destino: "/#inscripcion",
      hNecesitas: "Qué necesitas para competir",
      necesitas: ["Ser socio de El Gran Bartender. Hacerte socio es gratis: creas tu cuenta y el equipo la aprueba.", "Tener tu ficha de competidor completa. Así ya tenemos tus datos y solo te pedimos lo que falta para esta edición.", "Enviar la solicitud de la edición."],
      nota: "Enviar la solicitud no asegura la plaza: las plazas son limitadas y las confirma la organización.",
      hPasos: "Cómo te inscribes",
      pasos: [["Crea tu cuenta de socio", "Con tu nombre, tu email y una contraseña."], ["Completa tu ficha", "Tu trayectoria, tus competiciones y la categoría en la que compites."], ["Envía la solicitud de la edición", "Una persona del equipo te responde con los datos de pago y las bases."]],
      hCat: "Dos categorías", cats: [["Clásico", "Cócteles de autoría propia y técnica depurada."], ["Flair", "Coctelería acrobática: malabares con botellas y shakers al ritmo de la música."]],
      hPremios: "Premios", premios: "Como referencia, en Ibiza 2025 el Clásico repartió 1.000 €, 500 € y 300 € entre los tres primeros, y el Flair 2.000 €, 1.000 €, 700 €, 300 € y 150 € entre los cinco primeros. Los premios de 2027 se confirmarán más adelante.",
      hFaq: "Preguntas frecuentes",
      faq: [["¿Cuánto cuesta competir?", `La cuota de inscripción es de <span data-px="cuota">${esc(proxCuota)}</span>.`], ["¿Cómo se paga?", "Cuando envías la solicitud, una persona del equipo te responde con los datos de pago y las bases."], ["¿Puede competir gente de fuera de España?", `Sí. En las ediciones anteriores han competido bartenders de ${CF.paises} países.`], ["¿Dónde está el reglamento?", "Lo estamos preparando y lo publicaremos aquí muy pronto."], ["Tengo otra pregunta", `Escríbenos desde el <a href="/#contacto">formulario de contacto</a> o a <a href="mailto:${esc(org.email)}">${esc(org.email)}</a>.`]],
    },
    marcas: {
      miga: "Para marcas", titulo: "Para marcas · Patrocina El Gran Bartender Spain", og: "Pon tu marca en la barra · El Gran Bartender Spain",
      desc: `Pon tu marca en la barra de El Gran Bartender: ${CF.bartenders} bartenders de ${CF.paises} países, ${CF.ediciones} ediciones y entre 500 y 900 personas de público en cada una.`,
      urg: "Estamos cerrando marcas para la III edición de Ibiza", h1: "Pon tu marca en la barra",
      lead: "El Gran Bartender reúne a bartenders de varios países delante del público y de un jurado profesional. Tu marca está en el vaso, en la barra y en las manos de quien compite.",
      cta: "Quiero participar", hCifras: "En cifras",
      cifras: [[CF.bartenders, "bartenders distintos han competido"], [CF.paises, "países de origen"], [CF.ediciones, "ediciones celebradas"], [CF.marcas.length, "marcas nos han acompañado"], ["500–900", "personas de público en cada edición (datos de la organización)"], ["2.501", "seguidores en Instagram (diciembre de 2026)"]],
      hFormas: "Formas de participar",
      formas: [["Tu producto en la competición", "Los bartenders compiten con tus productos y tu marca aparece en la barra durante el evento."], ["Reto o cóctel de marca", "Un reto con tu producto como protagonista: los participantes crean y el público lo ve."], ["Premios y material", "Ofrece un premio, equipamiento o experiencia para los ganadores de Clásico y Flair."], ["Presencia en el evento", "Visibilidad en el espacio de la competición y en nuestros canales antes y después."]],
      elite: "<strong>Los tres primeros del ranking mundial de Flair han competido en El Gran Bartender.</strong> Roman Zapata, Kirill Rudak y Michael Moreni (ranking WFA, octubre de 2026).",
      informe: "Al terminar cada edición te enviamos un <strong>informe para tu marca</strong>: participación, fotos y vídeos con tu producto y resultados en redes.",
      hPrensa: "En la prensa", hMarcas: "Marcas que han acompañado la barra", hPasos: "Cómo funciona",
      pasos: [["Cuéntanos quién eres", "Rellena el formulario con tu marca y lo que te interesa."], ["Te proponemos un formato", "Una persona del equipo te contesta y ajustamos la propuesta a tu marca."], ["Confirmamos tu plaza", "Cerramos los detalles y tu marca entra en la edición."]],
      hForm: "Hablemos de tu marca",
      f: { marca: "Marca o empresa", sitio: "Web o Instagram", sitioPh: "www.tumarca.com o @tumarca", nombre: "Tu nombre", email: "Email", tel: "Teléfono (opcional)", interes: "¿Qué te interesa?", nolose: "Aún no lo sé, proponedme", msg: "Tu mensaje (opcional)", ok: 'He leído la <a href="/#privacidad">política de privacidad</a> y acepto que se usen estos datos para responderme.', enviar: "Enviar" },
      interes: ["Producto en la competición", "Reto o cóctel de marca", "Premios y material", "Presencia en el evento"],
    },
  },
  en: {
    locale: "en_GB", volver: "Back to the website", inicio: "Home", otro: "ES", otroLabel: "Versión en español",
    pie: ["Registration", "For brands", "Contact"], beber: "Drink responsibly", contacto: "/en/#contacto",
    insc: {
      miga: "Registration", h1: "I want to compete",
      titulo: `Registration · ${pages[0].titulo} · El Gran Bartender Spain`, og: `Registration · El Gran Bartender ${pages[0].titulo}`,
      desc: `Sign up for El Gran Bartender ${pages[0].titulo}: ${fechaEn(pages[0].fechas)} at ${pages[0].v}, ${pages[0].c}. Classic and Flair categories. Fee ${cuotaEn}.`,
      nombre: `El Gran Bartender ${pages[0].c} · ${{ I: "1st", II: "2nd", III: "3rd" }[proxN] || proxN} edition`, fechas: "Dates", fecha: fechaEn(pages[0].fechas), lugar: "Venue", sede: `${pages[0].v}, ${pages[0].c} town`, cuota: "Fee", cuotaV: cuotaEn,
      empezar: "Start my registration", entrar: "I'm already a member, log in", destino: "/en/#inscripcion",
      hNecesitas: "What you need to compete",
      necesitas: ["Be a member of El Gran Bartender. Membership is free: you create your account and the team approves it.", "Complete your competitor profile. That way we already have your details and only ask for what is missing for this edition.", "Send your application for the edition."],
      nota: "Sending the application does not guarantee a place: places are limited and the organisers confirm them.",
      hPasos: "How to register",
      pasos: [["Create your member account", "With your name, your email and a password."], ["Complete your profile", "Your career, your competitions and the category you compete in."], ["Send your application for the edition", "Someone from the team will reply with the payment details and the rules."]],
      hCat: "Two categories", cats: [["Classic", "Original cocktails and refined technique."], ["Flair", "Acrobatic bartending: juggling bottles and shakers to the music."]],
      hPremios: "Prizes", premios: "For reference, at Ibiza 2025 the Classic category paid €1,000, €500 and €300 to the top three, and Flair paid €2,000, €1,000, €700, €300 and €150 to the top five. The 2027 prizes will be confirmed later.",
      hFaq: "Frequently asked questions",
      faq: [["How much does it cost to compete?", `The registration fee is <span data-px="cuota-en">${esc(cuotaEn)}</span>.`], ["How do I pay?", "When you send your application, someone from the team will reply with the payment details and the rules."], ["Can people from outside Spain compete?", `Yes. Bartenders from ${CF.paises} countries have competed in previous editions.`], ["Where are the rules?", "We are preparing them and will publish them here very soon."], ["I have another question", `Write to us using the <a href="/en/#contacto">contact form</a> or at <a href="mailto:${esc(org.email)}">${esc(org.email)}</a>.`]],
    },
    marcas: {
      miga: "For brands", titulo: "For brands · Sponsor El Gran Bartender Spain", og: "Put your brand behind the bar · El Gran Bartender Spain",
      desc: `Put your brand behind the bar at El Gran Bartender: ${CF.bartenders} bartenders from ${CF.paises} countries, ${CF.ediciones} editions and 500 to 900 people in the audience at each one.`,
      urg: "We are closing brands for the 3rd edition in Ibiza", h1: "Put your brand behind the bar",
      lead: "El Gran Bartender brings together bartenders from several countries in front of an audience and a professional jury. Your brand is in the glass, on the bar and in the hands of the competitors.",
      cta: "I want to take part", hCifras: "In numbers",
      cifras: [[CF.bartenders, "different bartenders have competed"], [CF.paises, "countries of origin"], [CF.ediciones, "editions held"], [CF.marcas.length, "brands have joined us"], ["500–900", "people in the audience at each edition (organisers' figures)"], ["2,501", "Instagram followers (December 2026)"]],
      hFormas: "Ways to take part",
      formas: [["Your product in the competition", "Bartenders compete with your products and your brand is on the bar during the event."], ["Brand challenge or cocktail", "A challenge with your product as the star: competitors create and the audience watches."], ["Prizes and equipment", "Offer a prize, equipment or an experience for the Classic and Flair winners."], ["Presence at the event", "Visibility at the competition venue and on our channels before and after."]],
      elite: "<strong>The world's top three Flair bartenders have all competed at El Gran Bartender.</strong> Roman Zapata, Kirill Rudak and Michael Moreni (WFA ranking, October 2026).",
      informe: "After each edition we send you a <strong>report for your brand</strong>: participation, photos and videos with your product, and social media results.",
      hPrensa: "In the press", hMarcas: "Brands that have been behind the bar", hPasos: "How it works",
      pasos: [["Tell us who you are", "Fill in the form with your brand and what interests you."], ["We suggest a format", "Someone from the team replies and we tailor the proposal to your brand."], ["We confirm your place", "We finalise the details and your brand joins the edition."]],
      hForm: "Let's talk about your brand",
      f: { marca: "Brand or company", sitio: "Website or Instagram", sitioPh: "www.yourbrand.com or @yourbrand", nombre: "Your name", email: "Email", tel: "Phone (optional)", interes: "What interests you?", nolose: "Not sure yet, suggest something", msg: "Your message (optional)", ok: 'I have read the <a href="/#privacidad">privacy policy</a> (in Spanish) and agree to these details being used to reply to me.', enviar: "Send" },
      interes: ["Your product in the competition", "Brand challenge or cocktail", "Prizes and equipment", "Presence at the event"],
    },
  },
};

function cabeza({ lang, url, alt, titulo, desc, og, ld: datos }) {
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="es" href="${SITE}${alt.es}">
<link rel="alternate" hreflang="en" href="${SITE}${alt.en}">
<link rel="alternate" hreflang="x-default" href="${SITE}${alt.es}">
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:locale" content="${T[lang].locale}">
<meta property="og:site_name" content="El Gran Bartender Spain">
<meta property="og:title" content="${esc(og)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE}/og.png">
<meta property="og:url" content="${url}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="/fonts/big-shoulders-display.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${v("css/edicion.css")}">
<script type="application/ld+json">${JSON.stringify(datos).replace(/</g, "\\u003c")}</script>
</head>`;
}
const migas = (lang, nombre, url) => ({ "@type": "BreadcrumbList", itemListElement: [
  { "@type": "ListItem", position: 1, name: T[lang].inicio, item: `${SITE}${RUTAS[lang].home}` },
  { "@type": "ListItem", position: 2, name: nombre, item: url },
] });
const pie = (lang) => { const t = T[lang], r = RUTAS[lang]; return `<footer><div class="wrap"><span>© ${new Date().getFullYear()} El Gran Bartender Spain · ${t.beber}</span><span><a href="${r.insc}">${t.pie[0]}</a> · <a href="${r.marcas}">${t.pie[1]}</a> · <a href="${t.contacto}">${t.pie[2]}</a> · <a href="https://www.instagram.com/elgranbartenderspain/">Instagram</a></span></div></footer>`; };
const cuerpoAbre = (lang, nombre, otraRuta) => { const t = T[lang]; return `<body${SB.length ? ` data-sb="${esc(SB[0])}" data-sbk="${esc(SB[1])}"` : ""}>
<header><div class="wrap"><a class="brand" href="${RUTAS[lang].home}" aria-label="El Gran Bartender Spain"><img src="/logo.png" width="363" height="152" alt="El Gran Bartender"></a><span class="hd"><a class="lng" href="${otraRuta}" hreflang="${lang === "es" ? "en" : "es"}" lang="${lang === "es" ? "en" : "es"}" aria-label="${t.otroLabel}">${t.otro}</a><a class="back" href="${RUTAS[lang].home}">${t.volver}</a></span></div></header>
<main class="wrap">
<p class="crumbs"><a href="${RUTAS[lang].home}">${t.inicio}</a> / <span>${esc(nombre)}</span></p>`; };
const otra = (lang) => (lang === "es" ? "en" : "es");

function paginaInscripcion(lang) {
  const t = T[lang].insc, url = `${SITE}${RUTAS[lang].insc}`;
  const ev = { "@type": "Event", name: `El Gran Bartender ${pages[0].titulo}`, startDate: next.startDate, endDate: next.endDate, eventAttendanceMode: next.eventAttendanceMode, eventStatus: next.eventStatus, image: [`${SITE}/og.png`], url, location: next.location, organizer: { "@id": `${SITE}/#org` }, offers: { ...next.offers, url, availability: "https://schema.org/InStock" } };
  // En inglés no se sobrescriben fecha ni lugar con lo que guarda el panel (está en español); solo la cuota, en otro formato.
  const px = (k) => (lang === "es" ? ` data-px="${k}"` : "");
  return `${cabeza({ lang, url, alt: { es: RUTAS.es.insc, en: RUTAS.en.insc }, titulo: t.titulo, desc: t.desc, og: t.og, ld: { "@context": "https://schema.org", "@graph": [org, ev, migas(lang, t.miga, url)] } })}
${cuerpoAbre(lang, t.miga, RUTAS[otra(lang)].insc)}
<h1>${esc(t.h1)}</h1>
<div class="ficha">
  <p><b${px("nombre")}>${esc(t.nombre)}</b></p>
  <dl>
    <dt>${t.fechas}</dt><dd${px("fecha")}>${esc(t.fecha)}</dd>
    <dt>${t.lugar}</dt><dd${px("sede")}>${esc(t.sede)}</dd>
    <dt>${t.cuota}</dt><dd><b data-px="${lang === "es" ? "cuota" : "cuota-en"}">${esc(t.cuotaV)}</b></dd>
  </dl>
  <p><a class="btn" href="${t.destino}">${t.empezar}</a></p>
</div>
<section><h2>${t.hNecesitas}</h2>
<ul class="lista">${t.necesitas.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
<p class="nota">${esc(t.nota)}</p>
</section>
<section><h2>${t.hPasos}</h2>
<ol class="pasos">${t.pasos.map(([a, b2]) => `<li><b>${esc(a)}</b><span>${esc(b2)}</span></li>`).join("")}</ol>
<p><a class="btn" href="${t.destino}">${t.empezar}</a> <a class="lnk" href="${t.destino}">${t.entrar}</a></p>
</section>
<section><h2>${t.hCat}</h2>
<div class="cajas">${t.cats.map(([a, b2]) => `<article><h3>${esc(a)}</h3><p>${esc(b2)}</p></article>`).join("")}</div>
</section>
<section><h2>${t.hPremios}</h2>
<p>${esc(t.premios)}</p>
</section>
<section><h2>${t.hFaq}</h2>
<div class="faq">${t.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${a}</p></details>`).join("")}</div>
</section>
</main>
${pie(lang)}
<script src="${v("js/paginas.js")}" defer></script>
</body>
</html>
`;
}

// «En la prensa»: la lista se escribe solo en index.html; aquí se copia (y se traduce) para la página de marcas.
function prensa(lang) {
  const m = html.match(/<ul class="press">[\s\S]*?<\/ul>/);
  if (!m) throw new Error("No encuentro la lista de prensa en index.html");
  if (lang === "es") return m[0];
  const tr = traductor();
  return m[0].replace(/>([^<]+)</g, (x, texto) => `>${tr(texto)}<`);
}

function paginaMarcas(lang) {
  const t = T[lang].marcas, url = `${SITE}${RUTAS[lang].marcas}`, f = t.f;
  return `${cabeza({ lang, url, alt: { es: RUTAS.es.marcas, en: RUTAS.en.marcas }, titulo: t.titulo, desc: t.desc, og: t.og, ld: { "@context": "https://schema.org", "@graph": [org, migas(lang, t.miga, url)] } })}
${cuerpoAbre(lang, t.miga, RUTAS[otra(lang)].marcas)}
<p class="urg">${esc(t.urg)}</p>
<h1>${esc(t.h1)}</h1>
<p class="lead">${esc(t.lead)}</p>
<p><a class="btn" href="#formulario">${t.cta}</a></p>
<section><h2>${t.hCifras}</h2>
<div class="cifras">${t.cifras.map(([n, x]) => `<div><b>${n}</b><span>${esc(x)}</span></div>`).join("")}</div>
<p class="destaca">${t.elite}</p>
</section>
<section><h2>${t.hFormas}</h2>
<div class="cajas">${t.formas.map(([a, b2]) => `<article><h3>${esc(a)}</h3><p>${esc(b2)}</p></article>`).join("")}</div>
<p class="destaca">${t.informe}</p>
</section>
<section><h2>${t.hMarcas}</h2>
<ul class="marcas">${CF.marcas.map((m) => `<li>${esc(m)}</li>`).join("")}</ul>
</section>
<section><h2>${t.hPrensa}</h2>
${prensa(lang)}
</section>
<section><h2>${t.hPasos}</h2>
<ol class="pasos">${t.pasos.map(([a, b2]) => `<li><b>${esc(a)}</b><span>${esc(b2)}</span></li>`).join("")}</ol>
</section>
<section id="formulario"><h2>${t.hForm}</h2>
<form id="fm" class="form" novalidate data-lang="${lang}">
  <div class="cols">
    <label>${f.marca} *<input name="marca" required autocomplete="organization"></label>
    <label>${f.sitio}<input name="sitio" autocomplete="url" placeholder="${esc(f.sitioPh)}"></label>
    <label>${f.nombre} *<input name="nombre" required autocomplete="name"></label>
    <label>${f.email} *<input name="email" type="email" required autocomplete="email"></label>
    <label>${f.tel}<input name="tel" type="tel" autocomplete="tel"></label>
    <label>${f.interes}<select name="interes"><option value="">${esc(f.nolose)}</option>${t.interes.map((v, i) => `<option value="${esc(T.es.marcas.interes[i])}">${esc(v)}</option>`).join("")}</select></label>
  </div>
  <label>${f.msg}<textarea name="mensaje" rows="4" maxlength="2000"></textarea></label>
  <input class="hp" name="web" tabindex="-1" autocomplete="off" aria-hidden="true">
  <label class="chk"><input type="checkbox" name="ok" required><span>${f.ok} *</span></label>
  <button class="btn" type="submit">${f.enviar}</button>
  <p id="fst" role="status" aria-live="polite"></p>
</form>
</section>
</main>
${pie(lang)}
<script src="${v("js/paginas.js")}" defer></script>
</body>
</html>
`;
}

// 4. Portada en inglés (/en/): la misma portada, traducida al generar con el diccionario de js/en.js.
function traductor() {
  const c = { window: {}, document: { readyState: "complete", getElementById: () => null, querySelector: () => null, title: "" }, location: { search: "", hash: "" }, MutationObserver: function () { this.disconnect = () => {}; this.observe = () => {}; }, URLSearchParams, history: {} };
  c.window = c;
  vm.createContext(c);
  vm.runInContext(read("js/en.js"), c);
  if (typeof c.__tr !== "function") throw new Error("No encuentro la función de traducción en js/en.js");
  return c.__tr;
}
function portadaEn() {
  const tr = traductor();
  const des = (t) => t.replace(/&nbsp;/g, "\u00a0").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  const enc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\u00a0/g, "&nbsp;");
  const encA = (t) => enc(t).replace(/"/g, "&quot;");
  let h = html;
  const ini = h.indexOf("<body"), cab = h.slice(0, ini);
  let cuerpo = h.slice(ini);
  // Cuerpo: se traducen los textos y los atributos visibles; los <script> y <style> se dejan igual.
  const trozos = cuerpo.split(/(<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<textarea[\s\S]*?<\/textarea>|<[^>]+>)/);
  cuerpo = trozos.map((x) => {
    if (!x) return x;
    if (x.startsWith("<script") || x.startsWith("<style")) return x;
    if (x.startsWith("<textarea")) return x;
    if (x.startsWith("<")) return x.replace(/\s(placeholder|aria-label|title|alt)="([^"]*)"/g, (m, a, v) => ` ${a}="${encA(tr(des(v)))}"`);
    return enc(tr(des(x)));
  }).join("");
  cuerpo = cuerpo
    .replace(/(<button type="button" class="lgb" id="lgb")[^>]*>[^<]*<\/button>/, '$1 aria-label="ES: Cambiar a español" title="Español" lang="es">ES</button>')
    .replace(/href="\/inscripcion\/"/g, 'href="/en/registration/"').replace(/href="\/marcas\/"/g, 'href="/en/brands/"');
  let c2 = cab
    .replace('<html lang="es">', '<html lang="en">')
    .replace(/<title>([^<]*)<\/title>/, (m, v) => `<title>${enc(tr(des(v)))}</title>`)
    .replace(/(<meta (?:name|property)="(?:description|og:title|og:description|twitter:title|twitter:description)" content=")([^"]*)"/g, (m, a, v) => `${a}${encA(tr(des(v)))}"`)
    .replace('<meta property="og:locale" content="es_ES">', '<meta property="og:locale" content="en_GB">')
    .replace(`<meta property="og:url" content="${SITE}/">`, `<meta property="og:url" content="${SITE}/en/">`)
    .replace(`<link rel="canonical" href="${SITE}/">`, `<link rel="canonical" href="${SITE}/en/">`)
    .replace("<head>", '<head>\n<script>window.GB_LANG="en"</script>')
    .replace(/(<script type="application\/ld\+json" id="ld-faq">)[\s\S]*?(<\/script>)/, (m, a, b) => a + faqLd(tr) + b);
  if (!c2.includes(`${SITE}/en/">`) || !c2.includes('lang="en"')) throw new Error("No he podido preparar la cabecera de /en/");
  return c2 + cuerpo;
}

const SALIDAS = [
  ["inscripcion", paginaInscripcion("es")], ["marcas", paginaMarcas("es")],
  ["en/registration", paginaInscripcion("en")], ["en/brands", paginaMarcas("en")], ["en", portadaEn()],
];
for (const [dir, html2] of SALIDAS) {
  fs.mkdirSync(path.join(ROOT, dir), { recursive: true });
  fs.writeFileSync(path.join(ROOT, dir, "index.html"), html2);
}
const hoy = new Date().toISOString().slice(0, 10);
const urls = [`${SITE}/`, `${SITE}/inscripcion/`, `${SITE}/marcas/`, `${SITE}/en/`, `${SITE}/en/registration/`, `${SITE}/en/brands/`, ...pages.map((p) => `${SITE}/ediciones/${p.slug}/`)];
fs.writeFileSync(path.join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url>\n    <loc>${u}</loc>\n    <lastmod>${hoy}</lastmod>\n  </url>`).join("\n")}
</urlset>
`);
console.log(`${pages.length} páginas generadas:`, pages.map((p) => p.slug).join(", "));
