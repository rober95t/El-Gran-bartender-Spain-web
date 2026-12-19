// Páginas de cada edición: al pulsar un vídeo se carga el reproductor de YouTube (sin cookies) en su sitio.
// Sin JavaScript el enlace abre el vídeo en YouTube.
document.addEventListener("click", function (event) {
  var link = event.target.closest("a.vp[data-yt]");
  if (!link) return;
  event.preventDefault();
  var frame = document.createElement("iframe");
  frame.src = "https://www.youtube-nocookie.com/embed/" + link.getAttribute("data-yt") + "?autoplay=1&rel=0";
  frame.title = link.getAttribute("aria-label") || "Vídeo";
  frame.allow = "autoplay; fullscreen; picture-in-picture";
  frame.allowFullscreen = true;
  link.replaceChildren(frame);
  link.removeAttribute("href");
});
