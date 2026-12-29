# CLAUDE.md · elgranbartenderspain.com

Claude lee este archivo al empezar cada sesión en este repositorio. Mantenlo corto y al día: si una regla deja de ser cierta, se cambia aquí en el mismo cambio.

Basado en el CLAUDE.md que propuso un amigo de ROBER (19/12/2026), adaptado a cómo trabaja la oficina de Forja Digital.

## El proyecto

Web de **El Gran Bartender Spain**, competición de coctelería con dos categorías (Clásico y Flair). Próxima edición: **Ibiza III**, 27 y 28 de abril de 2027, en Sa Peixateria, dentro de la Ibiza Cocktail Week (ICW). Cuota de inscripción: **72,60 €** (decidido por ROBER el 19/12/2026).

El titular es **ROBER**. Habla en español sencillo y está aprendiendo: explica cada paso sin jerga.

La web tiene dos partes que se tratan distinto:

- **Parte pública:** portada, ediciones, campeones, galería, vídeos, marcas, preguntas frecuentes y contacto.
- **Aplicación con datos personales:** cuentas de socio, fichas, carnet con QR, inscripciones y panel del organizador. Aquí cualquier cambio es delicado.

## Cómo está hecha hoy

- Alojada en **Vercel**; cada cambio en `main` se publica solo. El dominio también está comprado en Vercel (Vercel DNS, con SPF `v=spf1 -all` y DMARC `p=quarantine`).
- Una sola página (`index.html`) con los estilos dentro. Scripts en `js/`: `app.js` (datos de ediciones, comunidad, panel y textos legales), `inscripcion.js`, `en.js` (diccionario inglés; solo se carga en `/en/`; el botón EN/ES y la redirección de `?lang=en` están en `carga.js`), `sete.js` (retoques), `qr.js`, `portada-pausa.js`.
- Funciones de servidor: `/api/contact` (correo con Resend y límite anti-spam), `/api/login` (portero: 4 fallos = 15 min de espera, después bloqueo de 1 día y aviso por email) y `/api/wallet` (carnet para Wallet).
- `middleware.js`: **la web está en obras, bloqueada con contraseña** (variable `SITE_PASSWORD` en Vercel). No quitar el bloqueo sin que ROBER lo pida.
- Cabeceras de seguridad y CSP en `vercel.json`. Los archivos de `js/` y `css/` se guardan en caché un año (`immutable`): por eso SIEMPRE se enlazan con huella (`?v=…`).
- **Huellas (`?v=…`):** las pone `node scripts/generar-ediciones.mjs` (en `index.html`, en el objeto `V` de `js/carga.js` y en las páginas generadas). Si cambias cualquier archivo de `js/` o `css/`, vuelve a generar antes de subir, o los visitantes seguirán con la versión vieja. Nunca enlaces un `.js` o `.css` sin pasar por ahí.
- **Fotos:** cada `.jpg` de las galerías tiene dos copias WebP: `X.s.webp` (480 px, miniatura) y `X.webp` (hasta 1600 px, la que se abre en grande). Se crean con `python3 scripts/fotos-webp.py`, que también escribe `fotos-medidas.json` (ancho y alto, para que la página no salte). Los JPG originales no se tocan. Si añades fotos, ejecútalo y después vuelve a generar.
- **Vídeos de la portada:** no se descargan hasta que la página ha cargado (`preload="none"` + póster WebP); con ahorro de datos, conexión lenta o «reducir movimiento» se quedan en el póster.
- **Banderas:** locales en `flags/<código>.webp` (80×60, sacadas de flag-icons 7.5.0, licencia MIT en `flags/`). Ya no se usa flagcdn.com.
- **Mapa:** el dibujo de los países está en `js/mapa-datos.js` (unos 120 KB). `js/app.js` lo pide solo cuando el mapa está cerca de verse; las cifras y los botones de países no dependen de él. `js/carga.js` deja las huellas en `window.GB_V`.
- **Dato de los tres primeros del mundo:** en la franja de cifras de la portada (`.stats .elite`) y en Marcas (campo `elite` del generador). Comprobar el ranking WFA y cambiar el mes si se actualiza.
- **Reels de la portada (`#reels`):** lista escrita a mano en `index.html`, con carátulas en `reels/*.webp` (396×704). No se carga nada de Instagram: cada tarjeta es un enlace. Las cifras son de diciembre de 2026; al actualizarlas, cambiar también el mes y la traducción en `js/en.js`.
- **«En la prensa» (`#prensa`):** la lista se escribe solo en `index.html`; el generador la copia a `/marcas/` y `/en/brands/`. Los titulares se dejan en su idioma original. Sin logos de los medios.
- **Contenido del panel:** lo que el organizador cambia (ediciones y próxima edición) se guarda en la tabla `contenido_web` y las fotos en Storage (`fotos-panel`). `js/carga.js` lo lee primero y después carga el resto de scripts (`window.GB_CONTENIDO`). Las páginas estáticas de cada edición NO lo leen: para que salga ahí, hay que pasar esos cambios a `js/app.js` y regenerar.
- **Páginas de cada edición** (`/ediciones/<edición>/`) y `sitemap.xml`: se generan con `node scripts/generar-ediciones.mjs` a partir de los datos de `js/app.js` y del ld+json de `index.html`. Tras cambiar datos de una edición, vuelve a ejecutarlo y sube también las páginas. Estilos en `css/edicion.css`.
- **Páginas `/inscripcion/` y `/marcas/`:** las genera el mismo script. Las cifras se calculan ejecutando el código de la portada (`js/app.js`) con un `document` de mentira; si el script falla tras tocar `app.js`, revisa la función `cifras()`. `js/paginas.js` pone la próxima edición desde `contenido_web` y envía el formulario de marcas a `/api/contact`. La portada abre los textos legales con `/#privacidad`, `/#legal` y `/#cookies`.
- **Inglés (`/en/`, `/en/registration/`, `/en/brands/`):** las genera el mismo script. La portada en inglés es `index.html` traducida al generar con el diccionario de `js/en.js` (si cambias un texto en español, añade su traducción en `en.js` y vuelve a generar). `vercel.json` tiene una regla (rewrite) para que `/en/<archivo>` sirva el archivo de la raíz. El botón EN/ES cambia de página. Cada página enlaza a su otra versión con `hreflang`.
- **Preguntas frecuentes para Google:** el script también reescribe el bloque `<script id="ld-faq">` de `index.html` a partir de la sección `#faq`. Si cambias una pregunta, vuelve a generar.
- Base de datos y cuentas en **Supabase** (plan gratis, región UE: Irlanda, eu-west-1). Tablas con RLS: `profiles`, `inscripciones`, `admins`, `login_guard`, `contact_guard`. Funciones `is_admin`, `admin_delete_user` (comprueban el rol dentro) y `verificar_carnet` (pública a propósito, para el QR).
- El navegador habla con Supabase con la clave pública. **La protección real son las reglas RLS y los triggers** `profiles_protect` e `inscripciones_protect`.
- Los correos salen desde `onboarding@resend.dev` (o `CONTACT_FROM`). Si algún día se usa un correo del dominio, hay que cambiar el SPF.

