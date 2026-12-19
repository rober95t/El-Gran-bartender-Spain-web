// Bloqueo de la web con contraseña ("modo construcción").
//
// Cómo funciona:
// - La contraseña NO está en este código (el repositorio es público).
//   Solo se guarda una "huella" (LOCK_HASH) de la que no se puede sacar la contraseña.
// - Cualquier visita ve primero una pantalla para escribir la contraseña.
//   Al acertar, el navegador guarda una cookie durante 30 días.
// - Para quitar el bloqueo: poner LOCK_HASH = '' (o borrar este archivo).
// - Para cambiar la contraseña: calcular la huella nueva:
//     C = sha256('egb-cookie:' + contraseña)   (en hexadecimal)
//     LOCK_HASH = sha256(C)                    (en hexadecimal)
//   Todas las sesiones anteriores dejan de valer.
// - Opcional: si en Vercel existe la variable SITE_PASSWORD, manda ella.

export const config = {
  // Todo pasa por aquí menos los archivos que necesita la propia pantalla de contraseña.
  matcher: ['/((?!fonts/|logo-portada\\.svg|favicon\\.png|apple-touch-icon\\.png|manifest\\.webmanifest).*)'],
};

// La contraseña vive solo en Vercel (variable SITE_PASSWORD). Sin esa variable, la web queda abierta.
const LOCK_HASH = '';
const COOKIE = 'egb_acceso';
const LOGIN_PATH = '/__acceso';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 días

async function sha256(text) {
  const data = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}

function readCookie(request, name) {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

function safeNext(value) {
  // Solo rutas internas, para no redirigir fuera de la web.
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return '/';
  return value;
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function page(next, error) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>El Gran Bartender Spain · Próximamente</title>
<link rel="icon" href="/favicon.png">
<style>
@font-face{font-family:"Big Shoulders Display";src:url(/fonts/big-shoulders-display.woff2) format("woff2");font-weight:100 900;font-display:swap}
@font-face{font-family:"Bricolage Grotesque";src:url(/fonts/bricolage-grotesque.woff2) format("woff2");font-weight:200 800;font-display:swap}
*{box-sizing:border-box;margin:0}
body{min-height:100dvh;display:grid;place-items:center;padding:24px;background:#04222A;color:#EAF7F8;font-family:"Bricolage Grotesque",system-ui,sans-serif}
main{width:100%;max-width:380px;text-align:center}
img{width:132px;height:auto;margin:0 auto 28px;display:block}
h1{font-family:"Big Shoulders Display","Bricolage Grotesque",sans-serif;font-weight:800;font-size:2.6rem;letter-spacing:.02em;text-transform:uppercase;line-height:1}
p{margin:12px 0 28px;color:#bfe3e8;font-size:1rem;line-height:1.5}
label{display:block;text-align:left;font-size:.9rem;margin-bottom:6px}
input{width:100%;padding:14px 16px;border-radius:10px;border:1px solid #0d4a57;background:#07323C;color:#EAF7F8;font:inherit;font-size:1rem}
input:focus{outline:3px solid #E8F04A;outline-offset:2px}
button{margin-top:14px;width:100%;padding:14px 16px;border:0;border-radius:10px;background:#E8F04A;color:#06323C;font:inherit;font-weight:700;font-size:1rem;cursor:pointer}
button:focus-visible{outline:3px solid #EAF7F8;outline-offset:2px}
.err{margin:12px 0 0;color:#ffb4a8;font-size:.95rem}
</style>
</head>
<body>
<main>
<img src="/logo-portada.svg" alt="El Gran Bartender Spain">
<h1>Estamos preparando la web</h1>
<p>Muy pronto podrás verla. Si tienes la contraseña, entra aquí.</p>
<form method="post" action="${LOGIN_PATH}">
<input type="hidden" name="next" value="${escapeHtml(next)}">
<label for="pw">Contraseña</label>
<input id="pw" name="password" type="password" autocomplete="current-password" required autofocus>
<button type="submit">Entrar</button>
${error ? '<p class="err" role="alert">Contraseña incorrecta. Prueba otra vez.</p>' : ''}
</form>
</main>
</body>
</html>`;
}

function htmlResponse(body, status) {
  return new Response(body, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex, nofollow',
    },
  });
}

export default async function middleware(request) {
  const envPassword = process.env.SITE_PASSWORD;
  const lock = envPassword ? await sha256(await sha256('egb-cookie:' + envPassword)) : LOCK_HASH;
  if (!lock) return; // Sin bloqueo: web abierta.

  const url = new URL(request.url);

  if (url.pathname === LOGIN_PATH && request.method === 'POST') {
    const form = await request.formData();
    const next = safeNext(form.get('next'));
    const token = await sha256('egb-cookie:' + String(form.get('password') || ''));
    if ((await sha256(token)) === lock) {
      return new Response(null, {
        status: 303,
        headers: {
          location: next,
          'cache-control': 'no-store',
          'set-cookie': `${COOKIE}=${token}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; Secure; SameSite=Lax`,
        },
      });
    }
    return htmlResponse(page(next, true), 401);
  }

  const cookie = readCookie(request, COOKIE);
  if (cookie && (await sha256(cookie)) === lock) return; // Ya ha entrado: web normal.

  return htmlResponse(page(url.pathname === LOGIN_PATH ? '/' : url.pathname + url.search, false), 401);
}
