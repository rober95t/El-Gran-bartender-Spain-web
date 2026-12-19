// Función de Vercel: crea el carnet en Apple Wallet / Google Wallet con WalletWallet.
// Variable de entorno en Vercel: WALLETWALLET_API_KEY  (la clave ww_live_… NUNCA va en index.html)
// El socio debe estar identificado: la web manda su sesión de Supabase y aquí se comprueba.

const SB_URL = "https://qnnfoorueekyjvvsuwwy.supabase.co";
const SB_KEY = "sb_publishable_XrpbxcZYlcMWLZTxDnc8iQ_DXErXKug";
const SITE = "https://www.elgranbartenderspain.com";
const clip = (t, n) => String(t == null ? "" : t).slice(0, n);

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  const KEY = process.env.WALLETWALLET_API_KEY;
  if (!KEY) return res.status(500).json({ ok: false, error: "config" });

  const auth = String(req.headers.authorization || "");
  if (!/^Bearer [\w.\-]+$/.test(auth)) return res.status(401).json({ ok: false });
  const sb = { apikey: SB_KEY, Authorization: auth };

  try {
    // 1) ¿Quién es? (Supabase valida el token)
    const ru = await fetch(SB_URL + "/auth/v1/user", { headers: sb });
    if (!ru.ok) return res.status(401).json({ ok: false });
    const user = await ru.json();
    if (!user || !user.id || !/^[0-9a-f-]{36}$/i.test(user.id)) return res.status(401).json({ ok: false });

    // 2) Su ficha (la regla RLS solo deja leer la propia)
    const rp = await fetch(SB_URL + "/rest/v1/profiles?select=name,num,categoria,qr,st,ver,local,city,link,ntot&id=eq." + user.id, { headers: sb });
    const rows = rp.ok ? await rp.json() : [];
    const p = rows && rows[0];
    if (!p || p.st !== "ok") return res.status(403).json({ ok: false, error: "no-aprobado" });
    if (!p.qr) return res.status(409).json({ ok: false, error: "sin-qr" });

    // 3) Carnet en la cartera (las cifras de historial las calcula la web; la verificación por QR siempre da las reales)
    let st = {};
    try { st = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {}; } catch (e) { st = {}; }
    const n = (v) => Math.max(0, Math.min(99, parseInt(v, 10) || 0));
    // Seguridad (19/12/2026): las cifras vienen del navegador, así que solo se aceptan podios y títulos
    // si la organización ha aprobado el enlace del socio con su nombre en las clasificaciones, y nunca
    // más títulos que podios ni más podios que competiciones. El QR de verificación siempre da las reales.
    let link = p.link; if (typeof link === "string") { try { link = JSON.parse(link); } catch (e) { link = null; } }
    const linked = !!(link && link.st === "ok");
    const g = linked ? n(st.g) : 0;
    const pod = linked ? Math.min(n(st.pod), g) : 0;
    const tit = linked ? Math.min(n(st.tit), pod) : 0;
    const tot = Math.max(Math.min(n(st.tot), Math.max(n(p.ntot), g)), g);
    const url = SITE + "/?carnet=" + encodeURIComponent(p.qr);
    const sec = [{ label: p.ver ? "✓ CATEGORÍA" : "CATEGORÍA", value: clip(p.categoria || "Socio", 30) }];
    if (tot) sec.push({ label: "COMPETICIONES", value: String(tot) });
    if (pod) sec.push({ label: "PODIOS", value: String(pod) });
    if (tit) sec.push({ label: "TÍTULOS", value: String(tit) });
    const base = {
      barcodeValue: url,
      barcodeFormat: "QR",
      barcodeAltText: "Escanea para verificar",
      logoText: "El Gran Bartender",
      description: "Carnet de socio de El Gran Bartender Spain",
      organizationName: "El Gran Bartender Spain",
      headerFields: [{ label: "Nº", value: clip(p.num, 20) }],
      primaryFields: [{ label: tit ? "★ CAMPEÓN · SOCIO" : pod ? "PODIO · SOCIO" : "SOCIO", value: clip(p.name, 60) }],
      secondaryFields: sec,
      backFields: [
        { label: "Local", value: clip([p.local, p.city].filter(Boolean).join(" · "), 120) },
        { label: "Historial en El Gran Bartender", value: g + " competiciones · " + pod + " podios · " + tit + " títulos" },
        { label: "Verificar carnet", value: url }
      ],
      sharingProhibited: true
    };
    // Primero con el aspecto propio (plan Pro de WalletWallet); si la cuenta no lo admite, versión sencilla.
    const pro = Object.assign({}, base, { color: "#06323C", logoURL: SITE + "/favicon.png" });
    const simple = Object.assign({}, base, { colorPreset: "dark" });
    const call = (b) => fetch("https://api.walletwallet.dev/api/passes", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + KEY },
      body: JSON.stringify(b)
    });
    let rw = await call(pro);
    if (!rw.ok && rw.status !== 429 && rw.status !== 401) rw = await call(simple);
    const out = await rw.json().catch(() => ({}));
    if (!rw.ok) return res.status(rw.status === 429 ? 429 : 502).json({ ok: false, error: "wallet" });
    return res.status(200).json({ ok: true, url: out.shareUrl || "", google: out.googleSaveUrl || "" });
  } catch (e) {
    return res.status(500).json({ ok: false });
  }
};
