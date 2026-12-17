(function(){
var $=function(s,r){return(r||document).querySelector(s)},$$=function(s,r){return[].slice.call((r||document).querySelectorAll(s))};
/* 2 · enlace de email en el menú */
var nav=$("#nav");if(nav&&!$(".navmail",nav)){var m=document.createElement("a");m.className="navmail";m.href="mailto:elgranbartenderspain@gmail.com";m.textContent="o escríbenos por email";nav.appendChild(m)}
/* 3 · botón flotante de contacto */
var fc=$("#fc"),ct=$("#contacto"),inC=false;
if(ct&&"IntersectionObserver"in window){new IntersectionObserver(function(e){inC=e[0].isIntersecting;up()},{threshold:.1}).observe(ct)}
var mb=$("#mbar");function up(){var v=scrollY>700&&!inC;fc.classList.toggle("on",v);if(mb)mb.classList.toggle("on",v)}addEventListener("scroll",up,{passive:true});up();
/* 7 · promesa junto al envío */
var sb=$('#f button[type="submit"]');if(sb&&!$(".fnote")){var p=document.createElement("p");p.className="fnote";p.textContent="Leemos y respondemos personalmente cada mensaje.";sb.parentNode.insertBefore(p,sb)}
/* 6 · carrusel de ediciones con contador */
$$(".eds").forEach(function(g){var cards=$$(".ed",g);if(cards.length<2)return;g.classList.add("car");
 var cc=document.createElement("div");cc.className="cc";cc.innerHTML='<button type="button" aria-label="Anterior">←</button><b></b><button type="button" aria-label="Siguiente">→</button>';g.parentNode.insertBefore(cc,g);
 var bs=$$("button",cc),lab=$("b",cc);
 function step(){var a=cards[0].getBoundingClientRect(),b=cards[1].getBoundingClientRect();return Math.max(1,b.left-a.left)}
 function upd(){var s=step(),i=Math.min(cards.length,Math.round(g.scrollLeft/s)+1),vis=Math.max(1,Math.floor(g.clientWidth/s+.15)),end=g.scrollLeft+g.clientWidth>=g.scrollWidth-2;
  cc.hidden=g.scrollWidth<=g.clientWidth+2;lab.textContent=String(end?cards.length:i).padStart(2,"0")+" / "+String(cards.length).padStart(2,"0");bs[0].disabled=g.scrollLeft<=2;bs[1].disabled=end}
 bs[0].onclick=function(){g.scrollBy({left:-step(),behavior:"smooth"})};bs[1].onclick=function(){g.scrollBy({left:step(),behavior:"smooth"})};
 g.addEventListener("scroll",upd,{passive:true});addEventListener("resize",upd);upd();setTimeout(upd,400)});
/* 5 · salón de la fama */
try{var norm=function(s){return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()};
 var out=[];[[A,"Asturias"],[I,"Ibiza"],[M,"Mini"]].forEach(function(sr){sr[0].forEach(function(e){[["cl","Clásico"],["fl","Flair"]].forEach(function(k){var nm=e[k[0]];if(!nm)return;var last=norm(nm).split(" ").pop(),fo=null;
  (e.fotos||[]).forEach(function(f){var c=norm(f[1]||"");if(!fo&&/campe/.test(c)&&c.indexOf(last)>-1)fo=f});
  if(fo)out.push({nm:nm,cat:k[1],ed:(sr[1]==="Mini"?e.n:"Edición "+e.n),c:e.c,f:fo,y:(String(e.f||"").match(/(\d{4})/)||[])[1]||""})})})});
 var fi=$("#ediciones .wrap");var h=fi&&$("h3.reg",fi);
 if(out.length&&h){var hd=document.createElement("h3");hd.className="reg rv in";hd.textContent="Salón de la fama";var st=document.createElement("div");st.className="fame";
  st.innerHTML=out.map(function(o){return '<div class="fm"><img loading="lazy" src="'+esc(o.f[0])+'" alt="'+esc(o.nm+", campeón de "+o.cat)+'"'+(o.f[2]?' style="object-position:'+esc(o.f[2])+'"':' style="object-position:50% 25%"')+'><div><small>'+esc(o.cat)+' · '+esc(o.y)+'</small><b>'+esc(o.nm)+'</b><span>'+esc(o.ed)+' · '+esc(o.c)+'</span></div></div>'}).join("");
  var BIO={"roman zapata":{pais:"Argentina",cod:"ar",comp:212,pod:149,g:63,s:58,b:28,t:["WFA World Champion","2 times IBA World Champion","Las Vegas World Champion"],rep:["FINEST CALL","4FLAIR"]}};
  var bd=document.getElementById("bio"),bc=document.getElementById("bc");
  if(bd&&bc){document.getElementById("bx").onclick=function(){bd.close()};bd.addEventListener("click",function(ev){if(ev.target===bd)bd.close()});
   [].forEach.call(st.children,function(card,i){var o=out[i],b=o&&BIO[norm(o.nm)];if(!b)return;card.classList.add("has");card.tabIndex=0;card.setAttribute("role","button");
    var go=function(){bc.innerHTML='<div class="bio"><div class="bp"><img src="'+esc(o.f[0])+'" alt="'+esc(o.nm)+'" style="object-position:'+esc(o.f[2]||"50% 25%")+'"></div><div class="bt"><span class="bk">'+esc(o.cat)+' · '+esc(o.ed)+' · '+esc(o.c)+'</span><h3 id="bnm">'+esc(o.nm)+(b.cod?' <span class="bf" title="'+esc(b.pais)+'"><img src="https://flagcdn.com/w80/'+esc(b.cod)+'.png" alt="'+esc(b.pais)+'" width="36" height="26" onerror="this.replaceWith(document.createTextNode(String.fromCodePoint.apply(null,\''+esc(b.cod)+'\'.toUpperCase().split(\'\').map(function(x){return 127397+x.charCodeAt(0)}))))"></span>':'')+'</h3>'
     +'<div class="bs"><div><b>'+b.comp+'</b><span>Competiciones</span></div><div><b>'+b.pod+'</b><span>Podios</span></div></div>'
     +'<div class="bm"><div><b>'+b.g+'</b><span>1º puesto</span></div><div><b>'+b.s+'</b><span>2º puesto</span></div><div><b>'+b.b+'</b><span>3º puesto</span></div></div>'
     +'<h4>Títulos</h4><ul>'+b.t.map(function(x){return "<li>"+esc(x)+"</li>"}).join("")+'</ul>'
     +'<h4>Representa a</h4><div class="br">'+b.rep.map(function(x){return "<span>"+esc(x)+"</span>"}).join("")+'</div></div></div>';bd.showModal()};
    card.addEventListener("click",go);card.addEventListener("keydown",function(ev){if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();go()}})})}
  h.parentNode.insertBefore(hd,h);h.parentNode.insertBefore(st,h)}}catch(x){}
/* 5b · jurado */
try{var LG=(document.documentElement.lang||"es").slice(0,2)==="en"?"en":"es";var JUR=[{n:"Antonio Doblas",role:{es:"Jurado Clásico · Técnica",en:"Classic Jury · Technique"},ach:{es:["Presidente de la AABC","Campeón de España de Cata 2022","Embajador de marca de Puerto de Indias"],en:["President of the AABC","Spanish Tasting Champion 2022","Brand Ambassador for Puerto de Indias"]},f:["jurado/antonio-doblas.jpg","Antonio Doblas, jurado clásico","35% 28%"]},{n:"Lolo Remeseiro",role:{es:"Jurado Clásico · Degustación",en:"Classic Jury · Tasting"},ach:{es:["Embajador de marca de Coca-Cola y Royal Bliss (zona norte de España)","Expresidente de BAPA"],en:["Brand Ambassador for Coca-Cola and Royal Bliss (northern Spain)","Former President of BAPA"]},f:["jurado/lolo_remeseiro.jpeg","Lolo Remeseiro, jurado","50% 22%"]},{n:"Kike Bayano",role:{es:"Jurado Clásico · Técnica",en:"Classic Jury · Technique"},ach:{es:["Head bartender en On The Rocks Events","Embajador de marca de Coca-Cola, Royal Bliss y Zitromac","Portavoz de ABIB, referente de la coctelería balear"],en:["Head Bartender at On The Rocks Events","Brand Ambassador for Coca-Cola, Royal Bliss and Zitromac","ABIB spokesperson and a leading figure in Balearic cocktail culture"]},f:["jurado/kike_bayano.jpeg","Kike Bayano, jurado","50% 25%"]},{n:"Carlos Varela",role:{es:"Jurado Clásico · Degustación",en:"Classic Jury · Tasting"},ach:{es:["Embajador de marca de OTC Group"],en:["Brand Ambassador for OTC Group"]},f:["jurado/carlos-varela.jpg","Carlos Varela, jurado","60% 20%"]},{n:"Diana Diez",role:{es:"Jurado Clásico · Técnica",en:"Classic Jury · Technique"},ach:{es:[],en:[]},f:["jurado/diana-diez.jpg","Diana Diez, jurado","50% 30%"]}];
 var fa=$("#ediciones .fame");var fw=$("#ediciones .wrap");
 if(JUR.length&&fw){var jh=document.createElement("h3");jh.className="reg rv in jh";jh.textContent="Jurado";var js=document.createElement("div");js.className="fame";
  js.innerHTML=JUR.map(function(j){var A=j.ach[LG]||[],f=A.length>0;return '<div class="fm jr'+(f?' has fl" tabindex="0" role="button" aria-expanded="false':'')+'"><img loading="lazy" src="'+esc(j.f[0])+'" alt="'+esc(j.f[1])+'" style="object-position:'+esc(j.f[2]||"50% 25%")+'"><div><small>'+esc(j.role[LG])+'</small><b>'+esc(j.n)+'</b>'+(f?'<span>'+(LG==="en"?"Tap to see achievements":"Pulsa para ver sus logros")+'</span>':'')+'</div>'+(f?'<div class="bk" aria-hidden="true"><small>'+esc(j.role[LG])+'</small><b>'+esc(j.n)+'</b><ul>'+A.map(function(a){return '<li>'+esc(a)+'</li>'}).join("")+'</ul></div>':'')+'</div>'}).join("");
  [].forEach.call(js.querySelectorAll(".fm.fl"),function(c){var bk=c.querySelector(".bk");function t(){var on=c.classList.toggle("on");c.setAttribute("aria-expanded",on);bk.setAttribute("aria-hidden",!on)}c.addEventListener("click",t);c.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();t()}})});
  if(fa){fa.parentNode.insertBefore(jh,fa.nextSibling);jh.parentNode.insertBefore(js,jh.nextSibling)}else{var h3=$("h3.reg",fw);if(h3){h3.parentNode.insertBefore(jh,h3);h3.parentNode.insertBefore(js,h3)}}}}catch(x){}
})()
