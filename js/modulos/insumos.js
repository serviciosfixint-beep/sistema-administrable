/* ============================================================
   Módulo: Inventario de insumos (Fase 3)
   Stock por sede · Ingresos · Salidas · Transferencias · Kardex
   ============================================================ */
(() => {
  const esc = UI.esc;
  const TIPOS = {
    INGRESO:       { txt: 'Ingreso', ico: 'fa-arrow-down', cls: 'c-verde', perm: 'ingreso', origen: false, destino: true,
                     motivos: ['Compra', 'Donación', 'Devolución', 'Ajuste de inventario', 'Inventario inicial'] },
    SALIDA:        { txt: 'Salida', ico: 'fa-arrow-up', cls: 'c-rojo', perm: 'salida', origen: true, destino: false,
                     motivos: ['Consumo', 'Uso en tarea', 'Merma', 'Vencimiento', 'Ajuste de inventario'] },
    TRANSFERENCIA: { txt: 'Transferencia', ico: 'fa-right-left', cls: 'c-azul', perm: 'transferir', origen: true, destino: true,
                     motivos: ['Reabastecimiento', 'Solicitud de sede', 'Redistribución'] }
  };
  const ESTADO_MOV = { 'Completado': 'b-activo', 'En tránsito': 'b-alerta', 'Recibido': 'b-activo', 'Rechazado': 'b-peligro' };

  let datos = { insumos: [], stock: {}, sedesPermitidas: null };
  let movs = { lista: [], nombres: {} };
  let tab = 'stock';
  let filtros = { q: '', cat: '', sede: '', bajo: false, tipo: '', mq: '' };
  let vivo = () => false;

  const cfg = () => App.estado.config;
  const lista = k => String(cfg()[k] || '').split(',').map(x => x.trim()).filter(Boolean);
  const sedesVisibles = () => App.estado.catalogos.sedes.filter(s => !datos.sedesPermitidas || datos.sedesPermitidas.indexOf(s.ID) >= 0);
  const puedeSede = id => !datos.sedesPermitidas || datos.sedesPermitidas.indexOf(id) >= 0;
  const insumo = id => datos.insumos.find(x => x.ID === id) || { Nombre: '(eliminado)', Unidad: '' };
  const sede = id => App.nombreDe('sedes', id);
  const nombreU = id => (movs.nombres[id] && movs.nombres[id].Nombres) || App.nombreDe('usuarios', id);
  const num = n => Number(n || 0).toLocaleString('es-PE', { maximumFractionDigits: 3 });

  function stockDe(id, sedeId) {
    const s = datos.stock[id] || {};
    if (sedeId) return Number(s[sedeId] || 0);
    return Object.keys(s).reduce((a, k) => a + Number(s[k] || 0), 0);
  }

  function nivel(i, cant) {
    const min = Number(i.StockMinimo || 0);
    if (cant <= 0) return { cls: 'b-peligro', txt: 'Sin stock' };
    if (min > 0 && cant < min) return { cls: 'b-alerta', txt: 'Bajo' };
    return { cls: 'b-activo', txt: 'Normal' };
  }

  function porRecibir(m) {
    return m.Tipo === 'TRANSFERENCIA' && m.Estado === 'En tránsito' && App.puede('insumos', 'recibir') && puedeSede(m.SedeDestino);
  }

  function guardarCaches() {
    API.setCache('insumosListar', {}, datos);
    API.setCache('movimientosListar', {}, movs);
  }

  /* ============================================================
     PESTAÑA STOCK
     ============================================================ */
  function filtrarStock() {
    const q = filtros.q.toLowerCase();
    return datos.insumos.filter(i => (i.Activo || App.puede('insumos', 'catalogo')) &&
      (!q || [i.Nombre, i.Codigo, i.Descripcion].join(' ').toLowerCase().indexOf(q) >= 0) &&
      (!filtros.cat || i.Categoria === filtros.cat) &&
      (!filtros.bajo || (i.Activo && nivel(i, stockDe(i.ID, filtros.sede)).txt !== 'Normal')))
      .sort((a, b) => (b.Activo ? 1 : 0) - (a.Activo ? 1 : 0));
  }

  function pintarStock() {
    const cont = document.getElementById('insCuerpo');
    if (!cont) return;
    const filas = filtrarStock();
    const sedes = sedesVisibles();
    const bajos = datos.insumos.filter(i => i.Activo && nivel(i, stockDe(i.ID, filtros.sede)).txt !== 'Normal').length;
    document.getElementById('insResumen').innerHTML = filas.length + ' insumo(s)' + (bajos ? ' · <span class="text-danger fw-semibold">' + bajos + ' con stock bajo o agotado</span>' : '');
    if (!filas.length) {
      cont.innerHTML = '<div class="card-sa">' + UI.vacio('fa-boxes-stacked', datos.insumos.length ? 'Sin resultados' : 'Aún no hay insumos en el catálogo',
        datos.insumos.length ? 'Prueba con otros filtros.' : (App.puede('insumos', 'catalogo') ? 'Registra los insumos que maneja tu empresa.' : 'Pide al responsable de almacén que registre el catálogo.'),
        !datos.insumos.length && App.puede('insumos', 'catalogo') ? '<button type="button" class="btn btn-primary" data-acc="nuevo-insumo"><i class="fa-solid fa-plus me-2"></i>Nuevo insumo</button>' : '') + '</div>';
      return;
    }
    cont.innerHTML = '<div class="card-sa"><div class="table-responsive overflow-visible"><table class="table tabla-sa tabla-resp"><thead><tr>' +
      '<th>Insumo</th><th>Categoría</th><th class="text-end">Stock' + (filtros.sede ? ' · ' + esc(sede(filtros.sede)) : '') + '</th><th class="text-end">Mínimo</th><th>Estado</th><th></th></tr></thead><tbody>' +
      filas.map(i => {
        const cant = stockDe(i.ID, filtros.sede);
        const nv = nivel(i, cant);
        const detalle = !filtros.sede && sedes.length > 1 ? '<div class="small text-body-secondary">' + sedes.map(s => esc(s.Nombre) + ': ' + num(stockDe(i.ID, s.ID))).join(' · ') + '</div>' : '';
        return '<tr class="' + (i.Activo ? '' : 'opacity-50') + '"><td class="td-principal"><div class="d-flex align-items-center gap-3">' +
          (i.FotoID ? '<img src="' + UI.thumb(i.FotoID, 120) + '" class="ins-foto" alt="" loading="lazy">' : '<span class="ins-foto ins-ico"><i class="fa-solid fa-box"></i></span>') +
          '<div class="min-w-0"><div class="fw-semibold text-truncate">' + esc(i.Nombre) + (i.Activo ? '' : ' <span class="badge-estado b-inactivo">Inactivo</span>') + '</div>' +
          '<div class="small text-body-secondary">' + esc(i.Codigo) + '</div>' + detalle + '</div></div></td>' +
          '<td data-label="Categoría">' + esc(i.Categoria || '—') + '</td>' +
          '<td data-label="Stock" class="text-end"><span><span class="fw-bold fs-6">' + num(cant) + '</span> <span class="small text-body-secondary">' + esc(i.Unidad) + '</span></span></td>' +
          '<td data-label="Mínimo" class="text-end small">' + (Number(i.StockMinimo) ? num(i.StockMinimo) : '—') + '</td>' +
          '<td data-label="Estado"><span class="badge-estado ' + nv.cls + '">' + nv.txt + '</span></td>' +
          '<td class="td-acciones text-end"><div class="dropdown"><button class="btn btn-icono btn-sm" data-bs-toggle="dropdown" aria-label="Acciones"><i class="fa-solid fa-ellipsis-vertical"></i></button>' +
          '<ul class="dropdown-menu dropdown-menu-end shadow"><li><button class="dropdown-item" data-acc="kardex" data-id="' + i.ID + '"><i class="fa-solid fa-clock-rotate-left me-2"></i>Ver kardex</button></li>' +
          (App.puede('insumos', 'catalogo') ? '<li><button class="dropdown-item" data-acc="editar-insumo" data-id="' + i.ID + '"><i class="fa-regular fa-pen-to-square me-2"></i>Editar</button></li>' +
            '<li><button class="dropdown-item" data-acc="estado-insumo" data-id="' + i.ID + '"><i class="fa-solid ' + (i.Activo ? 'fa-toggle-off' : 'fa-toggle-on') + ' me-2"></i>' + (i.Activo ? 'Desactivar' : 'Activar') + '</button></li>' : '') +
          '</ul></div></td></tr>';
      }).join('') + '</tbody></table></div></div>';
  }

  function exportarStock() {
    const sedes = sedesVisibles();
    const filas = [['Código', 'Insumo', 'Categoría', 'Unidad', 'Stock mínimo'].concat(sedes.map(s => 'Stock ' + s.Nombre), ['Stock total', 'Estado'])];
    filtrarStock().forEach(i => {
      const total = stockDe(i.ID);
      filas.push([i.Codigo, i.Nombre, i.Categoria, i.Unidad, i.StockMinimo].concat(sedes.map(s => stockDe(i.ID, s.ID)), [total, nivel(i, total).txt]));
    });
    UI.descargarCSV('stock_insumos_' + new Date().toISOString().slice(0, 10) + '.csv', filas);
  }

  /* ============================================================
     PESTAÑA MOVIMIENTOS
     ============================================================ */
  function filtrarMovs() {
    const q = filtros.mq.toLowerCase();
    return movs.lista.filter(m => (!filtros.tipo || (filtros.tipo === 'RECIBIR' ? porRecibir(m) : m.Tipo === filtros.tipo)) &&
      (!filtros.sede || m.SedeOrigen === filtros.sede || m.SedeDestino === filtros.sede) &&
      (!q || [m.Motivo, m.Observacion, nombreU(m.UsuarioID)].concat((m.Items || []).map(it => insumo(it.InsumoID).Nombre)).join(' ').toLowerCase().indexOf(q) >= 0));
  }

  function rutaSedes(m) {
    if (m.Tipo === 'INGRESO') return '<i class="fa-solid fa-arrow-right-to-bracket me-1"></i>' + esc(sede(m.SedeDestino));
    if (m.Tipo === 'SALIDA') return '<i class="fa-solid fa-arrow-right-from-bracket me-1"></i>' + esc(sede(m.SedeOrigen));
    return esc(sede(m.SedeOrigen)) + ' <i class="fa-solid fa-arrow-right mx-1"></i> ' + esc(sede(m.SedeDestino));
  }

  function pintarMovs() {
    const cont = document.getElementById('insCuerpo');
    if (!cont) return;
    const pend = movs.lista.filter(porRecibir).length;
    const chips = [['', 'Todos'], ['INGRESO', 'Ingresos'], ['SALIDA', 'Salidas'], ['TRANSFERENCIA', 'Transferencias'], ['RECIBIR', 'Por recibir']];
    document.getElementById('insChips').innerHTML = chips.map(c => '<button type="button" class="filtro-chip' + (filtros.tipo === c[0] ? ' active' : '') +
      (c[0] === 'RECIBIR' && pend ? ' peligro' : '') + '" data-tipo="' + c[0] + '">' + c[1] + (c[0] === 'RECIBIR' ? ' <span>' + pend + '</span>' : '') + '</button>').join('');
    const filas = filtrarMovs();
    document.getElementById('insResumen').textContent = filas.length + ' movimiento(s)';
    if (!filas.length) {
      cont.innerHTML = '<div class="card-sa">' + UI.vacio('fa-right-left', movs.lista.length ? 'Sin resultados' : 'Aún no hay movimientos', movs.lista.length ? 'Prueba con otros filtros.' : 'Registra un ingreso para empezar a controlar el stock.') + '</div>';
      return;
    }
    cont.innerHTML = '<div class="lista-movs">' + filas.map(m => {
      const t = TIPOS[m.Tipo] || TIPOS.INGRESO;
      const items = m.Items || [];
      const resumen = items.slice(0, 3).map(it => esc(insumo(it.InsumoID).Nombre) + ' (' + num(it.Cantidad) + ')').join(', ') + (items.length > 3 ? ' y ' + (items.length - 3) + ' más' : '');
      const nf = (m.Fotos || []).length + (m.FotosDoc || []).length;
      return '<div class="card-sa mov-item' + (porRecibir(m) ? ' por-recibir' : '') + '" data-mov="' + esc(m.ID) + '" role="button" tabindex="0">' +
        '<div class="kpi-ico ' + t.cls + '" style="width:44px;height:44px;font-size:1rem"><i class="fa-solid ' + t.ico + '"></i></div>' +
        '<div class="flex-grow-1 min-w-0"><div class="d-flex flex-wrap align-items-center gap-2"><span class="fw-bold">' + t.txt + '</span>' +
        '<span class="badge-estado ' + (ESTADO_MOV[m.Estado] || 'b-info') + '">' + esc(m.Estado) + '</span>' +
        '<span class="small text-body-secondary">' + rutaSedes(m) + '</span></div>' +
        '<div class="small text-truncate mt-1">' + resumen + '</div>' +
        '<div class="small text-body-secondary mt-1"><i class="fa-regular fa-user me-1"></i>' + esc(nombreU(m.UsuarioID)) + ' · ' + esc(m.Motivo) +
        (nf ? ' · <i class="fa-regular fa-image ms-1 me-1"></i>' + nf : '') + '</div></div>' +
        '<div class="text-end small text-body-secondary flex-shrink-0">' + UI.relativo(m.Creado) + '</div></div>';
    }).join('') + '</div>';
  }

  function exportarMovs() {
    const filas = [['Fecha', 'Tipo', 'Estado', 'Sede origen', 'Sede destino', 'Código', 'Insumo', 'Cantidad', 'Unidad', 'Motivo', 'Motivo ítem', 'Observación', 'Usuario']];
    filtrarMovs().forEach(m => (m.Items || []).forEach(it => {
      const i = insumo(it.InsumoID);
      filas.push([UI.fecha(m.Creado, true), TIPOS[m.Tipo].txt, m.Estado, m.SedeOrigen ? sede(m.SedeOrigen) : '', m.SedeDestino ? sede(m.SedeDestino) : '',
        i.Codigo || '', i.Nombre, it.Cantidad, i.Unidad, m.Motivo, it.Motivo || '', m.Observacion || '', nombreU(m.UsuarioID)]);
    }));
    UI.descargarCSV('movimientos_insumos_' + new Date().toISOString().slice(0, 10) + '.csv', filas);
  }

  function pintar() {
    if (tab === 'stock') pintarStock(); else pintarMovs();
    const b = document.getElementById('insBadgeRecibir');
    if (b) { const n = movs.lista.filter(porRecibir).length; b.textContent = n; b.classList.toggle('d-none', !n); }
  }

  /* ============================================================
     FORMULARIO DE INSUMO (catálogo)
     ============================================================ */
  function formInsumo(i) {
    const nuevo = !i;
    i = i || { Unidad: lista('UNIDADES_MEDIDA')[0] || 'Unidad', StockMinimo: 0 };
    const opc = (arr, v) => arr.concat(v && arr.indexOf(v) < 0 ? [v] : []).map(x => '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>').join('');
    let foto = null;
    const m = UI.modal({
      titulo: nuevo ? 'Nuevo insumo' : 'Editar insumo', icono: 'fa-box', tam: 'lg',
      cuerpo: '<form id="fInsumo" novalidate><div class="row g-3"><div class="col-md-8"><div class="row g-3">' +
        '<div class="col-sm-8"><label class="form-label">Nombre *</label><input name="Nombre" class="form-control" maxlength="120" value="' + esc(i.Nombre || '') + '"></div>' +
        '<div class="col-sm-4"><label class="form-label">Código</label><input name="Codigo" class="form-control text-uppercase" maxlength="30" placeholder="Automático" value="' + esc(i.Codigo || '') + '"></div>' +
        '<div class="col-sm-6"><label class="form-label">Categoría</label><select name="Categoria" class="form-select"><option value="">Sin categoría</option>' + opc(lista('CATEGORIAS_INSUMOS'), i.Categoria) + '</select></div>' +
        '<div class="col-sm-3"><label class="form-label">Unidad</label><select name="Unidad" class="form-select">' + opc(lista('UNIDADES_MEDIDA'), i.Unidad) + '</select></div>' +
        '<div class="col-sm-3"><label class="form-label">Stock mínimo</label><input name="StockMinimo" type="number" min="0" step="any" class="form-control" value="' + esc(i.StockMinimo || 0) + '"></div>' +
        '<div class="col-12"><label class="form-label">Descripción</label><textarea name="Descripcion" class="form-control" rows="2" maxlength="1000">' + esc(i.Descripcion || '') + '</textarea></div>' +
        '</div></div><div class="col-md-4 text-center"><label class="form-label d-block">Foto</label><div class="logo-box mx-auto mb-2" style="width:140px;height:140px">' +
        '<img data-prev src="' + (i.FotoID ? UI.thumb(i.FotoID, 300) : 'icons/icon-192.png') + '" alt=""></div>' +
        '<input type="file" accept="image/*" class="d-none" data-file><button type="button" class="btn btn-soft btn-sm" data-elegir><i class="fa-solid fa-camera me-2"></i>Elegir foto</button></div>' +
        '<div class="col-12"><div class="alert alert-danger py-2 small d-none mb-0" data-error></div></div></div></form>',
      pie: '<button type="button" class="btn btn-light" data-bs-dismiss="modal">Cancelar</button><button type="submit" form="fInsumo" class="btn btn-primary px-4" data-guardar><i class="fa-solid fa-floppy-disk me-2"></i>Guardar</button>',
      alMostrar: el => el.querySelector('[name=Nombre]').focus()
    });
    m.$('[data-elegir]').addEventListener('click', () => m.$('[data-file]').click());
    m.$('[data-file]').addEventListener('change', async e => {
      const f = e.target.files[0];
      if (!f) return;
      try { foto = await UI.comprimirImagen(f, { max: 800, calidad: 0.8 }); m.$('[data-prev]').src = foto; } catch (ex) { UI.toast(ex.message, 'warning'); }
    });
    m.$('#fInsumo').addEventListener('submit', async e => {
      e.preventDefault();
      const d = UI.leerForm(e.target);
      const err = m.$('[data-error]');
      if (!d.Nombre) { err.textContent = 'Ingresa el nombre del insumo.'; err.classList.remove('d-none'); return; }
      if (datos.insumos.some(x => x.Nombre.toLowerCase() === d.Nombre.toLowerCase() && x.ID !== i.ID)) { err.textContent = 'Ya existe un insumo con ese nombre.'; err.classList.remove('d-none'); return; }
      if (!nuevo) d.ID = i.ID;
      if (foto) d.foto = foto;
      const btn = m.$('[data-guardar]');
      UI.cargando(btn, true, 'Guardando…');
      try {
        const r = await API.call('insumoGuardar', d);
        const k = datos.insumos.findIndex(x => x.ID === r.ID);
        if (k >= 0) datos.insumos[k] = r; else datos.insumos.push(r);
        datos.insumos.sort((a, b) => a.Nombre.localeCompare(b.Nombre));
        guardarCaches();
        m.cerrar();
        if (vivo()) pintar();
        UI.toast(nuevo ? 'Insumo registrado (' + r.Codigo + ')' : 'Insumo actualizado');
      } catch (ex) { err.textContent = ex.message; err.classList.remove('d-none'); }
      finally { UI.cargando(btn, false); }
    });
  }

  async function estadoInsumo(i) {
    if (i.Activo && !await UI.confirmar({ titulo: '¿Desactivar ' + i.Nombre + '?', texto: 'No se podrá usar en nuevos movimientos. El historial se conserva.', confirmar: 'Desactivar', peligro: true })) return;
    const previo = Object.assign({}, i);
    i.Activo = !i.Activo;
    pintar();
    try { await API.call('insumoEstado', { ID: i.ID, Activo: i.Activo }); guardarCaches(); UI.toast(i.Activo ? 'Insumo activado' : 'Insumo desactivado'); }
    catch (ex) { Object.assign(i, previo); pintar(); UI.toast(ex.message, 'danger'); }
  }

  /* ============================================================
     FORMULARIO DE MOVIMIENTO
     ============================================================ */
  function formMovimiento(tipo) {
    const t = TIPOS[tipo];
    const visibles = sedesVisibles();
    const todas = App.estado.catalogos.sedes;
    const sedeIni = visibles.some(s => s.ID === App.estado.usuario.SedeID) ? App.estado.usuario.SedeID : (visibles[0] || {}).ID;
    const items = [];
    const m = UI.modal({
      titulo: 'Registrar ' + t.txt.toLowerCase(), icono: t.ico, tam: 'xl',
      cuerpo: '<form id="fMov" novalidate><div class="row g-3">' +
        (t.origen ? '<div class="col-md-4"><label class="form-label">' + (tipo === 'TRANSFERENCIA' ? 'Sede de origen *' : 'Sede *') + '</label><select name="SedeOrigen" class="form-select">' + UI.opciones(visibles, sedeIni) + '</select></div>' : '') +
        (t.destino ? '<div class="col-md-4"><label class="form-label">' + (tipo === 'TRANSFERENCIA' ? 'Sede de destino *' : 'Sede *') + '</label><select name="SedeDestino" class="form-select">' +
          UI.opciones(tipo === 'TRANSFERENCIA' ? todas.filter(s => s.ID !== sedeIni) : visibles, tipo === 'TRANSFERENCIA' ? '' : sedeIni, tipo === 'TRANSFERENCIA' ? 'Selecciona…' : '') + '</select></div>' : '') +
        '<div class="col-md-4"><label class="form-label">Motivo *</label><input name="Motivo" class="form-control" list="dlMotivos" maxlength="300" value="' + esc(t.motivos[0]) + '">' +
        '<datalist id="dlMotivos">' + t.motivos.map(x => '<option value="' + esc(x) + '">').join('') + '</datalist></div>' +
        '<div class="col-12"><label class="form-label">Insumos *</label><div class="buscar-ins position-relative"><div class="input-group"><span class="input-group-text bg-transparent"><i class="fa-solid fa-magnifying-glass"></i></span>' +
        '<input type="search" class="form-control" placeholder="Buscar insumo por nombre o código para agregar…" data-buscar autocomplete="off"></div><div class="resultados-ins d-none" data-resultados></div></div>' +
        '<div class="table-responsive mt-2"><table class="table tabla-sa tabla-items mb-0"><thead><tr><th>Insumo</th>' + (t.origen ? '<th class="text-end">Disponible</th>' : '') +
        '<th style="width:140px">Cantidad *</th><th>Motivo / detalle</th><th></th></tr></thead><tbody data-items></tbody></table></div></div>' +
        '<div class="col-12"><label class="form-label">Observación</label><textarea name="Observacion" class="form-control" rows="2" maxlength="2000" placeholder="Opcional: proveedor, N° de guía, estado de la mercadería…"></textarea></div>' +
        '<div class="col-md-7" data-fotos></div><div class="col-md-5" data-docs></div>' +
        '<div class="col-12 d-none" data-progreso><div class="d-flex justify-content-between small mb-1"><span data-prog-txt>Subiendo fotos…</span><span data-prog-pct>0%</span></div>' +
        '<div class="progress" style="height:8px"><div class="progress-bar progress-bar-striped progress-bar-animated" style="width:0%"></div></div></div>' +
        '<div class="col-12"><div class="alert alert-danger py-2 small d-none mb-0" data-error></div></div></div></form>',
      pie: '<button type="button" class="btn btn-light" data-bs-dismiss="modal">Cancelar</button><button type="submit" form="fMov" class="btn btn-primary px-4" data-guardar><i class="fa-solid fa-check me-2"></i>Registrar ' + t.txt.toLowerCase() + '</button>'
    });
    const f = m.$('#fMov');
    const fotos = UI.selectorFotos(m.$('[data-fotos]'), { max: Number(cfg().MAX_FOTOS_INSUMO) || 10, titulo: 'Fotos de los insumos', vacio: 'Sin fotos', prefijo: 'mov' });
    const docs = UI.selectorFotos(m.$('[data-docs]'), { max: Number(cfg().MAX_FOTOS_DOC) || 5, titulo: 'Foto del documento de referencia', vacio: 'Guía, factura, vale…', prefijo: 'doc' });
    const origen = () => (f.SedeOrigen ? f.SedeOrigen.value : '');

    function pintarItems() {
      const tb = m.$('[data-items]');
      if (!items.length) { tb.innerHTML = '<tr><td colspan="5" class="text-center text-body-secondary small py-4"><i class="fa-solid fa-box-open me-2"></i>Busca y agrega los insumos del movimiento</td></tr>'; return; }
      tb.innerHTML = items.map((it, k) => {
        const i = insumo(it.InsumoID);
        const disp = stockDe(it.InsumoID, origen());
        const excede = t.origen && Number(it.Cantidad) > disp;
        return '<tr><td><div class="fw-semibold small">' + esc(i.Nombre) + '</div><div class="text-body-secondary" style="font-size:.75rem">' + esc(i.Codigo) + ' · ' + esc(i.Unidad) + '</div></td>' +
          (t.origen ? '<td class="text-end small ' + (excede ? 'text-danger fw-bold' : '') + '">' + num(disp) + '</td>' : '') +
          '<td><input type="number" min="0" step="any" class="form-control form-control-sm' + (excede ? ' is-invalid' : '') + '" data-cant="' + k + '" value="' + esc(it.Cantidad) + '" inputmode="decimal"></td>' +
          '<td><input class="form-control form-control-sm" data-mot="' + k + '" maxlength="300" placeholder="Opcional" value="' + esc(it.Motivo) + '"></td>' +
          '<td class="text-end"><button type="button" class="btn btn-icono btn-sm text-danger" data-quitar-item="' + k + '" aria-label="Quitar"><i class="fa-regular fa-trash-can"></i></button></td></tr>';
      }).join('');
    }

    const buscar = m.$('[data-buscar]'), res = m.$('[data-resultados]');
    function mostrarResultados() {
      const q = buscar.value.trim().toLowerCase();
      const ya = items.map(x => x.InsumoID);
      const r = datos.insumos.filter(i => i.Activo && ya.indexOf(i.ID) < 0 && (!q || (i.Nombre + ' ' + i.Codigo).toLowerCase().indexOf(q) >= 0)).slice(0, 12);
      res.innerHTML = r.length ? r.map(i => '<button type="button" class="res-ins" data-agregar="' + i.ID + '"><span><b>' + esc(i.Nombre) + '</b> <small class="text-body-secondary">' + esc(i.Codigo) + '</small></span>' +
        '<small class="text-body-secondary">' + (t.origen ? 'Disp. ' + num(stockDe(i.ID, origen())) + ' ' : '') + esc(i.Unidad) + '</small></button>').join('')
        : '<div class="p-3 small text-body-secondary text-center">' + (datos.insumos.length ? 'Sin coincidencias' : 'No hay insumos en el catálogo') + '</div>';
      res.classList.remove('d-none');
    }
    buscar.addEventListener('focus', mostrarResultados);
    buscar.addEventListener('input', mostrarResultados);
    buscar.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const b = res.querySelector('[data-agregar]'); if (b) b.click(); } });
    m.el.addEventListener('click', e => {
      const a = e.target.closest('[data-agregar]');
      if (a) {
        items.push({ InsumoID: a.dataset.agregar, Cantidad: '', Motivo: '' });
        buscar.value = '';
        res.classList.add('d-none');
        pintarItems();
        const inp = m.$('[data-cant="' + (items.length - 1) + '"]');
        if (inp) inp.focus();
        return;
      }
      const q = e.target.closest('[data-quitar-item]');
      if (q) { items.splice(Number(q.dataset.quitarItem), 1); pintarItems(); return; }
      if (!e.target.closest('.buscar-ins')) res.classList.add('d-none');
    });
    m.$('[data-items]').addEventListener('input', e => {
      if (e.target.dataset.cant !== undefined) {
        const it = items[Number(e.target.dataset.cant)];
        it.Cantidad = e.target.value;
        const exc = t.origen && Number(it.Cantidad) > stockDe(it.InsumoID, origen());
        e.target.classList.toggle('is-invalid', exc);
      }
      if (e.target.dataset.mot !== undefined) items[Number(e.target.dataset.mot)].Motivo = e.target.value;
    });
    if (f.SedeOrigen) f.SedeOrigen.addEventListener('change', () => {
      if (tipo === 'TRANSFERENCIA') {
        const prev = f.SedeDestino.value;
        f.SedeDestino.innerHTML = UI.opciones(todas.filter(s => s.ID !== f.SedeOrigen.value), prev === f.SedeOrigen.value ? '' : prev, 'Selecciona…');
      }
      pintarItems();
    });
    pintarItems();

    f.addEventListener('submit', async e => {
      e.preventDefault();
      const d = UI.leerForm(f);
      const err = m.$('[data-error]');
      const lim = items.map(it => ({ InsumoID: it.InsumoID, Cantidad: Number(it.Cantidad), Motivo: String(it.Motivo || '').trim() }));
      let msg = '';
      if (t.origen && !d.SedeOrigen) msg = 'Selecciona la sede de origen.';
      else if (t.destino && !d.SedeDestino) msg = 'Selecciona la sede de destino.';
      else if (!d.Motivo) msg = 'Indica el motivo del movimiento.';
      else if (!lim.length) msg = 'Agrega al menos un insumo.';
      else if (lim.some(x => !(x.Cantidad > 0))) msg = 'Todas las cantidades deben ser mayores a cero.';
      else if (t.origen) {
        const ex = lim.find(x => x.Cantidad > stockDe(x.InsumoID, d.SedeOrigen));
        if (ex) msg = 'Stock insuficiente de "' + insumo(ex.InsumoID).Nombre + '" (disponible ' + num(stockDe(ex.InsumoID, d.SedeOrigen)) + ').';
      }
      if (msg) { err.textContent = msg; err.classList.remove('d-none'); return; }
      err.classList.add('d-none');

      const btn = m.$('[data-guardar]');
      const prog = m.$('[data-progreso]');
      const barra = prog.querySelector('.progress-bar');
      UI.cargando(btn, true, 'Registrando…');
      fotos.bloquear(true); docs.bloquear(true);
      try {
        const total = fotos.pendientes() + docs.pendientes();
        let base = 0;
        const avance = (h) => {
          const pct = Math.round((base + h) / total * 100);
          barra.style.width = pct + '%';
          m.$('[data-prog-pct]').textContent = pct + '%';
          m.$('[data-prog-txt]').textContent = 'Subiendo fotos… ' + (base + h) + ' de ' + total;
        };
        const ref = 'MOV-' + Date.now().toString(36).toUpperCase();
        if (total) prog.classList.remove('d-none');
        const idsFotos = await fotos.subir('insumos', ref, avance);
        base = idsFotos.length;
        const idsDocs = await docs.subir('insumos', ref, avance);
        if (total) m.$('[data-prog-txt]').textContent = 'Fotos subidas. Registrando movimiento…';
        const r = await API.call('movimientoRegistrar', Object.assign({ Tipo: tipo, Items: lim, Fotos: idsFotos, FotosDoc: idsDocs }, d));
        // Aplicar al stock local sin esperar recarga
        lim.forEach(x => {
          const s = datos.stock[x.InsumoID] = datos.stock[x.InsumoID] || {};
          if (t.origen) s[d.SedeOrigen] = Number(s[d.SedeOrigen] || 0) - x.Cantidad;
          if (tipo === 'INGRESO') s[d.SedeDestino] = Number(s[d.SedeDestino] || 0) + x.Cantidad;
        });
        Object.assign(movs.nombres, r.nombres || {});
        delete r.nombres;
        movs.lista.unshift(r);
        guardarCaches();
        m.cerrar();
        if (vivo()) pintar();
        UI.toast(t.txt + ' registrada' + (tipo === 'TRANSFERENCIA' ? ': queda en tránsito hasta que la sede de destino la reciba' : ''));
        refrescar();
      } catch (ex) {
        err.textContent = ex.message + (fotos.cantidad() + docs.cantidad() > fotos.pendientes() + docs.pendientes() ? ' Las fotos ya subidas se conservan; vuelve a intentar.' : '');
        err.classList.remove('d-none');
        fotos.bloquear(false); docs.bloquear(false);
      } finally { UI.cargando(btn, false); }
    });
  }

  /* ============================================================
     DETALLE DE MOVIMIENTO Y RECEPCIÓN
     ============================================================ */
  function detalleMov(mv) {
    const t = TIPOS[mv.Tipo];
    const recibir = porRecibir(mv);
    const m = UI.modal({
      titulo: t.txt + ' de insumos', icono: t.ico, tam: 'lg',
      cuerpo: '<div class="d-flex flex-wrap gap-2 align-items-center mb-3"><span class="badge-estado ' + (ESTADO_MOV[mv.Estado] || 'b-info') + '">' + esc(mv.Estado) + '</span>' +
        '<span class="small text-body-secondary">N° ' + esc(mv.ID) + '</span></div>' +
        '<div class="meta-grid mb-3">' +
        (mv.SedeOrigen ? '<div><span>Sede origen</span>' + esc(sede(mv.SedeOrigen)) + '</div>' : '') +
        (mv.SedeDestino ? '<div><span>Sede destino</span>' + esc(sede(mv.SedeDestino)) + '</div>' : '') +
        '<div><span>Registrado por</span>' + esc(nombreU(mv.UsuarioID)) + '</div><div><span>Fecha</span>' + UI.fecha(mv.Creado, true) + '</div>' +
        '<div><span>Motivo</span>' + esc(mv.Motivo) + '</div>' +
        (mv.FechaRecepcion ? '<div><span>' + (mv.Estado === 'Rechazado' ? 'Rechazado por' : 'Recibido por') + '</span>' + esc(nombreU(mv.RecibidoPor)) + '<br><small class="text-body-secondary">' + UI.fecha(mv.FechaRecepcion, true) + '</small></div>' : '') +
        '</div>' +
        '<div class="table-responsive mb-3"><table class="table tabla-sa mb-0"><thead><tr><th>Insumo</th><th class="text-end">Cantidad</th><th>Detalle</th></tr></thead><tbody>' +
        (mv.Items || []).map(it => { const i = insumo(it.InsumoID); return '<tr><td><div class="fw-semibold small">' + esc(i.Nombre) + '</div><div class="text-body-secondary" style="font-size:.75rem">' + esc(i.Codigo || '') + '</div></td>' +
          '<td class="text-end fw-bold">' + num(it.Cantidad) + ' <small class="text-body-secondary fw-normal">' + esc(i.Unidad) + '</small></td><td class="small">' + esc(it.Motivo || '—') + '</td></tr>'; }).join('') +
        '</tbody></table></div>' +
        (mv.Observacion ? '<div class="mb-3"><div class="small fw-semibold mb-1">Observación</div><div class="texto-largo small">' + esc(mv.Observacion) + '</div></div>' : '') +
        (mv.ObsRecepcion ? '<div class="alert ' + (mv.Estado === 'Rechazado' ? 'alert-danger' : 'alert-success') + ' small"><b>Recepción:</b> ' + esc(mv.ObsRecepcion) + '</div>' : '') +
        ((mv.Fotos || []).length ? '<div class="small fw-semibold mb-2">Fotos (' + mv.Fotos.length + ')</div>' + UI.galeriaFotos(mv.Fotos) : '') +
        ((mv.FotosDoc || []).length ? '<div class="small fw-semibold mb-2 mt-3">Documento de referencia (' + mv.FotosDoc.length + ')</div>' + UI.galeriaFotos(mv.FotosDoc) : '') +
        (mv.Estado === 'En tránsito' && !recibir ? '<div class="alert alert-warning small mt-3 mb-0"><i class="fa-solid fa-truck-fast me-2"></i>En tránsito: el stock se sumará a ' + esc(sede(mv.SedeDestino)) + ' cuando la sede confirme la recepción.</div>' : ''),
      pie: recibir ? '<button type="button" class="btn btn-outline-danger me-auto" data-acc="rechazar"><i class="fa-solid fa-ban me-2"></i>Rechazar</button>' +
        '<button type="button" class="btn btn-success" data-acc="recibir"><i class="fa-solid fa-check-double me-2"></i>Confirmar recepción</button>'
        : '<button type="button" class="btn btn-light" data-bs-dismiss="modal">Cerrar</button>'
    });
    m.el.addEventListener('click', async e => {
      const b = e.target.closest('[data-acc]');
      if (!b) return;
      const aceptar = b.dataset.acc === 'recibir';
      m.cerrar();
      let obs = '';
      if (aceptar) {
        const r = await Swal.fire({ title: 'Confirmar recepción', text: 'Verifica que las cantidades coincidan con lo enviado.', input: 'text', inputPlaceholder: 'Observación (opcional)',
          icon: 'question', showCancelButton: true, confirmButtonText: 'Confirmar', cancelButtonText: 'Cancelar', reverseButtons: true, buttonsStyling: false,
          customClass: { popup: 'sa-swal', confirmButton: 'btn btn-success px-4', cancelButton: 'btn btn-light px-4 me-2' } });
        if (!r.isConfirmed) return;
        obs = r.value || '';
      } else {
        obs = await UI.pedirTexto({ titulo: 'Rechazar transferencia', etiqueta: 'Motivo del rechazo', placeholder: 'El stock regresará a la sede de origen…', confirmar: 'Rechazar', icono: 'warning' });
        if (obs === null) return;
      }
      const k = movs.lista.findIndex(x => x.ID === mv.ID);
      const previo = Object.assign({}, mv);
      movs.lista[k] = Object.assign({}, mv, { Estado: aceptar ? 'Recibido' : 'Rechazado' });
      pintar();
      try {
        const r = await API.call('movimientoRecibir', { ID: mv.ID, Aceptar: aceptar, Observacion: obs });
        Object.assign(movs.nombres, r.nombres || {});
        delete r.nombres;
        movs.lista[movs.lista.findIndex(x => x.ID === mv.ID)] = r;
        (mv.Items || []).forEach(it => {
          const s = datos.stock[it.InsumoID] = datos.stock[it.InsumoID] || {};
          const dest = aceptar ? mv.SedeDestino : mv.SedeOrigen;
          if (!datos.sedesPermitidas || datos.sedesPermitidas.indexOf(dest) >= 0) s[dest] = Number(s[dest] || 0) + Number(it.Cantidad);
        });
        guardarCaches();
        if (vivo()) pintar();
        UI.toast(aceptar ? 'Recepción confirmada: el stock fue actualizado' : 'Transferencia rechazada: el stock regresó al origen');
      } catch (ex) {
        movs.lista[movs.lista.findIndex(x => x.ID === mv.ID)] = previo;
        if (vivo()) pintar();
        UI.toast(ex.message, 'danger');
      }
    });
  }

  /* ============================================================
     KARDEX
     ============================================================ */
  function kardex(i) {
    const sedes = sedesVisibles();
    const m = UI.modal({
      titulo: 'Kardex · ' + i.Nombre, icono: 'fa-clock-rotate-left', tam: 'xl',
      cuerpo: '<div class="d-flex flex-wrap gap-2 align-items-center justify-content-between mb-3"><div class="small text-body-secondary">' + esc(i.Codigo) + ' · ' + esc(i.Unidad) + '</div>' +
        '<div class="d-flex gap-2"><select class="form-select form-select-sm" data-sede style="min-width:200px">' + (sedes.length > 1 ? '<option value="">Todas las sedes</option>' : '') + UI.opciones(sedes, sedes.length === 1 ? sedes[0].ID : '') + '</select>' +
        '<button type="button" class="btn btn-sm btn-soft" data-csv><i class="fa-solid fa-file-csv me-1"></i>CSV</button></div></div><div data-cuerpo>' + UI.skeleton(4) + '</div>',
      pie: '<button type="button" class="btn btn-light" data-bs-dismiss="modal">Cerrar</button>'
    });
    let ultimo = null;
    const cargar = async () => {
      const sedeId = m.$('[data-sede]').value;
      m.$('[data-cuerpo]').innerHTML = UI.skeleton(4);
      try {
        const k = await API.leer('kardex', { InsumoID: i.ID, SedeID: sedeId });
        ultimo = k;
        const nom = id => (k.nombres[id] && k.nombres[id].Nombres) || nombreU(id);
        m.$('[data-cuerpo]').innerHTML = '<div class="d-flex gap-3 mb-3"><div class="card-sa kpi flex-fill"><div class="kpi-ico c-azul"><i class="fa-solid fa-scale-balanced"></i></div><div><div class="kpi-val">' + num(k.saldo) + '</div><div class="kpi-txt">Saldo ' + esc(i.Unidad) + '</div></div></div>' +
          '<div class="card-sa kpi flex-fill"><div class="kpi-ico c-verde"><i class="fa-solid fa-arrow-down"></i></div><div><div class="kpi-val">' + num(k.lineas.reduce((a, l) => a + l.Entrada, 0)) + '</div><div class="kpi-txt">Entradas</div></div></div>' +
          '<div class="card-sa kpi flex-fill"><div class="kpi-ico c-rojo"><i class="fa-solid fa-arrow-up"></i></div><div><div class="kpi-val">' + num(k.lineas.reduce((a, l) => a + l.Salida, 0)) + '</div><div class="kpi-txt">Salidas</div></div></div></div>' +
          (k.lineas.length ? '<div class="table-responsive"><table class="table tabla-sa tabla-resp mb-0"><thead><tr><th>Fecha</th><th>Movimiento</th><th>Sede</th><th class="text-end">Entrada</th><th class="text-end">Salida</th><th class="text-end">Saldo</th><th>Usuario / motivo</th></tr></thead><tbody>' +
            k.lineas.map(l => '<tr><td data-label="Fecha" class="small">' + UI.fecha(l.Fecha, true) + '</td><td data-label="Movimiento"><span class="badge-estado ' + (l.Entrada ? 'b-activo' : 'b-peligro') + '">' + esc(TIPOS[l.Tipo].txt) + (l.Detalle ? ' · ' + esc(l.Detalle) : '') + '</span></td>' +
              '<td data-label="Sede" class="small">' + esc(sede(l.SedeID)) + '</td><td data-label="Entrada" class="text-end text-success fw-semibold">' + (l.Entrada ? '+' + num(l.Entrada) : '') + '</td>' +
              '<td data-label="Salida" class="text-end text-danger fw-semibold">' + (l.Salida ? '−' + num(l.Salida) : '') + '</td><td data-label="Saldo" class="text-end fw-bold">' + num(l.Saldo) + '</td>' +
              '<td data-label="Usuario" class="small"><div>' + esc(nom(l.UsuarioID)) + '</div><div class="text-body-secondary">' + esc(l.Motivo || '') + '</div></td></tr>').join('') + '</tbody></table></div>'
            : UI.vacio('fa-clock-rotate-left', 'Sin movimientos', 'Este insumo aún no registra movimientos en la sede seleccionada.'));
      } catch (ex) { m.$('[data-cuerpo]').innerHTML = '<div class="alert alert-danger small">' + esc(ex.message) + '</div>'; }
    };
    m.$('[data-sede]').addEventListener('change', cargar);
    m.$('[data-csv]').addEventListener('click', () => {
      if (!ultimo) return;
      UI.descargarCSV('kardex_' + (i.Codigo || i.ID) + '.csv', [['Fecha', 'Movimiento', 'Detalle', 'Sede', 'Entrada', 'Salida', 'Saldo', 'Usuario', 'Motivo']]
        .concat(ultimo.lineas.slice().reverse().map(l => [UI.fecha(l.Fecha, true), TIPOS[l.Tipo].txt, l.Detalle || '', sede(l.SedeID), l.Entrada, l.Salida, l.Saldo, nombreU(l.UsuarioID), l.Motivo || ''])));
    });
    cargar();
  }

  /* ============================================================
     VISTA PRINCIPAL
     ============================================================ */
  function refrescar() {
    API.swr('insumosListar', {}, d => { datos = d; if (vivo()) pintar(); }).catch(() => { /* se mantiene la caché */ });
    API.swr('movimientosListar', {}, d => { movs = d; if (vivo()) pintar(); }).catch(() => { /* se mantiene la caché */ });
  }

  App.registrar('insumos', {
    render(el, ctx) {
      vivo = ctx.vivo;
      const acciones = Object.keys(TIPOS).filter(k => App.puede('insumos', TIPOS[k].perm));
      el.innerHTML = '<div id="insVista"><div class="cab-vista"><div><h3>Inventario de insumos</h3><p>Stock por sede, ingresos, salidas y transferencias.</p></div><div class="d-flex flex-wrap gap-2">' +
        (App.puede('insumos', 'catalogo') ? '<button type="button" class="btn btn-outline-primary" data-acc="nuevo-insumo"><i class="fa-solid fa-plus me-2"></i>Nuevo insumo</button>' : '') +
        (acciones.length ? '<div class="dropdown"><button type="button" class="btn btn-primary dropdown-toggle" data-bs-toggle="dropdown"><i class="fa-solid fa-dolly me-2"></i>Registrar movimiento</button>' +
          '<ul class="dropdown-menu dropdown-menu-end shadow">' + acciones.map(k => '<li><button class="dropdown-item py-2" data-mov-nuevo="' + k + '"><i class="fa-solid ' + TIPOS[k].ico + ' me-2 ' +
          (k === 'INGRESO' ? 'text-success' : k === 'SALIDA' ? 'text-danger' : 'text-primary') + '"></i>' + TIPOS[k].txt + '</button></li>').join('') + '</ul></div>' : '') +
        '</div></div>' +
        '<ul class="nav nav-pills tabs-sa mb-3"><li class="nav-item"><button type="button" class="nav-link' + (tab === 'stock' ? ' active' : '') + '" data-tab="stock"><i class="fa-solid fa-warehouse me-2"></i>Stock</button></li>' +
        '<li class="nav-item"><button type="button" class="nav-link' + (tab === 'movs' ? ' active' : '') + '" data-tab="movs"><i class="fa-solid fa-right-left me-2"></i>Movimientos <span id="insBadgeRecibir" class="badge rounded-pill bg-danger ms-1 d-none">0</span></button></li></ul>' +
        '<div class="toolbar"><div class="input-group buscador"><span class="input-group-text bg-transparent"><i class="fa-solid fa-magnifying-glass text-body-secondary"></i></span>' +
        '<input id="insBuscar" type="search" class="form-control" placeholder="Buscar…"></div>' +
        '<select id="insSede" class="form-select"></select><select id="insCat" class="form-select"></select>' +
        '<div class="form-check form-switch m-0 d-flex align-items-center gap-2" id="insBajoBox"><input class="form-check-input" type="checkbox" role="switch" id="insBajo"><label class="form-check-label small" for="insBajo">Solo stock bajo</label></div>' +
        '<button type="button" class="btn btn-light" id="insCsv" title="Exportar a Excel (CSV)"><i class="fa-solid fa-file-csv me-1"></i>Exportar</button></div>' +
        '<div id="insChips" class="chips-filtro mb-3"></div><div id="insResumen" class="small text-body-secondary mb-2"></div><div id="insCuerpo">' + UI.skeleton(6) + '</div></div>';

      const raiz = document.getElementById('insVista');
      const ajustarToolbar = () => {
        const esStock = tab === 'stock';
        const sedes = sedesVisibles();
        document.getElementById('insSede').innerHTML = (sedes.length > 1 ? '<option value="">Todas las sedes</option>' : '') + UI.opciones(sedes, filtros.sede);
        if (sedes.length === 1) filtros.sede = sedes[0].ID;
        document.getElementById('insSede').classList.toggle('d-none', sedes.length < 2 && !esStock);
        document.getElementById('insCat').innerHTML = '<option value="">Todas las categorías</option>' + lista('CATEGORIAS_INSUMOS').map(c => '<option' + (c === filtros.cat ? ' selected' : '') + '>' + esc(c) + '</option>').join('');
        document.getElementById('insCat').classList.toggle('d-none', !esStock);
        document.getElementById('insBajoBox').classList.toggle('d-none', !esStock);
        document.getElementById('insChips').classList.toggle('d-none', esStock);
        document.getElementById('insBajo').checked = filtros.bajo;
        const b = document.getElementById('insBuscar');
        b.value = esStock ? filtros.q : filtros.mq;
        b.placeholder = esStock ? 'Buscar insumo por nombre o código' : 'Buscar por motivo, insumo o usuario';
      };
      ajustarToolbar();

      raiz.addEventListener('click', e => {
        const tb = e.target.closest('[data-tab]');
        if (tb) { tab = tb.dataset.tab; raiz.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('active', x === tb)); ajustarToolbar(); pintar(); return; }
        const nm = e.target.closest('[data-mov-nuevo]');
        if (nm) { formMovimiento(nm.dataset.movNuevo); return; }
        const tp = e.target.closest('[data-tipo]');
        if (tp) { filtros.tipo = tp.dataset.tipo; pintar(); return; }
        const mv = e.target.closest('[data-mov]');
        if (mv) { const x = movs.lista.find(y => y.ID === mv.dataset.mov); if (x) detalleMov(x); return; }
        const a = e.target.closest('[data-acc]');
        if (!a) return;
        const i = datos.insumos.find(x => x.ID === a.dataset.id);
        if (a.dataset.acc === 'nuevo-insumo') formInsumo(null);
        else if (i && a.dataset.acc === 'kardex') kardex(i);
        else if (i && a.dataset.acc === 'editar-insumo') formInsumo(i);
        else if (i && a.dataset.acc === 'estado-insumo') estadoInsumo(i);
      });
      raiz.addEventListener('keydown', e => { const mv = e.target.closest('[data-mov]'); if (mv && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); mv.click(); } });
      document.getElementById('insBuscar').addEventListener('input', UI.debounce(e => { if (tab === 'stock') filtros.q = e.target.value.trim(); else filtros.mq = e.target.value.trim(); pintar(); }, 180));
      document.getElementById('insSede').addEventListener('change', e => { filtros.sede = e.target.value; pintar(); });
      document.getElementById('insCat').addEventListener('change', e => { filtros.cat = e.target.value; pintar(); });
      document.getElementById('insBajo').addEventListener('change', e => { filtros.bajo = e.target.checked; pintar(); });
      document.getElementById('insCsv').addEventListener('click', () => (tab === 'stock' ? exportarStock : exportarMovs)());

      // Enlaces desde notificaciones: ?id=MOV-… abre el movimiento; ?id=INS-… abre el kardex
      let abierto = false;
      const abrirSolicitado = () => {
        const id = ctx.query && ctx.query.id;
        if (!id || abierto) return;
        if (/^MOV-/.test(id)) {
          const x = movs.lista.find(y => y.ID === id);
          if (x) { abierto = true; if (tab !== 'movs') raiz.querySelector('[data-tab="movs"]').click(); detalleMov(x); }
        } else if (/^INS-/.test(id)) {
          const x = datos.insumos.find(y => y.ID === id);
          if (x) { abierto = true; kardex(x); }
        }
      };
      const error = err => {
        if (!vivo()) return;
        if (API.getCache('insumosListar', {}) === null) document.getElementById('insCuerpo').innerHTML = UI.errorBox(err.message);
        else UI.toast('No se pudo actualizar el inventario: ' + err.message, 'warning');
      };
      API.swr('insumosListar', {}, d => { datos = d; if (!vivo()) return; ajustarToolbar(); pintar(); abrirSolicitado(); }).catch(error);
      API.swr('movimientosListar', {}, d => { movs = d; if (!vivo()) return; pintar(); abrirSolicitado(); }).catch(error);
    }
  });
})();
