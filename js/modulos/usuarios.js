/* ============================================================
   Módulo: Usuarios (alta, edición, roles, baja, reseteo de clave)
   ============================================================ */
(() => {
  let lista = [];
  let filtros = { q: '', rol: '', area: '', estado: '1' };
  let vivo = () => false;

  const cat = () => App.estado.catalogos;

  function filtrar() {
    const q = filtros.q.toLowerCase();
    return lista.filter(u =>
      (!q || [u.Nombres, u.Usuario, u.Email, u.Telefono].join(' ').toLowerCase().indexOf(q) >= 0) &&
      (!filtros.rol || u.RolID === filtros.rol) &&
      (!filtros.area || u.AreaID === filtros.area) &&
      (filtros.estado === '' || String(!!u.Activo) === (filtros.estado === '1' ? 'true' : 'false')));
  }

  function estadoBadge(u) {
    if (!u.Activo) return '<span class="badge-estado b-inactivo" title="' + UI.esc(u.MotivoBaja) + '">De baja</span>';
    if (u.Bloqueado) return '<span class="badge-estado b-peligro">Bloqueado</span>';
    if (u.DebeCambiarClave) return '<span class="badge-estado b-alerta">Clave temporal</span>';
    return '<span class="badge-estado b-activo">Activo</span>';
  }

  function acciones(u) {
    const yo = u.ID === App.estado.usuario.ID;
    const items = [];
    if (App.puede('usuarios', 'editar')) items.push('<li><button class="dropdown-item" data-acc="editar" data-id="' + u.ID + '"><i class="fa-regular fa-pen-to-square me-2"></i>Editar</button></li>');
    if (App.puede('usuarios', 'clave') && u.Activo) items.push('<li><button class="dropdown-item" data-acc="clave" data-id="' + u.ID + '"><i class="fa-solid fa-key me-2"></i>Restablecer contraseña</button></li>');
    if (App.puede('usuarios', 'baja') && !yo) {
      items.push(u.Activo
        ? '<li><hr class="dropdown-divider"></li><li><button class="dropdown-item text-danger" data-acc="baja" data-id="' + u.ID + '"><i class="fa-solid fa-user-slash me-2"></i>Dar de baja</button></li>'
        : '<li><button class="dropdown-item text-success" data-acc="alta" data-id="' + u.ID + '"><i class="fa-solid fa-user-check me-2"></i>Reactivar</button></li>');
    }
    if (!items.length) return '';
    return '<div class="dropdown"><button class="btn btn-icono btn-sm" data-bs-toggle="dropdown" aria-label="Acciones"><i class="fa-solid fa-ellipsis-vertical"></i></button>' +
      '<ul class="dropdown-menu dropdown-menu-end shadow">' + items.join('') + '</ul></div>';
  }

  function pintar() {
    const cont = document.getElementById('usrLista');
    if (!cont) return;
    const datos = filtrar();
    document.getElementById('usrResumen').textContent = datos.length + ' de ' + lista.length + ' usuario(s)';
    if (!datos.length) {
      cont.innerHTML = '<div class="card-sa">' + UI.vacio('fa-user-group', lista.length ? 'Sin resultados' : 'Aún no hay usuarios',
        lista.length ? 'Prueba con otros filtros de búsqueda.' : 'Registra el primer usuario del equipo.') + '</div>';
      return;
    }
    cont.innerHTML = '<div class="card-sa"><div class="table-responsive overflow-visible"><table class="table tabla-sa tabla-resp">' +
      '<thead><tr><th>Usuario</th><th>Rol</th><th>Área / Sede</th><th>Contacto</th><th>Último acceso</th><th>Estado</th><th></th></tr></thead><tbody>' +
      datos.map(u => '<tr class="' + (u._sync ? 'fila-sync' : '') + '">' +
        '<td class="td-principal"><div class="d-flex align-items-center gap-3">' + UI.avatar(u.Nombres, u.FotoID, 40) +
        '<div class="min-w-0"><div class="fw-semibold text-truncate">' + UI.esc(u.Nombres) + '</div><div class="small text-body-secondary">@' + UI.esc(u.Usuario) + (u.EsSuper ? ' <span class="badge-estado b-super ms-1"><i class="fa-solid fa-crown me-1"></i>SuperAdmin</span>' : '') + '</div></div></div></td>' +
        '<td data-label="Rol">' + UI.esc(App.nombreDe('roles', u.RolID)) + '</td>' +
        '<td data-label="Área / Sede"><div><div class="small">' + UI.esc(App.nombreDe('areas', u.AreaID)) + '</div><div class="small text-body-secondary">' + UI.esc(App.nombreDe('sedes', u.SedeID)) + '</div></div></td>' +
        '<td data-label="Contacto"><div class="min-w-0"><div class="small text-truncate" style="max-width:220px">' + UI.esc(u.Email || '—') + '</div><div class="small text-body-secondary">' + UI.esc(u.Telefono || '') + '</div></div></td>' +
        '<td data-label="Último acceso" class="small text-body-secondary">' + (u.UltimoAcceso ? UI.relativo(u.UltimoAcceso) : 'Nunca') + '</td>' +
        '<td data-label="Estado">' + estadoBadge(u) + '</td>' +
        '<td class="td-acciones text-end">' + (u._sync ? '' : acciones(u)) + '</td></tr>').join('') +
      '</tbody></table></div></div>';
  }

  function guardarCache() { API.setCache('usuariosListar', {}, lista.filter(u => !u._sync)); }

  function reemplazar(u) {
    const i = lista.findIndex(x => x.ID === u.ID);
    if (i >= 0) lista[i] = u; else lista.unshift(u);
    guardarCache();
    pintar();
    App.refrescarSesion();
  }

  /* ---------- Formulario ---------- */
  function formulario(u) {
    const nuevo = !u;
    u = u || { Activo: true, AreaID: App.estado.usuario.AreaID, SedeID: App.estado.usuario.SedeID };
    const roles = cat().roles.filter(r => App.estado.esAdmin || r.ID !== 'ROL-ADMIN' || r.ID === u.RolID);
    const m = UI.modal({
      titulo: nuevo ? 'Nuevo usuario' : 'Editar usuario', icono: nuevo ? 'fa-user-plus' : 'fa-user-pen', tam: 'lg',
      cuerpo: '<form id="fUsuario" novalidate><div class="row g-3">' +
        '<div class="col-md-6"><label class="form-label">Nombres completos *</label><input name="Nombres" class="form-control" maxlength="100" required value="' + UI.esc(u.Nombres || '') + '"></div>' +
        '<div class="col-md-6"><label class="form-label">Usuario de acceso *</label><div class="input-group"><span class="input-group-text">@</span>' +
        '<input name="Usuario" class="form-control" maxlength="30" autocapitalize="none" spellcheck="false" required value="' + UI.esc(u.Usuario || '') + '" placeholder="ej. jperez"' + (u.EsSuper ? ' readonly' : '') + '></div>' +
        '<div class="form-text">Letras, números, punto o guion. Sin espacios.</div></div>' +
        '<div class="col-md-6"><label class="form-label">Correo electrónico</label><input name="Email" type="email" class="form-control" value="' + UI.esc(u.Email || '') + '"></div>' +
        '<div class="col-md-6"><label class="form-label">Teléfono / WhatsApp</label><input name="Telefono" type="tel" class="form-control" value="' + UI.esc(u.Telefono || '') + '"></div>' +
        '<div class="col-md-4"><label class="form-label">Rol *</label><select name="RolID" class="form-select" required>' + UI.opciones(u.EsSuper ? roles.filter(r => r.ID === u.RolID) : roles, u.RolID, 'Selecciona…') + '</select></div>' +
        '<div class="col-md-4"><label class="form-label">Área *</label><select name="AreaID" class="form-select" required>' + UI.opciones(cat().areas, u.AreaID, 'Selecciona…') + '</select></div>' +
        '<div class="col-md-4"><label class="form-label">Sede *</label><select name="SedeID" class="form-select" required>' + UI.opciones(cat().sedes, u.SedeID, 'Selecciona…') + '</select></div>' +
        (nuevo ? '<div class="col-12"><hr class="my-1"></div>' +
          '<div class="col-md-6"><label class="form-label">Contraseña inicial</label><input name="Clave" type="text" class="form-control" autocomplete="new-password" placeholder="Déjala vacía para generarla"><div class="form-text">Mínimo 8 caracteres con letras y números. Se pedirá cambiarla al ingresar.</div></div>' +
          '<div class="col-md-6 d-flex align-items-center"><div class="form-check form-switch mt-md-3"><input class="form-check-input" type="checkbox" role="switch" name="EnviarCorreo" id="fUsrCorreo" checked>' +
          '<label class="form-check-label" for="fUsrCorreo">Enviar credenciales por correo</label></div></div>' : '') +
        '<div class="col-12"><div class="alert alert-danger py-2 small d-none" data-error></div></div>' +
        '</div></form>',
      pie: '<button type="button" class="btn btn-light" data-bs-dismiss="modal">Cancelar</button>' +
        '<button type="submit" form="fUsuario" class="btn btn-primary px-4" data-guardar><i class="fa-solid fa-floppy-disk me-2"></i>Guardar</button>'
    });
    const form = m.$('#fUsuario');
    const err = m.$('[data-error]');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const d = UI.leerForm(form);
      d.Usuario = d.Usuario.toLowerCase();
      let msg = '';
      if (!d.Nombres) msg = 'Ingresa los nombres completos.';
      else if (!/^[a-z0-9._-]{3,30}$/.test(d.Usuario)) msg = 'El usuario debe tener de 3 a 30 caracteres sin espacios.';
      else if (lista.some(x => x.Usuario === d.Usuario && x.ID !== u.ID)) msg = 'Ese usuario ya está registrado.';
      else if (d.Usuario === 'admin' && !u.EsSuper) msg = 'El nombre de usuario "admin" está reservado.';
      else if (!d.RolID || !d.AreaID || !d.SedeID) msg = 'Selecciona rol, área y sede.';
      else if (nuevo && d.Clave && (d.Clave.length < 8 || !/\d/.test(d.Clave) || !/[a-zA-Z]/.test(d.Clave))) msg = 'La contraseña debe tener 8+ caracteres con letras y números.';
      if (msg) { err.textContent = msg; err.classList.remove('d-none'); return; }
      err.classList.add('d-none');
      if (!nuevo) d.ID = u.ID;

      if (!nuevo) {
        // Edición optimista
        const previo = Object.assign({}, u);
        const temp = Object.assign({}, u, d, { _sync: true });
        m.cerrar();
        reemplazar(temp);
        try {
          const r = await API.call('usuarioGuardar', d);
          reemplazar(r.usuario);
          UI.toast('Usuario actualizado');
          if (r.usuario.ID === App.estado.usuario.ID) { App.estado.usuario = r.usuario; App.pintarUsuario(); App.guardarBootLocal(); }
        } catch (ex) {
          reemplazar(previo);
          UI.toast(ex.message, 'danger');
        }
        return;
      }

      // Alta: se espera la respuesta para mostrar la contraseña generada
      const btn = m.$('[data-guardar]');
      UI.cargando(btn, true, 'Guardando…');
      try {
        const r = await API.call('usuarioGuardar', d);
        m.cerrar();
        reemplazar(r.usuario);
        mostrarCredenciales(r.usuario, r.clave, r.correoEnviado, false);
      } catch (ex) {
        err.textContent = ex.message;
        err.classList.remove('d-none');
      } finally {
        UI.cargando(btn, false);
      }
    });
  }

  function mostrarCredenciales(u, clave, correo, reset) {
    const m = UI.modal({
      titulo: reset ? 'Contraseña restablecida' : 'Usuario creado', icono: 'fa-circle-check', fullMovil: false,
      cuerpo: '<p class="mb-3">Comparte estos datos con <b>' + UI.esc(u.Nombres) + '</b>. La contraseña es temporal y se pedirá cambiarla al ingresar.</p>' +
        '<label class="form-label small text-body-secondary">Usuario</label><div class="credencial mb-3"><span>' + UI.esc(u.Usuario) + '</span>' +
        '<button type="button" class="btn btn-sm btn-soft" data-copiar="' + UI.esc(u.Usuario) + '"><i class="fa-regular fa-copy"></i></button></div>' +
        '<label class="form-label small text-body-secondary">Contraseña temporal</label><div class="credencial"><span>' + UI.esc(clave) + '</span>' +
        '<button type="button" class="btn btn-sm btn-soft" data-copiar="' + UI.esc(clave) + '"><i class="fa-regular fa-copy"></i></button></div>' +
        '<div class="small mt-3 ' + (correo ? 'text-success' : 'text-body-secondary') + '"><i class="fa-solid ' + (correo ? 'fa-envelope-circle-check' : 'fa-circle-info') + ' me-1"></i>' +
        (correo ? 'También se enviaron por correo a ' + UI.esc(u.Email) + '.' : 'No se envió correo.') + '</div>',
      pie: '<button type="button" class="btn btn-soft" data-copiar-todo><i class="fa-regular fa-copy me-2"></i>Copiar ambos</button><button type="button" class="btn btn-primary" data-bs-dismiss="modal">Listo</button>'
    });
    m.el.addEventListener('click', e => {
      const b = e.target.closest('[data-copiar]');
      if (b) UI.copiar(b.dataset.copiar);
      if (e.target.closest('[data-copiar-todo]')) UI.copiar('Usuario: ' + u.Usuario + '\nContraseña: ' + clave + (App.estado.config.APP_URL ? '\nIngreso: ' + App.estado.config.APP_URL : ''));
    });
  }

  /* ---------- Acciones ---------- */
  async function cambiarEstado(u, activo) {
    let motivo = '';
    if (!activo) {
      motivo = await UI.pedirTexto({ titulo: 'Dar de baja a ' + u.Nombres, etiqueta: 'Motivo de la baja', placeholder: 'Ej. Cese laboral, fin de contrato…', confirmar: 'Dar de baja', icono: 'warning' });
      if (motivo === null) return;
    } else if (!await UI.confirmar({ titulo: '¿Reactivar a ' + u.Nombres + '?', texto: 'Podrá volver a ingresar al sistema.', confirmar: 'Reactivar' })) return;
    const previo = Object.assign({}, u);
    reemplazar(Object.assign({}, u, { Activo: activo, MotivoBaja: motivo, _sync: true }));
    try {
      const r = await API.call('usuarioEstado', { ID: u.ID, Activo: activo, Motivo: motivo });
      reemplazar(r.usuario);
      UI.toast(activo ? 'Usuario reactivado' : 'Usuario dado de baja');
    } catch (ex) { reemplazar(previo); UI.toast(ex.message, 'danger'); }
  }

  async function resetClave(u) {
    const r0 = await Swal.fire({
      title: 'Restablecer contraseña', html: 'Se generará una contraseña temporal para <b>' + UI.esc(u.Nombres) + '</b> y se cerrarán sus sesiones abiertas.',
      icon: 'question', showCancelButton: true, confirmButtonText: 'Restablecer', cancelButtonText: 'Cancelar', reverseButtons: true, buttonsStyling: false,
      input: u.Email ? 'checkbox' : undefined, inputValue: 1, inputPlaceholder: 'Enviar por correo a ' + (u.Email || ''),
      customClass: { popup: 'sa-swal', confirmButton: 'btn btn-primary px-4', cancelButton: 'btn btn-light px-4 me-2' }
    });
    if (!r0.isConfirmed) return;
    UI.toast('Restableciendo contraseña…', 'info');
    try {
      const r = await API.call('usuarioResetClave', { ID: u.ID, EnviarCorreo: !!r0.value });
      reemplazar(Object.assign({}, u, { DebeCambiarClave: true, Bloqueado: false }));
      mostrarCredenciales(u, r.clave, r.correoEnviado, true);
    } catch (ex) { UI.toast(ex.message, 'danger'); }
  }

  App.registrar('usuarios', {
    render(el, ctx) {
      vivo = ctx.vivo;
      el.innerHTML = '<div class="cab-vista"><div><h3>Usuarios</h3><p>Gestiona el acceso del personal, sus roles, áreas y sedes.</p></div>' +
        (App.puede('usuarios', 'crear') ? '<button type="button" class="btn btn-primary" id="usrNuevo"><i class="fa-solid fa-user-plus me-2"></i>Nuevo usuario</button>' : '') + '</div>' +
        '<div class="toolbar"><div class="input-group buscador"><span class="input-group-text bg-transparent"><i class="fa-solid fa-magnifying-glass text-body-secondary"></i></span>' +
        '<input id="usrBuscar" type="search" class="form-control" placeholder="Buscar por nombre, usuario, correo o teléfono" value="' + UI.esc(filtros.q) + '"></div>' +
        '<select id="usrFRol" class="form-select">' + UI.opciones(cat().roles, filtros.rol, 'Todos los roles') + '</select>' +
        '<select id="usrFArea" class="form-select">' + UI.opciones(cat().areas, filtros.area, 'Todas las áreas') + '</select>' +
        '<select id="usrFEstado" class="form-select"><option value="1">Activos</option><option value="0">De baja</option><option value="">Todos</option></select></div>' +
        '<div id="usrResumen" class="small text-body-secondary mb-2"></div><div id="usrLista">' + UI.skeleton(6) + '</div>';

      document.getElementById('usrFEstado').value = filtros.estado;
      const nuevo = document.getElementById('usrNuevo');
      if (nuevo) nuevo.addEventListener('click', () => formulario(null));
      document.getElementById('usrBuscar').addEventListener('input', UI.debounce(e => { filtros.q = e.target.value.trim(); pintar(); }, 180));
      document.getElementById('usrFRol').addEventListener('change', e => { filtros.rol = e.target.value; pintar(); });
      document.getElementById('usrFArea').addEventListener('change', e => { filtros.area = e.target.value; pintar(); });
      document.getElementById('usrFEstado').addEventListener('change', e => { filtros.estado = e.target.value; pintar(); });
      document.getElementById('usrLista').addEventListener('click', e => {
        const b = e.target.closest('[data-acc]');
        if (!b) return;
        const u = lista.find(x => x.ID === b.dataset.id);
        if (!u) return;
        ({ editar: () => formulario(u), clave: () => resetClave(u), baja: () => cambiarEstado(u, false), alta: () => cambiarEstado(u, true) })[b.dataset.acc]();
      });

      API.swr('usuariosListar', {}, d => { if (!vivo()) return; lista = d; pintar(); }).catch(err => {
        if (!vivo()) return;
        if (API.getCache('usuariosListar', {}) === null) document.getElementById('usrLista').innerHTML = UI.errorBox(err.message);
        else UI.toast('No se pudo actualizar la lista: ' + err.message, 'warning');
      });
    }
  });
})();
