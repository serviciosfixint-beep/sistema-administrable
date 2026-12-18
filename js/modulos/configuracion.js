/* ============================================================
   Módulo: Configuración
   · Empresa y marca (logo, colores)  · Parámetros
   · Sedes  · Áreas  · Roles y permisos
   ============================================================ */
(() => {
  const esc = UI.esc;

  function errorCarga(contId, accion, err) {
    const c = document.getElementById(contId);
    if (!c) return;
    if (API.getCache(accion, {}) === null) c.innerHTML = UI.errorBox(err.message);
    else UI.toast('No se pudo actualizar: ' + err.message, 'warning');
  }

  function soloLectura(perm) {
    return App.puede('config', perm) ? '' :
      '<div class="alert alert-info py-2 small"><i class="fa-solid fa-eye me-2"></i>Tienes acceso de solo lectura a esta sección.</div>';
  }

  /* ============================================================
     EMPRESA Y MARCA
     ============================================================ */
  App.registrar('cfgEmpresa', {
    render(el, ctx) {
      const puede = App.puede('config', 'empresa');
      const dis = puede ? '' : ' disabled';
      el.innerHTML = '<div class="cab-vista"><div><h3>Empresa y marca</h3><p>Datos de la empresa, logo y colores de la plataforma.</p></div></div>' +
        soloLectura('empresa') + '<div id="cfgEmpCuerpo"><div class="row g-3"><div class="col-lg-8"><div class="sk" style="height:420px"></div></div><div class="col-lg-4"><div class="sk" style="height:420px"></div></div></div></div>';

      let archivoLogo = null;
      const pintar = c => {
        const cont = document.getElementById('cfgEmpCuerpo');
        if (!cont) return;
        cont.innerHTML = '<form id="fEmpresa" novalidate><div class="row g-3">' +
          '<div class="col-lg-8"><div class="card-sa h-100"><div class="card-sa-cab"><h6><i class="fa-solid fa-building me-2 text-primary"></i>Datos de la empresa</h6></div><div class="card-sa-cuerpo"><div class="row g-3">' +
          '<div class="col-md-8"><label class="form-label">Nombre / Razón social *</label><input name="EMPRESA_NOMBRE" class="form-control" maxlength="120" value="' + esc(c.EMPRESA_NOMBRE) + '"' + dis + '></div>' +
          '<div class="col-md-4"><label class="form-label">RUC</label><input name="EMPRESA_RUC" class="form-control" maxlength="20" inputmode="numeric" value="' + esc(c.EMPRESA_RUC) + '"' + dis + '></div>' +
          '<div class="col-12"><label class="form-label">Dirección</label><input name="EMPRESA_DIRECCION" class="form-control" value="' + esc(c.EMPRESA_DIRECCION) + '"' + dis + '></div>' +
          '<div class="col-md-6"><label class="form-label">Teléfono</label><input name="EMPRESA_TELEFONO" type="tel" class="form-control" value="' + esc(c.EMPRESA_TELEFONO) + '"' + dis + '></div>' +
          '<div class="col-md-6"><label class="form-label">Correo</label><input name="EMPRESA_EMAIL" type="email" class="form-control" value="' + esc(c.EMPRESA_EMAIL) + '"' + dis + '></div>' +
          '<div class="col-12"><label class="form-label">URL de la aplicación</label><input name="APP_URL" type="url" class="form-control" placeholder="https://usuario.github.io/sistema/" value="' + esc(c.APP_URL) + '"' + dis + '>' +
          '<div class="form-text">Se usa en los correos para que el personal ingrese directamente.</div></div>' +
          '<div class="col-12"><hr class="my-1"></div>' +
          '<div class="col-sm-6"><label class="form-label">Color principal</label><div class="d-flex gap-2"><input type="color" class="form-control form-control-color color-input" data-color="COLOR_PRIMARIO" value="' + esc(c.COLOR_PRIMARIO) + '"' + dis + '>' +
          '<input name="COLOR_PRIMARIO" class="form-control" maxlength="7" value="' + esc(c.COLOR_PRIMARIO) + '"' + dis + '></div></div>' +
          '<div class="col-sm-6"><label class="form-label">Color secundario (menú)</label><div class="d-flex gap-2"><input type="color" class="form-control form-control-color color-input" data-color="COLOR_SECUNDARIO" value="' + esc(c.COLOR_SECUNDARIO) + '"' + dis + '>' +
          '<input name="COLOR_SECUNDARIO" class="form-control" maxlength="7" value="' + esc(c.COLOR_SECUNDARIO) + '"' + dis + '></div></div>' +
          '<div class="col-12"><div class="vista-previa-marca d-flex"><div class="vp-side" style="width:38%"><i class="fa-solid fa-bars me-2"></i>Menú</div>' +
          '<div class="p-3 flex-grow-1 d-flex align-items-center justify-content-between gap-2"><span class="small text-body-secondary">Vista previa</span><span class="vp-btn">Botón principal</span></div></div></div>' +
          '</div></div>' + (puede ? '<div class="px-4 pb-4 text-end"><button type="submit" class="btn btn-primary px-4" id="btnGuardarEmpresa"><i class="fa-solid fa-floppy-disk me-2"></i>Guardar cambios</button></div>' : '') + '</div></div>' +
          '<div class="col-lg-4"><div class="card-sa h-100"><div class="card-sa-cab"><h6><i class="fa-solid fa-image me-2 text-primary"></i>Logo</h6></div><div class="card-sa-cuerpo text-center">' +
          '<div class="logo-box mx-auto mb-3"><img id="cfgLogoPrev" src="' + (c.LOGO_ID ? UI.thumb(c.LOGO_ID, 400) : 'icons/icon-192.png') + '" alt="Logo"></div>' +
          (puede ? '<input type="file" id="cfgLogoFile" accept="image/png,image/jpeg,image/webp" class="d-none">' +
            '<button type="button" class="btn btn-soft w-100 mb-2" id="btnElegirLogo"><i class="fa-solid fa-upload me-2"></i>Subir nuevo logo</button>' +
            '<button type="button" class="btn btn-outline-secondary btn-sm w-100 d-none" id="btnIconosApp"><i class="fa-solid fa-mobile-screen me-2"></i>Descargar íconos para la app</button>' : '') +
          '<p class="small text-body-secondary mt-3 mb-2">Recomendado: PNG cuadrado de al menos 512 × 512 px. Se muestra en el login, el menú, los correos y como ícono de la app instalada.</p>' +
          '<div class="alert alert-info small text-start py-2 mb-0"><i class="fa-solid fa-mobile-screen me-1"></i>El <b>ícono y el nombre de la app instalada</b> se actualizan solos (revisión cada 3 horas). ' +
          'Android aplica el cambio la próxima vez que abras la app (puede pedir confirmación y tardar hasta un día). ' +
          (APP_CONFIG.GITHUB_REPO && puede ? '<a href="https://github.com/' + esc(APP_CONFIG.GITHUB_REPO) + '/actions/workflows/marca.yml" target="_blank" rel="noopener">Actualizar ahora</a> (botón “Run workflow”).' : '') + '</div>' +
          '</div></div></div></div></form>';

        if (!puede) return;
        const form = document.getElementById('fEmpresa');
        const previa = () => UI.aplicarMarca({ COLOR_PRIMARIO: form.COLOR_PRIMARIO.value, COLOR_SECUNDARIO: form.COLOR_SECUNDARIO.value });
        form.querySelectorAll('[data-color]').forEach(inp => inp.addEventListener('input', () => { form[inp.dataset.color].value = inp.value; previa(); }));
        ['COLOR_PRIMARIO', 'COLOR_SECUNDARIO'].forEach(k => form[k].addEventListener('input', () => {
          if (/^#[0-9a-f]{6}$/i.test(form[k].value)) { form.querySelector('[data-color="' + k + '"]').value = form[k].value; previa(); }
        }));

        form.addEventListener('submit', async e => {
          e.preventDefault();
          const d = UI.leerForm(form);
          if (!d.EMPRESA_NOMBRE) { UI.toast('El nombre de la empresa es obligatorio', 'warning'); return; }
          const btn = document.getElementById('btnGuardarEmpresa');
          UI.cargando(btn, true, 'Guardando…');
          try {
            const r = await API.call('configGuardar', d);
            App.estado.config = r;
            API.setCache('configObtener', {}, r);
            UI.aplicarMarca(r);
            App.guardarBootLocal();
            App.cargarSesion(API.LS.get('sa_boot'), false);
            UI.toast('Configuración guardada');
          } catch (ex) { UI.toast(ex.message, 'danger'); }
          finally { UI.cargando(btn, false); }
        });

        const file = document.getElementById('cfgLogoFile');
        document.getElementById('btnElegirLogo').addEventListener('click', () => file.click());
        document.getElementById('btnIconosApp').addEventListener('click', () => descargarIconos(archivoLogo, form.COLOR_SECUNDARIO.value));
        file.addEventListener('change', async () => {
          const f = file.files[0];
          file.value = '';
          if (!f) return;
          archivoLogo = f;
          const btn = document.getElementById('btnElegirLogo');
          UI.cargando(btn, true, 'Subiendo logo…');
          try {
            const dataUrl = await UI.comprimirImagen(f, { max: 512, tipo: f.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', calidad: 0.9 });
            document.getElementById('cfgLogoPrev').src = dataUrl;
            const r = await API.call('configSubirLogo', { imagen: dataUrl });
            App.estado.config.LOGO_ID = r.LOGO_ID;
            API.setCache('configObtener', {}, App.estado.config);
            App.guardarBootLocal();
            App.cargarSesion(API.LS.get('sa_boot'), false);
            document.getElementById('btnIconosApp').classList.remove('d-none');
            UI.toast('Logo actualizado');
          } catch (ex) { UI.toast(ex.message, 'danger'); }
          finally { UI.cargando(btn, false); }
        });
      };

      API.swr('configObtener', {}, c => { if (ctx.vivo()) pintar(c); }).catch(err => { if (ctx.vivo()) errorCarga('cfgEmpCuerpo', 'configObtener', err); });
    },
    salir() { UI.aplicarMarca(App.estado.config); }
  });

  /** Genera íconos PNG (192/512/180) desde el logo elegido, para reemplazar en /icons de la PWA */
  function descargarIconos(file, fondo) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      [['icon-512.png', 512], ['icon-192.png', 192], ['apple-touch-icon.png', 180], ['icon-maskable-512.png', 512]].forEach(([nombre, t], i) => {
        const cv = document.createElement('canvas');
        cv.width = cv.height = t;
        const cx = cv.getContext('2d');
        cx.fillStyle = fondo || '#0f172a';
        cx.fillRect(0, 0, t, t);
        const margen = nombre.indexOf('maskable') >= 0 ? 0.2 : 0.12;
        const area = t * (1 - margen * 2);
        const k = Math.min(area / img.naturalWidth, area / img.naturalHeight);
        const w = img.naturalWidth * k, h = img.naturalHeight * k;
        cx.drawImage(img, (t - w) / 2, (t - h) / 2, w, h);
        setTimeout(() => {
          const a = document.createElement('a');
          a.download = nombre;
          a.href = cv.toDataURL('image/png');
          a.click();
        }, i * 350);
      });
      URL.revokeObjectURL(url);
      UI.toast('Íconos descargados. Reemplázalos en la carpeta /icons del frontend.', 'info', { duracion: 7000 });
    };
    img.src = url;
  }

  /* ============================================================
     PARÁMETROS
     ============================================================ */
  App.registrar('cfgParametros', {
    render(el, ctx) {
      const puede = App.puede('config', 'empresa');
      el.innerHTML = '<div class="cab-vista"><div><h3>Parámetros</h3><p>Reglas generales y listas desplegables del sistema.</p></div></div>' +
        soloLectura('empresa') + '<div id="cfgParCuerpo"><div class="sk" style="height:480px"></div></div>';

      const pintar = c => {
        const cont = document.getElementById('cfgParCuerpo');
        if (!cont) return;
        const dis = puede ? '' : ' disabled';
        const horas = [[8, '8 horas'], [24, '1 día'], [72, '3 días'], [168, '7 días'], [336, '14 días'], [720, '30 días']];
        const num = (n, lab, min, max, ayuda) => '<div class="col-sm-6 col-lg-4"><label class="form-label">' + lab + '</label><input type="number" name="' + n + '" class="form-control" min="' + min + '" max="' + max +
          '" value="' + esc(c[n]) + '"' + dis + '><div class="form-text">' + ayuda + '</div></div>';
        cont.innerHTML = '<form id="fParametros" novalidate><div class="row g-3">' +
          '<div class="col-12"><div class="card-sa"><div class="card-sa-cab"><h6><i class="fa-solid fa-shield-halved me-2 text-primary"></i>Seguridad y notificaciones</h6></div><div class="card-sa-cuerpo"><div class="row g-3">' +
          '<div class="col-sm-6 col-lg-4"><label class="form-label">Duración de la sesión</label><select name="SESION_HORAS" class="form-select"' + dis + '>' +
          horas.map(h => '<option value="' + h[0] + '"' + (String(h[0]) === String(c.SESION_HORAS) ? ' selected' : '') + '>' + h[1] + '</option>').join('') + '</select>' +
          '<div class="form-text">Tiempo antes de pedir login nuevamente.</div></div>' +
          '<div class="col-sm-6 col-lg-4 d-flex align-items-center"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="parNotifEmail"' +
          (c.NOTIF_EMAIL === 'SI' ? ' checked' : '') + dis + '><label class="form-check-label" for="parNotifEmail">Enviar notificaciones por correo</label></div></div>' +
          '</div></div></div></div>' +
          '<div class="col-12"><div class="card-sa"><div class="card-sa-cab"><h6><i class="fa-solid fa-camera me-2 text-primary"></i>Límites de fotos</h6></div><div class="card-sa-cuerpo"><div class="row g-3">' +
          num('MAX_FOTOS_TAREA', 'Fotos por tarea', 1, 10, 'Evidencias al completar (máx. 10)') +
          num('MAX_FOTOS_INSUMO', 'Fotos por movimiento', 1, 10, 'Ingresos, salidas y transferencias (máx. 10)') +
          num('MAX_FOTOS_DOC', 'Fotos de documento', 1, 5, 'Guías, facturas, actas (máx. 5)') +
          '</div></div></div></div>' +
          '<div class="col-12"><div class="card-sa"><div class="card-sa-cab"><h6><i class="fa-solid fa-list-ul me-2 text-primary"></i>Listas desplegables</h6></div><div class="card-sa-cuerpo"><div class="row g-3">' +
          '<div class="col-lg-6"><label class="form-label">Categorías de insumos</label><div data-chips="CATEGORIAS_INSUMOS"></div></div>' +
          '<div class="col-lg-6"><label class="form-label">Unidades de medida</label><div data-chips="UNIDADES_MEDIDA"></div></div>' +
          '<div class="col-lg-6"><label class="form-label">Categorías de equipos</label><div data-chips="CATEGORIAS_EQUIPOS"></div></div>' +
          '<div class="col-lg-6"><label class="form-label">Estados de equipos</label><div data-chips="ESTADOS_EQUIPO"></div></div>' +
          '</div><div class="form-text mt-2">Escribe un valor y presiona Enter para agregarlo. Usa × para quitarlo.</div></div>' +
          (puede ? '<div class="px-4 pb-4 text-end"><button type="submit" class="btn btn-primary px-4" id="btnGuardarPar"><i class="fa-solid fa-floppy-disk me-2"></i>Guardar parámetros</button></div>' : '') +
          '</div></div></div></form>';

        const listas = {};
        cont.querySelectorAll('[data-chips]').forEach(d => {
          const k = d.dataset.chips;
          const valores = String(c[k] || '').split(',').map(x => x.trim()).filter(Boolean);
          if (puede) listas[k] = UI.chips(d, valores);
          else { d.className = 'chips'; d.innerHTML = valores.map(v => '<span class="chip pe-2">' + esc(v) + '</span>').join(''); }
        });
        if (!puede) return;
        const form = document.getElementById('fParametros');
        form.addEventListener('submit', async e => {
          e.preventDefault();
          const d = UI.leerForm(form);
          d.NOTIF_EMAIL = document.getElementById('parNotifEmail').checked ? 'SI' : 'NO';
          for (const k of Object.keys(listas)) {
            const v = listas[k].get();
            if (!v.length) { UI.toast('La lista no puede quedar vacía', 'warning'); return; }
            d[k] = v.join(',');
          }
          const btn = document.getElementById('btnGuardarPar');
          UI.cargando(btn, true, 'Guardando…');
          try {
            const r = await API.call('configGuardar', d);
            App.estado.config = r;
            API.setCache('configObtener', {}, r);
            App.guardarBootLocal();
            UI.toast('Parámetros guardados');
          } catch (ex) { UI.toast(ex.message, 'danger'); }
          finally { UI.cargando(btn, false); }
        });
      };

      API.swr('configObtener', {}, c => { if (ctx.vivo()) pintar(c); }).catch(err => { if (ctx.vivo()) errorCarga('cfgParCuerpo', 'configObtener', err); });
    }
  });

  /* ============================================================
     CATÁLOGOS GENÉRICOS: SEDES / ÁREAS (con guardado optimista)
     ============================================================ */
  function vistaCatalogo(o) {
    let lista = [];
    let vivo = () => false;
    const contId = 'cat_' + o.vista;

    function pintar() {
      const cont = document.getElementById(contId);
      if (!cont) return;
      if (!lista.length) { cont.innerHTML = '<div class="card-sa">' + UI.vacio(o.icono, 'Aún no hay ' + o.plural.toLowerCase(), '') + '</div>'; return; }
      const puede = App.puede('config', o.perm);
      cont.innerHTML = '<div class="grid-cards">' + lista.map(r =>
        '<div class="card-sa item-card' + (r.Activo ? '' : ' inactivo') + (r._sync ? ' fila-sync' : '') + '">' +
        '<div class="ic-cab"><div class="ic-ico c-azul"><i class="fa-solid ' + o.icono + '"></i></div><div class="flex-grow-1 min-w-0">' +
        '<h6 class="ic-tit text-truncate">' + esc(r.Nombre) + (r._sync ? ' <i class="fa-solid fa-rotate fa-spin small text-primary"></i>' : '') + '</h6>' +
        '<div class="ic-sub">' + o.detalle(r) + '</div></div></div>' +
        '<div class="ic-pie"><span class="small text-body-secondary"><i class="fa-solid fa-users me-1"></i>' + (r.Usuarios || 0) + ' usuario(s)</span>' +
        '<div class="d-flex align-items-center gap-2"><span class="badge-estado ' + (r.Activo ? 'b-activo' : 'b-inactivo') + '">' + (r.Activo ? 'Activa' : 'Inactiva') + '</span>' +
        (puede && !r._sync ? '<button class="btn btn-icono btn-sm" data-acc="editar" data-id="' + r.ID + '" aria-label="Editar"><i class="fa-regular fa-pen-to-square"></i></button>' +
          '<button class="btn btn-icono btn-sm" data-acc="estado" data-id="' + r.ID + '" aria-label="' + (r.Activo ? 'Desactivar' : 'Activar') + '"><i class="fa-solid ' + (r.Activo ? 'fa-toggle-on text-success' : 'fa-toggle-off') + '"></i></button>' : '') +
        '</div></div></div>').join('') + '</div>';
    }

    function guardarLocal() {
      API.setCache(o.listar, {}, lista.filter(r => !r._sync));
      App.refrescarSesion();
    }

    function formulario(r) {
      const nuevo = !r;
      r = r || {};
      const m = UI.modal({
        titulo: (nuevo ? 'Nueva ' : 'Editar ') + o.singular.toLowerCase(), icono: o.icono,
        cuerpo: '<form id="fCat" novalidate><div class="row g-3">' + o.campos.map(c =>
          '<div class="' + (c.col || 'col-12') + '"><label class="form-label">' + esc(c.label) + (c.req ? ' *' : '') + '</label>' +
          (c.tipo === 'textarea' ? '<textarea name="' + c.name + '" class="form-control" rows="3">' + esc(r[c.name] || '') + '</textarea>'
            : '<input name="' + c.name + '" type="' + (c.tipo || 'text') + '" class="form-control" maxlength="120" value="' + esc(r[c.name] || '') + '">') + '</div>').join('') +
          '<div class="col-12"><div class="alert alert-danger py-2 small d-none" data-error></div></div></div></form>',
        pie: '<button type="button" class="btn btn-light" data-bs-dismiss="modal">Cancelar</button><button type="submit" form="fCat" class="btn btn-primary px-4"><i class="fa-solid fa-floppy-disk me-2"></i>Guardar</button>',
        alMostrar: el => el.querySelector('[name="Nombre"]').focus()
      });
      m.$('#fCat').addEventListener('submit', async e => {
        e.preventDefault();
        const d = UI.leerForm(m.$('#fCat'));
        const err = m.$('[data-error]');
        if (!d.Nombre) { err.textContent = 'El nombre es obligatorio.'; err.classList.remove('d-none'); return; }
        if (lista.some(x => x.Nombre.toLowerCase() === d.Nombre.toLowerCase() && x.ID !== r.ID)) { err.textContent = 'Ya existe un registro con ese nombre.'; err.classList.remove('d-none'); return; }
        if (!nuevo) d.ID = r.ID;
        const tempId = nuevo ? 'tmp-' + Date.now() : r.ID;
        const previo = nuevo ? null : Object.assign({}, r);
        const temp = Object.assign({}, r, d, { ID: tempId, Activo: nuevo ? true : r.Activo, Usuarios: r.Usuarios || 0, _sync: true });
        m.cerrar();
        if (nuevo) lista.unshift(temp); else lista[lista.findIndex(x => x.ID === r.ID)] = temp;
        pintar();
        try {
          const res = await API.call(o.guardar, d);
          const i = lista.findIndex(x => x.ID === tempId);
          res.Usuarios = r.Usuarios || 0;
          if (i >= 0) lista[i] = res;
          guardarLocal();
          if (vivo()) pintar();
          UI.toast(o.singular + (nuevo ? ' creada' : ' actualizada'));
        } catch (ex) {
          const i = lista.findIndex(x => x.ID === tempId);
          if (nuevo) lista.splice(i, 1); else if (i >= 0) lista[i] = previo;
          if (vivo()) pintar();
          UI.toast(ex.message, 'danger');
        }
      });
    }

    async function estado(r) {
      const activar = !r.Activo;
      if (!activar && !await UI.confirmar({ titulo: '¿Desactivar ' + r.Nombre + '?', texto: 'No aparecerá en las listas de selección. Los registros existentes se conservan.', confirmar: 'Desactivar', peligro: true })) return;
      const i = lista.findIndex(x => x.ID === r.ID);
      lista[i] = Object.assign({}, r, { Activo: activar, _sync: true });
      pintar();
      try {
        const res = await API.call(o.estado, { ID: r.ID, Activo: activar });
        res.Usuarios = r.Usuarios;
        lista[lista.findIndex(x => x.ID === r.ID)] = res;
        guardarLocal();
        UI.toast(o.singular + (activar ? ' activada' : ' desactivada'));
      } catch (ex) {
        lista[lista.findIndex(x => x.ID === r.ID)] = r;
        UI.toast(ex.message, 'danger');
      }
      if (vivo()) pintar();
    }

    App.registrar(o.vista, {
      render(el, ctx) {
        vivo = ctx.vivo;
        el.innerHTML = '<div class="cab-vista"><div><h3>' + esc(o.plural) + '</h3><p>' + esc(o.desc) + '</p></div>' +
          (App.puede('config', o.perm) ? '<button type="button" class="btn btn-primary" data-nuevo><i class="fa-solid fa-plus me-2"></i>Nueva ' + esc(o.singular.toLowerCase()) + '</button>' : '') + '</div>' +
          soloLectura(o.perm) + '<div id="' + contId + '">' + UI.skeletonCards(6) + '</div>';
        const bn = el.querySelector('[data-nuevo]');
        if (bn) bn.addEventListener('click', () => formulario(null));
        document.getElementById(contId).addEventListener('click', e => {
          const b = e.target.closest('[data-acc]');
          if (!b) return;
          const r = lista.find(x => x.ID === b.dataset.id);
          if (r) (b.dataset.acc === 'editar' ? formulario : estado)(r);
        });
        API.swr(o.listar, {}, d => { if (!vivo()) return; lista = d; pintar(); }).catch(err => { if (vivo()) errorCarga(contId, o.listar, err); });
      }
    });
  }

  vistaCatalogo({
    vista: 'cfgSedes', singular: 'Sede', plural: 'Sedes', icono: 'fa-location-dot', perm: 'sedes',
    desc: 'Locales u oficinas de la empresa. Se usan para transferencias de insumos y ubicación de equipos.',
    listar: 'sedesListar', guardar: 'sedeGuardar', estado: 'sedeEstado',
    campos: [
      { name: 'Nombre', label: 'Nombre de la sede', req: true },
      { name: 'Direccion', label: 'Dirección' },
      { name: 'Telefono', label: 'Teléfono', tipo: 'tel', col: 'col-md-6' },
      { name: 'Responsable', label: 'Responsable / encargado', col: 'col-md-6' }
    ],
    detalle: r => (r.Direccion ? '<i class="fa-solid fa-map-pin me-1"></i>' + esc(r.Direccion) : 'Sin dirección') +
      (r.Responsable ? '<br><i class="fa-regular fa-user me-1"></i>' + esc(r.Responsable) : '')
  });

  vistaCatalogo({
    vista: 'cfgAreas', singular: 'Área', plural: 'Áreas', icono: 'fa-sitemap', perm: 'areas',
    desc: 'Departamentos o áreas de trabajo del personal.',
    listar: 'areasListar', guardar: 'areaGuardar', estado: 'areaEstado',
    campos: [
      { name: 'Nombre', label: 'Nombre del área', req: true },
      { name: 'Descripcion', label: 'Descripción', tipo: 'textarea' }
    ],
    detalle: r => esc(r.Descripcion || 'Sin descripción')
  });

  /* ============================================================
     ROLES Y PERMISOS
     ============================================================ */
  App.registrar('cfgRoles', {
    render(el, ctx) {
      let datos = { roles: [], modulos: [], alcances: {} };
      const puede = App.puede('config', 'roles');
      el.innerHTML = '<div class="cab-vista"><div><h3>Roles y permisos</h3><p>Define qué puede ver y hacer cada rol, y el alcance de su información.</p></div>' +
        (puede ? '<button type="button" class="btn btn-primary" id="btnNuevoRol"><i class="fa-solid fa-plus me-2"></i>Nuevo rol</button>' : '') + '</div>' +
        soloLectura('roles') + '<div id="rolesCuerpo">' + UI.skeletonCards(4) + '</div>';

      const totalAcc = () => datos.modulos.reduce((a, m) => a + Object.keys(m.acciones).length, 0);

      const pintar = () => {
        const cont = document.getElementById('rolesCuerpo');
        if (!cont) return;
        const tot = totalAcc();
        cont.innerHTML = '<div class="grid-cards">' + datos.roles.map(r => {
          const n = Object.keys(r.Permisos || {}).reduce((a, k) => a + r.Permisos[k].length, 0);
          const mods = datos.modulos.filter(m => (r.Permisos || {})[m.id]);
          return '<div class="card-sa item-card' + (r._sync ? ' fila-sync' : '') + '"><div class="ic-cab"><div class="ic-ico ' + (r.ID === 'ROL-ADMIN' ? 'c-violeta' : 'c-azul') + '"><i class="fa-solid fa-user-shield"></i></div>' +
            '<div class="flex-grow-1 min-w-0"><h6 class="ic-tit">' + esc(r.Nombre) + (r.EsSistema ? ' <span class="badge-estado b-info ms-1">Sistema</span>' : '') + '</h6>' +
            '<div class="ic-sub">' + esc(r.Descripcion || 'Sin descripción') + '</div></div></div>' +
            '<div class="d-flex flex-wrap gap-1">' + mods.map(m => '<span class="badge-estado b-info"><i class="fa-solid ' + m.icono + ' me-1"></i>' + esc(m.nombre) + '</span>').join('') + '</div>' +
            '<div class="small text-body-secondary"><i class="fa-solid fa-eye me-1"></i>Alcance: <b>' + esc(datos.alcances[r.Alcance] || r.Alcance) + '</b> · ' + n + ' de ' + tot + ' permisos</div>' +
            '<div class="ic-pie"><span class="small text-body-secondary"><i class="fa-solid fa-users me-1"></i>' + (r.Usuarios || 0) + ' usuario(s)</span>' +
            (puede && !r._sync ? '<div><button class="btn btn-icono btn-sm" data-acc="editar" data-id="' + r.ID + '" aria-label="Editar"><i class="fa-regular fa-pen-to-square"></i></button>' +
              (r.EsSistema ? '' : '<button class="btn btn-icono btn-sm text-danger" data-acc="eliminar" data-id="' + r.ID + '" aria-label="Eliminar"><i class="fa-regular fa-trash-can"></i></button>') + '</div>' : '') +
            '</div></div>';
        }).join('') + '</div>';
      };

      const formulario = r => {
        const nuevo = !r;
        r = r || { Alcance: 'PROPIO', Permisos: { dashboard: ['ver'] } };
        const esAdmin = r.ID === 'ROL-ADMIN';
        const matriz = datos.modulos.map(m => {
          const tiene = (r.Permisos || {})[m.id] || [];
          const acc = Object.keys(m.acciones);
          return '<div class="perm-mod" data-mod="' + m.id + '"><div class="perm-mod-cab"><strong><span class="kpi-ico c-azul" style="width:34px;height:34px;font-size:.9rem"><i class="fa-solid ' + m.icono + '"></i></span>' + esc(m.nombre) + '</strong>' +
            '<div class="form-check form-switch m-0"><input class="form-check-input" type="checkbox" role="switch" data-todos="' + m.id + '"' + (acc.every(a => tiene.indexOf(a) >= 0) ? ' checked' : '') + (esAdmin ? ' disabled' : '') + ' aria-label="Todos los permisos de ' + esc(m.nombre) + '"></div></div>' +
            '<div class="perm-acciones">' + acc.map(a => '<div class="form-check"><input class="form-check-input" type="checkbox" id="p_' + m.id + '_' + a + '" data-perm="' + a + '"' +
              (tiene.indexOf(a) >= 0 ? ' checked' : '') + (esAdmin ? ' disabled' : '') + '><label class="form-check-label small" for="p_' + m.id + '_' + a + '">' + esc(m.acciones[a]) + '</label></div>').join('') +
            '</div></div>';
        }).join('');
        const m = UI.modal({
          titulo: nuevo ? 'Nuevo rol' : 'Editar rol: ' + r.Nombre, icono: 'fa-user-shield', tam: 'lg',
          cuerpo: '<form id="fRol" novalidate><div class="row g-3 mb-3">' +
            '<div class="col-md-6"><label class="form-label">Nombre del rol *</label><input name="Nombre" class="form-control" maxlength="60" value="' + esc(r.Nombre || '') + '"></div>' +
            '<div class="col-md-6"><label class="form-label">Alcance de la información</label><select name="Alcance" class="form-select"' + (esAdmin ? ' disabled' : '') + '>' +
            Object.keys(datos.alcances).map(k => '<option value="' + k + '"' + (k === r.Alcance ? ' selected' : '') + '>' + esc(datos.alcances[k]) + '</option>').join('') + '</select></div>' +
            '<div class="col-12"><label class="form-label">Descripción</label><input name="Descripcion" class="form-control" maxlength="150" value="' + esc(r.Descripcion || '') + '"></div></div>' +
            (esAdmin ? '<div class="alert alert-info small py-2"><i class="fa-solid fa-lock me-2"></i>El rol Administrador siempre tiene acceso total. Solo puedes cambiar su nombre y descripción.</div>' : '') +
            '<h6 class="fw-bold mb-2">Permisos por módulo</h6>' + matriz +
            '<div class="alert alert-danger py-2 small d-none" data-error></div></form>',
          pie: '<button type="button" class="btn btn-light" data-bs-dismiss="modal">Cancelar</button><button type="submit" form="fRol" class="btn btn-primary px-4" data-guardar><i class="fa-solid fa-floppy-disk me-2"></i>Guardar rol</button>'
        });
        m.$$('[data-todos]').forEach(sw => sw.addEventListener('change', () => {
          m.$$('[data-mod="' + sw.dataset.todos + '"] [data-perm]').forEach(c => { c.checked = sw.checked; });
        }));
        m.$$('[data-perm]').forEach(c => c.addEventListener('change', () => {
          const caja = c.closest('[data-mod]');
          if (c.checked && c.dataset.perm !== 'ver') caja.querySelector('[data-perm="ver"]').checked = true;
          if (!c.checked && c.dataset.perm === 'ver') caja.querySelectorAll('[data-perm]').forEach(x => { x.checked = false; });
          const todos = caja.querySelectorAll('[data-perm]');
          caja.querySelector('[data-todos]').checked = Array.from(todos).every(x => x.checked);
        }));
        m.$('#fRol').addEventListener('submit', async e => {
          e.preventDefault();
          const f = m.$('#fRol');
          const d = { Nombre: f.Nombre.value.trim(), Descripcion: f.Descripcion.value.trim(), Alcance: f.Alcance.value, Permisos: {} };
          const err = m.$('[data-error]');
          if (!d.Nombre) { err.textContent = 'El nombre del rol es obligatorio.'; err.classList.remove('d-none'); return; }
          m.$$('[data-mod]').forEach(caja => {
            const sel = Array.from(caja.querySelectorAll('[data-perm]:checked')).map(x => x.dataset.perm);
            if (sel.length) d.Permisos[caja.dataset.mod] = sel;
          });
          if (!nuevo) d.ID = r.ID;
          const btn = m.$('[data-guardar]');
          UI.cargando(btn, true, 'Guardando…');
          try {
            const res = await API.call('rolGuardar', d);
            const i = datos.roles.findIndex(x => x.ID === res.ID);
            if (i >= 0) datos.roles[i] = res; else datos.roles.push(res);
            API.setCache('rolesListar', {}, datos);
            m.cerrar();
            pintar();
            App.refrescarSesion();
            UI.toast('Rol guardado. Los usuarios verán los cambios en su próxima acción.');
          } catch (ex) {
            err.textContent = ex.message;
            err.classList.remove('d-none');
          } finally { UI.cargando(btn, false); }
        });
      };

      const eliminar = async r => {
        if (!await UI.confirmar({ titulo: '¿Eliminar el rol ' + r.Nombre + '?', texto: 'Esta acción no se puede deshacer.', confirmar: 'Eliminar', peligro: true })) return;
        const i = datos.roles.findIndex(x => x.ID === r.ID);
        datos.roles[i] = Object.assign({}, r, { _sync: true });
        pintar();
        try {
          await API.call('rolEliminar', { ID: r.ID });
          datos.roles = datos.roles.filter(x => x.ID !== r.ID);
          API.setCache('rolesListar', {}, datos);
          App.refrescarSesion();
          UI.toast('Rol eliminado');
        } catch (ex) {
          datos.roles[datos.roles.findIndex(x => x.ID === r.ID)] = r;
          UI.toast(ex.message, 'danger');
        }
        if (ctx.vivo()) pintar();
      };

      const bn = document.getElementById('btnNuevoRol');
      if (bn) bn.addEventListener('click', () => formulario(null));
      document.getElementById('rolesCuerpo').addEventListener('click', e => {
        const b = e.target.closest('[data-acc]');
        if (!b) return;
        const r = datos.roles.find(x => x.ID === b.dataset.id);
        if (r) (b.dataset.acc === 'editar' ? formulario : eliminar)(r);
      });
      API.swr('rolesListar', {}, d => { if (!ctx.vivo()) return; datos = d; pintar(); }).catch(err => { if (ctx.vivo()) errorCarga('rolesCuerpo', 'rolesListar', err); });
    }
  });
})();
