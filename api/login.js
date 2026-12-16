// Función de Vercel: "portero" del inicio de sesión de las cuentas de socio.
// Reglas (pedidas por ROBER, 16/12/2026):
//   - 4 contraseñas mal seguidas  -> hay que esperar 15 minutos.
//   - 5 fallos más después        -> la cuenta se bloquea 1 día y se avisa por email a Seguridad.
// Variables de entorno en Vercel: SUPABASE_SERVICE_ROLE_KEY (secreta), RESEND_API_KEY, CONTACT_FROM,
// SECURITY_TO (email de avisos de seguridad; si falta, se usa CONTACT_TO).
// Tabla en Supabase: login_guard (ver supabase/login_guard.sql).

const SB_URL = process.env.SUPABASE_URL || "https://qnnfoorueekyjvvsuwwy.supabase.co";
const SB_ANON = process.env.SUPABASE_ANON_KEY || "sb_publishable_XrpbxcZYlcMWLZTxDnc8iQ_DXErXKug";
const FIRST_LIMIT = 4, FIRST_WAIT_MIN = 15;
const SECOND_LIMIT = 5, BLOCK_HOURS = 24;
const RESET_AFTER_HOURS = 24; // si no hay fallos en 24 h, el contador vuelve a cero

const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const admin = (path, opts = {}) => fetch(SB_URL + "/rest/v1/" + path, {
  method: opts.method || "GET",
  headers: {
    apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    // Las claves nuevas (sb_secret_...) solo van en "apikey"; las antiguas (JWT) también en Authorization
    ...(String(process.env.SUPABASE_SERVICE_ROLE_KEY || "").startsWith("sb_") ? {} : { Authorization: "Bearer " + process.env.SUPABASE_SERVICE_ROLE_KEY }),
    "Content-Type": "application/json",
    Prefer: opts.prefer || "return=minimal",
  },
  body: opts.body ? JSON.stringify(opts.body) : undefined,
});

async function getGuard(email) {
  const r = await admin("login_guard?email=eq." + encodeURIComponent(email) + "&select=*");
  if (!r.ok) throw new Error("guard read " + r.status + " " + (await r.text()).slice(0, 200));
  const rows = await r.json();
  return rows[0] || null;
}
const saveGuard = (row) => admin("login_guard?on_conflict=email", {
  method: "POST", prefer: "resolution=merge-duplicates,return=minimal", body: row,
});
const clearGuard = (email) => admin("login_guard?email=eq." + encodeURIComponent(email), { method: "DELETE" });

async function alertSecurity(email, ip, until) {
  const KEY = process.env.RESEND_API_KEY;
  const TO = process.env.SECURITY_TO || process.env.CONTACT_TO || "elgranbartenderspain@gmail.com";
  const FROM = process.env.CONTACT_FROM || "El Gran Bartender <onboarding@resend.dev>";
  if (!KEY) return;
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: FROM, to: [TO],
      subject: "[Seguridad] Cuenta de socio bloqueada 1 día",
      html: `<div style="font:15px/1.6 Arial,sans-serif;max-width:560px">
        <p><b>Aviso del departamento de Seguridad.</b></p>
        <p>La cuenta <b>${esc(email)}</b> ha fallado la contraseña ${FIRST_LIMIT + SECOND_LIMIT} veces y se ha bloqueado hasta el
        <b>${esc(new Date(until).toLocaleString("es-ES", { timeZone: "Europe/Madrid" }))}</b> (hora de Madrid).</p>
        <p>Dirección desde la que se intentó: ${esc(ip || "desconocida")}.</p>
        <p>Si es el propio socio, puede esperar o cambiar su contraseña con "¿Has olvidado tu contraseña?".
        Si no lo es, puede que alguien esté intentando entrar en su cuenta.</p></div>`,
    }),
  }).catch(() => {});
}

