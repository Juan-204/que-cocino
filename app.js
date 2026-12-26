/* Qué cocino hoy: recetas según lo que hay en la cocina.
   Todo se guarda en el celular (localStorage + IndexedDB para fotos). */
{
const KEY = 'quecocino.v1';
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const MOM = [['desayuno','Desayuno'],['almuerzo','Almuerzo'],['cena','Cena'],['picar','Algo para picar']];
const TIPOS = {sopa:'Sopas',arroz:'Arroces',pollo:'Pollo',res:'Res',cerdo:'Cerdo',pescado:'Pescado y mar',huevo:'Huevos',
  granos:'Granos',pasta:'Pastas',arepa:'Arepas y masas',acomp:'Acompañantes',dulce:'Dulces'};
const DIF = {1:'Fácil',2:'Media',3:'Difícil'};
const GRUPOS = ['Carnes y huevos','Pescados y mar','Lácteos','Verduras','Hierbas','Papas y plátanos','Frutas','Granos y harinas','Salsas y enlatados','Despensa'];

const DEF = {
  tengo:['huevo','arroz','papa','tomate','cebolla','cebolla_larga','ajo','pollo','platano_maduro','harina_maiz','pasta','lenteja','zanahoria','limon','frijol','leche','queso','cilantro','aguacate','panela'],
  uten:['licuadora'],
  basicos:['sal','aceite','pimienta','azucar','comino','color'],
  no:['perejil'],
  lac:'aviso',
  por:2,
  favs:[], nogusta:[], hechas:{},
  ejemplo:true,
  f:{mom:'auto',tipo:'',dif:0,co:'',todas:false}
};

let S, D, ING = {}, REC = {}, tab = 'cocinar', masFiltros = false, cocinaSeg = 'ing', cocinaQ = '', noQ = '', abierta = null, porReceta = null;
const fotos = {};

function load() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  S = Object.assign(structuredClone(DEF), s || {});
  S.f = Object.assign(structuredClone(DEF.f), (s && s.f) || {});
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

/* ---------- Fotos en IndexedDB ---------- */
let idb = null;
function openDB() {
  return new Promise(res => {
    try {
      const r = indexedDB.open('quecocino', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('fotos');
      r.onsuccess = () => { idb = r.result; res(); };
      r.onerror = () => res();
    } catch (e) { res(); }
  });
}
function fotosLoad() {
  return new Promise(res => {
    if (!idb) return res();
    try {
      const st = idb.transaction('fotos').objectStore('fotos');
      const rq = st.openCursor();
      rq.onsuccess = () => { const c = rq.result; if (c) { fotos[c.key] = c.value; c.continue(); } else res(); };
      rq.onerror = () => res();
    } catch (e) { res(); }
  });
}
function fotoPut(id, val) {
  if (!idb) return;
  try { const st = idb.transaction('fotos', 'readwrite').objectStore('fotos'); val ? st.put(val, id) : st.delete(id); } catch (e) {}
}
function resize(file) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const m = 900, k = Math.min(1, m / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = rej;
    img.src = url;
  });
}

