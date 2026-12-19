// Genera una página propia para cada edición (/ediciones/<slug>/index.html), las páginas
// /inscripcion/ y /marcas/, y el sitemap.xml.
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
const SB = (app.match(/var SB_URL="([^"]+)",SB_KEY="([^"]+)"/) || []).slice(1);
const proxFecha = fechaLarga(pages[0]);
const proxCuota = next.offers?.price ? `${String(next.offers.price).replace(".", ",")} € (IVA incl.)` : "";

function cabeza({ url, titulo, desc, og, ld: datos }) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<link rel="icon" type="image/png" href="/favicon.png">
<meta property="og:type" content="website">
<meta property="og:locale" content="es_ES">
<meta property="og:site_name" content="El Gran Bartender Spain">
<meta property="og:title" content="${esc(og)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE}/og.png">
<meta property="og:url" content="${url}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="/fonts/big-shoulders-display.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/edicion.css">
<script type="application/ld+json">${JSON.stringify(datos).replace(/</g, "\\u003c")}</script>
</head>`;
}
const org = ld["@graph"].find((x) => x["@type"] === "Organization");
const migas = (nombre, url) => ({ "@type": "BreadcrumbList", itemListElement: [
  { "@type": "ListItem", position: 1, name: "Inicio", item: `${SITE}/` },
  { "@type": "ListItem", position: 2, name: nombre, item: url },
] });
const pie = `<footer><div class="wrap"><span>© ${new Date().getFullYear()} El Gran Bartender Spain · Bebe con responsabilidad</span><span><a href="/inscripcion/">Inscripción</a> · <a href="/marcas/">Para marcas</a> · <a href="/#contacto">Contacto</a> · <a href="https://www.instagram.com/elgranbartenderspain/">Instagram</a></span></div></footer>`;
const cuerpoAbre = (nombre) => `<body${SB.length ? ` data-sb="${esc(SB[0])}" data-sbk="${esc(SB[1])}"` : ""}>
<header><div class="wrap"><a class="brand" href="/" aria-label="El Gran Bartender Spain, inicio"><img src="/logo.png" width="363" height="152" alt="El Gran Bartender"></a><a class="back" href="/">Volver a la web</a></div></header>
<main class="wrap">
<p class="crumbs"><a href="/">Inicio</a> / <span>${esc(nombre)}</span></p>`;

function paginaInscripcion() {
  const url = `${SITE}/inscripcion/`;
  const desc = `Inscríbete en El Gran Bartender ${pages[0].titulo}: ${proxFecha} en ${pages[0].v}, ${pages[0].c}. Categorías Clásico y Flair. Cuota ${proxCuota}.`;
  const ev = { "@type": "Event", name: `El Gran Bartender ${pages[0].titulo}`, startDate: next.startDate, endDate: next.endDate, eventAttendanceMode: next.eventAttendanceMode, eventStatus: next.eventStatus, image: [`${SITE}/og.png`], url, location: next.location, organizer: { "@id": `${SITE}/#org` }, offers: { ...next.offers, url, availability: "https://schema.org/InStock" } };
  return `${cabeza({ url, titulo: `Inscripción · ${pages[0].titulo} · El Gran Bartender Spain`, desc, og: `Inscripción · El Gran Bartender ${pages[0].titulo}`, ld: { "@context": "https://schema.org", "@graph": [org, ev, migas("Inscripción", url)] } })}
${cuerpoAbre("Inscripción")}
<h1>Quiero competir</h1>
<div class="ficha">
  <p><b data-px="nombre">${esc(proxN)} edición · El Gran Bartender ${esc(pages[0].c)}</b></p>
  <dl>
    <dt>Fechas</dt><dd data-px="fecha">${esc(proxFecha)}</dd>
    <dt>Lugar</dt><dd data-px="sede">${esc(pages[0].v)}, ${esc(pages[0].c)} ciudad</dd>
    <dt>Cuota</dt><dd><b data-px="cuota">${esc(proxCuota)}</b></dd>
  </dl>
  <p><a class="btn" href="/#inscripcion">Empezar mi inscripción</a></p>
</div>
<section><h2>Qué necesitas para competir</h2>
<ul class="lista">
  <li>Ser socio de El Gran Bartender. Hacerte socio es gratis: creas tu cuenta y el equipo la aprueba.</li>
  <li>Tener tu ficha de competidor completa. Así ya tenemos tus datos y solo te pedimos lo que falta para esta edición.</li>
  <li>Enviar la solicitud de la edición.</li>
</ul>
<p class="nota">Enviar la solicitud no asegura la plaza: las plazas son limitadas y las confirma la organización.</p>
</section>
<section><h2>Cómo te inscribes</h2>
<ol class="pasos">
  <li><b>Crea tu cuenta de socio</b><span>Con tu nombre, tu email y una contraseña.</span></li>
  <li><b>Completa tu ficha</b><span>Tu trayectoria, tus competiciones y la categoría en la que compites.</span></li>
  <li><b>Envía la solicitud de la edición</b><span>Una persona del equipo te responde con los datos de pago y las bases.</span></li>
</ol>
<p><a class="btn" href="/#inscripcion">Empezar mi inscripción</a> <a class="lnk" href="/#inscripcion">Ya soy socio, entrar</a></p>
</section>
<section><h2>Dos categorías</h2>
<div class="cajas">
  <article><h3>Clásico</h3><p>Cócteles de autoría propia y técnica depurada.</p></article>
  <article><h3>Flair</h3><p>Coctelería acrobática: malabares con botellas y shakers al ritmo de la música.</p></article>
</div>
</section>
<section><h2>Premios</h2>
<p>Como referencia, en Ibiza 2025 el Clásico repartió 1.000 €, 500 € y 300 € entre los tres primeros, y el Flair 2.000 €, 1.000 €, 700 €, 300 € y 150 € entre los cinco primeros. Los premios de 2027 se confirmarán más adelante.</p>
</section>
<section><h2>Preguntas frecuentes</h2>
<div class="faq">
  <details><summary>¿Cuánto cuesta competir?</summary><p>La cuota de inscripción es de <span data-px="cuota">${esc(proxCuota)}</span>.</p></details>
  <details><summary>¿Cómo se paga?</summary><p>Cuando envías la solicitud, una persona del equipo te responde con los datos de pago y las bases.</p></details>
  <details><summary>¿Puede competir gente de fuera de España?</summary><p>Sí. En las ediciones anteriores han competido bartenders de ${CF.paises} países.</p></details>
  <details><summary>¿Dónde está el reglamento?</summary><p>Lo estamos preparando y lo publicaremos aquí muy pronto.</p></details>
  <details><summary>Tengo otra pregunta</summary><p>Escríbenos desde el <a href="/#contacto">formulario de contacto</a> o a <a href="mailto:${esc(org.email)}">${esc(org.email)}</a>.</p></details>
</div>
</section>
</main>
${pie}
<script src="/js/paginas.js" defer></script>
</body>
</html>
`;
}

