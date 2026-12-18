/* ============================================================
   Módulo: Tareas (Fase 2)
   Asignación · Ejecución con evidencias · Revisión y aprobación
   ============================================================ */
(() => {
  const esc = UI.esc;
  const ESTADOS = {
    'Pendiente':   { cls: 'b-alerta',  ico: 'fa-hourglass-start' },
    'En proceso':  { cls: 'b-info',    ico: 'fa-person-digging' },
    'Por revisar': { cls: 'b-violeta', ico: 'fa-magnifying-glass' },
    'Reabierta':   { cls: 'b-peligro', ico: 'fa-rotate-left' },
    'Aprobada':    { cls: 'b-activo',  ico: 'fa-circle-check' }
  };
  const ABIERTAS = ['Pendiente', 'En proceso', 'Reabierta'];
  const PRIORIDADES = ['Baja', 'Media', 'Alta', 'Urgente'];

  let lista = [];
  let nombres = {};
  let filtros = { vista: '', estado: '', q: '' };
  let vivo = () => false;

  const yo = () => App.estado.usuario.ID;
  const maxFotos = () => Number(App.estado.config.MAX_FOTOS_TAREA) || 10;
  const nombre = id => (nombres[id] && nombres[id].Nombres) || App.nombreDe('usuarios', id);
  const foto = id => (nombres[id] && nombres[id].FotoID) || ((App.estado.catalogos.usuarios.find(u => u.ID === id) || {}).FotoID) || '';
  const vencida = t => ABIERTAS.indexOf(t.Estado) >= 0 && t.FechaLimite && new Date(t.FechaLimite).getTime() < Date.now();

  /* ---------- Utilidades de presentación ---------- */
  function badgeEstado(t) {
    const e = ESTADOS[t.Estado] || { cls: 'b-inactivo', ico: 'fa-circle' };
    return '<span class="badge-estado ' + e.cls + '"><i class="fa-solid ' + e.ico + ' me-1"></i>' + esc(t.Estado) + '</span>';
  }

  function venceInfo(t) {
    if (ABIERTAS.indexOf(t.Estado) < 0) {
      return t.FechaRealizada ? '<span class="vence ok"><i class="fa-solid fa-check me-1"></i>Realizada ' + UI.fecha(t.FechaRealizada) + '</span>' : '';
    }
    if (!t.FechaLimite) return '';
    const ms = new Date(t.FechaLimite).getTime() - Date.now();
    const h = Math.abs(ms) / 3600000;
    const txt = h < 24 ? Math.max(1, Math.round(h)) + ' h' : Math.round(h / 24) + ' d';
    if (ms < 0) return '<span class="vence mal"><i class="fa-solid fa-triangle-exclamation me-1"></i>Vencida hace ' + txt + '</span>';
    if (h < 24) return '<span class="vence pronto"><i class="fa-regular fa-clock me-1"></i>Vence en ' + txt + '</span>';
    return '<span class="vence"><i class="fa-regular fa-calendar me-1"></i>' + UI.fecha(t.FechaLimite, true) + '</span>';
  }

  function aLocalInput(d) {
    const x = new Date(d);
    x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
    return x.toISOString().slice(0, 16);
  }

  function guardarCache() { API.setCache('tareasListar', {}, { lista: lista.filter(t => !t._sync), nombres: nombres }); }

  function reemplazar(t, idPrevio) {
    const i = lista.findIndex(x => x.ID === (idPrevio || t.ID));
    if (i >= 0) lista[i] = t; else lista.unshift(t);
    guardarCache();
    if (vivo()) pintar();
  }

  function quitar(id) { lista = lista.filter(x => x.ID !== id); guardarCache(); if (vivo()) pintar(); }

  /* ---------- Filtros y lista ---------- */
  function vistas() {
    const v = [{ id: 'mias', txt: 'Mis tareas', ico: 'fa-user-check' }];
    if (App.puede('tareas', 'crear')) v.push({ id: 'asignadas', txt: 'Asignadas por mí', ico: 'fa-paper-plane' });
    if (App.estado.esAdmin || App.estado.rol.Alcance !== 'PROPIO') v.push({ id: 'todas', txt: 'Todas', ico: 'fa-layer-group' });
    return v;
  }

  function enVista(t) {
    if (filtros.vista === 'mias') return t.AsignadoA === yo();
    if (filtros.vista === 'asignadas') return t.CreadoPor === yo() && t.AsignadoA !== yo();
    return true;
  }

  function filtrar() {
    const q = filtros.q.toLowerCase();
    return lista.filter(t => enVista(t) &&
      (!filtros.estado || (filtros.estado === 'Vencidas' ? vencida(t) : t.Estado === filtros.estado)) &&
      (!q || [t.Titulo, t.Descripcion, nombre(t.AsignadoA)].join(' ').toLowerCase().indexOf(q) >= 0));
  }

  function pintarChips() {
    const base = lista.filter(enVista);
    const n = e => e === '' ? base.length : (e === 'Vencidas' ? base.filter(vencida).length : base.filter(t => t.Estado === e).length);
    const chips = [['', 'Todas'], ['Pendiente', 'Pendientes'], ['En proceso', 'En proceso'], ['Por revisar', 'Por revisar'], ['Reabierta', 'Reabiertas'], ['Aprobada', 'Aprobadas'], ['Vencidas', 'Vencidas']];
    document.getElementById('tarChips').innerHTML = chips.map(c =>
      '<button type="button" class="filtro-chip' + (filtros.estado === c[0] ? ' active' : '') + (c[0] === 'Vencidas' && n(c[0]) ? ' peligro' : '') +
      '" data-estado="' + c[0] + '">' + c[1] + ' <span>' + n(c[0]) + '</span></button>').join('');
  }

  function tarjeta(t) {
    const fotos = (t.Fotos || []).length;
    return '<div class="card-sa tarea-card prio-' + esc(t.Prioridad || 'Media') + (t._sync ? ' fila-sync' : '') + (vencida(t) ? ' es-vencida' : '') + '" data-id="' + esc(t.ID) + '" role="button" tabindex="0">' +
      '<div class="d-flex justify-content-between align-items-center gap-2 mb-2">' + badgeEstado(t) +
      '<span class="prio-txt">' + esc(t.Prioridad || 'Media') + '</span></div>' +
      '<h6 class="tarea-tit">' + esc(t.Titulo) + (t._sync ? ' <i class="fa-solid fa-rotate fa-spin small text-primary"></i>' : '') + '</h6>' +
      (t.Descripcion ? '<p class="tarea-desc">' + esc(t.Descripcion) + '</p>' : '') +
      '<div class="tarea-pie"><div class="d-flex align-items-center gap-2 min-w-0">' + UI.avatar(nombre(t.AsignadoA), foto(t.AsignadoA), 28) +
      '<span class="small text-truncate">' + esc(t.AsignadoA === yo() ? 'Yo' : nombre(t.AsignadoA)) + '</span></div>' +
      '<div class="d-flex align-items-center gap-2 flex-shrink-0">' + (fotos ? '<span class="small text-body-secondary"><i class="fa-regular fa-image me-1"></i>' + fotos + '</span>' : '') +
      venceInfo(t) + '</div></div></div>';
  }

  function pintar() {
    const cont = document.getElementById('tarLista');
    if (!cont) return;
    pintarChips();
    const datos = filtrar();
    if (!datos.length) {
      const sinNada = !lista.filter(enVista).length;
      cont.innerHTML = '<div class="card-sa">' + UI.vacio(sinNada ? 'fa-list-check' : 'fa-filter-circle-xmark',
        sinNada ? (filtros.vista === 'mias' ? 'No tienes tareas asignadas' : 'Aún no hay tareas') : 'Sin resultados',
        sinNada ? (App.puede('tareas', 'crear') ? 'Crea una tarea y asígnala a tu equipo.' : 'Cuando te asignen una tarea aparecerá aquí.') : 'Prueba con otro filtro o búsqueda.',
        sinNada && App.puede('tareas', 'crear') ? '<button type="button" class="btn btn-primary" data-nueva><i class="fa-solid fa-plus me-2"></i>Nueva tarea</button>' : '') + '</div>';
      return;
    }
    cont.innerHTML = '<div class="grid-tareas">' + datos.map(tarjeta).join('') + '</div>';
  }

  /* ---------- Selector de personas ---------- */
  function selectorPersonas(cont, multiple, seleccion) {
    const al = App.estado.rol.Alcance, u = App.estado.usuario;
    const todos = (App.estado.catalogos.usuarios || []).filter(x => App.estado.esAdmin || al === 'TODO' || x.ID === u.ID ||
      (al === 'SEDE' && x.SedeID === u.SedeID) || (al === 'AREA' && x.AreaID === u.AreaID));
    if (!todos.some(x => x.ID === u.ID)) todos.unshift({ ID: u.ID, Nombres: u.Nombres, AreaID: u.AreaID, SedeID: u.SedeID, FotoID: u.FotoID });
    const sel = new Set(seleccion || []);
    cont.innerHTML = '<div class="d-flex gap-2 mb-2"><input type="search" class="form-control form-control-sm" placeholder="Buscar persona…" data-buscar>' +
      '<select class="form-select form-select-sm" style="max-width:170px" data-area>' + UI.opciones(App.estado.catalogos.areas, '', 'Todas las áreas') + '</select></div>' +
      '<div class="personas" data-lista></div>' +
      '<div class="d-flex justify-content-between align-items-center mt-2 small"><span class="text-body-secondary" data-cuenta></span>' +
      (multiple ? '<button type="button" class="btn btn-sm btn-link p-0 text-decoration-none" data-todos>Seleccionar los visibles</button>' : '') + '</div>';
    const $ = s => cont.querySelector(s);
    function visibles() {
      const q = $('[data-buscar]').value.trim().toLowerCase(), a = $('[data-area]').value;
      return todos.filter(x => (!q || x.Nombres.toLowerCase().indexOf(q) >= 0) && (!a || x.AreaID === a));
    }
    function render() {
      const v = visibles();
      $('[data-lista]').innerHTML = v.length ? v.map(x => '<label class="persona' + (sel.has(x.ID) ? ' sel' : '') + '"><input type="' + (multiple ? 'checkbox' : 'radio') +
        '" name="persona" value="' + esc(x.ID) + '"' + (sel.has(x.ID) ? ' checked' : '') + '>' + UI.avatar(x.Nombres, x.FotoID, 30) +
        '<span class="min-w-0"><span class="d-block small fw-semibold text-truncate">' + esc(x.Nombres) + (x.ID === u.ID ? ' (yo)' : '') + '</span>' +
        '<span class="d-block text-body-secondary text-truncate" style="font-size:.72rem">' + esc(App.nombreDe('areas', x.AreaID)) + ' · ' + esc(App.nombreDe('sedes', x.SedeID)) + '</span></span></label>').join('')
        : '<div class="text-center text-body-secondary small py-3">Sin coincidencias</div>';
      $('[data-cuenta]').textContent = sel.size ? sel.size + ' seleccionada(s)' : 'Ninguna seleccionada';
    }
    $('[data-lista]').addEventListener('change', e => {
      if (!multiple) sel.clear();
      if (e.target.checked) sel.add(e.target.value); else sel.delete(e.target.value);
      render();
    });
    $('[data-buscar]').addEventListener('input', render);
    $('[data-area]').addEventListener('change', render);
    if (multiple) $('[data-todos]').addEventListener('click', () => { visibles().forEach(x => sel.add(x.ID)); render(); });
    render();
    return { get: () => Array.from(sel) };
  }

  /* ---------- Crear / editar ---------- */
  function formulario(t) {
    const nueva = !t;
    const manana = new Date(); manana.setDate(manana.getDate() + 1); manana.setHours(17, 0, 0, 0);
    t = t || { Prioridad: 'Media', FechaLimite: manana.toISOString() };
    const m = UI.modal({
      titulo: nueva ? 'Nueva tarea' : 'Editar tarea', icono: nueva ? 'fa-square-plus' : 'fa-pen-to-square', tam: 'lg',
      cuerpo: '<form id="fTarea" novalidate><div class="row g-3">' +
        '<div class="col-12"><label class="form-label">Título *</label><input name="Titulo" class="form-control" maxlength="150" placeholder="Ej. Limpieza del tanque de agua" value="' + esc(t.Titulo || '') + '"></div>' +
        '<div class="col-12"><label class="form-label">Descripción de lo que se debe realizar</label><textarea name="Descripcion" class="form-control" rows="4" maxlength="4000" placeholder="Detalla las instrucciones, materiales o puntos a revisar…">' + esc(t.Descripcion || '') + '</textarea></div>' +
        '<div class="col-md-7"><label class="form-label">Prioridad</label><div class="btn-group w-100 prio-grupo" role="group">' +
        PRIORIDADES.map(p => '<input type="radio" class="btn-check" name="Prioridad" id="pr_' + p + '" value="' + p + '"' + (t.Prioridad === p ? ' checked' : '') + '>' +
          '<label class="btn btn-outline-secondary btn-sm prio-' + p + '" for="pr_' + p + '">' + p + '</label>').join('') + '</div></div>' +
        '<div class="col-md-5"><label class="form-label">Fecha y hora límite *</label><input type="datetime-local" name="FechaLimite" class="form-control" value="' + aLocalInput(t.FechaLimite) + '"></div>' +
        '<div class="col-12"><label class="form-label">' + (nueva ? 'Asignar a * <span class="text-body-secondary fw-normal small">(puedes elegir varias personas: se crea una tarea para cada una)</span>' : 'Responsable *') + '</label><div data-personas class="selector-personas"></div></div>' +
        '<div class="col-12"><div class="alert alert-danger py-2 small d-none mb-0" data-error></div></div></div></form>',
      pie: '<button type="button" class="btn btn-light" data-bs-dismiss="modal">Cancelar</button><button type="submit" form="fTarea" class="btn btn-primary px-4"><i class="fa-solid fa-paper-plane me-2"></i>' + (nueva ? 'Asignar tarea' : 'Guardar cambios') + '</button>',
      alMostrar: el => el.querySelector('[name="Titulo"]').focus()
    });
    const personas = selectorPersonas(m.$('[data-personas]'), nueva, nueva ? [] : [t.AsignadoA]);
    m.$('#fTarea').addEventListener('submit', async e => {
      e.preventDefault();
      const f = UI.leerForm(e.target);
      const err = m.$('[data-error]');
      const asignados = personas.get();
      const limite = f.FechaLimite ? new Date(f.FechaLimite) : null;
      let msg = '';
      if (!f.Titulo) msg = 'Ingresa el título de la tarea.';
      else if (!limite || isNaN(limite)) msg = 'Indica la fecha y hora límite.';
      else if (nueva && limite.getTime() < Date.now()) msg = 'La fecha límite no puede estar en el pasado.';
      else if (!asignados.length) msg = 'Selecciona al menos una persona.';
      if (msg) { err.textContent = msg; err.classList.remove('d-none'); return; }
      const d = { Titulo: f.Titulo, Descripcion: f.Descripcion, Prioridad: f.Prioridad || 'Media', FechaLimite: limite.toISOString(), Asignados: asignados };
      if (!nueva) d.ID = t.ID;
      m.cerrar();

      // Inserción optimista
      const temporales = nueva
        ? asignados.map((a, i) => Object.assign({}, d, { ID: 'tmp-' + Date.now() + '-' + i, AsignadoA: a, Estado: 'Pendiente', CreadoPor: yo(), Fotos: [], _sync: true }))
        : [Object.assign({}, t, d, { AsignadoA: asignados[0], _sync: true })];
      const previo = nueva ? null : Object.assign({}, t);
      temporales.forEach(x => reemplazar(x));
      try {
        const res = await API.call('tareaGuardar', d);
        if (nueva) { temporales.forEach(x => { lista = lista.filter(y => y.ID !== x.ID); }); res.forEach(x => lista.unshift(x)); guardarCache(); if (vivo()) pintar(); }
        else reemplazar(res[0]);
        UI.toast(nueva ? (res.length > 1 ? res.length + ' tareas asignadas' : 'Tarea asignada') : 'Tarea actualizada');
      } catch (ex) {
        if (nueva) temporales.forEach(x => quitar(x.ID)); else reemplazar(previo);
        UI.toast(ex.message, 'danger');
      }
    });
  }

  /* ---------- Detalle ---------- */
  function detalle(t) {
    const esMia = t.AsignadoA === yo() || App.estado.esAdmin;
    const puedeEjecutar = esMia && App.puede('tareas', 'ejecutar') && ABIERTAS.indexOf(t.Estado) >= 0;
    const puedeRevisar = App.puede('tareas', 'revisar') && t.Estado === 'Por revisar';
    const fotos = t.Fotos || [];
    const hito = (ico, cls, txt, fecha, extra) => '<li class="' + cls + '"><span class="tl-ico"><i class="fa-solid ' + ico + '"></i></span><div><div class="small fw-semibold">' + txt +
      '</div><div class="text-body-secondary" style="font-size:.75rem">' + (fecha ? UI.fecha(fecha, true) : '') + (extra ? ' · ' + esc(extra) : '') + '</div></div></li>';

    let pie = '';
    if (App.puede('tareas', 'eliminar')) pie += '<button type="button" class="btn btn-outline-danger me-auto" data-acc="eliminar"><i class="fa-regular fa-trash-can"></i><span class="d-none d-sm-inline ms-2">Eliminar</span></button>';
    if (App.puede('tareas', 'editar') && t.Estado !== 'Aprobada') pie += '<button type="button" class="btn btn-light" data-acc="editar"><i class="fa-regular fa-pen-to-square me-2"></i>Editar</button>';
    if (puedeEjecutar && (t.Estado === 'Pendiente' || t.Estado === 'Reabierta')) pie += '<button type="button" class="btn btn-soft" data-acc="iniciar"><i class="fa-solid fa-play me-2"></i>Iniciar</button>';
    if (puedeEjecutar) pie += '<button type="button" class="btn btn-primary" data-acc="ejecutar"><i class="fa-solid fa-camera me-2"></i>Registrar ejecución</button>';
    if (puedeRevisar) pie += '<button type="button" class="btn btn-outline-danger" data-acc="reabrir"><i class="fa-solid fa-rotate-left me-2"></i>Reabrir</button>' +
      '<button type="button" class="btn btn-success" data-acc="aprobar"><i class="fa-solid fa-check me-2"></i>Aprobar</button>';
    if (!pie) pie = '<button type="button" class="btn btn-light" data-bs-dismiss="modal">Cerrar</button>';

    const m = UI.modal({
      titulo: 'Detalle de la tarea', icono: 'fa-list-check', tam: 'lg',
      cuerpo: '<div class="d-flex flex-wrap gap-2 align-items-center mb-2">' + badgeEstado(t) + '<span class="badge-estado prio-badge prio-' + esc(t.Prioridad || 'Media') + '">Prioridad ' + esc(t.Prioridad || 'Media') + '</span>' + venceInfo(t) + '</div>' +
        '<h4 class="fw-bold mb-2">' + esc(t.Titulo) + '</h4>' +
        (t.Descripcion ? '<div class="texto-largo mb-3">' + esc(t.Descripcion) + '</div>' : '<p class="text-body-secondary small">Sin descripción.</p>') +
        '<div class="meta-grid mb-3">' +
        '<div><span>Responsable</span><div class="d-flex align-items-center gap-2">' + UI.avatar(nombre(t.AsignadoA), foto(t.AsignadoA), 26) + esc(nombre(t.AsignadoA)) + '</div></div>' +
        '<div><span>Asignada por</span>' + esc(nombre(t.CreadoPor)) + '</div>' +
        '<div><span>Fecha límite</span>' + UI.fecha(t.FechaLimite, true) + '</div>' +
        '<div><span>Área · Sede</span>' + esc(App.nombreDe('areas', t.AreaID)) + ' · ' + esc(App.nombreDe('sedes', t.SedeID)) + '</div></div>' +
        (t.Estado === 'Reabierta' && t.ComentarioRevision ? '<div class="alert alert-danger small"><b><i class="fa-solid fa-rotate-left me-1"></i>Correcciones solicitadas:</b> ' + esc(t.ComentarioRevision) + '</div>' : '') +
        (t.FechaRealizada ? '<div class="ejecucion mb-3"><h6 class="fw-bold mb-2"><i class="fa-solid fa-clipboard-check me-2 text-primary"></i>Ejecución registrada</h6>' +
          '<div class="small text-body-secondary mb-1">Realizada el ' + UI.fecha(t.FechaRealizada, true) + '</div>' +
          '<div class="texto-largo mb-2">' + esc(t.NotaRealizacion) + '</div>' +
          (t.Observacion ? '<div class="small"><b>Observación:</b> ' + esc(t.Observacion) + '</div>' : '') +
          (fotos.length ? '<div class="fotos-grid mt-3">' + fotos.map((id, i) => '<button type="button" class="foto" data-foto="' + i + '"><img src="' + UI.thumb(id, 320) + '" alt="Evidencia ' + (i + 1) + '" loading="lazy"></button>').join('') + '</div>' : '') +
          '</div>' : '') +
        (t.Estado === 'Aprobada' && t.ComentarioRevision ? '<div class="alert alert-success small"><b>Comentario de revisión:</b> ' + esc(t.ComentarioRevision) + '</div>' : '') +
        '<h6 class="fw-bold mt-3 mb-2">Historial</h6><ul class="timeline">' +
        hito('fa-flag', 'ok', 'Asignada', t.Creado, nombre(t.CreadoPor)) +
        (t.FechaRealizada ? hito('fa-camera', 'ok', 'Ejecución registrada', t.FechaRealizada, nombre(t.AsignadoA)) : (t.Estado === 'En proceso' ? hito('fa-person-digging', 'ok', 'En proceso', t.Actualizado) : '')) +
        (t.FechaRevision ? hito(t.Estado === 'Aprobada' ? 'fa-check' : 'fa-rotate-left', t.Estado === 'Aprobada' ? 'ok' : 'mal', t.Estado === 'Aprobada' ? 'Aprobada' : 'Reabierta', t.FechaRevision, nombre(t.RevisadoPor)) : '') +
        (t.Estado !== 'Aprobada' ? hito('fa-ellipsis', 'pend', t.Estado === 'Por revisar' ? 'Pendiente de revisión' : 'Pendiente de ejecución', '') : '') +
        '</ul>',
      pie: pie
    });
    m.el.addEventListener('click', async e => {
      const f = e.target.closest('[data-foto]');
      if (f) { galeria(fotos, Number(f.dataset.foto)); return; }
      const b = e.target.closest('[data-acc]');
      if (!b) return;
      const acc = b.dataset.acc;
      if (acc === 'editar') { m.cerrar(); formulario(t); }
      else if (acc === 'ejecutar') { m.cerrar(); ejecutar(t); }
      else if (acc === 'iniciar') { m.cerrar(); transicion(t, 'tareaIniciar', { ID: t.ID }, { Estado: 'En proceso' }, 'Tarea iniciada'); }
      else if (acc === 'aprobar') {
        const r = await Swal.fire({ title: 'Aprobar tarea', input: 'text', inputPlaceholder: 'Comentario (opcional)', icon: 'success', showCancelButton: true, confirmButtonText: 'Aprobar', cancelButtonText: 'Cancelar',
          reverseButtons: true, buttonsStyling: false, customClass: { popup: 'sa-swal', confirmButton: 'btn btn-success px-4', cancelButton: 'btn btn-light px-4 me-2' } });
        if (!r.isConfirmed) return;
        transicion(t, 'tareaRevisar', { ID: t.ID, Aprobar: true, Comentario: r.value || '' }, { Estado: 'Aprobada', ComentarioRevision: r.value || '', FechaRevision: new Date().toISOString(), RevisadoPor: yo() }, 'Tarea aprobada');
      } else if (acc === 'reabrir') {
        m.cerrar();
        const c = await UI.pedirTexto({ titulo: 'Reabrir tarea', etiqueta: '¿Qué debe corregirse?', placeholder: 'Describe las observaciones para el responsable…', confirmar: 'Reabrir', icono: 'warning' });
        if (c === null) return;
        transicion(t, 'tareaRevisar', { ID: t.ID, Aprobar: false, Comentario: c }, { Estado: 'Reabierta', ComentarioRevision: c, FechaRevision: new Date().toISOString(), RevisadoPor: yo() }, 'Tarea reabierta');
      } else if (acc === 'eliminar') {
        m.cerrar();
        if (!await UI.confirmar({ titulo: '¿Eliminar esta tarea?', texto: 'Se eliminará junto con sus fotos de evidencia. No se puede deshacer.', confirmar: 'Eliminar', peligro: true })) return;
        const previo = Object.assign({}, t);
        reemplazar(Object.assign({}, t, { _sync: true }));
        try { await API.call('tareaEliminar', { ID: t.ID }); quitar(t.ID); UI.toast('Tarea eliminada'); }
        catch (ex) { reemplazar(previo); UI.toast(ex.message, 'danger'); }
      }
    });
  }

  async function transicion(t, accion, datos, cambios, ok) {
    const previo = Object.assign({}, t);
    reemplazar(Object.assign({}, t, cambios, { _sync: true }));
    try { reemplazar(await API.call(accion, datos)); UI.toast(ok); }
    catch (ex) { reemplazar(previo); UI.toast(ex.message, 'danger'); }
  }

  /* ---------- Galería (visor superpuesto, independiente de los modales) ---------- */
  function galeria(fotos, i) {
    const ov = document.createElement('div');
    ov.className = 'visor';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-label', 'Evidencia fotográfica');
    ov.innerHTML = '<div class="visor-barra"><span data-pos></span><div class="d-flex gap-2">' +
      '<a class="btn btn-sm btn-light" target="_blank" rel="noopener" data-abrir><i class="fa-solid fa-up-right-from-square me-1"></i>Original</a>' +
      '<button type="button" class="btn btn-sm btn-light" data-cerrar aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button></div></div>' +
      '<button type="button" class="lb-nav prev" aria-label="Anterior"><i class="fa-solid fa-chevron-left"></i></button>' +
      '<img alt="Evidencia"><button type="button" class="lb-nav next" aria-label="Siguiente"><i class="fa-solid fa-chevron-right"></i></button>';
    document.body.appendChild(ov);
    const ver = k => {
      i = (k + fotos.length) % fotos.length;
      ov.querySelector('img').src = UI.thumb(fotos[i], 1600);
      ov.querySelector('[data-pos]').textContent = (i + 1) + ' de ' + fotos.length;
      ov.querySelector('[data-abrir]').href = 'https://drive.google.com/file/d/' + encodeURIComponent(fotos[i]) + '/view';
    };
    const cerrar = () => { document.removeEventListener('keydown', tecla, true); ov.remove(); };
    function tecla(e) {
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); cerrar(); }
      else if (e.key === 'ArrowLeft') ver(i - 1);
      else if (e.key === 'ArrowRight') ver(i + 1);
    }
    document.addEventListener('keydown', tecla, true);
    ov.addEventListener('click', e => {
      if (e.target.closest('.prev')) ver(i - 1);
      else if (e.target.closest('.next')) ver(i + 1);
      else if (e.target.closest('[data-cerrar]') || e.target === ov) cerrar();
    });
    let x0 = null;
    ov.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    ov.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) ver(dx > 0 ? i - 1 : i + 1); x0 = null; });
    if (fotos.length < 2) ov.querySelectorAll('.lb-nav').forEach(b => b.classList.add('d-none'));
    ver(i);
  }

  /* ---------- Registrar ejecución (evidencias) ---------- */
  function ejecutar(t) {
    const max = maxFotos();
    // Cada foto: { id (Drive, si ya subió), data (dataURL local) }
    const fotos = (t.Fotos || []).map(id => ({ id: id }));
    const m = UI.modal({
      titulo: 'Registrar ejecución', icono: 'fa-clipboard-check', tam: 'lg', estatico: false,
      cuerpo: '<div class="small text-body-secondary mb-3"><i class="fa-solid fa-list-check me-1"></i>' + esc(t.Titulo) + '</div>' +
        '<form id="fEjec" novalidate><div class="row g-3">' +
        '<div class="col-12"><label class="form-label">¿Qué realizaste? *</label><textarea name="NotaRealizacion" class="form-control" rows="4" maxlength="4000" placeholder="Describe el trabajo realizado…">' + esc(t.NotaRealizacion || '') + '</textarea></div>' +
        '<div class="col-md-5"><label class="form-label">Fecha y hora de realización *</label><input type="datetime-local" name="FechaRealizada" class="form-control" value="' + aLocalInput(t.FechaRealizada || new Date()) + '" max="' + aLocalInput(new Date()) + '"></div>' +
        '<div class="col-md-7"><label class="form-label">Observación</label><input name="Observacion" class="form-control" maxlength="2000" placeholder="Opcional: incidencias, materiales faltantes…" value="' + esc(t.Observacion || '') + '"></div>' +
        '<div class="col-12"><div class="d-flex justify-content-between align-items-center mb-2"><label class="form-label mb-0">Fotos de evidencia</label><span class="small text-body-secondary" data-contador></span></div>' +
        '<div class="fotos-grid editable" data-fotos></div>' +
        '<div class="d-flex gap-2 mt-2"><button type="button" class="btn btn-soft flex-fill" data-camara><i class="fa-solid fa-camera me-2"></i>Tomar foto</button>' +
        '<button type="button" class="btn btn-soft flex-fill" data-galeria><i class="fa-regular fa-images me-2"></i>Galería</button></div>' +
        '<input type="file" accept="image/*" capture="environment" class="d-none" data-in-camara><input type="file" accept="image/*" multiple class="d-none" data-in-galeria>' +
        '<div class="form-text">Hasta ' + max + ' fotos. Se optimizan automáticamente antes de subir.</div></div>' +
        '<div class="col-12 d-none" data-progreso><div class="d-flex justify-content-between small mb-1"><span data-prog-txt>Subiendo fotos…</span><span data-prog-pct>0%</span></div>' +
        '<div class="progress" style="height:8px"><div class="progress-bar progress-bar-striped progress-bar-animated" style="width:0%"></div></div></div>' +
        '<div class="col-12"><div class="alert alert-danger py-2 small d-none mb-0" data-error></div></div></div></form>',
      pie: '<button type="button" class="btn btn-light" data-bs-dismiss="modal">Cancelar</button><button type="submit" form="fEjec" class="btn btn-primary px-4" data-enviar><i class="fa-solid fa-paper-plane me-2"></i>Enviar a revisión</button>'
    });
    const err = m.$('[data-error]');

    function pintarFotos() {
      m.$('[data-fotos]').innerHTML = fotos.map((f, i) => '<div class="foto"><img src="' + (f.data || UI.thumb(f.id, 320)) + '" alt="Foto ' + (i + 1) + '">' +
        (f.id ? '<span class="foto-ok"><i class="fa-solid fa-cloud"></i></span>' : '') +
        '<button type="button" class="foto-quitar" data-quitar="' + i + '" aria-label="Quitar foto"><i class="fa-solid fa-xmark"></i></button></div>').join('') +
        (fotos.length ? '' : '<div class="fotos-vacio"><i class="fa-regular fa-image me-2"></i>Aún no agregaste fotos</div>');
      m.$('[data-contador]').textContent = fotos.length + ' / ' + max;
      m.$$('[data-camara],[data-galeria]').forEach(b => { b.disabled = fotos.length >= max; });
    }

    async function agregar(files) {
      const libres = max - fotos.length;
      const arr = Array.from(files || []).slice(0, libres);
      if (files && files.length > libres) UI.toast('Solo se agregaron ' + libres + ' foto(s): el máximo es ' + max, 'warning');
      for (const file of arr) {
        try { fotos.push({ data: await UI.comprimirImagen(file, { max: 1600, calidad: 0.72 }) }); pintarFotos(); }
        catch (ex) { UI.toast(ex.message, 'warning'); }
      }
    }

    m.$('[data-camara]').addEventListener('click', () => m.$('[data-in-camara]').click());
    m.$('[data-galeria]').addEventListener('click', () => m.$('[data-in-galeria]').click());
    m.$$('[data-in-camara],[data-in-galeria]').forEach(inp => inp.addEventListener('change', async () => { await agregar(inp.files); inp.value = ''; }));
    m.$('[data-fotos]').addEventListener('click', e => {
      const q = e.target.closest('[data-quitar]');
      if (q) { fotos.splice(Number(q.dataset.quitar), 1); pintarFotos(); }
    });
    pintarFotos();

    m.$('#fEjec').addEventListener('submit', async e => {
      e.preventDefault();
      const f = UI.leerForm(e.target);
      const fecha = f.FechaRealizada ? new Date(f.FechaRealizada) : null;
      let msg = '';
      if (!f.NotaRealizacion) msg = 'Describe lo que realizaste.';
      else if (!fecha || isNaN(fecha)) msg = 'Indica la fecha de realización.';
      else if (fecha.getTime() > Date.now() + 5 * 60000) msg = 'La fecha de realización no puede estar en el futuro.';
      else if (!fotos.length && !await UI.confirmar({ titulo: '¿Enviar sin fotos?', texto: 'Se recomienda adjuntar evidencias del trabajo realizado.', confirmar: 'Enviar igual' })) return;
      if (msg) { err.textContent = msg; err.classList.remove('d-none'); return; }
      err.classList.add('d-none');

      const btn = m.$('[data-enviar]');
      const prog = m.$('[data-progreso]');
      const barra = prog.querySelector('.progress-bar');
      UI.cargando(btn, true, 'Enviando…');
      m.$$('[data-camara],[data-galeria],[data-quitar]').forEach(b => { b.disabled = true; });
      const pendientes = fotos.filter(x => !x.id);
      try {
        if (pendientes.length) {
          prog.classList.remove('d-none');
          let hechas = 0;
          const avance = () => {
            const pct = Math.round(hechas / pendientes.length * 100);
            barra.style.width = pct + '%';
            m.$('[data-prog-pct]').textContent = pct + '%';
            m.$('[data-prog-txt]').textContent = 'Subiendo fotos… ' + hechas + ' de ' + pendientes.length;
          };
          avance();
          const cola = pendientes.slice();
          const trabajador = async () => {
            while (cola.length) {
              const ft = cola.shift();
              const r = await API.call('subirImagen', { imagen: ft.data, carpeta: 'tareas', ref: t.ID, nombre: 'evidencia' }, { timeout: 90000, reintentos: 1 });
              ft.id = r.id;
              hechas++;
              avance();
            }
          };
          await Promise.all([trabajador(), trabajador(), trabajador()]);
          m.$('[data-prog-txt]').textContent = 'Fotos subidas. Guardando registro…';
        }
        const res = await API.call('tareaEjecutar', {
          ID: t.ID, NotaRealizacion: f.NotaRealizacion, FechaRealizada: fecha.toISOString(), Observacion: f.Observacion, Fotos: fotos.map(x => x.id)
        });
        m.cerrar();
        reemplazar(res);
        UI.toast('Ejecución registrada y enviada a revisión');
      } catch (ex) {
        err.textContent = ex.message + (pendientes.some(x => x.id) ? ' Las fotos ya subidas se conservan; vuelve a intentar.' : '');
        err.classList.remove('d-none');
        pintarFotos();
      } finally {
        UI.cargando(btn, false);
      }
    });
  }

  /* ---------- Vista ---------- */
  App.registrar('tareas', {
    render(el, ctx) {
      vivo = ctx.vivo;
      const vs = vistas();
      if (!filtros.vista || !vs.some(v => v.id === filtros.vista)) {
        filtros.vista = App.puede('tareas', 'crear') && vs.length > 1 ? vs[vs.length - 1].id : 'mias';
      }
      el.innerHTML = '<div id="tarVista"><div class="cab-vista"><div><h3>Tareas</h3><p>Asignación, ejecución con evidencias y revisión del trabajo.</p></div>' +
        (App.puede('tareas', 'crear') ? '<button type="button" class="btn btn-primary" data-nueva><i class="fa-solid fa-plus me-2"></i>Nueva tarea</button>' : '') + '</div>' +
        (vs.length > 1 ? '<ul class="nav nav-pills tabs-sa mb-3" id="tarVistas">' + vs.map(v => '<li class="nav-item"><button type="button" class="nav-link' + (filtros.vista === v.id ? ' active' : '') +
          '" data-vista="' + v.id + '"><i class="fa-solid ' + v.ico + ' me-2"></i>' + v.txt + '</button></li>').join('') + '</ul>' : '') +
        '<div class="toolbar"><div class="input-group buscador"><span class="input-group-text bg-transparent"><i class="fa-solid fa-magnifying-glass text-body-secondary"></i></span>' +
        '<input id="tarBuscar" type="search" class="form-control" placeholder="Buscar por título, descripción o responsable" value="' + esc(filtros.q) + '"></div></div>' +
        '<div id="tarChips" class="chips-filtro mb-3"></div><div id="tarLista">' + UI.skeletonCards(6) + '</div></div>';
      const raiz = document.getElementById('tarVista');

      raiz.addEventListener('click', e => {
        if (e.target.closest('[data-nueva]')) { formulario(null); return; }
        const v = e.target.closest('[data-vista]');
        if (v) { filtros.vista = v.dataset.vista; filtros.estado = ''; raiz.querySelectorAll('[data-vista]').forEach(b => b.classList.toggle('active', b === v)); pintar(); return; }
        const c = e.target.closest('[data-estado]');
        if (c) { filtros.estado = c.dataset.estado; pintar(); return; }
        const card = e.target.closest('.tarea-card');
        if (card && !card.classList.contains('fila-sync')) { const t = lista.find(x => x.ID === card.dataset.id); if (t) detalle(t); }
      });
      raiz.addEventListener('keydown', e => {
        const card = e.target.closest('.tarea-card');
        if (card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); card.click(); }
      });
      document.getElementById('tarBuscar').addEventListener('input', UI.debounce(e => { filtros.q = e.target.value.trim(); pintar(); }, 180));

      let abierta = false;
      const abrirSolicitada = () => {
        const id = ctx.query && ctx.query.id;
        if (!id || abierta) return;
        const t = lista.find(x => x.ID === id);
        if (t) { abierta = true; detalle(t); }
      };
      API.swr('tareasListar', {}, d => {
        if (!vivo()) return;
        lista = d.lista || [];
        nombres = d.nombres || {};
        pintar();
        abrirSolicitada();
      }).then(() => {
        if (vivo() && ctx.query && ctx.query.id && !abierta) UI.toast('La tarea ya no existe o no tienes acceso a ella.', 'warning');
      }).catch(err => {
        if (!vivo()) return;
        if (API.getCache('tareasListar', {}) === null) document.getElementById('tarLista').innerHTML = UI.errorBox(err.message);
        else UI.toast('No se pudo actualizar la lista: ' + err.message, 'warning');
      });
    }
  });
})();
