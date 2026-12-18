/* ============================================================
   Módulo: Mi perfil (datos, foto y cambio de contraseña)
   ============================================================ */
(() => {
  const esc = UI.esc;
  let forzando = false;

  function camposClave(prefijo) {
    return '<div class="mb-3"><label class="form-label" for="' + prefijo + 'Actual">Contraseña actual</label><input type="password" id="' + prefijo + 'Actual" name="actual" class="form-control" autocomplete="current-password"></div>' +
      '<div class="mb-3"><label class="form-label" for="' + prefijo + 'Nueva">Nueva contraseña</label><input type="password" id="' + prefijo + 'Nueva" name="nueva" class="form-control" autocomplete="new-password">' +
      '<div class="fuerza"><span data-fuerza></span></div><div class="form-text d-flex justify-content-between"><span>Mínimo 8 caracteres, con letras y números.</span><span data-fuerza-txt></span></div></div>' +
      '<div class="mb-2"><label class="form-label" for="' + prefijo + 'Conf">Confirmar nueva contraseña</label><input type="password" id="' + prefijo + 'Conf" name="confirmar" class="form-control" autocomplete="new-password"></div>' +
      '<div class="alert alert-danger py-2 small d-none mt-3" data-error></div>';
  }

  function conectarFuerza(cont) {
    const inp = cont.querySelector('[name="nueva"]');
    inp.addEventListener('input', () => {
      const f = UI.fuerzaClave(inp.value);
      const bar = cont.querySelector('[data-fuerza]');
      bar.style.width = f[0];
      bar.style.background = f[1];
      cont.querySelector('[data-fuerza-txt]').textContent = f[2];
    });
  }

  function validarClave(d) {
    if (!d.actual) return 'Ingresa tu contraseña actual.';
    if (d.nueva.length < 8 || !/\d/.test(d.nueva) || !/[a-zA-ZÁÉÍÓÚáéíóúÑñ]/.test(d.nueva)) return 'La nueva contraseña debe tener al menos 8 caracteres con letras y números.';
    if (d.nueva !== d.confirmar) return 'La confirmación no coincide con la nueva contraseña.';
    if (d.nueva === d.actual) return 'La nueva contraseña debe ser diferente a la actual.';
    return '';
  }

  async function enviarClave(form, btn) {
    const d = UI.leerForm(form);
    const err = form.querySelector('[data-error]');
    const msg = validarClave(d);
    if (msg) { err.textContent = msg; err.classList.remove('d-none'); return false; }
    err.classList.add('d-none');
    UI.cargando(btn, true, 'Actualizando…');
    try {
      const r = await API.call('cambiarClave', { actual: d.actual, nueva: d.nueva });
      App.estado.usuario = r.usuario;
      App.guardarBootLocal();
      form.reset();
      UI.toast('Contraseña actualizada correctamente');
      return true;
    } catch (ex) {
      err.textContent = ex.message;
      err.classList.remove('d-none');
      return false;
    } finally { UI.cargando(btn, false); }
  }

  App.registrar('perfil', {
    render(el) {
      const u = App.estado.usuario;
      el.innerHTML = '<div class="row g-3">' +
        '<div class="col-lg-4"><div class="card-sa perfil-cab h-100"><div class="perfil-foto mb-3" id="perfilFoto">' + UI.avatar(u.Nombres, u.FotoID, 110) +
        '<button type="button" class="btn btn-primary btn-foto" id="btnFotoPerfil" aria-label="Cambiar foto"><i class="fa-solid fa-camera"></i></button></div>' +
        '<input type="file" id="perfilFotoFile" accept="image/*" class="d-none">' +
        '<h5 class="fw-bold mb-1">' + esc(u.Nombres) + '</h5><div class="text-body-secondary small mb-3">@' + esc(u.Usuario) + '</div>' +
        '<div class="d-flex flex-wrap justify-content-center gap-2 mb-3"><span class="badge-estado b-info"><i class="fa-solid fa-user-shield me-1"></i>' + esc(App.estado.rol.Nombre) + '</span>' +
        '<span class="badge-estado b-activo">' + esc(App.estado.alcances[App.estado.rol.Alcance] || App.estado.rol.Alcance) + '</span></div>' +
        '<ul class="list-unstyled text-start small mb-0 mx-auto" style="max-width:260px">' +
        '<li class="py-1"><i class="fa-solid fa-sitemap me-2 text-primary"></i>' + esc(App.nombreDe('areas', u.AreaID)) + '</li>' +
        '<li class="py-1"><i class="fa-solid fa-location-dot me-2 text-primary"></i>' + esc(App.nombreDe('sedes', u.SedeID)) + '</li>' +
        '<li class="py-1"><i class="fa-regular fa-clock me-2 text-primary"></i>Último acceso: ' + UI.fecha(u.UltimoAcceso, true) + '</li></ul></div></div>' +

        '<div class="col-lg-8"><div class="card-sa mb-3"><div class="card-sa-cab"><h6><i class="fa-regular fa-id-card me-2 text-primary"></i>Mis datos</h6></div><div class="card-sa-cuerpo">' +
        '<form id="fPerfil" novalidate><div class="row g-3">' +
        '<div class="col-12"><label class="form-label">Nombres completos</label><input name="Nombres" class="form-control" maxlength="100" value="' + esc(u.Nombres) + '"></div>' +
        '<div class="col-md-6"><label class="form-label">Correo electrónico</label><input name="Email" type="email" class="form-control" value="' + esc(u.Email) + '"></div>' +
        '<div class="col-md-6"><label class="form-label">Teléfono / WhatsApp</label><input name="Telefono" type="tel" class="form-control" value="' + esc(u.Telefono) + '"></div>' +
        '<div class="col-12 text-end"><button type="submit" class="btn btn-primary px-4" id="btnGuardarPerfil"><i class="fa-solid fa-floppy-disk me-2"></i>Guardar datos</button></div>' +
        '</div></form></div></div>' +

        '<div class="card-sa"><div class="card-sa-cab"><h6><i class="fa-solid fa-key me-2 text-primary"></i>Cambiar contraseña</h6></div><div class="card-sa-cuerpo">' +
        '<form id="fClave" novalidate>' + camposClave('pf') +
        '<div class="text-end mt-3"><button type="submit" class="btn btn-primary px-4" id="btnGuardarClave"><i class="fa-solid fa-lock me-2"></i>Actualizar contraseña</button></div></form>' +
        '</div></div></div></div>';

      document.getElementById('fPerfil').addEventListener('submit', async e => {
        e.preventDefault();
        const d = UI.leerForm(e.target);
        if (!d.Nombres) { UI.toast('Ingresa tus nombres', 'warning'); return; }
        const btn = document.getElementById('btnGuardarPerfil');
        UI.cargando(btn, true, 'Guardando…');
        try {
          const r = await API.call('actualizarPerfil', d);
          App.estado.usuario = r.usuario;
          App.guardarBootLocal();
          App.pintarUsuario();
          UI.toast('Datos actualizados');
        } catch (ex) { UI.toast(ex.message, 'danger'); }
        finally { UI.cargando(btn, false); }
      });

      const fc = document.getElementById('fClave');
      conectarFuerza(fc);
      fc.addEventListener('submit', e => { e.preventDefault(); enviarClave(fc, document.getElementById('btnGuardarClave')); });

      const file = document.getElementById('perfilFotoFile');
      document.getElementById('btnFotoPerfil').addEventListener('click', () => file.click());
      file.addEventListener('change', async () => {
        const f = file.files[0];
        file.value = '';
        if (!f) return;
        const btn = document.getElementById('btnFotoPerfil');
        btn.disabled = true;
        btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span>';
        try {
          const foto = await UI.comprimirImagen(f, { max: 480, calidad: 0.8 });
          const box = document.querySelector('#perfilFoto .avatar');
          box.innerHTML = '<img src="' + foto + '" alt="">';
          const cur = App.estado.usuario;
          const r = await API.call('actualizarPerfil', { Nombres: cur.Nombres, Email: cur.Email, Telefono: cur.Telefono, foto: foto });
          App.estado.usuario = r.usuario;
          App.guardarBootLocal();
          App.pintarUsuario();
          UI.toast('Foto actualizada');
        } catch (ex) { UI.toast(ex.message, 'danger'); }
        finally { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-camera"></i>'; }
      });
    },

    /** Modal obligatorio cuando la contraseña es temporal */
    forzarCambioClave() {
      if (forzando || !App.estado.usuario || !App.estado.usuario.DebeCambiarClave) return;
      forzando = true;
      const m = UI.modal({
        titulo: 'Cambia tu contraseña', icono: 'fa-shield-halved', estatico: true, fullMovil: false,
        cuerpo: '<p class="small text-body-secondary">Estás usando una contraseña temporal. Por seguridad, crea una nueva para continuar.</p>' +
          '<form id="fClaveForzada" novalidate>' + camposClave('fz') + '</form>',
        pie: '<button type="button" class="btn btn-light" data-salir>Cerrar sesión</button><button type="submit" form="fClaveForzada" class="btn btn-primary px-4" data-guardar><i class="fa-solid fa-lock me-2"></i>Guardar contraseña</button>',
        alCerrar: () => { forzando = false; }
      });
      const f = m.$('#fClaveForzada');
      conectarFuerza(f);
      f.addEventListener('submit', async e => {
        e.preventDefault();
        if (await enviarClave(f, m.$('[data-guardar]'))) m.cerrar();
      });
      m.$('[data-salir]').addEventListener('click', () => { m.cerrar(); App.cerrarSesion('directo'); });
    }
  });
})();
