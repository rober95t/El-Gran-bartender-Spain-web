// Páginas /inscripcion/ y /marcas/.
// 1) Pone la próxima edición (nombre, fecha, lugar y cuota) tal como la guarda el organizador en el panel.
//    Si no hay nada guardado o Supabase no responde, se queda el texto de la página.
// 2) Envía el formulario de marcas a /api/contact (el mismo correo y el mismo límite de envíos que la portada).
(function () {
  var b = document.body, url = b.getAttribute("data-sb"), key = b.getAttribute("data-sbk");
  var poner = function (k, v) { if (!v) return; [].forEach.call(document.querySelectorAll('[data-px="' + k + '"]'), function (el) { el.textContent = v; }); };
  if (url && key && document.querySelector("[data-px]")) {
    fetch(url + "/rest/v1/contenido_web?select=datos&clave=eq.proxima", { headers: { apikey: key } })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (filas) {
        var c = (filas[0] || {}).datos || {};
        poner("nombre", c.nombre); poner("fecha", c.fecha); poner("sede", c.sede); poner("cuota", c.cuota);
      })
      .catch(function () {});
  }

  var F = document.getElementById("fm");
  if (!F) return;
  var st = document.getElementById("fst");
  var error = function (campo, texto) {
    var el = F.elements[campo], er = el.parentNode.querySelector(".er");
    if (!texto) { if (er) er.remove(); el.removeAttribute("aria-invalid"); return false; }
    if (!er) { er = document.createElement("span"); er.className = "er"; el.parentNode.appendChild(er); }
    er.textContent = texto; el.setAttribute("aria-invalid", "true"); return true;
  };
  F.addEventListener("submit", function (e) {
    e.preventDefault();
    var v = function (k) { return F.elements[k].value.trim(); };
    var mal = [
      error("marca", v("marca").length < 2 ? "Escribe el nombre de tu marca." : ""),
      error("nombre", v("nombre").length < 2 ? "Escribe tu nombre." : ""),
      error("email", /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v("email")) ? "" : "Escribe un email válido."),
      error("ok", F.elements.ok.checked ? "" : "Tienes que aceptar la política de privacidad.")
    ].some(Boolean);
    if (mal) { st.className = "mal"; st.textContent = "Revisa los campos marcados."; F.querySelector("[aria-invalid]").focus(); return; }
    var d = { motivo: "Soy una marca", marca: v("marca"), sitio: v("sitio"), nombre: v("nombre"), email: v("email"), tel: v("tel"), interes: v("interes"), mensaje: v("mensaje"), web: F.elements.web.value };
    var bt = F.querySelector("button[type=submit]");
    bt.disabled = true; st.className = ""; st.textContent = "Enviando…";
    fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(d) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw j; }); })
      .then(function () {
        F.reset(); st.className = "bien";
        st.textContent = "Mensaje enviado. Gracias, " + d.nombre.split(" ")[0] + ". Una persona del equipo te contestará por email.";
      })
      .catch(function (j) {
        st.className = "mal";
        st.textContent = (j && j.message) || "No se ha podido enviar. Inténtalo de nuevo o escríbenos a elgranbartenderspain@gmail.com.";
      })
      .then(function () { bt.disabled = false; });
  });
})();
