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
    const rp = await fetch(SB_URL + "/rest/v1/profiles?select=name,num,categoria,qr,st,local,city&id=eq." + user.id, { headers: sb });
    const rows = rp.ok ? await rp.json() : [];
    const p = rows && rows[0];
    if (!p || p.st !== "ok") return res.status(403).json({ ok: false, error: "no-aprobado" });
    if (!p.qr) return res.status(409).json({ ok: false, error: "sin-qr" });

    // 3) Carnet en la cartera
    const body = {
      barcodeValue: SITE + "/?carnet=" + encodeURIComponent(p.qr),
      barcodeFormat: "QR",
      barcodeAltText: clip(p.num, 20),
      logoText: "El Gran Bartender",
      description: "Carnet de socio de El Gran Bartender Spain",
      organizationName: "El Gran Bartender Spain",
      primaryFields: [{ label: "SOCIO", value: clip(p.name, 60) }],
      secondaryFields: [
        { label: "Nº", value: clip(p.num, 20) },
        { label: "CATEGORÍA", value: clip(p.categoria || "Socio", 30) }
      ],
      backFields: [
        { label: "Local", value: clip([p.local, p.city].filter(Boolean).join(" · "), 120) },
        { label: "Verificar carnet", value: SITE + "/?carnet=" + encodeURIComponent(p.qr) }
      ],
      colorPreset: "green",
      sharingProhibited: true
    };
    const rw = await fetch("https://api.walletwallet.dev/api/passes", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + KEY },
      body: JSON.stringify(body)
    });
    const out = await rw.json().catch(() => ({}));
    if (!rw.ok) return res.status(rw.status === 429 ? 429 : 502).json({ ok: false, error: "wallet" });
    return res.status(200).json({ ok: true, url: out.shareUrl || "", google: out.googleSaveUrl || "" });
  } catch (e) {
    return res.status(500).json({ ok: false });
  }
};
