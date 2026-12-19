// Carga primero lo que el organizador guarda desde el panel (ediciones y próxima edición, tabla contenido_web)
// y después los scripts de la web, para que todas las secciones usen los mismos datos.
// Si ya hay una copia en este navegador, la web arranca con ella al instante y se actualiza para la próxima visita.
// Si Supabase no responde en 1,5 s, la web arranca con los datos de siempre.
(function () {
  var SUPABASE = "https://qnnfoorueekyjvvsuwwy.supabase.co";
  var CLAVE_PUBLICA = "sb_publishable_XrpbxcZYlcMWLZTxDnc8iQ_DXErXKug";
  var COPIA = "gb_web";
  var SCRIPTS = ["js/qr.js", "js/app.js", "js/sete.js", "js/inscripcion.js", "js/en.js", "js/portada-pausa.js"];
  var arrancada = false;

  function arrancar(contenido) {
    if (arrancada) return;
    arrancada = true;
    window.GB_CONTENIDO = contenido || {};
    SCRIPTS.forEach(function (src) {
      var script = document.createElement("script");
      script.src = src;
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