function paginaMarcas() {
  const url = `${SITE}/marcas/`;
  const desc = `Pon tu marca en la barra de El Gran Bartender: ${CF.bartenders} bartenders de ${CF.paises} países, ${CF.ediciones} ediciones y entre 500 y 900 personas de público en cada una.`;
  const opcion = (v) => `<option value="${esc(v)}">${esc(v)}</option>`;
  return `${cabeza({ url, titulo: "Para marcas · Patrocina El Gran Bartender Spain", desc, og: "Pon tu marca en la barra · El Gran Bartender Spain", ld: { "@context": "https://schema.org", "@graph": [org, migas("Para marcas", url)] } })}
${cuerpoAbre("Para marcas")}
<p class="urg">Estamos cerrando marcas para la III edición de Ibiza</p>
<h1>Pon tu marca en la barra</h1>
<p class="lead">El Gran Bartender reúne a bartenders de varios países delante del público y de un jurado profesional. Tu marca está en el vaso, en la barra y en las manos de quien compite.</p>
<p><a class="btn" href="#formulario">Quiero participar</a></p>
<section><h2>En cifras</h2>
<div class="cifras">
  <div><b>${CF.bartenders}</b><span>bartenders distintos han competido</span></div>
  <div><b>${CF.paises}</b><span>países de origen</span></div>
  <div><b>${CF.ediciones}</b><span>ediciones celebradas</span></div>
  <div><b>${CF.marcas.length}</b><span>marcas nos han acompañado</span></div>
  <div><b>500–900</b><span>personas de público en cada edición (datos de la organización)</span></div>
  <div><b>2.501</b><span>seguidores en Instagram (diciembre de 2026)</span></div>
</div>
</section>
<section><h2>Formas de participar</h2>
<div class="cajas">
  <article><h3>Tu producto en la competición</h3><p>Los bartenders compiten con tus productos y tu marca aparece en la barra durante el evento.</p></article>
  <article><h3>Reto o cóctel de marca</h3><p>Un reto con tu producto como protagonista: los participantes crean y el público lo ve.</p></article>
  <article><h3>Premios y material</h3><p>Ofrece un premio, equipamiento o experiencia para los ganadores de Clásico y Flair.</p></article>
  <article><h3>Presencia en el evento</h3><p>Visibilidad en el espacio de la competición y en nuestros canales antes y después.</p></article>
</div>
<p class="destaca">Al terminar cada edición te enviamos un <strong>informe para tu marca</strong>: participación, fotos y vídeos con tu producto y resultados en redes.</p>
</section>
<section><h2>Marcas que han acompañado la barra</h2>
<ul class="marcas">${CF.marcas.map((m) => `<li>${esc(m)}</li>`).join("")}</ul>
</section>
<section><h2>Cómo funciona</h2>
<ol class="pasos">
  <li><b>Cuéntanos quién eres</b><span>Rellena el formulario con tu marca y lo que te interesa.</span></li>
  <li><b>Te proponemos un formato</b><span>Una persona del equipo te contesta y ajustamos la propuesta a tu marca.</span></li>
  <li><b>Confirmamos tu plaza</b><span>Cerramos los detalles y tu marca entra en la edición.</span></li>
</ol>
</section>
<section id="formulario"><h2>Hablemos de tu marca</h2>
<form id="fm" class="form" novalidate>
  <div class="cols">
    <label>Marca o empresa *<input name="marca" required autocomplete="organization"></label>
    <label>Web o Instagram<input name="sitio" autocomplete="url" placeholder="www.tumarca.com o @tumarca"></label>
    <label>Tu nombre *<input name="nombre" required autocomplete="name"></label>
    <label>Email *<input name="email" type="email" required autocomplete="email"></label>
    <label>Teléfono (opcional)<input name="tel" type="tel" autocomplete="tel"></label>
    <label>¿Qué te interesa?<select name="interes"><option value="">Aún no lo sé, proponedme</option>${["Producto en la competición", "Reto o cóctel de marca", "Premios y material", "Presencia en el evento"].map(opcion).join("")}</select></label>
  </div>
  <label>Tu mensaje (opcional)<textarea name="mensaje" rows="4" maxlength="2000"></textarea></label>
  <input class="hp" name="web" tabindex="-1" autocomplete="off" aria-hidden="true">
  <label class="chk"><input type="checkbox" name="ok" required><span>He leído la <a href="/#privacidad">política de privacidad</a> y acepto que se usen estos datos para responderme. *</span></label>
  <button class="btn" type="submit">Enviar</button>
  <p id="fst" role="status" aria-live="polite"></p>
</form>
</section>
</main>
${pie}
<script src="/js/paginas.js" defer></script>
</body>
</html>
`;
}

for (const [dir, html2] of [["inscripcion", paginaInscripcion()], ["marcas", paginaMarcas()]]) {
  fs.mkdirSync(path.join(ROOT, dir), { recursive: true });
  fs.writeFileSync(path.join(ROOT, dir, "index.html"), html2);
}

const hoy = new Date().toISOString().slice(0, 10);
const urls = [`${SITE}/`, `${SITE}/inscripcion/`, `${SITE}/marcas/`, ...pages.map((p) => `${SITE}/ediciones/${p.slug}/`)];
fs.writeFileSync(path.join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url>\n    <loc>${u}</loc>\n    <lastmod>${hoy}</lastmod>\n  </url>`).join("\n")}
</urlset>
`);
console.log(`${pages.length} páginas generadas:`, pages.map((p) => p.slug).join(", "));