/* ---------- Ilustraciones ---------- */
const PAL = {
  sopa:['#f6d98b','#e9b949','#6aa84f','#e07a2f'], arroz:['#f3c9a0','#fbf6ea','#e07a2f','#6aa84f'],
  pollo:['#f4c28e','#d98a3d','#6aa84f','#f2e14c'], res:['#e8b39a','#7a3b22','#d9412b','#6aa84f'],
  cerdo:['#f1bfa3','#c0683a','#f2e14c','#6aa84f'], pescado:['#bfe0e8','#e6b673','#f2e14c','#6aa84f'],
  huevo:['#ffe08a','#fff8e7','#f7b500','#d9412b'], granos:['#e9c3a8','#8b2c1f','#e8a93b','#6aa84f'],
  pasta:['#ffd9a0','#f4c95d','#c8321e','#6aa84f'], arepa:['#f7d79a','#f1d38a','#c98d3a','#fff8e7'],
  acomp:['#ffe3a3','#e8a93b','#d9412b','#6aa84f'], dulce:['#f4dcc4','#f1dcb3','#9c5a2e','#fff8e7']
};
function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function forma(r) { return r.f || ({sopa:'tazon',huevo:'sarten',arepa:'arepa',granos:'tazon'}[r.t]) || 'plato'; }
function art(r) {
  if (fotos[r.id]) return `<img src="${esc(fotos[r.id])}" alt="Foto de ${esc(r.n)}">`;
  const [bg, a, b, c] = PAL[r.t] || PAL.acomp, h = hash(r.id), f = forma(r);
  const dx = (h % 40) - 20, sh = '#0000001f';
  let body = '';
  if (f === 'tazon') {
    body = `<ellipse cx="${170+dx}" cy="168" rx="98" ry="18" fill="${sh}"/>
    <path d="M${62+dx} 96 Q${62+dx} 166 ${160+dx} 166 Q${258+dx} 166 ${258+dx} 96Z" fill="#fff"/>
    <path d="M${210+dx} 104 Q${250+dx} 104 ${250+dx} 98 Q${246+dx} 150 ${180+dx} 162 Q${232+dx} 140 ${210+dx} 104Z" fill="#0000000f"/>
    <ellipse cx="${160+dx}" cy="96" rx="98" ry="24" fill="#f3ece2"/>
    <ellipse cx="${160+dx}" cy="98" rx="86" ry="18" fill="${a}"/>
    <circle cx="${130+dx}" cy="96" r="9" fill="${c}"/><circle cx="${176+dx}" cy="101" r="7" fill="${b}"/><circle cx="${196+dx}" cy="92" r="6" fill="${c}"/><circle cx="${150+dx}" cy="104" r="5" fill="${b}"/>
    <path d="M${130+dx} 62c-8-10 8-16 0-28M${160+dx} 58c-8-10 8-16 0-28M${190+dx} 62c-8-10 8-16 0-28" stroke="#ffffffaa" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  } else if (f === 'sarten') {
    body = `<ellipse cx="${172+dx}" cy="160" rx="96" ry="22" fill="${sh}"/>
    <rect x="${236+dx}" y="104" width="80" height="16" rx="8" fill="#3a2a22" transform="rotate(-12 ${236+dx} 112)"/>
    <ellipse cx="${160+dx}" cy="112" rx="96" ry="52" fill="#2f2723"/>
    <ellipse cx="${160+dx}" cy="108" rx="82" ry="42" fill="#45392f"/>
    <path d="M${110+dx} 92 q24-22 50-6 q28 16 6 38 q-30 22-56-2 q-16-16 0-30Z" fill="${b}"/>
    <path d="M${170+dx} 90 q22-14 40 2 q14 18-6 30 q-24 12-38-6 q-8-14 4-26Z" fill="${b}"/>
    <circle cx="${136+dx}" cy="106" r="13" fill="${c}"/><circle cx="${190+dx}" cy="104" r="11" fill="${c}"/>
    <circle cx="${132+dx}" cy="102" r="4" fill="#fff8"/><circle cx="${186+dx}" cy="100" r="3" fill="#fff8"/>
    <circle cx="${160+dx}" cy="128" r="5" fill="${d(r)}"/><circle cx="${212+dx}" cy="122" r="4" fill="${d(r)}"/>`;
  } else if (f === 'vaso') {
    body = `<ellipse cx="${170+dx}" cy="174" rx="60" ry="12" fill="${sh}"/>
    <path d="M${118+dx} 46 L${132+dx} 170 Q${160+dx} 178 ${188+dx} 170 L${202+dx} 46Z" fill="#ffffff66"/>
    <path d="M${122+dx} 76 L${133+dx} 168 Q${160+dx} 175 ${187+dx} 168 L${198+dx} 76Z" fill="${a}"/>
    <ellipse cx="${160+dx}" cy="76" rx="38" ry="7" fill="${b}"/>
    <path d="M${128+dx} 86 L${136+dx} 160" stroke="#fff9" stroke-width="5" stroke-linecap="round"/>
    <rect x="${174+dx}" y="20" width="8" height="70" rx="4" fill="${c}" transform="rotate(14 ${178+dx} 55)"/>`;
  } else {
    const extra = f === 'arepa'
      ? `<ellipse cx="${138+dx}" cy="104" rx="46" ry="24" fill="${a}"/><ellipse cx="${138+dx}" cy="100" rx="46" ry="22" fill="${b}"/>
         <circle cx="${122+dx}" cy="96" r="4" fill="${c}"/><circle cx="${150+dx}" cy="104" r="5" fill="${c}"/><circle cx="${140+dx}" cy="92" r="3" fill="${c}"/>
         <ellipse cx="${196+dx}" cy="112" rx="40" ry="20" fill="${a}"/><ellipse cx="${196+dx}" cy="108" rx="40" ry="18" fill="${b}"/>
         <circle cx="${186+dx}" cy="104" r="4" fill="${c}"/><circle cx="${208+dx}" cy="112" r="3" fill="${c}"/>`
      : `<path d="M${102+dx} 108 q10-34 54-30 q40 6 34 34 q-6 24-48 22 q-44-2-40-26Z" fill="${a}"/>
         <path d="M${110+dx} 100 q20-16 46-12" stroke="#fff6" stroke-width="6" fill="none" stroke-linecap="round"/>
         <ellipse cx="${206+dx}" cy="96" rx="30" ry="18" fill="${b}"/><circle cx="${196+dx}" cy="92" r="5" fill="#fff5"/>
         <circle cx="${200+dx}" cy="128" r="12" fill="${c}"/><circle cx="${222+dx}" cy="124" r="9" fill="${c}"/><circle cx="${212+dx}" cy="134" r="7" fill="${d(r)}"/>`;
    body = `<ellipse cx="${172+dx}" cy="164" rx="112" ry="22" fill="${sh}"/>
    <ellipse cx="${160+dx}" cy="112" rx="114" ry="50" fill="#fff"/>
    <ellipse cx="${160+dx}" cy="110" rx="94" ry="38" fill="#f3ece2"/>${extra}`;
  }
  return `<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(r.n)}">
  <rect width="320" height="180" fill="${bg}"/><rect y="138" width="320" height="42" fill="#00000010"/>${body}</svg>`;
}
function d(r) { return (PAL[r.t] || PAL.acomp)[3]; }

/* ---------- Lógica de recetas ---------- */
const hoy0 = () => { const t = new Date(); t.setHours(0,0,0,0); return t.getTime(); };
const diaKey = () => { const t = new Date(); return `${t.getFullYear()}-${t.getMonth()+1}-${t.getDate()}`; };
const tiene = id => S.tengo.includes(id) || S.basicos.includes(id);
function dias(id) {
  const h = S.hechas[id]; if (!h || !h.length) return null;
  const t = new Date(Math.max(...h)); t.setHours(0,0,0,0);
  return Math.round((hoy0() - t.getTime()) / 864e5);
}
function analiza(r) {
  const req = r.i.filter(x => !x[3]);
  return {
    r,
    faltan: req.filter(x => !tiene(x[0])).map(x => x[0]),
    bloq: req.some(x => S.no.includes(x[0])),
    lac: req.some(x => ING[x[0]]?.lac),
    utenOk: (r.u || []).every(u => S.uten.includes(u)),
    dias: dias(r.id),
    fav: S.favs.includes(r.id),
    orden: hash(r.id + diaKey())
  };
}
function momActual() {
  if (S.f.mom !== 'auto') return S.f.mom;
  const h = new Date().getHours();
  return h < 10 ? 'desayuno' : h < 16 ? 'almuerzo' : 'cena';
}
function lista() {
  const mom = momActual(), out = [], ocultas = {masFaltan:0, uten:0};
  for (const r of D.recetas) {
    const a = analiza(r);
    if (a.bloq || S.nogusta.includes(r.id)) continue;
    if (S.lac === 'ocultar' && a.lac) continue;
    if (mom && !r.m.includes(mom)) continue;
    if (S.f.tipo && r.t !== S.f.tipo) continue;
    if (S.f.dif && r.d !== S.f.dif) continue;
    if (S.f.co === 'co' && !r.co) continue;
    if (S.f.co === 'otras' && r.co) continue;
    if (!a.utenOk) { ocultas.uten++; continue; }
    if (a.faltan.length > 2 && !S.f.todas) { ocultas.masFaltan++; continue; }
    out.push(a);
  }
  out.sort((x, y) => Math.min(x.faltan.length, 3) - Math.min(y.faltan.length, 3)
    || ((x.dias !== null && x.dias < 7) - (y.dias !== null && y.dias < 7))
    || (y.fav - x.fav) || (x.orden - y.orden));
  return {out, ocultas, mom};
}

/* ---------- Cantidades ---------- */
const FR = {0.25:'¼',0.5:'½',0.75:'¾'};
const PL = {tallo:'tallos',diente:'dientes',taza:'tazas',lata:'latas',hoja:'hojas',tajada:'tajadas',astilla:'astillas'};
function num(v, paso) {
  v = Math.max(paso, Math.round(v / paso) * paso);
  const e = Math.floor(v), f = +(v - e).toFixed(2);
  return (e ? e : '') + (f ? (e ? ' ' : '') + (FR[f] || f) : '') || '0';
}
function cant(x, k) {
  const [, c, u] = x;
  if (c == null) return u;
  let v = c * k;
  if (u === 'g') return (v >= 100 ? Math.round(v / 10) * 10 : Math.max(5, Math.round(v / 5) * 5)) + ' g';
  if (u === 'und') return num(v, 0.5);
  const paso = ['taza','cda','cdta','lata'].includes(u) ? 0.25 : 0.5;
  const n = num(v, paso), r = Math.max(paso, Math.round(v / paso) * paso);
  return n + ' ' + (r > 1 && PL[u] ? PL[u] : u);
}

/* ---------- Íconos ---------- */
const IC = {
  si:'<svg class="mk" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="var(--grn)"/><path d="m7 12.5 3.2 3L17 9" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  no:'<svg class="mk" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="var(--red2)" stroke-width="2.4"/></svg>',
  base:'<svg class="mk" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="var(--mute)" opacity=".35"/><path d="m7 12.5 3.2 3L17 9" stroke="var(--ink)" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>',
  corazon:'<svg viewBox="0 0 24 24"><path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11Z"/></svg>',
  ok:'<svg class="mk" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};

/* ---------- Vistas ---------- */
function chipsHTML(act, opts, cur) {
  return opts.map(([v, l]) => `<button class="chip" type="button" data-act="${act}" data-v="${esc(v)}" aria-pressed="${String(cur) === String(v)}">${esc(l)}</button>`).join('');
}
function cardHTML(a) {
  const r = a.r;
  const falta = a.faltan.length
    ? `<p class="falta">Te falta: <b>${a.faltan.map(i => esc(ING[i].n.toLowerCase())).join(', ')}</b></p>`
    : `<p class="ok">Tienes todo</p>`;
  const tags = [
    r.co ? '<span class="tag">Colombiana</span>' : '',
    a.lac ? '<span class="tag lac">Lleva lactosa</span>' : '',
    a.dias !== null ? `<span class="tag rec">${a.dias === 0 ? 'La hiciste hoy' : a.dias === 1 ? 'La hiciste ayer' : `La hiciste hace ${a.dias} días`}</span>` : ''
  ].join('');
  return `<div class="card" role="button" tabindex="0" data-act="open" data-id="${esc(r.id)}">
    <div class="art">${art(r)}${a.fav ? `<span class="fav" aria-label="Favorita">${IC.corazon}</span>` : ''}</div>
    <div class="cb"><h3>${esc(r.n)}</h3>
    <p class="meta">${r.min} min · ${DIF[r.d]} · ${esc(TIPOS[r.t])}</p>${falta}
    ${tags ? `<div class="tags">${tags}</div>` : ''}</div></div>`;
}
function vCocinar() {
  const {out, ocultas, mom} = lista();
  const g = [[], [], [], []];
  out.forEach(a => g[Math.min(a.faltan.length, 3)].push(a));
  const tit = ['Puedes hacerla ya', 'Te falta 1 ingrediente', 'Te faltan 2 ingredientes', 'Te faltan 3 o más'];
  const momOpts = [['auto', 'Ahora'], ...MOM, ['', 'Cualquier momento']];
  const nMas = (S.f.dif ? 1 : 0) + (S.f.co ? 1 : 0);
  const momLabel = S.f.mom === 'auto' ? ` (${MOM.find(m => m[0] === mom)[1].toLowerCase()})` : '';
  const nota = S.ejemplo ? `<div class="note"><p>La lista de <b>Mi cocina</b> es un ejemplo. Cámbiala por lo que de verdad tienen.</p>
    <a class="btn sm pri" href="#cocina">Ir a Mi cocina</a><button class="btn sm" type="button" data-act="ejemplo-ok">Entendido</button></div>` : '';
  let html = `<div class="wrap">${nota}<div class="filters">
    <div class="flabel">Momento${esc(momLabel)}</div><div class="row">${chipsHTML('mom', momOpts, S.f.mom)}</div>
    <div class="flabel">Tipo de plato</div><div class="row">${chipsHTML('tipo', [['', 'Todos'], ...Object.entries(TIPOS)], S.f.tipo)}</div>
    <div class="fline"><span class="step"><button type="button" data-act="por" data-v="-1" aria-label="Menos porciones">−</button><span id="porl">${S.por} ${S.por === 1 ? 'porción' : 'porciones'}</span><button type="button" data-act="por" data-v="1" aria-label="Más porciones">+</button></span>
      <button class="chip" type="button" data-act="mas" aria-expanded="${masFiltros}">${masFiltros ? 'Menos filtros' : 'Más filtros'}${nMas ? ` (${nMas})` : ''}</button></div>
    ${masFiltros ? `<div class="flabel">Dificultad</div><div class="row">${chipsHTML('dif', [[0, 'Cualquiera'], [1, 'Fácil'], [2, 'Media'], [3, 'Difícil']], S.f.dif)}</div>
    <div class="flabel">Origen</div><div class="row">${chipsHTML('co', [['', 'Todas'], ['co', 'Colombianas'], ['otras', 'Otras']], S.f.co)}</div>` : ''}
  </div>`;
  if (!out.length) {
    html += `<div class="empty"><h2>No encontré recetas con estos filtros</h2><p>Prueba con otro momento o tipo de plato, o agrega ingredientes en Mi cocina.</p>
      <button class="btn pri" type="button" data-act="limpiar">Quitar filtros</button></div>`;
  }
  g.forEach((arr, i) => {
    if (!arr.length) return;
    html += `<h2 class="sec">${tit[i]} <small>${arr.length}</small></h2><div class="grid">${arr.map(cardHTML).join('')}</div>`;
  });
  const extra = [];
  if (ocultas.masFaltan) extra.push(`${ocultas.masFaltan} recetas más necesitan 3 o más ingredientes que no tienes. <button class="btn sm" type="button" data-act="todas">Verlas también</button>`);
  if (S.f.todas) extra.push(`<button class="btn sm" type="button" data-act="todas">Ocultar las que necesitan 3 o más</button>`);
  if (ocultas.uten) extra.push(`${ocultas.uten} ${ocultas.uten === 1 ? 'receta necesita' : 'recetas necesitan'} un utensilio que no marcaste (horno o licuadora).`);
  if (extra.length) html += `<div class="box">${extra.map(e => `<p>${e}</p>`).join('')}</div>`;
  return html + '</div>';
}
function vCocina() {
  const q = norm(cocinaQ.trim());
  let html = `<div class="wrap">
  <div class="seg" role="group" aria-label="Qué ver"><button type="button" data-act="seg" data-v="ing" aria-pressed="${cocinaSeg === 'ing'}">Ingredientes</button><button type="button" data-act="seg" data-v="uten" aria-pressed="${cocinaSeg === 'uten'}">Utensilios</button></div>`;
  if (cocinaSeg === 'uten') {
    html += `<p class="meta" style="margin:8px 0 12px">Estufa, ollas y sartén se dan por hechos. Marca lo demás que tengas.</p><div class="chips">` +
      D.utensilios.map(u => `<button class="ing" type="button" data-act="uten" data-id="${u.id}" aria-pressed="${S.uten.includes(u.id)}">${S.uten.includes(u.id) ? IC.ok : ''}${esc(u.n)}</button>`).join('') + '</div></div>';
    return html;
  }
  const n = S.tengo.length;
  html += `<input class="search" id="qing" type="search" placeholder="Buscar ingrediente: papa, pollo, cilantro…" value="${esc(cocinaQ)}" autocomplete="off" aria-label="Buscar ingrediente">
  <div class="count"><span>Tienes ${n} ${n === 1 ? 'ingrediente' : 'ingredientes'} marcados, más los básicos.</span>${n ? '<button class="btn sm" type="button" data-act="vaciar">Vaciar lista</button>' : ''}</div>`;
  let hay = 0;
  for (const g of GRUPOS) {
    const items = D.ingredientes.filter(i => i.g === g && !S.no.includes(i.id) && (!q || norm(i.n).includes(q) || i.s.some(s => norm(s).includes(q))));
    if (!items.length) continue;
    hay++;
    const t = items.filter(i => S.tengo.includes(i.id)).length;
    html += `<div class="grp"><h2>${esc(g)} <small>${t ? `${t} marcados` : ''}</small></h2><div class="chips">` + items.map(i => {
      if (S.basicos.includes(i.id)) return `<span class="ing" title="Básico: siempre se da por hecho">${IC.base}${esc(i.n)} <em>básico</em></span>`;
      const on = S.tengo.includes(i.id);
      return `<button class="ing" type="button" data-act="ing" data-id="${i.id}" aria-pressed="${on}">${on ? IC.ok : ''}${esc(i.n)}${i.lac ? ' <em>lactosa</em>' : ''}</button>`;
    }).join('') + '</div></div>';
  }
  if (!hay) html += `<div class="empty"><h2>No encontré “${esc(cocinaQ)}”</h2><p>Prueba con otro nombre. Por ahora la lista solo trae los ingredientes que usan las recetas.</p></div>`;
  return html + '</div>';
}
function filaReceta(r, sub, extra = '') {
  return `<li><div class="t"><button class="lnk" type="button" data-act="open" data-id="${esc(r.id)}">${esc(r.n)}</button><span>${sub}</span></div>${extra}</li>`;
}
function vGuardadas() {
  const favs = S.favs.map(id => REC[id]).filter(Boolean);
  const hist = Object.entries(S.hechas).flatMap(([id, ts]) => ts.map(t => [id, t])).sort((a, b) => b[1] - a[1]).slice(0, 30);
  const nog = S.nogusta.map(id => REC[id]).filter(Boolean);
  const fecha = t => new Date(t).toLocaleDateString('es-CO', {weekday:'long', day:'numeric', month:'long'});
  return `<div class="wrap">
  <div class="box"><h2>Favoritas</h2>${favs.length ? `<ul class="list">${favs.map(r => filaReceta(r, `${r.min} min · ${DIF[r.d]}`)).join('')}</ul>` : '<p>Toca “Favorita” en una receta para guardarla aquí.</p>'}</div>
  <div class="box"><h2>Lo que hemos cocinado</h2>${hist.length ? `<ul class="list">${hist.map(([id, t]) => REC[id] ? filaReceta(REC[id], esc(fecha(t)), `<button class="btn sm" type="button" data-act="borrar-hecha" data-id="${esc(id)}" data-t="${t}" aria-label="Quitar del historial">Quitar</button>`) : '').join('')}</ul>` : '<p>Cuando cocines algo, toca “La cociné hoy”. Las recetas que hiciste en la última semana bajan en la lista para que no se repitan.</p>'}</div>
  <div class="box"><h2>No nos gustaron</h2>${nog.length ? `<ul class="list">${nog.map(r => filaReceta(r, 'Oculta de las sugerencias', `<button class="btn sm" type="button" data-act="nogusta" data-id="${esc(r.id)}">Volver a mostrar</button>`)).join('')}</ul>` : '<p>Las recetas que marques con “No nos gustó” dejan de aparecer, y quedan aquí por si cambian de opinión.</p>'}</div>
  </div>`;
}
function vAjustes() {
  const q = norm(noQ.trim());
  const cand = q ? D.ingredientes.filter(i => !S.no.includes(i.id) && (norm(i.n).includes(q) || i.s.some(s => norm(s).includes(q)))).slice(0, 8) : [];
  return `<div class="wrap">
  <div class="box"><h2>Lo que no comemos</h2><p>Por alergia o porque no les gusta. Las recetas que lo lleven no aparecen.</p>
    <div class="chips">${S.no.map(id => `<button class="ing no" type="button" data-act="no-quitar" data-id="${id}" aria-pressed="true">${esc(ING[id]?.n || id)} <em>quitar</em></button>`).join('')}</div>
    <input class="search" style="margin-top:12px" id="qno" type="search" placeholder="Agregar: cilantro, apio, cerdo…" value="${esc(noQ)}" autocomplete="off" aria-label="Agregar ingrediente que no comen">
    <div class="chips" style="margin-top:8px">${cand.map(i => `<button class="ing" type="button" data-act="no-add" data-id="${i.id}">+ ${esc(i.n)}</button>`).join('')}</div>
    <p style="margin-top:12px">El perejil es pariente del cilantro, el apio, la zanahoria y el comino. Si alguno le ha dado reacción, agréguenlo aquí.</p></div>
  <div class="box"><h2>Lactosa</h2><p>Las recetas con leche, queso, crema o mantequilla.</p>
    <label class="radio"><input type="radio" name="lac" id="lac-aviso" value="aviso" ${S.lac === 'aviso' ? 'checked' : ''}> Mostrarlas con aviso para usar productos deslactosados</label>
    <label class="radio"><input type="radio" name="lac" id="lac-ocultar" value="ocultar" ${S.lac === 'ocultar' ? 'checked' : ''}> Ocultarlas</label></div>
  <div class="box"><h2>Básicos de despensa</h2><p>Se dan por hechos: no hace falta marcarlos en Mi cocina. Toca para quitar o poner.</p>
    <div class="chips">${D.ingredientes.filter(i => i.g === 'Despensa' || ['ajo','cebolla','cebolla_larga','limon','arroz'].includes(i.id)).map(i => `<button class="ing" type="button" data-act="basico" data-id="${i.id}" aria-pressed="${S.basicos.includes(i.id)}">${S.basicos.includes(i.id) ? IC.ok : ''}${esc(i.n)}</button>`).join('')}</div></div>
  <div class="box"><h2>Respaldo</h2><p>Todo se guarda solo en este celular. Si borran los datos del navegador, se pierde. Copien el respaldo y guárdenlo en un chat o en una nota.</p>
    <div class="acts"><button class="btn" type="button" data-act="copiar">Copiar respaldo</button><button class="btn" type="button" data-act="descargar">Descargar archivo</button></div>
    <textarea id="resp" placeholder="Para restaurar, pega aquí el respaldo copiado" aria-label="Pegar respaldo"></textarea>
    <div class="acts"><button class="btn pri" type="button" data-act="restaurar">Restaurar</button></div></div>
  <div class="box"><h2>Sobre las recetas</h2><p>Son ${D.recetas.length} recetas escritas como punto de partida. La primera vez que hagan cada una, revisen cantidades y tiempos y avísenme qué cambiar. Las fotos que tomen se guardan en el celular.</p></div>
  </div>`;
}

function render() {
  const sc = $('#main').scrollTop, foco = document.activeElement?.id, sel = document.activeElement?.selectionStart;
  $('#main').innerHTML = ({cocinar:vCocinar, cocina:vCocina, guardadas:vGuardadas, ajustes:vAjustes}[tab])();
  document.querySelectorAll('nav.tabs a').forEach(a => a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const ya = D.recetas.map(analiza).filter(a => !a.faltan.length && a.utenOk && !a.bloq && !S.nogusta.includes(a.r.id) && !(S.lac === 'ocultar' && a.lac)).length;
  $('#sub').textContent = `${ya} ${ya === 1 ? 'receta lista' : 'recetas listas'} con lo que tienen`;
  $('#main').scrollTop = sc;
  if (foco) { const e = document.getElementById(foco); if (e) { e.focus(); try { e.setSelectionRange(sel, sel); } catch (x) {} } }
  if (abierta) renderSheet();
}

/* ---------- Hoja de receta ---------- */
function renderSheet() {
  const r = REC[abierta]; if (!r) return;
  const a = analiza(r), k = (porReceta || S.por) / r.p, por = porReceta || S.por;
  const fila = x => {
    const [id, , , op, nota] = x, ing = ING[id], b = S.basicos.includes(id), t = tiene(id), blk = S.no.includes(id);
    let mk = blk ? IC.no : b ? IC.base : t ? IC.si : IC.no;
    let sub = [nota, op ? 'opcional' : '', b ? 'básico' : '', !t && !b && !op ? 'no la tienes' : ''].filter(Boolean).join(' · ');
    let lac = ing.lac && !blk ? `<small class="lacn">Lleva lactosa: ${op ? 'omítelo o usa' : 'usa'} versión deslactosada.</small>` : '';
    if (blk) sub = 'No usar: está en lo que no comen';
    return `<li class="${blk ? 'blk' : ''}">${mk}<div><span class="${!t && !op && !blk ? 'miss' : ''}">${esc(ing.n)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}${lac}</div><span class="q">${esc(cant(x, k))}</span></li>`;
  };
  const fav = S.favs.includes(r.id), nog = S.nogusta.includes(r.id);
  const faltaTxt = a.faltan.length ? `<div class="note" style="margin-top:14px"><p>Para hacerla les falta: <b>${a.faltan.map(i => esc(ING[i].n.toLowerCase())).join(', ')}</b>.</p><button class="btn sm" type="button" data-act="copiar-falta">Copiar lista</button></div>` : '';
  const uten = (r.u || []).length ? ` · Necesita ${r.u.map(u => esc(D.utensilios.find(x => x.id === u).n.toLowerCase())).join(' y ')}` : '';
  $('#sh').innerHTML = `<div class="art">${art(r)}<button class="shx" type="button" data-act="cerrar" aria-label="Cerrar">×</button>
    ${idb ? `<label class="photo">${fotos[r.id] ? 'Cambiar foto' : 'Agregar mi foto'}<input type="file" accept="image/*" id="foto"></label>` : ''}</div>
  <div class="shb"><h2>${esc(r.n)}</h2>
    <p class="meta" style="margin-top:6px">${r.min} min · ${DIF[r.d]} · ${esc(TIPOS[r.t])}${r.co ? ' · Colombiana' : ''}${uten}</p>
    ${a.dias !== null ? `<p class="meta">Última vez: ${a.dias === 0 ? 'hoy' : a.dias === 1 ? 'ayer' : `hace ${a.dias} días`}</p>` : ''}
    <div class="acts">
      <button class="btn ok2" type="button" data-act="hecha">La cociné hoy</button>
      <button class="btn" type="button" data-act="fav" aria-pressed="${fav}">${fav ? 'Quitar de favoritas' : 'Favorita'}</button>
      <button class="btn" type="button" data-act="nogusta" data-id="${esc(r.id)}">${nog ? 'Volver a mostrar' : 'No nos gustó'}</button>
      ${fotos[r.id] ? '<button class="btn" type="button" data-act="quitar-foto">Quitar foto</button>' : ''}
    </div>${faltaTxt}
    <h3>Ingredientes</h3>
    <div class="fline" style="margin:0 0 8px"><span class="step"><button type="button" data-act="por-r" data-v="-1" aria-label="Menos porciones">−</button><span>${por} ${por === 1 ? 'porción' : 'porciones'}</span><button type="button" data-act="por-r" data-v="1" aria-label="Más porciones">+</button></span></div>
    <ul class="ingl">${r.i.map(fila).join('')}</ul>
    <h3>Preparación</h3>
    <ol class="steps">${r.s.map(p => `<li>${esc(p)}</li>`).join('')}</ol>
    ${k !== 1 ? `<p class="meta" style="margin-top:12px">La receta original es para ${r.p} porciones. Las cantidades de arriba ya están ajustadas, pero el agua de los pasos no: ajústala a ojo.</p>` : ''}
  </div>`;
}
function abrir(id) {
  if (!REC[id]) return;
  abierta = id; porReceta = null; renderSheet();
  $('#sheet').classList.add('open'); $('#sh').scrollTop = 0;
  setTimeout(() => $('.shx')?.focus(), 30);
}
function cerrar() { abierta = null; $('#sheet').classList.remove('open'); }

/* ---------- Utilidades UI ---------- */
let tt;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2400); }
function pregunta(m, ok = 'Sí') {
  return new Promise(res => {
    $('#mtext').textContent = m; $('#mok').textContent = ok; $('#modal').classList.add('open'); $('#mok').focus();
    const fin = v => { $('#modal').classList.remove('open'); $('#mok').onclick = $('#mno').onclick = null; res(v); };
    $('#mok').onclick = () => fin(true); $('#mno').onclick = () => fin(false);
  });
}
async function copiar(txt, msg) {
  try { await navigator.clipboard.writeText(txt); toast(msg); }
  catch (e) { const ta = $('#resp'); if (ta) { ta.value = txt; ta.select(); } toast('No se pudo copiar. Selecciona el texto y cópialo a mano.'); }
}
const toggle = (arr, v) => arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v];
function editado() { if (S.ejemplo) S.ejemplo = false; }

/* ---------- Eventos ---------- */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const act = el.dataset.act, id = el.dataset.id, v = el.dataset.v;
  switch (act) {
    case 'open': return abrir(id);
    case 'cerrar': return cerrar();
    case 'mom': S.f.mom = v; break;
    case 'tipo': S.f.tipo = v; break;
    case 'dif': S.f.dif = +v; break;
    case 'co': S.f.co = v; break;
    case 'mas': masFiltros = !masFiltros; break;
    case 'todas': S.f.todas = !S.f.todas; break;
    case 'limpiar': S.f = Object.assign(structuredClone(DEF.f), {mom:''}); break;
    case 'por': S.por = Math.min(12, Math.max(1, S.por + +v)); break;
    case 'ejemplo-ok': S.ejemplo = false; break;
    case 'seg': cocinaSeg = v; break;
    case 'ing': S.tengo = toggle(S.tengo, id); editado(); break;
    case 'uten': S.uten = toggle(S.uten, id); editado(); break;
    case 'vaciar':
      if (!await pregunta('¿Vaciar toda la lista de ingredientes?', 'Vaciar')) return;
      S.tengo = []; editado(); toast('Lista vacía. Ahora marca lo que tienen.'); break;
    case 'basico': S.basicos = toggle(S.basicos, id); break;
    case 'no-add': S.no = [...S.no, id]; S.tengo = S.tengo.filter(x => x !== id); noQ = ''; toast(`${ING[id].n}: no aparecerá en las recetas`); break;
    case 'no-quitar':
      if (!await pregunta(`¿Quitar ${ING[id]?.n.toLowerCase()} de lo que no comen?`, 'Quitar')) return;
      S.no = S.no.filter(x => x !== id); break;
    case 'fav': S.favs = toggle(S.favs, abierta); toast(S.favs.includes(abierta) ? 'Guardada en favoritas' : 'Quitada de favoritas'); break;
    case 'nogusta': {
      const was = S.nogusta.includes(id); S.nogusta = toggle(S.nogusta, id);
      toast(was ? 'Volverá a aparecer' : 'No la volveremos a sugerir'); if (!was && abierta) cerrar(); break;
    }
    case 'hecha': {
      (S.hechas[abierta] ||= []).push(Date.now());
      toast('Anotada. No se la sugeriré en unos días.'); break;
    }
    case 'borrar-hecha': {
      const t = +el.dataset.t; S.hechas[id] = (S.hechas[id] || []).filter(x => x !== t);
      if (!S.hechas[id].length) delete S.hechas[id]; break;
    }
    case 'por-r': porReceta = Math.min(12, Math.max(1, (porReceta || S.por) + +v)); renderSheet(); return;
    case 'copiar-falta': {
      const r = REC[abierta], a = analiza(r);
      return copiar(`Para ${r.n} falta:\n` + a.faltan.map(i => '- ' + ING[i].n).join('\n'), 'Lista copiada');
    }
    case 'quitar-foto':
      if (!await pregunta('¿Quitar la foto de esta receta?', 'Quitar')) return;
      delete fotos[abierta]; fotoPut(abierta, null); break;
    case 'copiar': return copiar(JSON.stringify({app:'quecocino', v:1, datos:S}), 'Respaldo copiado. Guárdalo en un chat o nota.');
    case 'descargar': {
      try {
        const b = new Blob([JSON.stringify({app:'quecocino', v:1, datos:S}, null, 1)], {type:'application/json'});
        const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `respaldo-que-cocino-${diaKey()}.json`;
        document.body.append(a); a.click(); a.remove();
      } catch (x) { toast('No se pudo descargar aquí. Usa Copiar respaldo.'); }
      return;
    }
    case 'restaurar': {
      try {
        const j = JSON.parse($('#resp').value);
        if (j.app !== 'quecocino' || !j.datos) throw 0;
        if (!await pregunta('¿Reemplazar todo lo guardado con este respaldo?', 'Restaurar')) return;
        S = Object.assign(structuredClone(DEF), j.datos); S.f = Object.assign(structuredClone(DEF.f), j.datos.f || {});
        toast('Respaldo restaurado');
      } catch (x) { return toast('Ese texto no es un respaldo válido'); }
      break;
    }
    default: return;
  }
  save(); render();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if ($('#modal').classList.contains('open')) $('#mno').click(); else if (abierta) cerrar(); }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.card')) { e.preventDefault(); abrir(e.target.dataset.id); }
});
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') cerrar(); });
document.addEventListener('input', e => {
  if (e.target.id === 'qing') { cocinaQ = e.target.value; render(); }
  if (e.target.id === 'qno') { noQ = e.target.value; render(); }
});
document.addEventListener('change', async e => {
  if (e.target.name === 'lac') { S.lac = e.target.value; save(); render(); }
  if (e.target.id === 'foto' && e.target.files[0]) {
    try { const url = await resize(e.target.files[0]); fotos[abierta] = url; fotoPut(abierta, url); toast('Foto guardada'); render(); }
    catch (x) { toast('No se pudo leer esa imagen'); }
  }
});
$('#sorpresa').addEventListener('click', () => {
  const {out} = lista();
  let pool = out.filter(a => !a.faltan.length && !(a.dias !== null && a.dias < 7));
  if (!pool.length) pool = out.filter(a => a.faltan.length <= 1);
  if (!pool.length) pool = out;
  if (!pool.length) return toast('Agrega ingredientes en Mi cocina primero');
  abrir(pool[Math.floor(Math.random() * pool.length)].r.id);
});
function ruta() {
  const h = location.hash.slice(1);
  tab = ['cocinar', 'cocina', 'guardadas', 'ajustes'].includes(h) ? h : 'cocinar';
  cerrar(); render(); $('#main').scrollTop = 0;
}
addEventListener('hashchange', ruta);

/* ---------- Arranque ---------- */
async function start() {
  load();
  try {
    const r = await fetch('recetas.json');
    D = await r.json();
  } catch (e) {
    $('#main').innerHTML = '<div class="empty"><h2>No se pudieron cargar las recetas</h2><p>Revisa la conexión y vuelve a abrir la app.</p></div>';
    return;
  }
  D.ingredientes.forEach(i => ING[i.id] = i);
  D.recetas.forEach(r => REC[r.id] = r);
  await openDB(); await fotosLoad();
  ruta();
  window.claude?.hot?.snapshot?.(() => ({tab, abierta}));
  addEventListener('claude:export', ev => ev.detail?.setRows?.('#main', lista().out.map(a => ({Receta:a.r.n, Minutos:a.r.min, Dificultad:DIF[a.r.d], Falta:a.faltan.map(i => ING[i].n).join(', ')}))));
}
start();

if ('serviceWorker' in navigator && location.protocol === 'https:' && !location.hostname.endsWith('claude.ai') && !location.hostname.includes('claudeusercontent')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
}