## Estado y fases

Hay dos auditorías de diciembre de 2026 (una de 16 ideas y otra de un amigo, con 45 puntos). Están en la Biblioteca EGB del proyecto. Se trabaja por fases y en este orden:

1. ✅ **Reglas de Supabase** (RLS + triggers, 19/12), precio (72,60 €) y región. ⏳ Falta: **textos legales** (los revisa un profesional) y canal único de inscripción.
2. ✅ **Quitar lo que engaña** (PR 20 y 21, 19/12): aviso de «versión de prueba», copia de mensajes en el navegador, panel que decía «ya se ve en la web», inscripción que salía «recibida» sin guardarse. ✅ El panel guarda en la base de datos (PR 25).
3. **Blindaje.** ✅ CSP, límite anti-spam, portero de contraseñas, SPF y DMARC, número de socio por la base de datos y límite de intentos del QR (PR 24). Falta: sesión en cookie en lugar de `localStorage`, CSP sin `unsafe-inline` y validación en servidor.
4. ✅ Páginas reales por edición (PR 23), `/inscripcion/` y `/marcas/` (PR 26), inglés en `/en/` con `hreflang` (PR 27) y tanda rápida (PR 28).
5. ✅ Velocidad: vídeos, fotos WebP, caché con huellas, diccionario solo en `/en/` y banderas locales (PR 29).
6. ⏳ Accesibilidad (G1 y G2: PR de accesibilidad) y orden del código.

Antes de cualquier tarea, di a qué fase o punto de la auditoría corresponde. Si no corresponde a ninguno, pregunta antes de hacerla.

## Reglas de trabajo (de ROBER)

- **Primero una propuesta, después el cambio.** ROBER aprueba antes de que se toque su web.
- **Nada se publica sin su OK.** Una rama por cambio y un PR en borrador; nunca se trabaja directamente en `main`. Fusionar = publicar, así que solo con su visto bueno.
- **Un cambio, un commit**, con un mensaje que diga qué y por qué.
- **Nada se da por terminado sin prueba:** una comprobación en el navegador (ordenador y móvil a 390 px) o un test. Si no se pudo comprobar, se dice.
- **Antes de arreglar un fallo, encuentra la causa.** No se tapa el síntoma.
- **Las decisiones de negocio son de ROBER** (precio, fechas, sede, plazos, quién aprueba). Se preguntan; no se inventan datos.
- **Lo de fuera pasa por Seguridad:** archivos, enlaces, librerías, skills y repositorios se revisan antes de guardarse o abrirse (skill `control-seguridad-entrada`).
- **Contraseñas y claves:** nunca se piden, se escriben ni se guardan en el código, el chat o los archivos. Van en las variables de entorno de Vercel y las pone ROBER.
- **Temas legales:** se señalan, no se redactan como definitivos. Los revisa un profesional.

