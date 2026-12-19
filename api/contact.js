// Función de Vercel: recibe el formulario de la web, te avisa por email
// y manda una respuesta automática a quien lo envía. Usa Resend (resend.com).
// Variables de entorno en Vercel: RESEND_API_KEY, CONTACT_TO, CONTACT_FROM
// Límite anti-spam (Seguridad, 19/12/2026): máximo 5 envíos por hora desde la misma conexión
// y 3 por hora hacia el mismo email. Usa la tabla contact_guard (supabase/seguridad_19dic.sql)
// con SUPABASE_SERVICE_ROLE_KEY. Si la tabla o la clave faltan, el formulario sigue funcionando sin límite.
const crypto = require("crypto");
const SB_URL = process.env.SUPABASE_URL || "https://qnnfoorueekyjvvsuwwy.supabase.co";
const LIMITS = { ip: 5, to: 3 }, WINDOW_MS = 60 * 60 * 1000;
const hash = (t) => crypto.createHash("sha256").update("egb-contact:" + t).digest("hex");
const guardFetch = (path, opts = {}) => {
  const K = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return fetch(SB_URL + "/rest/v1/" + path, {
    method: opts.method || "GET",
    headers: {
      apikey: K, ...(String(K || "").startsWith("sb_") ? {} : { Authorization: "Bearer " + K }),
      "Content-Type": "application/json", Prefer: opts.prefer || "return=minimal",
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
};
// Devuelve true si se puede enviar; cuenta el envío. Ante cualquier fallo, deja pasar.
async function allowed(kind, value) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !value) return true;
  try {
    const key = kind + ":" + hash(value), now = Date.now();
    const r = await guardFetch("contact_guard?key=eq." + key + "&select=count,window_start");
    if (!r.ok) return true;
    const row = (await r.json())[0];
    const fresh = !row || now - new Date(row.window_start).getTime() > WINDOW_MS;
    const count = fresh ? 1 : row.count + 1;
    if (!fresh && row.count >= LIMITS[kind]) return false;
    await guardFetch("contact_guard?on_conflict=key", {
      method: "POST", prefer: "resolution=merge-duplicates,return=minimal",
      body: { key, count, window_start: fresh ? new Date(now).toISOString() : row.window_start },
    });
    return true;
  } catch (e) { return true; }
}

const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const clip = (t, n) => String(t == null ? "" : t).slice(0, n);

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  let d = req.body || {};
  if (typeof d === "string") { try { d = JSON.parse(d || "{}"); } catch (e) { return res.status(400).json({ ok: false }); } }
  if (d.web) return res.status(200).json({ ok: true }); // trampa anti-spam

  const nombre = clip(d.nombre, 120).trim();
  const email = clip(d.email, 200).trim();
  if (nombre.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return res.status(400).json({ ok: false });

  const KEY = process.env.RESEND_API_KEY;
  const TO = process.env.CONTACT_TO || "elgranbartenderspain@gmail.com";
  const FROM = process.env.CONTACT_FROM || "El Gran Bartender <onboarding@resend.dev>";
  if (!KEY) return res.status(500).json({ ok: false });

  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  if (!(await allowed("ip", ip)) || !(await allowed("to", email.toLowerCase()))) {
    return res.status(429).json({ ok: false, message: "Has enviado varios mensajes seguidos. Espera un rato o escríbenos a elgranbartenderspain@gmail.com." });
  }

  const motivo = clip(d.motivo, 60);
  const filas = [
    ["Motivo", motivo], ["Nombre", nombre], ["Email", email], ["Teléfono", clip(d.tel, 40)],
    ["Marca", clip(d.marca, 120)], ["Web o Instagram", clip(d.sitio, 160)], ["Interés", clip(d.interes, 80)],
    [clip(d.pregunta, 120) || "Antes", clip(d.antes, 80)], ["Ediciones", clip(d.ediciones, 200)],
    ["Edición", clip(d.edicion, 80)], ["Categoría", clip(d.categoria, 40)], ["Local", clip(d.local, 120)],
    ["Ciudad y país", clip(d.ciudad, 120)], ["Instagram", clip(d.instagram, 80)],
    ["Categoría de socio", clip(d.catsocio, 40)], ["Prioridad", clip(d.prioridad, 200)],
    ["Idioma", d.idioma === "en" ? "Inglés (escribió desde la web en inglés)" : ""],
    ["Mensaje", clip(d.mensaje, 5000)],
  ].filter((r) => r[1]);
  const tabla = filas.map((r) => `<tr><td style="padding:4px 12px 4px 0;color:#555"><b>${esc(r[0])}</b></td><td>${esc(r[1]).replace(/\n/g, "<br>")}</td></tr>`).join("");

  const send = (body) => fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  try {
    // 1) Aviso para el equipo (al responder, contestas directamente a la persona)
    const a = await send({
      from: FROM, to: [TO], reply_to: email,
      subject: `[Web] ${motivo}${d.marca ? " · " + clip(d.marca, 80) : ""} · ${nombre}`,
      html: `<table style="font:15px/1.5 Arial,sans-serif">${tabla}</table>`,
    });
    if (!a.ok) return res.status(502).json({ ok: false });

    // 2) Respuesta automática a quien escribe
    const primero = esc(nombre.split(" ")[0]);
    const insc = /^Inscripci/.test(motivo);
    const prio = /^S[ií]:/.test(clip(d.prioridad, 200));
    await send(insc ? {
      from: FROM, to: [email], reply_to: TO,
      subject: "Hemos recibido tu inscripción · El Gran Bartender",
      html: `<div style="font:15px/1.6 Arial,sans-serif;max-width:520px">
        <p>Hola, ${primero}:</p>
        <p>Hemos recibido tu solicitud de inscripción en <b>${esc(clip(d.edicion, 80) || "la próxima edición")}</b>${d.categoria ? " (categoría " + esc(clip(d.categoria, 40)) + ")" : ""}.</p>
        ${prio ? "<p>Como ya has competido con nosotros, <b>tienes prioridad</b> a la hora de repartir las plazas: en El Gran Bartender somos una familia y a los de casa los ponemos primero.</p><p>Ahora vamos a revisar" : "<p>En El Gran Bartender somos una familia, y quienes ya han competido con nosotros tienen prioridad a la hora de repartir las plazas. Vamos a revisar"} las plazas disponibles y te responderemos en pocos días: si hay sitio, te enviaremos los datos de pago y las bases; si no, te lo contaremos igual y te tendremos en cuenta para la próxima edición.</p>
        <p>Si quieres añadir algo, responde a este correo.</p>
        <p>Un saludo,<br><b>El equipo de El Gran Bartender</b></p></div>`,
    } : d.idioma === "en" ? {
      from: FROM, to: [email], reply_to: TO,
      subject: "We have received your message · El Gran Bartender",
      html: `<div style="font:15px/1.6 Arial,sans-serif;max-width:520px">
        <p>Hi ${primero},</p>
        <p>Thank you for writing to <b>El Gran Bartender Spain</b>. We have received your message and someone from the team will reply by email as soon as possible.</p>
        <p>If you want to add anything, just reply to this email.</p>
        <p>Best regards,<br><b>The El Gran Bartender team</b></p></div>`,
    } : {
      from: FROM, to: [email], reply_to: TO,
      subject: "Hemos recibido tu mensaje · El Gran Bartender",
      html: `<div style="font:15px/1.6 Arial,sans-serif;max-width:520px">
        <p>Hola, ${primero}:</p>
        <p>Gracias por escribir a <b>El Gran Bartender Spain</b>. Hemos recibido tu mensaje y una persona del equipo te contestará por email lo antes posible.</p>
        <p>Si quieres añadir algo, responde a este correo.</p>
        <p>Un saludo,<br><b>El equipo de El Gran Bartender</b></p></div>`,
    });
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(500).json({ ok: false });
  }
};
