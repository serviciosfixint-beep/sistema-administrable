/* ============================================================
   app.js — Núcleo: sesión, layout, menú, enrutador,
            notificaciones y PWA
   ============================================================ */
const App = {
  estado: {
    usuario: null, rol: null, esAdmin: false, esSuper: false, licencia: null, permisos: {}, modulos: [], alcances: {},
    config: {}, catalogos: { sedes: [], areas: [], roles: [], usuarios: [] }, notifNoLeidas: 0
  },
  vistas: {},
  rutaId: 0,
  rutaActual: '',
  _vistaActiva: null,
  _timerNotif: null,
  _promptInstalar: null,

  MENU: [
    { ruta: '#/dashboard', icono: 'fa-gauge-high', texto: 'Dashboard', perm: ['dashboard', 'ver'], inferior: true },
    { ruta: '#/tareas', icono: 'fa-list-check', texto: 'Tareas', perm: ['tareas', 'ver'], inferior: true },
    { ruta: '#/insumos', icono: 'fa-boxes-stacked', texto: 'Insumos', perm: ['insumos', 'ver'], inferior: true },
    { ruta: '#/equipos', icono: 'fa-screwdriver-wrench', texto: 'Equipos', perm: ['equipos', 'ver'], inferior: true },
    { seccion: 'Administración' },
    { ruta: '#/superadmin', icono: 'fa-crown', texto: 'SuperAdmin', super: true },
    { ruta: '#/usuarios', icono: 'fa-users', texto: 'Usuarios', perm: ['usuarios', 'ver'] },
    { id: 'config', icono: 'fa-gear', texto: 'Configuración', perm: ['config', 'ver'], hijos: [
      { ruta: '#/config/empresa', icono: 'fa-building', texto: 'Empresa y marca' },
      { ruta: '#/config/sedes', icono: 'fa-location-dot', texto: 'Sedes' },
      { ruta: '#/config/areas', icono: 'fa-sitemap', texto: 'Áreas' },
      { ruta: '#/config/roles', icono: 'fa-user-shield', texto: 'Roles y permisos' },
      { ruta: '#/config/parametros', icono: 'fa-sliders', texto: 'Parámetros' }
    ] }
  ],

  RUTAS: {
    '#/dashboard': { vista: 'dashboard', titulo: 'Dashboard', perm: ['dashboard', 'ver'] },
    '#/tareas': { vista: 'tareas', titulo: 'Tareas', perm: ['tareas', 'ver'] },
    '#/insumos': { vista: 'insumos', titulo: 'Inventario de insumos', perm: ['insumos', 'ver'] },
    '#/equipos': { vista: 'equipos', titulo: 'Equipos y herramientas', perm: ['equipos', 'ver'] },
    '#/usuarios': { vista: 'usuarios', titulo: 'Usuarios', perm: ['usuarios', 'ver'] },
    '#/config/empresa': { vista: 'cfgEmpresa', titulo: 'Empresa y marca', perm: ['config', 'ver'] },
    '#/config/sedes': { vista: 'cfgSedes', titulo: 'Sedes', perm: ['config', 'ver'] },
    '#/config/areas': { vista: 'cfgAreas', titulo: 'Áreas', perm: ['config', 'ver'] },
    '#/config/roles': { vista: 'cfgRoles', titulo: 'Roles y permisos', perm: ['config', 'ver'] },
    '#/config/parametros': { vista: 'cfgParametros', titulo: 'Parámetros', perm: ['config', 'ver'] },
    '#/superadmin': { vista: 'superadmin', titulo: 'SuperAdmin', super: true },
    '#/perfil': { vista: 'perfil', titulo: 'Mi perfil' }
  },

  /* ---------- API pública para módulos ---------- */
  registrar(nombre, def) { this.vistas[nombre] = def; },
  puede(mod, acc) {
    const e = this.estado;
    return !!(e.esAdmin || ((e.permisos || {})[mod] || []).indexOf(acc || 'ver') >= 0);
  },
  nombreDe(tipo, id) {
    const x = (this.estado.catalogos[tipo] || []).find(i => i.ID === id);
    return x ? (x.Nombre || x.Nombres) : '—';
  },

  /* ---------- Arranque ---------- */
  iniciar() {
    UI.aplicarTema(API.LS.get('sa_tema') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
    document.getElementById('appVersion').textContent = 'v' + APP_CONFIG.VERSION;
    const marca = API.LS.get('sa_marca');
    if (marca) UI.aplicarMarca(marca);
    this.eventos();
    this.registrarSW();
    API.on('auth', () => this.cerrarSesion('expirada'));
    API.on('licencia', e => this.cerrarSesion('licencia', e.message));

    const boot = API.LS.get('sa_boot');
    if (API.getToken() && boot) {
      this.cargarSesion(boot, false);
      this.mostrarApp();
      API.leer('bootstrap').then(b => this.actualizarSesion(b)).catch(err => {
        if (err.code !== 'AUTH') UI.toast('Mostrando datos guardados. ' + err.message, 'warning');
      });
    } else {
      this.mostrarLogin();
    }
    UI.ocultarSplash();
  },

  eventos() {
    document.getElementById('formLogin').addEventListener('submit', e => this.login(e));
    document.getElementById('btnVerClave').addEventListener('click', () => {
      const i = document.getElementById('loginClave');
      const ver = i.type === 'password';
      i.type = ver ? 'text' : 'password';
      document.querySelector('#btnVerClave i').className = ver ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye';
    });
    document.getElementById('btnMenu').addEventListener('click', () => {
      if (matchMedia('(min-width: 992px)').matches) {
        document.body.classList.toggle('sb-mini');
        API.LS.set('sa_mini', document.body.classList.contains('sb-mini'));
      } else document.body.classList.toggle('sb-abierto');
    });
    document.getElementById('sbBackdrop').addEventListener('click', () => this.cerrarSidebar());
    document.getElementById('btnTema').addEventListener('click', () => {
      const t = document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'light' : 'dark';
      UI.aplicarTema(t);
      API.LS.set('sa_tema', t);
      if (this._vistaActiva && this._vistaActiva.alCambiarTema) this._vistaActiva.alCambiarTema();
    });
    document.getElementById('btnSalir').addEventListener('click', () => this.cerrarSesion());
    document.getElementById('btnInstalar').addEventListener('click', () => this.instalarApp());
    document.getElementById('loginInstalar').addEventListener('click', () => this.instalarApp());
    document.getElementById('btnNotif').addEventListener('show.bs.dropdown', () => this.cargarNotificaciones());
    document.getElementById('btnNotifTodas').addEventListener('click', () => this.leerTodas());
    document.getElementById('notifLista').addEventListener('click', e => {
      const it = e.target.closest('[data-notif]');
      if (it) this.abrirNotificacion(it.dataset.notif);
    });
    window.addEventListener('hashchange', () => { if (this.estado.usuario) this.navegar(); });
    window.addEventListener('online', () => this.estadoRed());
    window.addEventListener('offline', () => this.estadoRed());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.consultarNotif(); });
    if (API.LS.get('sa_mini')) document.body.classList.add('sb-mini');

    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      this._promptInstalar = e;
      this.mostrarBotonesInstalar(true);
    });
    window.addEventListener('appinstalled', () => { this.mostrarBotonesInstalar(false); UI.toast('¡App instalada correctamente!'); });
    if (this.esIOS() && !this.esStandalone()) this.mostrarBotonesInstalar(true);
  },

  /* ---------- Sesión ---------- */
  mostrarLogin() {
    clearInterval(this._timerNotif);
    document.getElementById('vistaApp').classList.add('d-none');
    document.getElementById('vistaLogin').classList.remove('d-none');
    document.title = APP_CONFIG.NOMBRE_APP;
    if (API.urlValida()) {
      API.leer('configPublica').then(c => { UI.aplicarMarca(c); API.LS.set('sa_marca', c); }).catch(() => { /* sin conexión */ });
    } else {
      const err = document.getElementById('loginError');
      err.textContent = 'Falta configurar API_URL en js/config.js con la URL de tu implementación de Apps Script.';
      err.classList.remove('d-none');
    }
    setTimeout(() => document.getElementById('loginUsuario').focus(), 300);
  },

  async login(ev) {
    ev.preventDefault();
    const btn = document.getElementById('btnLogin');
    const err = document.getElementById('loginError');
    const usuario = document.getElementById('loginUsuario').value.trim();
    const clave = document.getElementById('loginClave').value;
    err.classList.add('d-none');
    if (!usuario || !clave) { err.textContent = 'Ingresa tu usuario y contraseña.'; err.classList.remove('d-none'); return; }
    UI.cargando(btn, true, 'Ingresando…');
    try {
      const r = await API.call('login', { usuario: usuario, clave: clave, dispositivo: navigator.userAgent.slice(0, 120) }, { timeout: 30000 });
      API.setToken(r.token);
      delete r.token;
      this.cargarSesion(r, true);
      document.getElementById('loginClave').value = '';
      this.mostrarApp();
      if (r.usuario.DebeCambiarClave) setTimeout(() => this.vistas.perfil.forzarCambioClave(), 450);
      this.verificarBackend(r);
      this.avisoLicencia(r);
    } catch (e) {
      err.textContent = e.message;
      err.classList.remove('d-none');
      document.getElementById('loginClave').select();
    } finally {
      UI.cargando(btn, false);
    }
  },

  cargarSesion(b, guardar) {
    const e = this.estado;
    e.usuario = b.usuario;
    e.rol = b.rol;
    e.esAdmin = !!b.esAdmin;
    e.esSuper = !!b.esSuper;
    e.licencia = b.licencia || null;
    e.permisos = b.permisos || {};
    e.modulos = b.modulos || [];
    e.alcances = b.alcances || {};
    e.config = b.config || {};
    e.catalogos = b.catalogos || e.catalogos;
    e.notifNoLeidas = b.notifNoLeidas || 0;
    if (guardar !== false) API.LS.set('sa_boot', b);
    UI.aplicarMarca(e.config);
    API.LS.set('sa_marca', {
      EMPRESA_NOMBRE: e.config.EMPRESA_NOMBRE, LOGO_ID: e.config.LOGO_ID,
      COLOR_PRIMARIO: e.config.COLOR_PRIMARIO, COLOR_SECUNDARIO: e.config.COLOR_SECUNDARIO
    });
  },

  /** Compara versiones "1.2.3": devuelve true si a < b */
  versionMenor(a, b) {
    const x = String(a || '0').split('.').map(Number), y = String(b || '0').split('.').map(Number);
    for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); }
    return false;
  },

  _avisoBackend: false,
  verificarBackend(b) {
    if (this._avisoBackend || !b || !APP_CONFIG.API_MIN || !this.versionMenor(b.version, APP_CONFIG.API_MIN)) return;
    this._avisoBackend = true;
    if (this.estado.esAdmin) {
      UI.toast('El servidor (Apps Script) está en la versión ' + b.version + ' y esta app necesita la ' + APP_CONFIG.API_MIN +
        '. Actualiza los archivos .gs y crea una nueva versión de la implementación.', 'warning', { duracion: 0 });
    }
  },

  actualizarSesion(b) {
    const antes = JSON.stringify([this.estado.permisos, this.estado.esAdmin, this.estado.esSuper]);
    this.cargarSesion(b, true);
    this.pintarUsuario();
    this.pintarBadge();
    if (antes !== JSON.stringify([b.permisos || {}, !!b.esAdmin, !!b.esSuper])) { this.pintarMenu(); this.navegar(); }
    if (b.usuario.DebeCambiarClave) this.vistas.perfil.forzarCambioClave();
    this.verificarBackend(b);
    this.avisoLicencia(b);
  },

  /** Refresca catálogos y permisos en segundo plano (tras cambios administrativos) */
  refrescarSesion: UI.debounce(function () {
    API.leer('bootstrap').then(b => App.actualizarSesion(b)).catch(() => { /* se reintentará */ });
  }, 900),

  /** Guarda en el bootstrap local cambios hechos por el propio usuario */
  guardarBootLocal() {
    const b = API.LS.get('sa_boot');
    if (!b) return;
    b.usuario = this.estado.usuario;
    b.config = this.estado.config;
    b.catalogos = this.estado.catalogos;
    API.LS.set('sa_boot', b);
  },

  /** Aviso de licencia por vencer (una vez por sesión) */
  _avisoLic: false,
  avisoLicencia(b) {
    const l = b && b.licencia;
    if (!l || this._avisoLic) return;
    if (l.vencida && b.esSuper) {
      this._avisoLic = true;
      UI.toast('La licencia del sistema está vencida: los demás usuarios no pueden ingresar. Renuévala en la sección SuperAdmin.', 'danger', { duracion: 0 });
    } else if (l.porVencer) {
      this._avisoLic = true;
      const cuando = l.dias === undefined ? 'pronto' : (l.dias === 0 ? 'hoy' : 'en ' + l.dias + ' día' + (l.dias === 1 ? '' : 's'));
      UI.toast('La licencia de acceso al sistema vence ' + cuando + (l.vence ? ' (' + l.vence.split('-').reverse().join('/') + ')' : '') + '.' +
        (b.esSuper ? ' Puedes renovarla en la sección SuperAdmin.' : ' Comunícate con el administrador.'), 'warning', { duracion: b.esAdmin ? 0 : 8000 });
    }
  },

  /** modo: undefined → pide confirmación · 'directo' → sin confirmar · 'expirada' → sesión vencida · 'licencia' → licencia vencida */
  async cerrarSesion(modo, mensaje) {
    if (!this.estado.usuario) return;
    const expirada = modo === 'expirada' || modo === 'licencia';
    if (!modo) {
      const ok = await UI.confirmar({ titulo: '¿Cerrar sesión?', texto: 'Tendrás que ingresar nuevamente tu usuario y contraseña.', confirmar: 'Sí, salir' });
      if (!ok) return;
    }
    if (!expirada) API.call('logout').catch(() => { /* la sesión vencerá sola */ });
    if (this._vistaActiva && this._vistaActiva.salir) this._vistaActiva.salir();
    this._vistaActiva = null;
    API.setToken(null);
    API.LS.del('sa_boot');
    API.limpiarCache();
    this.estado.usuario = null;
    document.querySelectorAll('.modal.show').forEach(m => { const i = bootstrap.Modal.getInstance(m); if (i) i.hide(); });
    if (modo === 'expirada') UI.toast('Tu sesión expiró. Ingresa nuevamente.', 'warning');
    this._avisoLic = false;
    document.querySelectorAll('#toastZona .toast').forEach(t => t.remove());
    this._avisoBackend = false;
    history.replaceState(null, '', location.pathname + location.search);
    this.mostrarLogin();
    if (modo === 'licencia') {
      const err = document.getElementById('loginError');
      err.innerHTML = '<i class="fa-solid fa-lock me-2"></i>' + UI.esc(mensaje || 'La licencia de acceso al sistema venció.');
      err.classList.remove('d-none');
    }
  },

  /* ---------- Layout ---------- */
  mostrarApp() {
    document.getElementById('vistaLogin').classList.add('d-none');
    document.getElementById('vistaApp').classList.remove('d-none');
    this.pintarMenu();
    this.pintarUsuario();
    this.pintarBadge();
    this.estadoRed();
    this.navegar();
    this.iniciarNotif();
  },

  pintarMenu() {
    const esc = UI.esc;
    let h = '';
    const inferior = [];
    this.MENU.forEach(m => {
      if (m.seccion) { h += '<div class="sb-seccion" data-seccion>' + esc(m.seccion) + '</div>'; return; }
      if (m.perm && !this.puede(m.perm[0], m.perm[1])) return;
      if (m.super && !this.estado.esSuper) return;
      if (m.hijos) {
        h += '<div class="sb-grupo"><button type="button" class="sb-link sb-toggle" data-bs-toggle="collapse" data-bs-target="#sbSub-' + m.id +
          '" aria-expanded="false"><i class="fa-solid ' + m.icono + '"></i><span>' + esc(m.texto) + '</span><i class="fa-solid fa-chevron-down sb-caret"></i></button>' +
          '<div class="collapse" id="sbSub-' + m.id + '">' +
          m.hijos.map(c => '<a class="sb-link sb-sub" href="' + c.ruta + '" data-ruta="' + c.ruta + '" title="' + esc(c.texto) + '"><i class="fa-solid ' + c.icono + '"></i><span>' + esc(c.texto) + '</span></a>').join('') +
          '</div></div>';
      } else {
        h += '<a class="sb-link" href="' + m.ruta + '" data-ruta="' + m.ruta + '" title="' + esc(m.texto) + '"><i class="fa-solid ' + m.icono + '"></i><span>' + esc(m.texto) + '</span></a>';
        if (m.inferior) inferior.push(m);
      }
    });
    const nav = document.getElementById('menuPrincipal');
    nav.innerHTML = h;
    // Oculta encabezados de sección sin elementos debajo
    nav.querySelectorAll('[data-seccion]').forEach(s => {
      const sig = s.nextElementSibling;
      if (!sig || sig.hasAttribute('data-seccion')) s.remove();
    });
    const bn = inferior.slice(0, 4).map(m =>
      '<a class="bn-item" href="' + m.ruta + '" data-ruta="' + m.ruta + '"><i class="fa-solid ' + m.icono + '"></i><span>' + esc(m.texto) + '</span></a>').join('') +
      '<button type="button" class="bn-item" id="btnMas"><i class="fa-solid fa-ellipsis"></i><span>Más</span></button>';
    document.getElementById('bottomNav').innerHTML = bn;
    document.getElementById('btnMas').addEventListener('click', () => document.body.classList.add('sb-abierto'));
  },

  pintarUsuario() {
    const u = this.estado.usuario;
    if (!u) return;
    document.getElementById('topAvatar').innerHTML = UI.avatar(u.Nombres, u.FotoID, 36);
    document.getElementById('topNombre').textContent = u.Nombres;
    const rolTxt = this.estado.esSuper ? 'SuperAdmin' : (this.estado.rol ? this.estado.rol.Nombre : '');
    document.getElementById('topRol').textContent = rolTxt;
    document.getElementById('sbUsuario').innerHTML = UI.avatar(u.Nombres, u.FotoID, 40) +
      '<span class="sb-u-txt"><span class="d-block fw-semibold small text-truncate">' + UI.esc(u.Nombres) + '</span><small>' +
      UI.esc(rolTxt) + '</small></span>';
  },

  marcarActivo(ruta) {
    document.querySelectorAll('[data-ruta]').forEach(a => a.classList.toggle('active', a.dataset.ruta === ruta));
    const sub = document.querySelector('.sb-sub.active');
    if (sub) {
      const col = sub.closest('.collapse');
      if (col && !col.classList.contains('show')) {
        col.classList.add('show');
        const t = document.querySelector('[data-bs-target="#' + col.id + '"]');
        if (t) t.setAttribute('aria-expanded', 'true');
      }
    }
    const mas = document.getElementById('btnMas');
    if (mas) mas.classList.toggle('active', !document.querySelector('.bn-item.active[data-ruta]'));
  },

  cerrarSidebar() { document.body.classList.remove('sb-abierto'); },

  estadoRed() { document.getElementById('offlineBar').classList.toggle('d-none', navigator.onLine); },

  /* ---------- Enrutador ---------- */
  rutaInicial() {
    return Object.keys(this.RUTAS).find(k => { const r = this.RUTAS[k]; return !r.super && (!r.perm || this.puede(r.perm[0], r.perm[1])); }) || '#/perfil';
  },

  navegar() {
    if (!this.estado.usuario) return;
    const partes = (location.hash || this.rutaInicial()).split('?');
    let hash = partes[0];
    const query = {};
    new URLSearchParams(partes[1] || '').forEach((v, k) => { query[k] = v; });
    let r = this.RUTAS[hash];
    if (!r || (r.perm && !this.puede(r.perm[0], r.perm[1])) || (r.super && !this.estado.esSuper)) {
      const ini = this.rutaInicial();
      if (hash !== ini) { location.replace(ini); return; }
      r = this.RUTAS[ini];
      hash = ini;
    }
    if (this._vistaActiva && this._vistaActiva.salir) { try { this._vistaActiva.salir(); } catch (e) { console.warn(e); } }
    const id = ++this.rutaId;
    this.rutaActual = hash;
    const vista = this.vistas[r.vista];
    this._vistaActiva = vista || null;
    document.getElementById('tituloVista').textContent = r.titulo;
    document.title = r.titulo + ' · ' + (this.estado.config.EMPRESA_NOMBRE || APP_CONFIG.NOMBRE_APP);
    this.marcarActivo(hash);
    this.cerrarSidebar();
    const cont = document.getElementById('contenido');
    cont.classList.remove('vista-entrar');
    void cont.offsetWidth;
    cont.classList.add('vista-entrar');
    cont.innerHTML = '';
    window.scrollTo(0, 0);
    if (!vista) { cont.innerHTML = UI.vacio('fa-triangle-exclamation', 'Vista no disponible', ''); return; }
    try {
      vista.render(cont, { vivo: () => id === App.rutaId, params: r.params || {}, query: query });
    } catch (e) {
      console.error(e);
      cont.innerHTML = UI.errorBox(e.message);
    }
  },

  /* ---------- Notificaciones ---------- */
  pintarBadge() {
    const b = document.getElementById('notifBadge');
    const n = this.estado.notifNoLeidas || 0;
    b.textContent = n > 99 ? '99+' : n;
    b.classList.toggle('d-none', !n);
    if ('setAppBadge' in navigator) { try { n ? navigator.setAppBadge(n) : navigator.clearAppBadge(); } catch (e) { /* no soportado */ } }
  },

  iniciarNotif() {
    clearInterval(this._timerNotif);
    this._timerNotif = setInterval(() => this.consultarNotif(), APP_CONFIG.NOTIF_INTERVALO || 60000);
  },

  consultarNotif() {
    if (document.hidden || !API.getToken() || !this.estado.usuario || !navigator.onLine) return;
    API.leer('notifContar').then(r => {
      if (r.noLeidas > this.estado.notifNoLeidas) UI.toast('Tienes ' + r.noLeidas + ' notificación(es) sin leer', 'info');
      this.estado.notifNoLeidas = r.noLeidas;
      this.pintarBadge();
    }).catch(() => { /* silencioso */ });
  },

  _notifs: [],
  iconoNotif(t) {
    return { tarea: 'fa-list-check', insumo: 'fa-boxes-stacked', equipo: 'fa-screwdriver-wrench', sistema: 'fa-bell' }[t] || 'fa-bell';
  },

  cargarNotificaciones() {
    const cont = document.getElementById('notifLista');
    if (!this._notifs.length) cont.innerHTML = '<div class="p-3">' + '<div class="sk sk-linea"></div>'.repeat(4) + '</div>';
    API.swr('notificaciones', {}, d => {
      this._notifs = d.lista || [];
      this.estado.notifNoLeidas = d.noLeidas || 0;
      this.pintarBadge();
      this.pintarNotificaciones();
    }).catch(e => { if (!this._notifs.length) cont.innerHTML = '<div class="p-4 text-center small text-body-secondary">' + UI.esc(e.message) + '</div>'; });
  },

  pintarNotificaciones() {
    const cont = document.getElementById('notifLista');
    if (!this._notifs.length) {
      cont.innerHTML = '<div class="p-4 text-center text-body-secondary"><i class="fa-regular fa-bell-slash fs-3 d-block mb-2 opacity-50"></i>No tienes notificaciones</div>';
      return;
    }
    cont.innerHTML = this._notifs.map(n =>
      '<div class="notif-item' + (n.Leida ? '' : ' no-leida') + '" data-notif="' + UI.esc(n.ID) + '" role="button">' +
      '<div class="notif-ico"><i class="fa-solid ' + this.iconoNotif(n.Tipo) + '"></i></div>' +
      '<div class="flex-grow-1 min-w-0"><div class="notif-tit">' + UI.esc(n.Titulo) + '</div>' +
      '<div class="notif-msg">' + UI.esc(n.Mensaje) + '</div><div class="notif-fecha">' + UI.relativo(n.Creado) + '</div></div></div>').join('');
  },

  abrirNotificacion(id) {
    const n = this._notifs.find(x => x.ID === id);
    if (!n) return;
    if (!n.Leida) {
      n.Leida = true;
      this.estado.notifNoLeidas = Math.max(0, this.estado.notifNoLeidas - 1);
      this.pintarBadge();
      this.pintarNotificaciones();
      API.call('notifLeer', { ID: id }).catch(() => { /* se sincroniza luego */ });
    }
    let destino = { tarea: '#/tareas', insumo: '#/insumos', equipo: '#/equipos', perfil: '#/perfil' }[n.RefTipo];
    if (destino) {
      if (n.RefID) destino += '?id=' + encodeURIComponent(n.RefID);
      const dd = bootstrap.Dropdown.getInstance(document.getElementById('btnNotif'));
      if (dd) dd.hide();
      if (location.hash === destino) this.navegar(); else location.hash = destino;
    }
  },

  leerTodas() {
    if (!this.estado.notifNoLeidas) return;
    this._notifs.forEach(n => { n.Leida = true; });
    this.estado.notifNoLeidas = 0;
    this.pintarBadge();
    this.pintarNotificaciones();
    API.call('notifLeer', { todas: true }).catch(e => UI.toast(e.message, 'danger'));
  },

  /* ---------- PWA ---------- */
  esIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); },
  esStandalone() { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; },

  mostrarBotonesInstalar(ver) {
    ['btnInstalar', 'loginInstalar'].forEach(id => document.getElementById(id).classList.toggle('d-none', !ver));
  },

  async instalarApp() {
    if (this._promptInstalar) {
      this._promptInstalar.prompt();
      const r = await this._promptInstalar.userChoice;
      if (r.outcome === 'accepted') this.mostrarBotonesInstalar(false);
      this._promptInstalar = null;
      return;
    }
    if (this.esIOS()) {
      UI.modal({
        titulo: 'Instalar en iPhone / iPad', icono: 'fa-mobile-screen-button', tam: 'sm', fullMovil: false,
        cuerpo: '<ol class="ps-3 mb-0 lh-lg"><li>Abre esta página en <b>Safari</b>.</li>' +
          '<li>Toca el botón <b>Compartir</b> <i class="fa-solid fa-arrow-up-from-bracket text-primary"></i>.</li>' +
          '<li>Elige <b>“Agregar a pantalla de inicio”</b> <i class="fa-regular fa-square-plus text-primary"></i>.</li>' +
          '<li>Confirma con <b>Agregar</b>.</li></ol>'
      });
      return;
    }
    UI.alerta({ title: 'Instalar app', html: 'Abre el menú del navegador (⋮) y elige <b>“Instalar aplicación”</b> o <b>“Agregar a pantalla principal”</b>.', icon: 'info' });
  },

  registrarSW() {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
    navigator.serviceWorker.register('./sw.js').then(reg => {
      const avisar = sw => UI.toast('Hay una nueva versión del sistema disponible.', 'info', {
        accion: 'Actualizar', duracion: 0, alAccion: () => sw.postMessage('SKIP_WAITING')
      });
      if (reg.waiting && navigator.serviceWorker.controller) avisar(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const nuevo = reg.installing;
        if (!nuevo) return;
        nuevo.addEventListener('statechange', () => {
          if (nuevo.state === 'installed' && navigator.serviceWorker.controller) avisar(nuevo);
        });
      });
      setInterval(() => reg.update().catch(() => { /* sin red */ }), 30 * 60000);
    }).catch(e => console.warn('Service Worker:', e));
    // Solo recargar cuando una versión nueva reemplaza a otra (no en la primera instalación)
    const habiaControlador = !!navigator.serviceWorker.controller;
    let recargando = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (recargando || !habiaControlador) return;
      recargando = true;
      location.reload();
    });
  }
};

/* Vista genérica para módulos de fases siguientes */
App.registrar('proximamente', {
  render(el, ctx) {
    const p = ctx.params;
    el.innerHTML = '<div class="card-sa proximo"><div class="p-ico"><i class="fa-solid ' + p.icono + '"></i></div>' +
      '<span class="badge-estado b-info mb-2 d-inline-block">Fase ' + p.fase + ' · En desarrollo</span>' +
      '<h3 class="fw-bold mt-2">' + UI.esc(p.titulo) + '</h3>' +
      '<p class="text-body-secondary mb-0">Este módulo se habilitará en la siguiente entrega e incluirá:</p>' +
      '<ul>' + p.items.map(i => '<li>' + UI.esc(i) + '</li>').join('') + '</ul></div>';
  }
});

document.addEventListener('DOMContentLoaded', () => App.iniciar());
