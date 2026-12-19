(function(){
var EDI="Ibiza III · 27-28 abril 2027",body=document.getElementById("ibody"),steps=document.getElementById("isteps");
if(!body)return;
var G=function(){return window.GBX};
function E(x){return String(x==null?"":x).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function prof(u){var p=Object.assign({},u.perfil||{},((u.pend||{}).perfil)||{});return p}
var known=null,busy=false,mine=undefined;
function stepsHtml(a,b,c){function li(n,ok,now,t,sm){return '<li class="'+(ok?"ok":"")+(now?" now":"")+'"><i>'+(ok?"✓":n)+'</i><span>'+t+'<small>'+sm+'</small></span></li>'}
 return li(1,a,!a,"Hazte socio","Crea tu cuenta y tu carnet de socio de El Gran Bartender.")+li(2,b,a&&!b,"Completa tu ficha de competidor","Tus datos personales, profesionales y permisos, una sola vez.")+li(3,c,a&&b&&!c,"Inscríbete en la edición","Confirma los datos y añade lo que falta para esta edición.")+li(4,false,c,"Revisamos las plazas y te respondemos","El Gran Bartender es una familia, y quienes ya han competido con nosotros tienen prioridad a la hora de repartir las plazas. Cuando llegue tu solicitud la miramos con cariño, vemos cuántas plazas quedan y te escribimos en pocos días: si hay sitio, con los datos de pago y las bases; si no, te lo contamos igual y te tenemos en cuenta para la siguiente.")}
function render(){if(busy)return;var g=G(),u=g&&g.me();var uid=u?u.id:"";if(uid!==known){known=uid;mine=undefined}var st=u&&u.st==="ok",p=u?prof(u):{},fo=u&&g.fichaOk(p);
 steps.innerHTML=stepsHtml(!!st,!!fo,mine&&mine.length>0);
 if(!g||!g.logged()||!u){body.innerHTML='<div class="ibox"><h3>Entra con tu cuenta de socio</h3><p>Solo pueden inscribirse los socios. Si ya tienes carnet, entra; si no, solicítalo (es gratis y la organización lo revisa).</p><button type="button" class="btn" data-ia="login">Entrar</button><button type="button" class="btn o" data-ia="reg">Crear mi carnet de socio</button></div>';return}
 if(u.st==="no"){body.innerHTML='<div class="ibox"><h3>Tu solicitud de socio no fue aprobada</h3><p>Escríbenos a elgranbartenderspain@gmail.com si crees que es un error.</p></div>';return}
 if(!st){body.innerHTML='<div class="ibox"><h3>Tu carnet está pendiente de aprobación</h3><p>La organización está revisando tu solicitud de socio. Cuando te la apruebe podrás completar tu ficha e inscribirte. Vuelve a entrar más tarde.</p><button type="button" class="btn o" data-ia="card">Ver mi carnet</button></div>';return}
 if(!fo){body.innerHTML='<div class="ibox"><h3>Completa tu ficha de competidor</h3><p>Ya eres socio. Antes de inscribirte necesitamos tu ficha completa: fecha de nacimiento, teléfono, experiencia, categoría, permisos y una foto de perfil.</p><button type="button" class="btn" data-ia="ficha">Completar mi ficha</button></div>';return}
 if(mine===undefined){body.innerHTML='<div class="ibox"><p>Comprobando tu inscripción…</p></div>';check(u);return}
 if(mine&&mine.length){var r=mine[0],es={pendiente:"Pendiente de pago",pagado:"Pagada",confirmada:"Confirmada",rechazada:"No aceptada"}[r.estado]||r.estado;body.innerHTML='<div class="ibox"><h3>Ya estás inscrito</h3><p>Hemos recibido tu solicitud para la III edición de El Gran Bartender Ibiza.</p><p><b>Estado:</b> '+E(es)+'</p><p>Si necesitas cambiar algo, escríbenos a elgranbartenderspain@gmail.com.</p></div>';return}
 form(u,p)}
function check(u){var g=G();g.api("/rest/v1/inscripciones?edicion=eq."+encodeURIComponent(EDI)+"&user_id=eq."+u.id+"&select=estado").then(function(r){mine=r||[];render()}).catch(function(){mine=[];try{if(localStorage.getItem("gb_insc_"+u.id+"_"+EDI)){mine=[{estado:"pendiente"}]}}catch(e){}render()})}
function form(u,p){var cat=p.cat==="Ambas"?"":p.cat,sin=function(v){return v?E(v):"–"};
 body.innerHTML='<form id="fi" novalidate><h3>Confirma tu inscripción</h3><div class="iprof"><div><b>Nombre</b><span>'+E(u.name)+'</span></div><div><b>Email</b><span>'+E(u.email||"")+'</span></div><div><b>Teléfono</b><span>'+sin(p.tel)+'</span></div><div><b>Local</b><span>'+sin(u.local)+'</span></div><div><b>Ciudad y país</b><span>'+sin([u.city,u.country].filter(Boolean).join(", "))+'</span></div><div><b>Nº de socio</b><span>'+sin(u.num)+'</span></div></div>'
 +'<p class="fnote">Estos datos salen de tu ficha de socio. Si algo está mal, actualízalo antes en <button type="button" class="lk" data-ia="ficha">mi ficha</button>.</p>'
 +'<fieldset><legend>Categoría en la que quieres competir *</legend><label class="chip"><input type="radio" name="cat" value="Clásico"'+(cat==="Clásico"?" checked":"")+'><span>Clásico</span></label><label class="chip"><input type="radio" name="cat" value="Flair"'+(cat==="Flair"?" checked":"")+'><span>Flair</span></label></fieldset>'
 +'<div class="cols"><label>Nombre con el que quieres salir en el cartel<input name="art" maxlength="80" placeholder="'+E(u.name)+'"></label><label>Alergias o intolerancias<input name="alerg" maxlength="160" placeholder="Ninguna"></label></div>'
 +'<fieldset><legend>¿Necesitas alojamiento en Ibiza? *</legend><label class="chip"><input type="radio" name="alo" value="Sí"><span>Sí</span></label><label class="chip"><input type="radio" name="alo" value="No"><span>No, ya lo tengo</span></label><label class="chip"><input type="radio" name="alo" value="Vivo en Ibiza"><span>Vivo en Ibiza</span></label></fieldset>'
 +'<div class="cols"><label>Acompañantes (número)<input name="acomp" type="number" min="0" max="10" inputmode="numeric" placeholder="0"></label><label>¿Cómo conociste esta edición?<input name="como" maxlength="120"></label></div>'
 +'<fieldset><legend>¿Necesitas factura de la inscripción? *</legend><label class="chip"><input type="radio" name="fac" value="No"><span>No</span></label><label class="chip"><input type="radio" name="fac" value="Sí"><span>Sí</span></label></fieldset>'
 +'<div class="cols" id="facd" hidden><label>Razón social *<input name="rs" maxlength="120"></label><label>NIF / CIF *<input name="nif" maxlength="30"></label><label>Dirección fiscal *<input name="dirf" maxlength="200"></label></div>'
 +'<label>Algo que quieras contarnos (opcional)<textarea name="msg" rows="3" maxlength="1000"></textarea></label>'
 +'<input class="hp" name="web" tabindex="-1" autocomplete="off" aria-hidden="true">'
 +'<label class="chk"><input type="checkbox" name="ok1"><span>He leído la <a href="#" data-lg="privacidad">política de privacidad</a> y acepto que se traten estos datos para gestionar mi inscripción. *</span></label>'
 +'<label class="chk"><input type="checkbox" name="ok2"><span>Me comprometo a leer y cumplir las bases de la edición, que me enviaréis por email. *</span></label>'
 +'<label class="chk"><input type="checkbox" name="ok3"><span>Entiendo que enviar la solicitud no asegura la plaza y que, si me la confirman, tendré que pagar la cuota (72,60 € con IVA incluido). *</span></label>'
 +'<button class="send" type="submit">Enviar inscripción</button><div id="sti" role="status" aria-live="polite"></div></form>';
 var F=document.getElementById("fi");
 F.addEventListener("change",function(e){if(e.target.name==="fac"){document.getElementById("facd").hidden=F.fac.value!=="Sí"}er(e.target,"")});F.addEventListener("input",function(e){er(e.target,"")});
 F.onsubmit=function(e){e.preventDefault();submit(u,p,F)}}
function er(el,msg){var w=el.closest("label")||el.closest("fieldset")||el.parentNode,id="fi-er-"+(el.name||"x"),q=document.getElementById(id);if(!msg){if(q)q.remove();if(el.removeAttribute)el.removeAttribute("aria-invalid");return}
 if(!q){q=document.createElement("small");q.className="er";q.id=id;q.setAttribute("role","alert");w.appendChild(q)}q.textContent=msg;if(el.setAttribute)el.setAttribute("aria-invalid","true")}
function submit(u,p,F){var st=document.getElementById("sti"),first=null,ok=true;function bad(el,m){ok=false;er(el,m);if(!first)first=el}
 function r1(n,m){var el=F.querySelector('input[name="'+n+'"]');if(!F[n].value)bad(el,m);else er(el,"")}
 r1("cat","Elige la categoría.");r1("alo","Indica si necesitas alojamiento.");r1("fac","Indica si necesitas factura.");
 if(F.fac.value==="Sí"){["rs","nif","dirf"].forEach(function(n){if(F[n].value.trim().length<3)bad(F[n],"Este dato es obligatorio para la factura.");else er(F[n],"")})}
 [["ok1","Necesitamos que aceptes la política de privacidad."],["ok2","Debes aceptar cumplir las bases."],["ok3","Marca que entiendes que enviar la solicitud no asegura la plaza."]].forEach(function(c){if(!F[c[0]].checked)bad(F[c[0]],c[1]);else er(F[c[0]],"")});
 if(!ok){st.className="";st.textContent="Revisa los campos marcados.";if(first)first.focus();return}
 if(F.web.value)return;
 var pr=G().prior(u);var d={prioridad:pr.nivel,catsocio:u.categoria||"",motivo:"Inscripción · "+EDI+" · "+F.cat.value,edicion:EDI,categoria:F.cat.value,nombre:u.name,email:u.email||"",tel:p.tel||"",local:u.local||"",ciudad:[u.city,u.country].filter(Boolean).join(", "),instagram:p.ig||"",antes:u.num?"Socio nº "+u.num+(u.categoria?" · "+u.categoria:""):"",
  mensaje:[F.msg.value.trim(),"PRIORIDAD → "+pr.nivel+(pr.lista.length?": "+pr.lista.join("; "):""),"— Cartel: "+(F.art.value.trim()||u.name),"Alojamiento: "+F.alo.value,"Alergias: "+(F.alerg.value.trim()||"ninguna"),"Acompañantes: "+(F.acomp.value||"0"),F.como.value.trim()?"Nos conoció por: "+F.como.value.trim():"",F.fac.value==="Sí"?"FACTURA: "+F.rs.value.trim()+" · "+F.nif.value.trim()+" · "+F.dirf.value.trim():"Factura: no",
  "FICHA → Nacimiento: "+(p.fnac||"")+" · "+(u.bcity||"")+", "+(u.bcountry||"")+" · Puesto: "+(p.puesto||"")+" · Experiencia: "+(p.exp||"")+" años · Categoría ficha: "+(p.cat||"")+" · Estilo: "+(p.estilo||"")+" · Competiciones: "+(p.ntot||u.ntot||"")+" · Primera: "+(p.prim||"")+" · Premios: "+(p.premios||"")+" · Marcas: "+(p.marcas||"")+" · Talla: "+(p.talla||"")+" · Web: "+(p.web||"")].filter(Boolean).join("\n")};
 var datos={cartel:F.art.value.trim()||u.name,categoria:F.cat.value,alojamiento:F.alo.value,alergias:F.alerg.value.trim(),acompanantes:+F.acomp.value||0,como:F.como.value.trim(),factura:F.fac.value==="Sí"?{rs:F.rs.value.trim(),nif:F.nif.value.trim(),dir:F.dirf.value.trim()}:null,mensaje:F.msg.value.trim(),socio:u.num,categoria_socio:u.categoria||null,prioridad:pr.nivel,ediciones_previas:pr.lista,nombre:u.name,email:u.email,tel:p.tel,local:u.local,ciudad:u.city,pais:u.country};
 var bt=F.querySelector(".send");bt.disabled=true;busy=true;st.className="";st.textContent="Enviando…";
 var g=G();
 g.api("/rest/v1/inscripciones",{method:"POST",body:{edicion:EDI,datos:datos},prefer:"return=minimal"}).then(function(){return true}).catch(function(e){if(e&&e.status===409)throw e;return false}).then(function(saved){
  return fetch("/api/contact",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(d)}).then(function(r){if(!r.ok)throw 0;return {saved:saved,mail:true}}).catch(function(){if(saved)return {saved:true,mail:false};throw 0})
 }).then(function(ok){busy=false;
  /* Seguridad 19/12: si no se guardó en la base de datos, no se da por hecha */
  if(!ok.saved){st.className="";st.textContent="Hemos recibido tu solicitud por email, pero no se ha podido guardar en tu cuenta. La organización la revisará y te escribirá; si en unos días no sabes nada, escríbenos a elgranbartenderspain@gmail.com.";return}
  try{localStorage.setItem("gb_insc_"+u.id+"_"+EDI,"1")}catch(x){}mine=[{estado:"pendiente"}];body.innerHTML='<div class="ibox"><h3>Inscripción recibida</h3><p>'+(ok.mail?'Te hemos enviado un correo de confirmación. ':'')+'Ahora revisamos las plazas y te respondemos en pocos días. Recuerda que quienes ya han competido con nosotros tienen prioridad: somos una familia.</p></div>';steps.innerHTML=stepsHtml(true,true,true)})
 .catch(function(e){busy=false;bt.disabled=false;if(e&&e.status===409){mine=[{estado:"pendiente"}];render();return}st.className="";st.textContent="No hemos podido enviar la inscripción. Inténtalo de nuevo o escríbenos a elgranbartenderspain@gmail.com."})}
document.addEventListener("click",function(e){var a=e.target.closest("[data-ia]");if(!a)return;e.preventDefault();var g=G(),k=a.getAttribute("data-ia");if(!g)return;if(k==="login")g.openCm("login");else if(k==="reg")g.openCm("reg");else if(k==="ficha")g.openFicha();else if(k==="card")g.openCm()});
function start(){var g=G();if(!g){setTimeout(start,100);return}g.cb=function(){mine=mine;render()};render()}
start();
})();