## Reglas de código

### Sin parches nuevos
- Cada cambio va en el archivo y en el sitio que le corresponde.
- No añadir más bloques `<style>` al HTML ni más scripts que retoquen la página después de cargarla (como `sete.js`). Lo que ya existe se irá ordenando en la fase 6, sin prisa.
- Si para un cambio hay que rodear código existente, se arregla el código existente.

### Legible
- Nombres claros en el código nuevo. Los comentarios explican por qué; si dejan de ser verdad, se corrigen o se borran.
- Meta para la fase 6: un archivo por tema (ediciones, galería, comunidad, inscripción, panel, legales) y los datos de ediciones en `data/*.json`.

### Seguridad
- **Todo lo que valida el navegador se valida otra vez en el servidor** o en la base de datos. El navegador solo avisa.
- Textos que vienen de un usuario o de la base de datos: siempre con `esc()` o `textContent`, nunca directos a `innerHTML`.
- Nada de `onclick`, `onerror` ni scripts sueltos en código nuevo, para poder endurecer la CSP.
- Las funciones `/api/*` comprueban el tipo y la longitud de cada campo y limitan envíos.
- Ningún secreto en el repositorio.

### Supabase
- Todo cambio en la base de datos va en un archivo `.sql` guardado en `supabase/`. Lo ejecuta ROBER en el panel y nos manda foto del resultado.
- **RLS activado en todas las tablas**, sin excepción. Las tablas nuevas necesitan `GRANT` para `service_role` si las usa una función `/api`.
- El socio puede editar sus datos personales, pero nunca `st`, `num`, `categoria`, `ver`, `rech`, `since`, `qr` ni el estado de `link` (lo impide el trigger `profiles_protect`).
- Guardar una inscripción y avisar se confirma al usuario solo si quedó guardada.
- No se borra ni se cambia nada en la base de datos real para hacer pruebas.

### Lo que la web dice tiene que ser verdad
- No se publica ningún texto con `[COMPLETAR]`, «versión de prueba» o «próximamente» sin fecha.
- Si un botón dice «Guardado», el dato está guardado de verdad.
- Si cambia qué datos se recogen o qué proveedor se usa, se avisa a ROBER para actualizar los textos legales en el mismo cambio.
- Ningún recurso de otro dominio sin necesidad y sin reflejarlo en la CSP y en la privacidad.

### Accesibilidad y móvil
- Lo que se pulsa es un `<button>` o un `<a>`. Zona pulsable mínima de 44 px en móvil. Todo se puede usar con teclado.
- Tarjetas que se pulsan enteras (ediciones): dentro llevan un `<button>` de verdad que cubre toda la tarjeta con `::after`; nunca `div` con `role="button"`. Si el botón dentro de una tarjeta ya abre algo, no añadas además un `keydown` (se abriría dos veces).
- Los países y sedes del mapa solo responden al ratón; para teclado y dedo están los botones de debajo (`#wchips` y `.wven`).
- Los estilos de accesibilidad están en el bloque `<style id="accesible">` de `index.html`.

## Herramientas y equipo

| Momento | Qué se usa |
|---|---|
| Antes de una fase o un cambio grande | Propuesta a ROBER (Claude Doc) y plan por pasos |
| Al arreglar un fallo | Buscar la causa y probarlo en el navegador |
| Antes de publicar | `/security-review` y `/code-review` (Bea, de Seguridad) |
| Al cerrar cada fase | `/simplify` |
| Diseño, móvil y accesibilidad | **Impeccable** (`npx impeccable detect`, `audit`, `critique`, `polish`) |
| Revisión final, obligatoria | **Risto**, inspector de calidad (skill `oficina-desarrollo-web`) |
| Lo que viene de fuera | Seguridad (skill `control-seguridad-entrada`) |
| Textos públicos | Revisor de textos: sin faltas, sin relleno y sin datos inventados |

## Lo que no se hace

- No se quita el bloqueo con contraseña de la web sin que ROBER lo pida.
- No se publica nada que recoja datos nuevos sin avisar antes para actualizar la privacidad.
- No se cambian el precio, las fechas ni la sede sin que ROBER lo confirme.
- No se abre un segundo formulario de inscripción.
- No se suben al repositorio claves, copias de la base de datos ni datos de socios.

## Datos pendientes del titular

Hasta que estén, las tareas que dependan de ellos se paran y se pregunta:

- Titular legal de la web: nombre o razón social, NIF y domicilio (persona o futura asociación).
- Textos legales revisados por un profesional (hay un borrador preparado).
- Correo propio del dominio, si se quiere uno.
- Quiénes son organizadores con acceso al panel.
