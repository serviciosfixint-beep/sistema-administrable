/* ============================================================
   Módulo: Equipos y herramientas (Fase 4)
   Fichas · Unidades · Responsables · Ubicación · Condición · Bajas · QR
   ============================================================ */
(() => {
  const esc = UI.esc;
  const ICONOS_HIST = {
    alta: ['fa-circle-plus', 'ok'], nota: ['fa-clipboard', 'ok'], ubicacion: ['fa-location-dot', 'ok'], asignacion: ['fa-user-tag', 'ok'],
    baja: ['fa-ban', 'mal'], reactivacion: ['fa-rotate-left', 'ok'], edicion: ['fa-pen', 'ok']
  };
  const TITULOS_HIST = { alta: 'Alta', nota: 'Nota / condición', ubicacion: 'Cambio de ubicación', asignacion: 'Cambio de responsable', baja: 'Baja', reactivacion: 'Reactivación', edicion: 'Edición' };

  let datos = { equipos: [], unidades: [], nombres: {} };
  let filtros = { q: '', cat: '', sede: '', estado: '', vista: 'activos' };
  let vivo = () => false;

  const cfg = () => App.estado.config;
  const lista = k => String(cfg()[k] || '').split(',').map(x => x.trim()).filter(Boolean);
  const yo = () => App.estado.usuario.ID;
  const nombreU = id => (datos.nombres[id] && datos.nombres[id].Nombres) || App.nombreDe('usuarios', id);
  const fotoU = id => (datos.nombres[id] && datos.nombres[id].FotoID) || '';
  const sede = id => App.nombreDe('sedes', id);
  const equipo = id => datos.equipos.find(e => e.ID === id) || { Nombre: '—', Codigo: '' };
  const unidadesDe = id => datos.unidades.filter(u => u.EquipoID === id);

  function claseEstado(e) {
    const est = lista('ESTADOS_EQUIPO');
    const i = est.indexOf(e);
    return ['b-activo', 'b-alerta', 'b-peligro', 'b-violeta', 'b-info', 'b-inactivo'][i < 0 ? 5 : Math.min(i, 4)];
  }
  const badgeEstado = u => u.Activo ? '<span class="badge-estado ' + claseEstado(u.Estado) + '">' + esc(u.Estado) + '</span>' : '<span class="badge-estado b-inactivo">De baja</span>';

  function guardarCache() { API.setCache('equiposListar', {}, datos); }

  function aplicarUnidades(arr) {
    (arr || []).forEach(u => {
      const i = datos.unidades.findIndex(x => x.ID === u.ID);
      if (i >= 0) datos.unidades[i] = u; else datos.unidades.push(u);
    });
    guardarCache();
  }

  /* ============================================================
     LISTA
     ============================================================ */
  function unidadPasa(u) {
    if (filtros.vista === 'activos' && !u.Activo) return false;
    if (filtros.vista === 'baja' && u.Activo) return false;
    if (filtros.vista === 'mios' && (u.ResponsableID !== yo() || !u.Activo)) return false;
    return (!filtros.sede || u.SedeID === filtros.sede) && (!filtros.estado || (u.Activo && u.Estado === filtros.estado));
  }

  function filtrar() {
    const q = filtros.q.toLowerCase();
    return datos.equipos.map(e => {
      const us = unidadesDe(e.ID);
      const pasan = us.filter(unidadPasa);
      const texto = [e.Nombre, e.Codigo, e.Marca, e.Modelo, e.Categoria].concat(us.map(u => u.CodigoUnidad + ' ' + u.Serie + ' ' + nombreU(u.ResponsableID))).join(' ').toLowerCase();
      return { e: e, us: us, pasan: pasan, ok: (!q || texto.indexOf(q) >= 0) && (!filtros.cat || e.Categoria === filtros.cat) && (pasan.length || (!us.length && filtros.vista === 'activos' && !filtros.sede && !filtros.estado)) };
    }).filter(x => x.ok);
  }

  function pintarChips() {
    const base = datos.unidades;
    const n = v => v === 'activos' ? base.filter(u => u.Activo).length : v === 'mios' ? base.filter(u => u.Activo && u.ResponsableID === yo()).length : base.filter(u => !u.Activo).length;
    document.getElementById('eqVistas').innerHTML = [['activos', 'Activos', 'fa-toolbox'], ['mios', 'A mi cargo', 'fa-user-check'], ['baja', 'De baja', 'fa-ban']].map(v =>
      '<button type="button" class="filtro-chip' + (filtros.vista === v[0] ? ' active' : '') + '" data-vista="' + v[0] + '"><i class="fa-solid ' + v[2] + ' me-1"></i>' + v[1] + ' <span>' + n(v[0]) + '</span></button>').join('');
  }

  function tarjeta(x) {
    const e = x.e, us = x.pasan.length ? x.pasan : x.us;
    const est = {};
    us.forEach(u => { const k = u.Activo ? u.Estado : 'De baja'; est[k] = (est[k] || 0) + 1; });
    const resp = Array.from(new Set(us.filter(u => u.Activo).map(u => u.ResponsableID))).slice(0, 4);
    const sedes = Array.from(new Set(us.map(u => sede(u.SedeID))));
    return '<div class="card-sa item-card eq-card" data-eq="' + esc(e.ID) + '" role="button" tabindex="0"><div class="ic-cab">' +
      (e.FotoID ? '<img src="' + UI.thumb(e.FotoID, 160) + '" class="ins-foto" style="width:52px;height:52px" alt="" loading="lazy">' : '<div class="ic-ico c-cian" style="width:52px;height:52px"><i class="fa-solid fa-screwdriver-wrench"></i></div>') +
      '<div class="flex-grow-1 min-w-0"><h6 class="ic-tit text-truncate">' + esc(e.Nombre) + '</h6><div class="ic-sub text-truncate">' + esc(e.Codigo) +
      (e.Marca || e.Modelo ? ' · ' + esc([e.Marca, e.Modelo].filter(Boolean).join(' ')) : '') + '</div>' +
      (e.Categoria ? '<span class="badge-estado b-info mt-1 d-inline-block">' + esc(e.Categoria) + '</span>' : '') + '</div></div>' +
      '<div class="d-flex flex-wrap gap-1">' + Object.keys(est).map(k => '<span class="badge-estado ' + (k === 'De baja' ? 'b-inactivo' : claseEstado(k)) + '">' + est[k] + ' ' + esc(k) + '</span>').join('') + '</div>' +
      '<div class="small text-body-secondary text-truncate"><i class="fa-solid fa-location-dot me-1"></i>' + esc(sedes.join(', ') || 'Sin unidades') + '</div>' +
      '<div class="ic-pie"><span class="small fw-semibold">' + us.length + ' unidad' + (us.length === 1 ? '' : 'es') + '</span><div class="avatares">' +
      resp.map(id => '<span title="' + esc(nombreU(id)) + '">' + UI.avatar(nombreU(id), fotoU(id), 28) + '</span>').join('') + '</div></div></div>';
  }

  function pintar() {
    const cont = document.getElementById('eqCuerpo');
    if (!cont) return;
    pintarChips();
    const filas = filtrar();
    const nUni = filas.reduce((a, x) => a + x.pasan.length, 0);
    document.getElementById('eqResumen').textContent = filas.length + ' equipo(s) · ' + nUni + ' unidad(es)';
    if (!filas.length) {
      cont.innerHTML = '<div class="card-sa">' + UI.vacio('fa-screwdriver-wrench', datos.equipos.length ? 'Sin resultados' : 'Aún no hay equipos registrados',
        datos.equipos.length ? 'Prueba con otros filtros.' : (App.puede('equipos', 'crear') ? 'Registra los equipos y herramientas de la empresa y asígnales un responsable.' : 'Cuando te asignen un equipo aparecerá aquí.'),
        !datos.equipos.length && App.puede('equipos', 'crear') ? '<button type="button" class="btn btn-primary" data-nuevo-eq><i class="fa-solid fa-plus me-2"></i>Nuevo equipo</button>' : '') + '</div>';
      return;
    }
    cont.innerHTML = '<div class="grid-cards">' + filas.map(tarjeta).join('') + '</div>';
  }

  function exportar() {
    const filas = [['Código equipo', 'Equipo', 'Categoría', 'Marca', 'Modelo', 'Código unidad', 'Serie', 'Estado', 'Condición', 'Sede', 'Ubicación', 'Responsable', 'Activo', 'Motivo de baja']];
    filtrar().forEach(x => x.pasan.forEach(u => filas.push([x.e.Codigo, x.e.Nombre, x.e.Categoria, x.e.Marca, x.e.Modelo, u.CodigoUnidad, u.Serie, u.Estado, u.Condicion,
      sede(u.SedeID), u.Ubicacion, nombreU(u.ResponsableID), u.Activo ? 'Sí' : 'No', u.MotivoBaja || ''])));
    UI.descargarCSV('equipos_' + new Date().toISOString().slice(0, 10) + '.csv', filas);
  }

  /* ============================================================
     SELECTORES COMPARTIDOS
     ============================================================ */
  function opcionesResponsables(sel) {
    const us = (App.estado.catalogos.usuarios || []).slice().sort((a, b) => a.Nombres.localeCompare(b.Nombres));
    if (!us.some(u => u.ID === yo())) us.unshift({ ID: yo(), Nombres: App.estado.usuario.Nombres });
    return '<option value="">Selecciona…</option>' + us.map(u => '<option value="' + esc(u.ID) + '"' + (u.ID === sel ? ' selected' : '') + '>' + esc(u.Nombres) +
      ' — ' + esc(App.nombreDe('sedes', u.SedeID)) + '</option>').join('');
  }

  function camposUnidades() {
    const puedeAsignar = App.puede('equipos', 'asignar');
    const sedes = App.estado.catalogos.sedes;
    return '<div class="row g-3">' +
      '<div class="col-sm-3"><label class="form-label">Cantidad *</label><input type="number" name="Cantidad" min="1" max="100" value="1" class="form-control"></div>' +
      '<div class="col-sm-4"><label class="form-label">Estado inicial</label><select name="Estado" class="form-select">' + lista('ESTADOS_EQUIPO').map(e => '<option>' + esc(e) + '</option>').join('') + '</select></div>' +
      '<div class="col-sm-5"><label class="form-label">Sede *</label><select name="SedeID" class="form-select">' + UI.opciones(sedes, App.estado.usuario.SedeID) + '</select></div>' +
      '<div class="col-sm-6"><label class="form-label">Ubicación</label><input name="Ubicacion" class="form-control" maxlength="200" placeholder="Ej. Almacén 2, estante B"></div>' +
      '<div class="col-sm-6"><label class="form-label">Responsable *</label>' + (puedeAsignar ? '<select name="ResponsableID" class="form-select">' + opcionesResponsables('') + '</select>'
        : '<input class="form-control" value="' + esc(App.estado.usuario.Nombres) + '" disabled><input type="hidden" name="ResponsableID" value="' + esc(yo()) + '">') + '</div>' +
      '<div class="col-12"><label class="form-label">N° de serie <span class="fw-normal text-body-secondary small">(opcional, uno por línea en el orden de las unidades)</span></label>' +
      '<textarea name="Series" class="form-control" rows="2" placeholder="SN-0001&#10;SN-0002"></textarea></div></div>';
  }

  function validarUnidades(d) {
    const c = Number(d.Cantidad);
    if (!(c >= 1 && c <= 100)) return 'La cantidad debe estar entre 1 y 100.';
    if (!d.SedeID) return 'Selecciona la sede.';
    if (!d.ResponsableID) return 'Selecciona el responsable.';
    return '';
  }

  /* ============================================================
     ALTA / EDICIÓN DE FICHA
     ============================================================ */
  function formEquipo(eq) {
    const nuevo = !eq;
    eq = eq || {};
    const cats = lista('CATEGORIAS_EQUIPOS');
    let foto = null;
    const m = UI.modal({
      titulo: nuevo ? 'Nuevo equipo o herramienta' : 'Editar ficha', icono: 'fa-screwdriver-wrench', tam: 'lg',
      cuerpo: '<form id="fEquipo" novalidate><div class="row g-3"><div class="col-md-8"><div class="row g-3">' +
        '<div class="col-sm-8"><label class="form-label">Nombre *</label><input name="Nombre" class="form-control" maxlength="120" placeholder="Ej. Taladro percutor" value="' + esc(eq.Nombre || '') + '"></div>' +
        '<div class="col-sm-4"><label class="form-label">Código</label><input name="Codigo" class="form-control text-uppercase" maxlength="20" placeholder="Automático" value="' + esc(eq.Codigo || '') + '"' + (nuevo ? '' : ' disabled') + '></div>' +
        '<div class="col-sm-4"><label class="form-label">Categoría</label><select name="Categoria" class="form-select"><option value="">Sin categoría</option>' +
        cats.concat(eq.Categoria && cats.indexOf(eq.Categoria) < 0 ? [eq.Categoria] : []).map(c => '<option' + (c === eq.Categoria ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div>' +
        '<div class="col-sm-4"><label class="form-label">Marca</label><input name="Marca" class="form-control" maxlength="80" value="' + esc(eq.Marca || '') + '"></div>' +
        '<div class="col-sm-4"><label class="form-label">Modelo</label><input name="Modelo" class="form-control" maxlength="80" value="' + esc(eq.Modelo || '') + '"></div>' +
        '<div class="col-12"><label class="form-label">Descripción / especificaciones</label><textarea name="Descripcion" class="form-control" rows="2" maxlength="2000">' + esc(eq.Descripcion || '') + '</textarea></div>' +
        '</div></div><div class="col-md-4 text-center"><label class="form-label d-block">Foto</label><div class="logo-box mx-auto mb-2" style="width:140px;height:140px">' +
        '<img data-prev src="' + (eq.FotoID ? UI.thumb(eq.FotoID, 300) : 'icons/icon-192.png') + '" alt=""></div><input type="file" accept="image/*" class="d-none" data-file>' +
        '<button type="button" class="btn btn-soft btn-sm" data-elegir><i class="fa-solid fa-camera me-2"></i>Elegir foto</button></div>' +
        (nuevo ? '<div class="col-12"><hr class="my-1"><h6 class="fw-bold mb-0 mt-2"><i class="fa-solid fa-cubes me-2 text-primary"></i>Unidades</h6></div><div class="col-12">' + camposUnidades() + '</div>' : '') +
        '<div class="col-12"><div class="alert alert-danger py-2 small d-none mb-0" data-error></div></div></div></form>',
      pie: '<button type="button" class="btn btn-light" data-bs-dismiss="modal">Cancelar</button><button type="submit" form="fEquipo" class="btn btn-primary px-4" data-guardar><i class="fa-solid fa-floppy-disk me-2"></i>' + (nuevo ? 'Registrar' : 'Guardar') + '</button>',
      alMostrar: el => el.querySelector('[name=Nombre]').focus()
    });
    m.$('[data-elegir]').addEventListener('click', () => m.$('[data-file]').click());
    m.$('[data-file]').addEventListener('change', async e => {
      const f = e.target.files[0];
      if (!f) return;
      try { foto = await UI.comprimirImagen(f, { max: 800, calidad: 0.8 }); m.$('[data-prev]').src = foto; } catch (ex) { UI.toast(ex.message, 'warning'); }
    });
    m.$('#fEquipo').addEventListener('submit', async e => {
      e.preventDefault();
      const d = UI.leerForm(e.target);
      const err = m.$('[data-error]');
      const msg = !d.Nombre ? 'Ingresa el nombre.' : (nuevo ? validarUnidades(d) : '');
      if (msg) { err.textContent = msg; err.classList.remove('d-none'); return; }
      if (!nuevo) { d.ID = eq.ID; delete d.Codigo; }
      if (foto) d.foto = foto;
      const btn = m.$('[data-guardar]');
      UI.cargando(btn, true, 'Guardando…');
      try {
        const r = await API.call('equipoGuardar', d);
        const i = datos.equipos.findIndex(x => x.ID === r.equipo.ID);
        if (i >= 0) datos.equipos[i] = r.equipo; else datos.equipos.push(r.equipo);
        datos.equipos.sort((a, b) => a.Nombre.localeCompare(b.Nombre));
        aplicarUnidades(r.unidades);
        (r.unidades || []).forEach(u => { if (!datos.nombres[u.ResponsableID]) datos.nombres[u.ResponsableID] = { Nombres: App.nombreDe('usuarios', u.ResponsableID) }; });
        guardarCache();
        m.cerrar();
        if (vivo()) pintar();
        UI.toast(nuevo ? 'Equipo registrado (' + r.equipo.Codigo + ') con ' + r.unidades.length + ' unidad(es)' : 'Ficha actualizada');
        if (!nuevo) setTimeout(() => detalle(r.equipo), 350);
      } catch (ex) { err.textContent = ex.message; err.classList.remove('d-none'); }
      finally { UI.cargando(btn, false); }
    });
  }

  function formAgregar(eq) {
    const m = UI.modal({
      titulo: 'Agregar unidades · ' + eq.Nombre, icono: 'fa-cubes',
      cuerpo: '<form id="fAgregar" novalidate>' + camposUnidades() + '<div class="alert alert-danger py-2 small d-none mt-3 mb-0" data-error></div></form>',
      pie: '<button type="button" class="btn btn-light" data-bs-dismiss="modal">Cancelar</button><button type="submit" form="fAgregar" class="btn btn-primary px-4" data-guardar><i class="fa-solid fa-plus me-2"></i>Agregar</button>'
    });
    m.$('#fAgregar').addEventListener('submit', async e => {
      e.preventDefault();
      const d = UI.leerForm(e.target);
      const err = m.$('[data-error]');
      const msg = validarUnidades(d);
      if (msg) { err.textContent = msg; err.classList.remove('d-none'); return; }
      d.EquipoID = eq.ID;
      const btn = m.$('[data-guardar]');
      UI.cargando(btn, true, 'Agregando…');
      try {
        aplicarUnidades(await API.call('unidadesAgregar', d));
        m.cerrar();
        if (vivo()) pintar();
        UI.toast('Unidades agregadas');
        setTimeout(() => detalle(eq), 350);
      } catch (ex) { err.textContent = ex.message; err.classList.remove('d-none'); }
      finally { UI.cargando(btn, false); }
    });
  }

  /* ============================================================
     DETALLE DE LA FICHA CON SUS UNIDADES
     ============================================================ */
  function detalle(eq, resaltar) {
    eq = datos.equipos.find(x => x.ID === eq.ID) || eq;
    const us = unidadesDe(eq.ID).sort((a, b) => (b.Activo ? 1 : 0) - (a.Activo ? 1 : 0) || String(a.CodigoUnidad).localeCompare(String(b.CodigoUnidad)));
    const lote = App.puede('equipos', 'asignar') || App.puede('equipos', 'ubicar');
    const accionesUnidad = u => {
      const it = [];
      if (u.Activo && App.puede('equipos', 'notas')) it.push(['nota', 'fa-clipboard', 'Registrar nota / condición']);
      if (u.Activo && App.puede('equipos', 'ubicar')) it.push(['ubicar', 'fa-location-dot', 'Cambiar ubicación']);
      if (u.Activo && App.puede('equipos', 'asignar')) it.push(['asignar', 'fa-user-tag', 'Reasignar responsable']);
      it.push(['historial', 'fa-clock-rotate-left', 'Ver historial']);
      it.push(['qr', 'fa-qrcode', 'Etiqueta QR']);
      if (App.puede('equipos', 'editar')) it.push(['editar-u', 'fa-pen', 'Editar código / serie']);
      if (App.puede('equipos', 'baja')) it.push(u.Activo ? ['baja', 'fa-ban', 'Dar de baja', 'text-danger'] : ['reactivar', 'fa-rotate-left', 'Reactivar', 'text-success']);
      return '<div class="dropdown"><button class="btn btn-icono btn-sm" data-bs-toggle="dropdown" aria-label="Acciones de la unidad"><i class="fa-solid fa-ellipsis-vertical"></i></button><ul class="dropdown-menu dropdown-menu-end shadow">' +
        it.map(a => '<li><button class="dropdown-item ' + (a[3] || '') + '" data-u-acc="' + a[0] + '" data-u="' + u.ID + '"><i class="fa-solid ' + a[1] + ' me-2"></i>' + a[2] + '</button></li>').join('') + '</ul></div>';
    };
    const m = UI.modal({
      titulo: eq.Nombre, icono: 'fa-screwdriver-wrench', tam: 'xl',
      cuerpo: '<div class="d-flex flex-wrap gap-3 align-items-start mb-3">' +
        (eq.FotoID ? '<img src="' + UI.thumb(eq.FotoID, 300) + '" class="eq-foto-det" alt="">' : '') +
        '<div class="flex-grow-1 min-w-0"><div class="meta-grid"><div><span>Código</span>' + esc(eq.Codigo) + '</div><div><span>Categoría</span>' + esc(eq.Categoria || '—') + '</div>' +
        '<div><span>Marca / modelo</span>' + esc([eq.Marca, eq.Modelo].filter(Boolean).join(' · ') || '—') + '</div><div><span>Unidades</span>' + us.filter(u => u.Activo).length + ' activas' +
        (us.some(u => !u.Activo) ? ' · ' + us.filter(u => !u.Activo).length + ' de baja' : '') + '</div></div>' +
        (eq.Descripcion ? '<div class="texto-largo small mt-2">' + esc(eq.Descripcion) + '</div>' : '') + '</div></div>' +
        (lote ? '<div class="barra-lote d-none" data-lote><span class="small fw-semibold" data-lote-n></span><div class="d-flex flex-wrap gap-2">' +
          (App.puede('equipos', 'asignar') ? '<button type="button" class="btn btn-sm btn-light" data-lote-acc="asignar"><i class="fa-solid fa-user-tag me-1"></i>Reasignar</button>' : '') +
          (App.puede('equipos', 'ubicar') ? '<button type="button" class="btn btn-sm btn-light" data-lote-acc="ubicar"><i class="fa-solid fa-location-dot me-1"></i>Ubicar</button>' : '') +
          '<button type="button" class="btn btn-sm btn-light" data-lote-acc="qr"><i class="fa-solid fa-qrcode me-1"></i>Etiquetas QR</button></div></div>' : '') +
        (us.length ? '<div class="table-responsive overflow-visible"><table class="table tabla-sa tabla-resp mb-0"><thead><tr>' + (lote ? '<th style="width:36px"><input type="checkbox" class="form-check-input" data-todos aria-label="Seleccionar todas"></th>' : '') +
          '<th>Unidad</th><th>Estado / condición</th><th>Ubicación</th><th>Responsable</th><th></th></tr></thead><tbody>' +
          us.map(u => '<tr class="' + (u.Activo ? '' : 'opacity-50') + (u.ID === resaltar ? ' fila-resaltada' : '') + '" data-fila="' + u.ID + '">' +
            (lote ? '<td data-label="Seleccionar">' + (u.Activo ? '<input type="checkbox" class="form-check-input" data-sel="' + u.ID + '" aria-label="Seleccionar ' + esc(u.CodigoUnidad) + '">' : '') + '</td>' : '') +
            '<td class="td-principal"><div class="fw-semibold">' + esc(u.CodigoUnidad) + '</div><div class="small text-body-secondary">' + (u.Serie ? 'S/N ' + esc(u.Serie) : 'Sin serie') + '</div></td>' +
            '<td data-label="Estado"><div>' + badgeEstado(u) + '</div>' + (u.Activo ? (u.Condicion ? '<div class="small text-body-secondary text-truncate" style="max-width:240px" title="' + esc(u.Condicion) + '">' + esc(u.Condicion) + '</div>' : '')
              : '<div class="small text-danger">' + esc(u.MotivoBaja) + '</div>') + '</td>' +
            '<td data-label="Ubicación"><div><div class="small fw-semibold">' + esc(sede(u.SedeID)) + '</div><div class="small text-body-secondary">' + esc(u.Ubicacion || '—') + '</div></div></td>' +
            '<td data-label="Responsable"><div class="d-flex align-items-center gap-2">' + UI.avatar(nombreU(u.ResponsableID), fotoU(u.ResponsableID), 28) +
            '<span class="small">' + esc(u.ResponsableID === yo() ? 'Yo' : nombreU(u.ResponsableID)) + '</span></div></td>' +
            '<td class="td-acciones text-end">' + accionesUnidad(u) + '</td></tr>').join('') + '</tbody></table></div>'
          : UI.vacio('fa-cubes', 'Sin unidades', 'Agrega unidades a este equipo.')),
      pie: (App.puede('equipos', 'editar') ? '<button type="button" class="btn btn-light me-auto" data-acc="editar"><i class="fa-regular fa-pen-to-square me-2"></i>Editar ficha</button>' : '') +
        (App.puede('equipos', 'crear') ? '<button type="button" class="btn btn-soft" data-acc="agregar"><i class="fa-solid fa-plus me-2"></i>Agregar unidades</button>' : '') +
        '<button type="button" class="btn btn-primary" data-bs-dismiss="modal">Cerrar</button>',
      alMostrar: el => { const f = el.querySelector('.fila-resaltada'); if (f) f.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    });
    const seleccion = () => Array.from(m.$$('[data-sel]:checked')).map(c => c.dataset.sel);
    const actualizarLote = () => {
      const b = m.$('[data-lote]');
      if (!b) return;
      const n = seleccion().length;
      b.classList.toggle('d-none', !n);
      m.$('[data-lote-n]').textContent = n + ' unidad(es) seleccionada(s)';
    };
    m.el.addEventListener('change', e => {
      if (e.target.matches('[data-todos]')) m.$$('[data-sel]').forEach(c => { c.checked = e.target.checked; });
      if (e.target.matches('[data-sel]')) {
        const t = m.$('[data-todos]'), n = seleccion().length, total = m.$$('[data-sel]').length;
        if (t) { t.checked = n === total; t.indeterminate = n > 0 && n < total; }
      }
      if (e.target.matches('[data-todos],[data-sel]')) actualizarLote();
    });
    m.el.addEventListener('click', async e => {
      const a = e.target.closest('[data-acc]');
      if (a) { m.cerrar(); setTimeout(() => (a.dataset.acc === 'editar' ? formEquipo(eq) : formAgregar(eq)), 300); return; }
      const l = e.target.closest('[data-lote-acc]');
      if (l) {
        const ids = seleccion();
        const sel = datos.unidades.filter(u => ids.indexOf(u.ID) >= 0);
        if (l.dataset.loteAcc === 'qr') { etiquetas(sel); return; }
        m.cerrar();
        setTimeout(() => (l.dataset.loteAcc === 'asignar' ? formAsignar : formUbicar)(sel, eq), 300);
        return;
      }
      const b = e.target.closest('[data-u-acc]');
      if (!b) return;
      const u = datos.unidades.find(x => x.ID === b.dataset.u);
      if (!u) return;
      const acc = b.dataset.uAcc;
      if (acc === 'qr') { etiquetas([u]); return; }
      m.cerrar();
      setTimeout(() => {
        if (acc === 'nota') formNota(u, eq);
        else if (acc === 'ubicar') formUbicar([u], eq);
        else if (acc === 'asignar') formAsignar([u], eq);
        else if (acc === 'historial') historial(u, eq);
        else if (acc === 'editar-u') formEditarUnidad(u, eq);
        else if (acc === 'baja') baja(u, eq);
        else if (acc === 'reactivar') reactivar(u, eq);
      }, 300);
    });
  }

  /* ============================================================
     ACCIONES SOBRE UNIDADES
     ============================================================ */
  function volver(eq, uid) { if (vivo()) { pintar(); setTimeout(() => detalle(eq, uid), 350); } }

  function modalAccion(o) {
    const m = UI.modal({
      titulo: o.titulo, icono: o.icono, tam: o.tam,
      cuerpo: '<div class="small text-body-secondary mb-3">' + o.sub + '</div><form id="fAccion" novalidate>' + o.cuerpo +
        '<div class="alert alert-danger py-2 small d-none mt-3 mb-0" data-error></div></form>',
      pie: '<button type="button" class="btn btn-light" data-bs-dismiss="modal" data-volver>Cancelar</button><button type="submit" form="fAccion" class="btn btn-primary px-4" data-guardar><i class="fa-solid fa-check me-2"></i>' + o.boton + '</button>',
      alMostrar: o.alMostrar
    });
    let hecho = false;
    m.$('[data-volver]').addEventListener('click', () => { if (!hecho) volver(o.eq, o.uid); });
    m.$('#fAccion').addEventListener('submit', async e => {
      e.preventDefault();
      const err = m.$('[data-error]');
      const btn = m.$('[data-guardar]');
      try {
        const d = UI.leerForm(e.target);
        const msg = o.validar ? o.validar(d) : '';
        if (msg) { err.textContent = msg; err.classList.remove('d-none'); return; }
        err.classList.add('d-none');
        UI.cargando(btn, true, 'Guardando…');
        await o.enviar(d, m);
        hecho = true;
        m.cerrar();
        UI.toast(o.ok);
        volver(o.eq, o.uid);
      } catch (ex) { err.textContent = ex.message; err.classList.remove('d-none'); }
      finally { UI.cargando(btn, false); }
    });
    return m;
  }

  const desc = us => us.length === 1 ? esc(equipo(us[0].EquipoID).Nombre) + ' · <b>' + esc(us[0].CodigoUnidad) + '</b>' : '<b>' + us.length + ' unidades</b> de ' + esc(equipo(us[0].EquipoID).Nombre);

  function formNota(u, eq) {
    let fotos;
    const m = modalAccion({
      titulo: 'Registrar nota / condición', icono: 'fa-clipboard', tam: 'lg', eq: eq, uid: u.ID, sub: desc([u]), boton: 'Guardar nota', ok: 'Nota registrada',
      cuerpo: '<div class="row g-3"><div class="col-sm-5"><label class="form-label">Estado</label><select name="Estado" class="form-select">' +
        lista('ESTADOS_EQUIPO').map(x => '<option' + (x === u.Estado ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select></div>' +
        '<div class="col-12"><label class="form-label">Condición / observación *</label><textarea name="Nota" class="form-control" rows="3" maxlength="1000" placeholder="Describe el estado físico, fallas, mantenimiento realizado…"></textarea></div>' +
        '<div class="col-12" data-fotos></div><div class="col-12 small text-body-secondary d-none" data-prog></div></div>',
      validar: d => d.Nota ? '' : 'Describe la condición u observación.',
      enviar: async (d, mm) => {
        const prog = mm.$('[data-prog]');
        if (fotos.pendientes()) prog.classList.remove('d-none');
        fotos.bloquear(true);
        try {
          const ids = await fotos.subir('equipos', u.ID, (h, t) => { prog.textContent = 'Subiendo fotos… ' + h + ' de ' + t; });
          aplicarUnidades([await API.call('unidadNota', { ID: u.ID, Estado: d.Estado, Nota: d.Nota, Fotos: ids })]);
        } finally { fotos.bloquear(false); }
      }
    });
    fotos = UI.selectorFotos(m.$('[data-fotos]'), { max: Number(cfg().MAX_FOTOS_TAREA) || 10, titulo: 'Fotos (opcional)', vacio: 'Sin fotos', prefijo: 'condicion' });
  }

  function formUbicar(us, eq) {
    const u0 = us[0];
    modalAccion({
      titulo: 'Cambiar ubicación', icono: 'fa-location-dot', eq: eq, uid: us.length === 1 ? u0.ID : '', sub: desc(us), boton: 'Guardar ubicación', ok: 'Ubicación actualizada',
      cuerpo: '<div class="row g-3"><div class="col-12"><label class="form-label">Sede *</label><select name="SedeID" class="form-select">' + UI.opciones(App.estado.catalogos.sedes, u0.SedeID) + '</select></div>' +
        '<div class="col-12"><label class="form-label">Ubicación exacta</label><input name="Ubicacion" class="form-control" maxlength="200" value="' + esc(us.length === 1 ? u0.Ubicacion : '') + '" placeholder="Ej. Taller, estante B"></div>' +
        '<div class="col-12"><label class="form-label">Nota</label><input name="Nota" class="form-control" maxlength="300" placeholder="Opcional: motivo del traslado"></div></div>',
      validar: d => d.SedeID ? '' : 'Selecciona la sede.',
      enviar: async d => aplicarUnidades(await API.call('unidadUbicar', Object.assign({ IDs: us.map(u => u.ID) }, d)))
    });
  }

  function formAsignar(us, eq) {
    modalAccion({
      titulo: 'Reasignar responsable', icono: 'fa-user-tag', eq: eq, uid: us.length === 1 ? us[0].ID : '', sub: desc(us) +
        (us.length === 1 ? '<br>Responsable actual: <b>' + esc(nombreU(us[0].ResponsableID)) + '</b>' : ''), boton: 'Reasignar', ok: 'Responsable actualizado',
      cuerpo: '<div class="row g-3"><div class="col-12"><label class="form-label">Nuevo responsable *</label><select name="ResponsableID" class="form-select">' + opcionesResponsables('') + '</select></div>' +
        '<div class="col-12"><label class="form-label">Motivo</label><input name="Motivo" class="form-control" maxlength="500" placeholder="Opcional: cambio de turno, préstamo, obra…"></div></div>',
      validar: d => !d.ResponsableID ? 'Selecciona el nuevo responsable.' : (us.every(u => u.ResponsableID === d.ResponsableID) ? 'Ya es el responsable actual.' : ''),
      enviar: async d => {
        const r = await API.call('unidadAsignar', Object.assign({ IDs: us.map(u => u.ID) }, d));
        if (!datos.nombres[d.ResponsableID]) datos.nombres[d.ResponsableID] = { Nombres: App.nombreDe('usuarios', d.ResponsableID) };
        aplicarUnidades(r);
      }
    });
  }

  function formEditarUnidad(u, eq) {
    modalAccion({
      titulo: 'Editar unidad', icono: 'fa-pen', eq: eq, uid: u.ID, sub: desc([u]), boton: 'Guardar', ok: 'Unidad actualizada',
      cuerpo: '<div class="row g-3"><div class="col-sm-6"><label class="form-label">Código de la unidad *</label><input name="CodigoUnidad" class="form-control text-uppercase" maxlength="30" value="' + esc(u.CodigoUnidad) + '"></div>' +
        '<div class="col-sm-6"><label class="form-label">N° de serie</label><input name="Serie" class="form-control" maxlength="100" value="' + esc(u.Serie || '') + '"></div></div>',
      validar: d => d.CodigoUnidad ? '' : 'El código es obligatorio.',
      enviar: async d => aplicarUnidades([await API.call('unidadEditar', Object.assign({ ID: u.ID }, d))])
    });
  }

  async function baja(u, eq) {
    const motivo = await UI.pedirTexto({ titulo: 'Dar de baja ' + u.CodigoUnidad, etiqueta: 'Motivo de la baja', placeholder: 'Ej. Dañado sin reparación, extraviado, obsoleto…', confirmar: 'Dar de baja', icono: 'warning' });
    if (motivo === null) { volver(eq, u.ID); return; }
    try { aplicarUnidades([await API.call('unidadBaja', { ID: u.ID, Motivo: motivo })]); UI.toast('Unidad dada de baja'); }
    catch (ex) { UI.toast(ex.message, 'danger'); }
    volver(eq, u.ID);
  }

  async function reactivar(u, eq) {
    if (!await UI.confirmar({ titulo: '¿Reactivar ' + u.CodigoUnidad + '?', texto: 'Volverá a estar disponible en el inventario.', confirmar: 'Reactivar' })) { volver(eq, u.ID); return; }
    try { aplicarUnidades([await API.call('unidadReactivar', { ID: u.ID })]); UI.toast('Unidad reactivada'); }
    catch (ex) { UI.toast(ex.message, 'danger'); }
    volver(eq, u.ID);
  }

  /* ============================================================
     HISTORIAL
     ============================================================ */
  function historial(u, eq) {
    const m = UI.modal({
      titulo: 'Historial · ' + u.CodigoUnidad, icono: 'fa-clock-rotate-left', tam: 'lg',
      cuerpo: '<div class="small text-body-secondary mb-3">' + esc(equipo(u.EquipoID).Nombre) + (u.Serie ? ' · S/N ' + esc(u.Serie) : '') + '</div><div data-cuerpo>' + UI.skeleton(4) + '</div>',
      pie: '<button type="button" class="btn btn-light me-auto" data-volver><i class="fa-solid fa-arrow-left me-2"></i>Volver</button><button type="button" class="btn btn-primary" data-bs-dismiss="modal">Cerrar</button>'
    });
    m.$('[data-volver]').addEventListener('click', () => { m.cerrar(); volver(eq, u.ID); });
    API.leer('unidadHistorial', { ID: u.ID }).then(h => {
      const nom = id => (h.nombres[id] && h.nombres[id].Nombres) || nombreU(id);
      m.$('[data-cuerpo]').innerHTML = h.lista.length ? '<ul class="timeline">' + h.lista.map(x => {
        const ic = ICONOS_HIST[x.Tipo] || ['fa-circle', 'ok'];
        return '<li class="' + ic[1] + '"><span class="tl-ico"><i class="fa-solid ' + ic[0] + '"></i></span><div class="flex-grow-1 min-w-0"><div class="small fw-semibold">' + esc(TITULOS_HIST[x.Tipo] || x.Tipo) + '</div>' +
          '<div class="small">' + esc(x.Detalle) + '</div><div class="text-body-secondary" style="font-size:.75rem">' + UI.fecha(x.Creado, true) + ' · ' + esc(nom(x.UsuarioID)) + '</div>' +
          (x.Fotos && x.Fotos.length ? '<div class="mt-2" style="max-width:420px">' + UI.galeriaFotos(x.Fotos) + '</div>' : '') + '</div></li>';
      }).join('') + '</ul>' : UI.vacio('fa-clock-rotate-left', 'Sin historial', '');
    }).catch(ex => { m.$('[data-cuerpo]').innerHTML = '<div class="alert alert-danger small">' + esc(ex.message) + '</div>'; });
  }

  /* ============================================================
     ETIQUETAS QR (carga la librería solo cuando se necesita)
     ============================================================ */
  let qrPromesa = null;
  function cargarQR() {
    if (window.qrcode) return Promise.resolve();
    if (!qrPromesa) qrPromesa = new Promise((ok, mal) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';
      s.onload = ok;
      s.onerror = () => { qrPromesa = null; mal(new Error('No se pudo cargar el generador de QR. Revisa tu conexión.')); };
      document.head.appendChild(s);
    });
    return qrPromesa;
  }

  function urlUnidad(u) {
    const base = (cfg().APP_URL || (location.origin + location.pathname)).replace(/#.*$/, '');
    return base + '#/equipos?id=' + encodeURIComponent(u.ID);
  }

  async function etiquetas(us) {
    if (!us.length) return;
    const ventana = window.open('', '_blank');
    if (!ventana) { UI.toast('Permite las ventanas emergentes para imprimir las etiquetas', 'warning'); return; }
    ventana.document.write('<p style="font-family:sans-serif;padding:20px">Generando etiquetas…</p>');
    try {
      await cargarQR();
      const empresa = cfg().EMPRESA_NOMBRE || '';
      const svg = txt => { const q = window.qrcode(0, 'M'); q.addData(txt); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); };
      const html = '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Etiquetas QR</title><style>' +
        'body{font-family:Inter,Arial,sans-serif;margin:0;padding:12mm;color:#0f172a}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6mm}' +
        '.et{border:1px dashed #94a3b8;border-radius:3mm;padding:4mm;display:flex;gap:3mm;align-items:center;break-inside:avoid}.et svg{width:28mm;height:28mm;flex-shrink:0}' +
        '.emp{font-size:7pt;color:#64748b;text-transform:uppercase;letter-spacing:.04em}.nom{font-size:9pt;font-weight:700;margin:1mm 0}.cod{font-size:12pt;font-weight:800;letter-spacing:.02em}.ser{font-size:7.5pt;color:#475569}' +
        '.bar{display:flex;justify-content:space-between;align-items:center;margin-bottom:8mm}button{padding:8px 16px;font-size:14px;border-radius:8px;border:0;background:#2563eb;color:#fff;cursor:pointer}' +
        '@media print{.bar{display:none}body{padding:8mm}}</style></head><body><div class="bar"><b>' + us.length + ' etiqueta(s)</b><button onclick="print()">Imprimir</button></div><div class="grid">' +
        us.map(u => '<div class="et">' + svg(urlUnidad(u)) + '<div><div class="emp">' + esc(empresa) + '</div><div class="nom">' + esc(equipo(u.EquipoID).Nombre) + '</div>' +
          '<div class="cod">' + esc(u.CodigoUnidad) + '</div>' + (u.Serie ? '<div class="ser">S/N ' + esc(u.Serie) + '</div>' : '') + '</div></div>').join('') +
        '</div><script>setTimeout(function(){print()},400)<\/script></body></html>';
      ventana.document.open();
      ventana.document.write(html);
      ventana.document.close();
    } catch (ex) {
      ventana.close();
      UI.toast(ex.message, 'danger');
    }
  }

  /* ============================================================
     VISTA
     ============================================================ */
  App.registrar('equipos', {
    render(el, ctx) {
      vivo = ctx.vivo;
      el.innerHTML = '<div id="eqVista"><div class="cab-vista"><div><h3>Equipos y herramientas</h3><p>Inventario por unidad: responsable, ubicación, condición e historial.</p></div>' +
        (App.puede('equipos', 'crear') ? '<button type="button" class="btn btn-primary" data-nuevo-eq><i class="fa-solid fa-plus me-2"></i>Nuevo equipo</button>' : '') + '</div>' +
        '<div class="toolbar"><div class="input-group buscador"><span class="input-group-text bg-transparent"><i class="fa-solid fa-magnifying-glass text-body-secondary"></i></span>' +
        '<input id="eqBuscar" type="search" class="form-control" placeholder="Buscar por nombre, código, serie o responsable" value="' + esc(filtros.q) + '"></div>' +
        '<select id="eqSede" class="form-select">' + UI.opciones(App.estado.catalogos.sedes, filtros.sede, 'Todas las sedes') + '</select>' +
        '<select id="eqCat" class="form-select"><option value="">Todas las categorías</option>' + lista('CATEGORIAS_EQUIPOS').map(c => '<option' + (c === filtros.cat ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' +
        '<select id="eqEstado" class="form-select"><option value="">Todos los estados</option>' + lista('ESTADOS_EQUIPO').map(c => '<option' + (c === filtros.estado ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select>' +
        '<button type="button" class="btn btn-light" id="eqCsv"><i class="fa-solid fa-file-csv me-1"></i>Exportar</button></div>' +
        '<div id="eqVistas" class="chips-filtro mb-3"></div><div id="eqResumen" class="small text-body-secondary mb-2"></div><div id="eqCuerpo">' + UI.skeletonCards(6) + '</div></div>';
      const raiz = document.getElementById('eqVista');
      raiz.addEventListener('click', e => {
        if (e.target.closest('[data-nuevo-eq]')) { formEquipo(null); return; }
        const v = e.target.closest('[data-vista]');
        if (v) { filtros.vista = v.dataset.vista; pintar(); return; }
        const c = e.target.closest('[data-eq]');
        if (c) { const eq = datos.equipos.find(x => x.ID === c.dataset.eq); if (eq) detalle(eq); }
      });
      raiz.addEventListener('keydown', e => { const c = e.target.closest('[data-eq]'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); c.click(); } });
      document.getElementById('eqBuscar').addEventListener('input', UI.debounce(e => { filtros.q = e.target.value.trim(); pintar(); }, 180));
      document.getElementById('eqSede').addEventListener('change', e => { filtros.sede = e.target.value; pintar(); });
      document.getElementById('eqCat').addEventListener('change', e => { filtros.cat = e.target.value; pintar(); });
      document.getElementById('eqEstado').addEventListener('change', e => { filtros.estado = e.target.value; pintar(); });
      document.getElementById('eqCsv').addEventListener('click', exportar);

      // Enlaces desde notificaciones o QR: ?id=UNI-… (unidad) o ?id=EQP-… (ficha)
      let abierto = false;
      const abrir = () => {
        const id = ctx.query && ctx.query.id;
        if (!id || abierto) return;
        const u = datos.unidades.find(x => x.ID === id);
        const eq = u ? datos.equipos.find(x => x.ID === u.EquipoID) : datos.equipos.find(x => x.ID === id);
        if (eq) { abierto = true; detalle(eq, u ? u.ID : ''); }
      };
      API.swr('equiposListar', {}, d => { datos = d; if (!vivo()) return; pintar(); abrir(); })
        .then(() => { if (vivo() && ctx.query && ctx.query.id && !abierto) UI.toast('El equipo no existe o no tienes acceso a él.', 'warning'); })
        .catch(err => {
          if (!vivo()) return;
          if (API.getCache('equiposListar', {}) === null) document.getElementById('eqCuerpo').innerHTML = UI.errorBox(err.message);
          else UI.toast('No se pudo actualizar la lista: ' + err.message, 'warning');
        });
    }
  });
})();
