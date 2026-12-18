/* ============================================================
   ui.js — Utilidades de interfaz reutilizables
   ============================================================ */
const UI = (() => {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const HEX = /^#[0-9a-f]{6}$/i;
  function hexRgb(hex) {
    if (!HEX.test(hex || '')) return '37,99,235';
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255].join(',');
  }

  function thumb(id, w) { return id ? 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w' + (w || 400) : ''; }

  /* ---------- Marca: colores, logo y nombre ---------- */
  function aplicarMarca(c) {
    c = c || {};
    const root = document.documentElement;
    const p = HEX.test(c.COLOR_PRIMARIO || '') ? c.COLOR_PRIMARIO : '#2563eb';
    const s = HEX.test(c.COLOR_SECUNDARIO || '') ? c.COLOR_SECUNDARIO : '#0f172a';
    root.style.setProperty('--sa-primary', p);
    root.style.setProperty('--sa-primary-rgb', hexRgb(p));
    root.style.setProperty('--sa-secondary', s);
    root.style.setProperty('--sa-secondary-rgb', hexRgb(s));
    root.style.setProperty('--bs-primary', p);
    root.style.setProperty('--bs-primary-rgb', hexRgb(p));
    root.style.setProperty('--bs-link-color', p);
    root.style.setProperty('--bs-link-color-rgb', hexRgb(p));
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', s);
    if (c.EMPRESA_NOMBRE !== undefined) {
      const nombre = c.EMPRESA_NOMBRE || APP_CONFIG.NOMBRE_APP;
      document.querySelectorAll('[data-empresa]').forEach(e => { e.textContent = nombre; });
    }
    if (c.LOGO_ID !== undefined) {
      const src = c.LOGO_ID ? thumb(c.LOGO_ID, 400) : 'icons/icon-192.png';
      document.querySelectorAll('img[data-logo]').forEach(img => {
        if (img.getAttribute('src') === src) return;
        img.onerror = () => { img.onerror = null; img.src = 'icons/icon-192.png'; };
        img.src = src;
      });
    }
  }

  function aplicarTema(t) {
    document.documentElement.setAttribute('data-bs-theme', t === 'dark' ? 'dark' : 'light');
    const b = document.querySelector('#btnTema i');
    if (b) b.className = t === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
  }

  function ocultarSplash() {
    const s = document.getElementById('splash');
    if (!s) return;
    s.classList.add('oculto');
    setTimeout(() => s.remove(), 400);
  }

  /* ---------- Avisos ---------- */
  function toast(msg, tipo, opts) {
    opts = opts || {};
    tipo = tipo || 'success';
    const iconos = { success: 'fa-circle-check', danger: 'fa-circle-xmark', warning: 'fa-triangle-exclamation', info: 'fa-circle-info' };
    const zona = document.getElementById('toastZona');
    const el = document.createElement('div');
    el.className = 'toast sa-toast sa-toast-' + tipo;
    el.setAttribute('role', 'alert');
    el.innerHTML = '<div class="d-flex align-items-center gap-2 p-3"><i class="fa-solid ' + (iconos[tipo] || iconos.info) + ' fs-5"></i>' +
      '<div class="flex-grow-1 small fw-medium">' + esc(msg) + '</div>' +
      (opts.accion ? '<button type="button" class="btn btn-sm btn-primary" data-acc>' + esc(opts.accion) + '</button>' : '') +
      '<button type="button" class="btn-close ms-1" data-bs-dismiss="toast" aria-label="Cerrar"></button></div>';
    zona.appendChild(el);
    const t = new bootstrap.Toast(el, { autohide: opts.duracion !== 0, delay: opts.duracion || 4200 });
    if (opts.accion) el.querySelector('[data-acc]').addEventListener('click', () => { t.hide(); if (opts.alAccion) opts.alAccion(); });
    el.addEventListener('hidden.bs.toast', () => el.remove());
    t.show();
  }

  const swalBase = {
    buttonsStyling: false, reverseButtons: true, showCancelButton: true, cancelButtonText: 'Cancelar',
    customClass: { popup: 'sa-swal', confirmButton: 'btn btn-primary px-4', cancelButton: 'btn btn-light px-4 me-2', denyButton: 'btn btn-outline-secondary px-4 me-2' }
  };

  async function confirmar(o) {
    const r = await Swal.fire(Object.assign({}, swalBase, {
      title: o.titulo, text: o.texto || '', icon: o.icono || (o.peligro ? 'warning' : 'question'),
      confirmButtonText: o.confirmar || 'Confirmar',
      customClass: Object.assign({}, swalBase.customClass, { confirmButton: 'btn ' + (o.peligro ? 'btn-danger' : 'btn-primary') + ' px-4' })
    }));
    return r.isConfirmed;
  }

  async function pedirTexto(o) {
    const r = await Swal.fire(Object.assign({}, swalBase, {
      title: o.titulo, input: 'textarea', inputLabel: o.etiqueta || '', inputPlaceholder: o.placeholder || '',
      confirmButtonText: o.confirmar || 'Aceptar', icon: o.icono,
      inputValidator: v => (!v || !v.trim()) ? (o.requerido || 'Este campo es obligatorio') : null
    }));
    return r.isConfirmed ? r.value.trim() : null;
  }

  function alerta(o) {
    return Swal.fire(Object.assign({}, swalBase, { showCancelButton: false, confirmButtonText: o.boton || 'Entendido' }, o));
  }

  /* ---------- Modal dinámico (Bootstrap) ---------- */
  function modal(o) {
    const el = document.createElement('div');
    el.className = 'modal fade';
    el.tabIndex = -1;
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<div class="modal-dialog modal-dialog-centered modal-dialog-scrollable ' + (o.tam ? 'modal-' + o.tam : '') +
      (o.fullMovil === false ? '' : ' modal-fullscreen-sm-down') + '"><div class="modal-content">' +
      '<div class="modal-header"><h5 class="modal-title">' + (o.icono ? '<i class="fa-solid ' + o.icono + ' me-2 text-primary"></i>' : '') +
      esc(o.titulo) + '</h5>' + (o.estatico ? '' : '<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>') + '</div>' +
      '<div class="modal-body">' + (o.cuerpo || '') + '</div>' +
      (o.pie === false ? '' : '<div class="modal-footer">' + (o.pie || '<button type="button" class="btn btn-light" data-bs-dismiss="modal">Cerrar</button>') + '</div>') +
      '</div></div>';
    document.body.appendChild(el);
    const m = new bootstrap.Modal(el, o.estatico ? { backdrop: 'static', keyboard: false } : {});
    el.addEventListener('hidden.bs.modal', () => { m.dispose(); el.remove(); if (o.alCerrar) o.alCerrar(); });
    if (o.alMostrar) el.addEventListener('shown.bs.modal', () => o.alMostrar(el), { once: true });
    m.show();
    return { el: el, cerrar: () => m.hide(), $: s => el.querySelector(s), $$: s => el.querySelectorAll(s) };
  }

  /* ---------- Formularios ---------- */
  function leerForm(form) {
    const o = {};
    form.querySelectorAll('[name]').forEach(i => {
      if (i.type === 'checkbox') o[i.name] = i.checked;
      else if (i.type === 'radio') { if (i.checked) o[i.name] = i.value; }
      else o[i.name] = (i.value || '').trim();
    });
    return o;
  }

  function cargando(btn, on, texto) {
    if (!btn) return;
    if (on) {
      btn.dataset.html = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>' + esc(texto || 'Procesando…');
    } else {
      btn.disabled = false;
      if (btn.dataset.html) btn.innerHTML = btn.dataset.html;
    }
  }

  function opciones(lista, valor, vacio, campo) {
    campo = campo || 'Nombre';
    return (vacio ? '<option value="">' + esc(vacio) + '</option>' : '') +
      (lista || []).map(x => '<option value="' + esc(x.ID) + '"' + (x.ID === valor ? ' selected' : '') + '>' + esc(x[campo]) + '</option>').join('');
  }

  /* ---------- Estados visuales ---------- */
  function skeleton(n) {
    let h = '<div class="card-sa p-3">';
    for (let i = 0; i < (n || 5); i++) h += '<div class="d-flex gap-3 align-items-center py-2"><div class="sk" style="width:42px;height:42px;border-radius:50%"></div><div class="flex-grow-1"><div class="sk sk-linea" style="width:' + (40 + (i * 13) % 45) + '%"></div><div class="sk sk-linea" style="width:25%"></div></div></div>';
    return h + '</div>';
  }

  function skeletonCards(n) {
    let h = '<div class="grid-cards">';
    for (let i = 0; i < (n || 6); i++) h += '<div class="card-sa p-3"><div class="sk sk-linea" style="width:60%"></div><div class="sk sk-linea" style="width:40%"></div><div class="sk sk-linea mt-4" style="width:30%"></div></div>';
    return h + '</div>';
  }

  function vacio(icono, titulo, texto, extra) {
    return '<div class="vacio"><div class="vacio-ico"><i class="fa-solid ' + icono + '"></i></div><h5>' + esc(titulo) + '</h5>' +
      (texto ? '<p class="mb-3">' + esc(texto) + '</p>' : '') + (extra || '') + '</div>';
  }

  function errorBox(msg) {
    return '<div class="card-sa">' + vacio('fa-plug-circle-xmark', 'No se pudo cargar la información', msg,
      '<button type="button" class="btn btn-primary" onclick="App.navegar()"><i class="fa-solid fa-rotate-right me-2"></i>Reintentar</button>') + '</div>';
  }

  /* ---------- Fechas ---------- */
  function fecha(iso, conHora) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d)) return '—';
    const o = { day: '2-digit', month: 'short', year: 'numeric' };
    if (conHora) { o.hour = '2-digit'; o.minute = '2-digit'; }
    return d.toLocaleString('es-PE', o);
  }

  function relativo(iso) {
    if (!iso) return '—';
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (isNaN(s)) return '—';
    if (s < 60) return 'hace un momento';
    if (s < 3600) return 'hace ' + Math.floor(s / 60) + ' min';
    if (s < 86400) return 'hace ' + Math.floor(s / 3600) + ' h';
    if (s < 604800) return 'hace ' + Math.floor(s / 86400) + ' d';
    return fecha(iso);
  }

  /* ---------- Avatar ---------- */
  function iniciales(n) {
    const p = String(n || '?').trim().split(/\s+/);
    return ((p[0] || '?')[0] + (p.length > 1 ? p[1][0] : '')).toUpperCase();
  }

  function colorDe(txt) {
    const paleta = ['#2563eb', '#7c3aed', '#db2777', '#ea580c', '#059669', '#0891b2', '#4f46e5', '#ca8a04'];
    let h = 0;
    String(txt || '').split('').forEach(c => { h = (h * 31 + c.charCodeAt(0)) >>> 0; });
    return paleta[h % paleta.length];
  }

  function avatar(nombre, fotoId, tam) {
    tam = tam || 38;
    const st = 'width:' + tam + 'px;height:' + tam + 'px;font-size:' + Math.round(tam * 0.38) + 'px;background:' + colorDe(nombre);
    if (fotoId) return '<span class="avatar" style="' + st + '"><img src="' + thumb(fotoId, tam * 3) + '" alt="" loading="lazy" onerror="this.remove()"></span>';
    return '<span class="avatar" style="' + st + '">' + esc(iniciales(nombre)) + '</span>';
  }

  /* ---------- Imágenes: compresión en el navegador ---------- */
  function comprimirImagen(file, o) {
    o = o || {};
    const max = o.max || 1600, calidad = o.calidad || 0.72, tipo = o.tipo || 'image/jpeg';
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type)) { reject(new Error('El archivo seleccionado no es una imagen')); return; }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        let w = img.naturalWidth, h = img.naturalHeight;
        const k = Math.min(1, max / Math.max(w, h));
        w = Math.round(w * k); h = Math.round(h * k);
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        const cx = cv.getContext('2d');
        if (tipo === 'image/jpeg') { cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); }
        cx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        resolve(cv.toDataURL(tipo, calidad));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No se pudo leer la imagen (formato no compatible)')); };
      img.src = url;
    });
  }

  /* ---------- Chips (listas editables) ---------- */
  function chips(cont, valores, placeholder) {
    let lista = (valores || []).slice();
    cont.classList.add('chips');
    function agregar(v, enfocar) {
      String(v).split(',').map(x => x.trim()).filter(Boolean).forEach(x => {
        if (!lista.some(y => y.toLowerCase() === x.toLowerCase())) lista.push(x);
      });
      pintar();
      if (enfocar) cont.querySelector('input').focus();
    }
    function pintar() {
      cont.innerHTML = lista.map((v, i) => '<span class="chip">' + esc(v) + '<button type="button" data-i="' + i + '" aria-label="Quitar ' + esc(v) + '">&times;</button></span>').join('') +
        '<input type="text" class="chip-input" placeholder="' + esc(placeholder || 'Escribe y presiona Enter') + '">';
      const inp = cont.querySelector('input');
      inp.addEventListener('keydown', e => {
        if ((e.key === 'Enter' || e.key === ',') && inp.value.trim()) { e.preventDefault(); agregar(inp.value, true); }
        else if (e.key === 'Enter') e.preventDefault();
        else if (e.key === 'Backspace' && !inp.value && lista.length) { lista.pop(); pintar(); cont.querySelector('input').focus(); }
      });
      inp.addEventListener('blur', () => { if (inp.value.trim()) agregar(inp.value, false); });
    }
    cont.addEventListener('click', e => {
      const b = e.target.closest('button[data-i]');
      if (b) { lista.splice(Number(b.dataset.i), 1); pintar(); }
      else if (e.target === cont) cont.querySelector('input').focus();
    });
    pintar();
    return { get: () => lista.slice() };
  }

  /* ---------- Varios ---------- */
  function debounce(fn, ms) {
    let t;
    return function () { const a = arguments, self = this; clearTimeout(t); t = setTimeout(() => fn.apply(self, a), ms); };
  }

  async function copiar(txt) {
    try { await navigator.clipboard.writeText(txt); toast('Copiado al portapapeles', 'info'); }
    catch (e) { toast('No se pudo copiar', 'warning'); }
  }

  function fuerzaClave(c) {
    let p = 0;
    if (c.length >= 8) p++;
    if (c.length >= 12) p++;
    if (/[a-z]/.test(c) && /[A-Z]/.test(c)) p++;
    if (/\d/.test(c)) p++;
    if (/[^\w]/.test(c)) p++;
    const niveles = [['0%', '#ef4444', ''], ['25%', '#ef4444', 'Débil'], ['50%', '#f59e0b', 'Regular'], ['75%', '#84cc16', 'Buena'], ['90%', '#10b981', 'Fuerte'], ['100%', '#059669', 'Muy fuerte']];
    return niveles[c ? Math.max(1, p) : 0];
  }

  return {
    esc, thumb, hexRgb, aplicarMarca, aplicarTema, ocultarSplash, toast, confirmar, pedirTexto, alerta, modal,
    leerForm, cargando, opciones, skeleton, skeletonCards, vacio, errorBox, fecha, relativo, iniciales, avatar,
    comprimirImagen, chips, debounce, copiar, fuerzaClave
  };
})();
