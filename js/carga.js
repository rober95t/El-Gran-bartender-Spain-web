// Carga primero lo que el organizador guarda desde el panel (ediciones y próxima edición, tabla contenido_web)
// y después los scripts de la web, para que todas las secciones usen los mismos datos.
// Si ya hay una copia en este navegador, la web arranca con ella al instante y se actualiza para la próxima visita.
// Si Supabase no responde en 1,5 s, la web arranca con los datos de siempre.
(function () {
  var SUPABASE = "https://qnnfoorueekyjvvsuwwy.supabase.co";
  var CLAVE_PUBLICA = "sb_publishable_XrpbxcZYlcMWLZTxDnc8iQ_DXErXKug";
  var COPIA = "gb_web";
  // Huellas de cada archivo: las escribe scripts/generar-ediciones.mjs. Cambian solo cuando cambia el archivo,
  // así el navegador puede guardar el código un año (ver vercel.json) y bajar solo lo nuevo tras publicar.
  var V = {"js/app.js":"fcb1b1097e","js/en.js":"c70d93bca6","js/inscripcion.js":"9f45bd840c","js/mapa-datos.js":"fd8a7c15b2","js/portada-pausa.js":"5d487d4ee6","js/qr.js":"203b66f2ca","js/sete.js":"e0690bd47c"};
  window.GB_V = V; // js/app.js lo usa para pedir el dibujo del mapa (js/mapa-datos.js) con su huella
  var EN = window.GB_LANG === "en";
  // El diccionario de inglés (en.js) solo hace falta en la versión en inglés (/en/).
  var SCRIPTS = ["js/qr.js", "js/app.js", "js/sete.js", "js/inscripcion.js"].concat(EN ? ["js/en.js"] : []).concat(["js/portada-pausa.js"]);

  // Botón EN/ES: lleva a la otra versión de la página. Los enlaces viejos con ?lang=en van a /en/.
  if (!EN && /[?&]lang=en(&|$)/.test(location.search)) { location.replace("/en/" + location.hash); return; }
  var botonIdioma = document.getElementById("lgb");
  if (botonIdioma) botonIdioma.addEventListener("click", function () { location.href = (EN ? "/" : "/en/") + location.hash; });
  var arrancada = false;

  function arrancar(contenido) {
    if (arrancada) return;
    arrancada = true;
    window.GB_CONTENIDO = contenido || {};
    SCRIPTS.forEach(function (src) {
      var script = document.createElement("script");
      script.src = V[src] ? src + "?v=" + V[src] : src;
      script.async = false; // respeta el orden: app.js antes que los demás
      if (src === "js/sete.js") script.id = "sete-js";
      document.body.appendChild(script);
    });
  }

  var copia = null;
  try { copia = JSON.parse(localStorage.getItem(COPIA)); } catch (error) {}
  if (copia && typeof copia === "object") arrancar(copia);

  var control = window.AbortController ? new AbortController() : null;
  var espera = setTimeout(function () { if (control) control.abort(); arrancar(null); }, 1500);

  fetch(SUPABASE + "/rest/v1/contenido_web?select=clave,datos", {
    headers: { apikey: CLAVE_PUBLICA },
    signal: control ? control.signal : undefined
  })
    .then(function (respuesta) { if (!respuesta.ok) throw respuesta; return respuesta.json(); })
    .then(function (filas) {
      var contenido = {};
      (filas || []).forEach(function (fila) { contenido[fila.clave] = fila.datos; });
      try { localStorage.setItem(COPIA, JSON.stringify(contenido)); } catch (error) {}
      clearTimeout(espera);
      arrancar(contenido);
    })
    .catch(function () { clearTimeout(espera); arrancar(null); });
})();