const minutesLeft = (until) => Math.max(1, Math.ceil((new Date(until) - Date.now()) / 60000));
const waitText = (until) => {
  const m = minutesLeft(until);
  return m >= 90 ? `unas ${Math.round(m / 60)} horas` : `${m} minuto${m === 1 ? "" : "s"}`;
};

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  let d = req.body || {};
  if (typeof d === "string") { try { d = JSON.parse(d || "{}"); } catch (e) { d = {}; } }
  const email = String(d.email || "").trim().toLowerCase().slice(0, 200);
  const password = String(d.password || "").slice(0, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !password) {
    return res.status(400).json({ ok: false, message: "Escribe tu email y tu contraseña." });
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return res.status(500).json({ ok: false, message: "Falta configurar el servidor." });
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();

  let g;
  let guardOk = true;
  try { g = await getGuard(email); } catch (e) { guardOk = false; g = null; console.error("login_guard:", e.message); res.setHeader("x-guard", "read-" + (String(e.message).match(/\d{3}/) || ["err"])[0]); } // si el contador falla, nadie se queda sin entrar
  const now = Date.now();
  if (g && g.locked_until && new Date(g.locked_until).getTime() > now) {
    const day = g.phase >= 2;
    return res.status(429).json({ ok: false, locked: true, message: day
      ? `Esta cuenta está bloqueada por seguridad durante ${waitText(g.locked_until)}. Si no recuerdas la contraseña, pulsa "He olvidado mi contraseña".`
      : `Demasiados intentos fallidos. Espera ${waitText(g.locked_until)} y vuelve a probar.` });
  }
  // Fallos viejos o bloqueo de un día ya cumplido: se empieza de cero
  if (g && (g.phase >= 2 || (g.last_fail_at && now - new Date(g.last_fail_at).getTime() > RESET_AFTER_HOURS * 3600e3))) {
    g = { email, fails: 0, phase: 0 };
  }

  const r = await fetch(SB_URL + "/auth/v1/token?grant_type=password", {
    method: "POST",
    headers: { apikey: SB_ANON, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const text = await r.text();
  let j = null; try { j = text ? JSON.parse(text) : null; } catch (e) {}

  if (r.ok) {
    if (g) await clearGuard(email).catch(() => {});
    return res.status(200).json(j);
  }
  const msg = String((j && (j.msg || j.message || j.error_description || j.error)) || "");
  if (!/invalid login|invalid_credentials|invalid grant/i.test(msg + " " + ((j && (j.error_code || j.code)) || ""))) {
    // Otros errores (correo sin confirmar, límite de Supabase...) se devuelven tal cual
    return res.status(r.status).json(j || { message: "HTTP " + r.status });
  }

  // Contraseña incorrecta: se cuenta el fallo
  const row = { email, fails: (g ? g.fails : 0) + 1, phase: g ? g.phase : 0, locked_until: null, last_fail_at: new Date(now).toISOString() };
  let out;
  if (row.phase === 0 && row.fails >= FIRST_LIMIT) {
    row.phase = 1; row.fails = 0; row.locked_until = new Date(now + FIRST_WAIT_MIN * 60e3).toISOString();
    out = { status: 429, message: `Has fallado la contraseña ${FIRST_LIMIT} veces. Por seguridad, espera ${FIRST_WAIT_MIN} minutos y vuelve a probar.` };
  } else if (row.phase === 1 && row.fails >= SECOND_LIMIT) {
    row.phase = 2; row.fails = 0; row.locked_until = new Date(now + BLOCK_HOURS * 3600e3).toISOString();
    out = { status: 429, message: `Esta cuenta se ha bloqueado ${BLOCK_HOURS} horas por seguridad. Si no recuerdas la contraseña, pulsa "He olvidado mi contraseña".` };
  } else {
    const left = (row.phase === 0 ? FIRST_LIMIT : SECOND_LIMIT) - row.fails;
    out = { status: 400, message: `Email o contraseña incorrectos. Te ${left === 1 ? "queda" : "quedan"} ${left} intento${left === 1 ? "" : "s"} antes de ${row.phase === 0 ? "tener que esperar " + FIRST_WAIT_MIN + " minutos" : "que la cuenta se bloquee " + BLOCK_HOURS + " horas"}.` };
  }
  const sv = await saveGuard(row).catch(() => null); if (!sv || !sv.ok) { console.error("login_guard save:", sv && sv.status, sv && (await sv.text()).slice(0, 200)); res.setHeader("x-guard", "save-" + (sv ? sv.status : "err")); }
  if (row.phase === 2) await alertSecurity(email, ip, row.locked_until);
  return res.status(out.status).json({ ok: false, locked: out.status === 429, message: out.message });
};
