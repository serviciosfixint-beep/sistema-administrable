/* ============================================================
   Módulo: SuperAdmin (solo visible para el usuario "admin")
   Licencia de acceso al sistema · Resumen · Historial
   ============================================================ */
(() => {
  const esc = UI.esc;
  const ESTADOS = {
    SIN_LIMITE: { txt: 'Sin fecha límite', cls: 'c-azul', ico: 'fa-infinity', badge: 'b-info' },
    VIGENTE: { txt: 'Vigente', cls: 'c-verde', ico: 'fa-shield-halved', badge: 'b-activo' },
    POR_VENCER: { txt: 'Por vencer', cls: 'c-ambar', ico: 'fa-hourglass-half', badge: 'b-alerta' },
    VENCIDA: { txt: 'Vencida', cls: 'c-rojo', ico: 'fa-lock', badge: 'b-peligro' }
  };

  const fechaTxt = iso => iso ? new Date(iso + 'T12:00:00').toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const hoyISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };

  function sumarMeses(iso, meses) {
    const base = iso && iso >= hoyISO() ? new Date(iso + 'T12:00:00') : new Date(hoyISO() + 'T12:00:00');
    base.setMonth(base.getMonth() + meses);
    base.setMinutes(base.getMinutes() - base.getTimezoneOffset());
    return base.toISOString().slice(0, 10);
  }

  function descripcion(l) {
    if (l.estado === 'SIN_LIMITE') return 'Todos los usuarios pueden ingresar sin restricción de fecha.';
    if (l.vencida) return 'Venció el ' + fechaTxt(l.vence) + '. Solo el SuperAdmin puede ingresar.';
    if (l.dias === 0) return 'Vence hoy, ' + fechaTxt(l.vence) + ' a las 23:59.';
    return 'Válida hasta el ' + fechaTxt(l.vence) + ' (' + l.dias + ' día' + (l.dias === 1 ? '' : 's') + ').';
  }

  function pintar(info) {
    const cont = document.getElementById('supCuerpo');
    if (!cont) return;
    const l = info.licencia, st = info.stats;
    const e = ESTADOS[l.estado] || ESTADOS.SIN_LIMITE;
    cont.innerHTML = '<div class="row g-3">' +
      '<div class="col-lg-7"><div class="card-sa h-100"><div class="card-sa-cab"><h6><i class="fa-solid fa-key me-2 text-primary"></i>Licencia de acceso al sistema</h6></div><div class="card-sa-cuerpo">' +
      '<div class="lic-estado mb-4"><div class="kpi-ico ' + e.cls + '" style="width:58px;height:58px;font-size:1.5rem"><i class="fa-solid ' + e.ico + '"></i></div>' +
      '<div class="min-w-0"><span class="badge-estado ' + e.badge + '">' + e.txt + '</span><div class="fw-semibold mt-1">' + esc(descripcion(l)) + '</div></div></div>' +
      '<form id="fLicencia" novalidate><div class="row g-3">' +
      '<div class="col-sm-6"><label class="form-label" for="supVence">Fecha de vencimiento</label><input type="date" id="supVence" name="Vence" class="form-control" value="' + esc(l.vence || '') + '"' + (l.vence ? '' : ' disabled') + '></div>' +
      '<div class="col-sm-6 d-flex align-items-end"><div class="form-check form-switch mb-2"><input class="form-check-input" type="checkbox" role="switch" id="supSinLimite"' + (l.vence ? '' : ' checked') + '>' +
      '<label class="form-check-label" for="supSinLimite">Sin fecha límite</label></div></div>' +
      '<div class="col-12"><div class="d-flex flex-wrap gap-2" id="supRapidos">' + [[1, '+1 mes'], [3, '+3 meses'], [6, '+6 meses'], [12, '+1 año']].map(x =>
        '<button type="button" class="btn btn-sm btn-soft" data-meses="' + x[0] + '">' + x[1] + '</button>').join('') +
      '</div><div class="form-text">Los botones suman a partir de la fecha actual de vencimiento (o de hoy, si ya venció).</div></div>' +
      '<div class="col-sm-5"><label class="form-label" for="supAviso">Avisar con anticipación</label><div class="input-group"><input type="number" id="supAviso" name="Aviso" min="0" max="90" class="form-control" value="' + esc(l.aviso) + '"><span class="input-group-text">días</span></div></div>' +
      '<div class="col-12"><label class="form-label" for="supMensaje">Mensaje al vencer</label><textarea id="supMensaje" name="Mensaje" class="form-control" rows="2" maxlength="300" placeholder="' + esc(info.mensajeDefecto) + '">' + esc(l.mensaje || '') + '</textarea>' +
      '<div class="form-text">Es lo que verán los usuarios al intentar ingresar con la licencia vencida. Déjalo vacío para usar el mensaje predeterminado.</div></div>' +
      '<div class="col-12"><div class="alert alert-light border small mb-0"><i class="fa-solid fa-circle-info me-2 text-primary"></i>La licencia es válida hasta las 23:59 del día indicado. Al vencer, se cierran las sesiones de todos los usuarios en su siguiente acción y no pueden volver a ingresar. <b>El SuperAdmin nunca se bloquea.</b></div></div>' +
      '<div class="col-12 text-end"><button type="submit" class="btn btn-primary px-4" id="supGuardar"><i class="fa-solid fa-floppy-disk me-2"></i>Guardar licencia</button></div>' +
      '</div></form></div></div></div>' +

      '<div class="col-lg-5 d-flex flex-column gap-3"><div class="card-sa"><div class="card-sa-cab"><h6><i class="fa-solid fa-server me-2 text-primary"></i>Resumen del sistema</h6></div><div class="card-sa-cuerpo">' +
      '<div class="row g-2 text-center"><div class="col-4"><div class="kpi-val">' + st.usuariosActivos + '</div><div class="kpi-txt">Usuarios activos</div></div>' +
      '<div class="col-4"><div class="kpi-val">' + st.sesionesActivas + '</div><div class="kpi-txt">Sesiones abiertas</div></div>' +
      '<div class="col-4"><div class="kpi-val">' + st.usuariosBaja + '</div><div class="kpi-txt">De baja</div></div></div>' +
      '<div class="small text-body-secondary text-center mt-3">Backend v' + esc(st.version) + ' · App v' + esc(APP_CONFIG.VERSION) + '</div></div></div>' +
      '<div class="card-sa"><div class="card-sa-cab"><h6><i class="fa-regular fa-clock me-2 text-primary"></i>Últimos accesos</h6></div><div class="card-sa-cuerpo">' +
      (st.ultimosAccesos.length ? '<ul class="lista-mini">' + st.ultimosAccesos.map(u => '<li>' + UI.avatar(u.Nombres, u.FotoID, 32) + '<div class="flex-grow-1 min-w-0"><div class="small fw-semibold text-truncate">' + esc(u.Nombres) +
        '</div><div class="small text-body-secondary">@' + esc(u.Usuario) + '</div></div><span class="small text-body-secondary">' + UI.relativo(u.UltimoAcceso) + '</span></li>').join('') + '</ul>'
        : '<div class="small text-body-secondary">Aún no hay accesos de otros usuarios.</div>') + '</div></div>' +
      '<div class="card-sa"><div class="card-sa-cab"><h6><i class="fa-solid fa-clock-rotate-left me-2 text-primary"></i>Cambios de licencia</h6></div><div class="card-sa-cuerpo">' +
      (info.historial.length ? '<ul class="lista-mini">' + info.historial.slice(0, 8).map(h => '<li><span class="kpi-ico c-violeta" style="width:32px;height:32px;font-size:.8rem"><i class="fa-solid fa-key"></i></span>' +
        '<div class="flex-grow-1 small">' + (h.vence ? 'Vence el <b>' + esc(h.vence.split('-').reverse().join('/')) + '</b>' : '<b>Sin fecha límite</b>') + ' · aviso ' + h.aviso + ' días</div>' +
        '<span class="small text-body-secondary">' + UI.relativo(h.fecha) + '</span></li>').join('') + '</ul>' : '<div class="small text-body-secondary">Sin cambios registrados.</div>') +
      '</div></div></div></div>';

    const f = document.getElementById('fLicencia');
    const vence = document.getElementById('supVence');
    const sin = document.getElementById('supSinLimite');
    sin.addEventListener('change', () => { vence.disabled = sin.checked; if (!sin.checked && !vence.value) vence.value = sumarMeses('', 12); });
    document.getElementById('supRapidos').addEventListener('click', e => {
      const b = e.target.closest('[data-meses]');
      if (!b) return;
      sin.checked = false;
      vence.disabled = false;
      vence.value = sumarMeses(vence.value || l.vence, Number(b.dataset.meses));
    });
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const d = { Vence: sin.checked ? '' : vence.value, Aviso: document.getElementById('supAviso').value, Mensaje: document.getElementById('supMensaje').value.trim() };
      if (!sin.checked && !d.Vence) { UI.toast('Indica la fecha de vencimiento o marca "Sin fecha límite"', 'warning'); return; }
      if (d.Vence && d.Vence < hoyISO() && !await UI.confirmar({ titulo: '¿Guardar una fecha ya vencida?', texto: 'Todos los usuarios, excepto tú, quedarán bloqueados de inmediato.', confirmar: 'Sí, bloquear acceso', peligro: true })) return;
      const btn = document.getElementById('supGuardar');
      UI.cargando(btn, true, 'Guardando…');
      try {
        const r = await API.call('superLicenciaGuardar', d);
        API.setCache('superInfo', {}, r);
        App.estado.licencia = { estado: r.licencia.estado, vence: r.licencia.vence, dias: r.licencia.dias, porVencer: r.licencia.porVencer, vencida: r.licencia.vencida };
        pintar(r);
        UI.toast(r.licencia.vencida ? 'Licencia guardada: el acceso de los demás usuarios está bloqueado' : 'Licencia actualizada');
      } catch (ex) { UI.toast(ex.message, 'danger'); }
      finally { UI.cargando(btn, false); }
    });
  }

  App.registrar('superadmin', {
    render(el, ctx) {
      el.innerHTML = '<div class="cab-vista"><div><h3><i class="fa-solid fa-crown me-2 text-warning"></i>SuperAdmin</h3><p>Control de la licencia de acceso al sistema. Esta sección solo es visible para ti.</p></div></div>' +
        '<div id="supCuerpo"><div class="row g-3"><div class="col-lg-7"><div class="sk" style="height:460px"></div></div><div class="col-lg-5"><div class="sk" style="height:460px"></div></div></div></div>';
      API.swr('superInfo', {}, d => { if (ctx.vivo()) pintar(d); }).catch(err => {
        if (!ctx.vivo()) return;
        if (API.getCache('superInfo', {}) === null) document.getElementById('supCuerpo').innerHTML = UI.errorBox(err.message);
        else UI.toast(err.message, 'warning');
      });
    }
  });
})();
