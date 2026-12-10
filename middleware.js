// Candado temporal de la web: pide usuario y contraseña a quien entre.
// La contraseña NO está en el código: se guarda en Vercel (variable SITE_WORD o SITE_PASSWORD).
// Para quitar el candado cuando la web esté terminada: borra este archivo de GitHub.

export const config = { matcher: '/(.*)' };

function pasa() {
  // Deja continuar la petición (equivale a next() de @vercel/functions)
  return new Response(null, { headers: { 'x-middleware-next': '1' } });
}

function pide(texto, estado) {
  return new Response(texto, {
    status: estado,
    headers: {
      'WWW-Authenticate': 'Basic realm="El Gran Bartender Spain - acceso privado", charset="UTF-8"',
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow'
    }
  });
}

export default function middleware(request) {
  const env = (typeof process !== 'undefined' && process.env) || {};
  const clave = env.SITE_PASSWORD || env.SITE_WORD || '';
  if (!clave) {
    return pide('Web en construcción. Falta configurar la contraseña (SITE_WORD) en Vercel.', 503);
  }
  const cab = request.headers.get('authorization') || '';
  if (cab.startsWith('Basic ')) {
    try {
      const dec = atob(cab.slice(6));
      const i = dec.indexOf(':');
      const pass = i >= 0 ? dec.slice(i + 1) : dec;
      if (pass === clave) return pasa();
    } catch (e) {}
  }
  return pide('Web en construcción. Acceso solo para administradores.', 401);
}
