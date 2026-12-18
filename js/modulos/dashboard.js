/* ============================================================
   Módulo: Dashboard (resumen gráfico según rol y alcance)
   ============================================================ */
(() => {
  let charts = [];
  let ultimo = null;

  function destruir() {
    charts.forEach(c => { try { c.destroy(); } catch (e) { /* ya destruido */ } });
    charts = [];
  }

  function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }
  function oscuro() { return document.documentElement.getAttribute('data-bs-theme') === 'dark'; }

  function baseChart(extra) {
    return Object.assign({
      chart: { fontFamily: 'Inter, system-ui, sans-serif', toolbar: { show: false }, background: 'transparent', foreColor: oscuro() ? '#94a3b8' : '#64748b',
        animations: { enabled: true, speed: 450 } },
      theme: { mode: oscuro() ? 'dark' : 'light' },
      grid: { borderColor: oscuro() ? 'rgba(255,255,255,.07)' : 'rgba(15,23,42,.07)', strokeDashArray: 4 },
      dataLabels: { enabled: false },
      legend: { position: 'bottom', fontWeight: 500 },
      tooltip: { theme: oscuro() ? 'dark' : 'light' }
    }, extra);
  }

  function saludo() {
    const h = new Date().getHours();
    return h < 12 ? 'Buenos días' : (h < 19 ? 'Buenas tardes' : 'Buenas noches');
  }

  function kpi(icono, color, valor, texto, ruta) {
    const tag = ruta ? 'a href="' + ruta + '"' : 'div';
    return '<div class="col-6 col-md-4 col-xl"><' + tag + ' class="card-sa kpi"><div class="kpi-ico ' + color + '"><i class="fa-solid ' + icono + '"></i></div>' +
      '<div class="min-w-0"><div class="kpi-val">' + valor + '</div><div class="kpi-txt">' + UI.esc(texto) + '</div></div></' + (ruta ? 'a' : 'div') + '></div>';
  }

  function tarjeta(titulo, icono, cuerpoId, col) {
    return '<div class="' + (col || 'col-lg-6') + '"><div class="card-sa h-100"><div class="card-sa-cab"><h6><i class="fa-solid ' + icono +
      ' me-2 text-primary"></i>' + UI.esc(titulo) + '</h6></div><div class="card-sa-cuerpo" id="' + cuerpoId + '"></div></div></div>';
  }

  /** Eje numérico con ticks enteros (evita 0, 0, 1, 1…) */
  function ejeEntero(valores) {
    const max = Math.max(1, ...valores);
    const ticks = Math.min(max, 5);
    const paso = Math.ceil(max / ticks);
    return { min: 0, max: paso * ticks, tickAmount: ticks, labels: { formatter: v => Math.round(v) } };
  }

  function vacioChart(icono, texto) {
    return '<div class="chart-vacio"><i class="fa-solid ' + icono + '"></i><div class="small">' + UI.esc(texto) + '</div></div>';
  }

  function grafico(id, opciones) {
    const el = document.getElementById(id);
    if (!el || typeof ApexCharts === 'undefined') return;
    const c = new ApexCharts(el, opciones);
    c.render();
    charts.push(c);
  }

  function pintar(d) {
    ultimo = d;
    destruir();
    const cuerpo = document.getElementById('dashCuerpo');
    if (!cuerpo) return;
    const primario = css('--sa-primary') || '#2563eb';
    let kpis = '';
    let bloques = '';

    if (d.tareas) {
      const pe = d.tareas.porEstado || {};
      kpis += kpi('fa-list-check', 'c-azul', (pe['Pendiente'] || 0) + (pe['En proceso'] || 0) + (pe['Reabierta'] || 0), 'Tareas pendientes', '#/tareas');
      kpis += kpi('fa-clock', 'c-rojo', d.tareas.vencidas || 0, 'Tareas vencidas', '#/tareas');
      kpis += kpi('fa-user-check', 'c-violeta', d.tareas.misPendientes || 0, 'Asignadas a mí', '#/tareas');
      bloques += tarjeta('Tareas por estado', 'fa-chart-pie', 'chTareasEstado', 'col-lg-5');
      bloques += tarjeta('Actividad de los últimos 7 días', 'fa-chart-area', 'chTareasSerie', 'col-lg-7');
    }
    if (d.insumos) kpis += kpi('fa-triangle-exclamation', 'c-ambar', d.insumos.bajoMinimo || 0, 'Insumos bajo mínimo', '#/insumos');
    if (d.equipos) {
      kpis += kpi('fa-screwdriver-wrench', 'c-cian', d.equipos.misEquipos || 0, 'Equipos a mi cargo', '#/equipos');
      bloques += tarjeta('Equipos por estado', 'fa-toolbox', 'chEquipos', d.usuarios ? 'col-lg-6' : 'col-lg-12');
    }
    if (d.usuarios) {
      kpis += kpi('fa-users', 'c-verde', d.usuarios.activos || 0, 'Usuarios activos', App.puede('usuarios') ? '#/usuarios' : '');
      bloques += tarjeta('Usuarios por rol', 'fa-user-shield', 'chUsuarios', d.equipos ? 'col-lg-6' : 'col-lg-12');
    }
    if (d.tareas) bloques += tarjeta('Próximas a vencer', 'fa-hourglass-half', 'lsProximas', d.insumos ? 'col-lg-6' : 'col-lg-12');
    if (d.insumos) bloques += tarjeta('Insumos con stock bajo', 'fa-box-open', 'lsBajo', d.tareas ? 'col-lg-6' : 'col-lg-12');

    if (!kpis && !bloques) {
      cuerpo.innerHTML = '<div class="card-sa">' + UI.vacio('fa-chart-simple', 'Sin información para mostrar', 'Tu rol aún no tiene módulos asignados. Comunícate con el administrador.') + '</div>';
      return;
    }
    cuerpo.innerHTML = '<div class="row g-3 mb-3">' + kpis + '</div><div class="row g-3">' + bloques + '</div>' +
      '<p class="text-body-tertiary small text-end mt-3 mb-0"><i class="fa-regular fa-clock me-1"></i>Actualizado ' + UI.relativo(d.generado) + '</p>';

    /* --- Gráficos --- */
    if (d.tareas) {
      const pe = d.tareas.porEstado || {};
      const etiquetas = Object.keys(pe);
      const valores = etiquetas.map(k => pe[k]);
      if (valores.some(v => v > 0)) {
        grafico('chTareasEstado', baseChart({
          chart: Object.assign(baseChart().chart, { type: 'donut', height: 290 }),
          series: valores, labels: etiquetas,
          colors: ['#f59e0b', primario, '#8b5cf6', '#10b981', '#ef4444'],
          plotOptions: { pie: { donut: { size: '68%', labels: { show: true, total: { show: true, label: 'Total', fontWeight: 600 } } } } },
          stroke: { width: 0 }
        }));
      } else document.getElementById('chTareasEstado').innerHTML = vacioChart('fa-list-check', 'Aún no hay tareas registradas');

      const s = d.tareas.serie || { dias: [], creadas: [], realizadas: [] };
      const dias = s.dias.map(x => { const f = new Date(x + 'T12:00:00'); return f.toLocaleDateString('es-PE', { weekday: 'short', day: '2-digit' }); });
      grafico('chTareasSerie', baseChart({
        chart: Object.assign(baseChart().chart, { type: 'area', height: 290 }),
        series: [{ name: 'Asignadas', data: s.creadas }, { name: 'Realizadas', data: s.realizadas }],
        xaxis: { categories: dias, axisBorder: { show: false }, axisTicks: { show: false } },
        yaxis: ejeEntero(s.creadas.concat(s.realizadas)),
        colors: [primario, '#10b981'],
        stroke: { curve: 'smooth', width: 3 },
        fill: { type: 'gradient', gradient: { opacityFrom: 0.35, opacityTo: 0.02 } }
      }));

      const lp = document.getElementById('lsProximas');
      const prox = d.tareas.proximas || [];
      lp.innerHTML = prox.length ? '<ul class="lista-mini">' + prox.map(t => {
        const vencida = new Date(t.FechaLimite).getTime() < Date.now();
        return '<li>' + UI.avatar(App.nombreDe('usuarios', t.AsignadoA), '', 34) + '<div class="flex-grow-1 min-w-0"><div class="fw-semibold small text-truncate">' +
          UI.esc(t.Titulo) + '</div><div class="small text-body-secondary text-truncate">' + UI.esc(App.nombreDe('usuarios', t.AsignadoA)) + '</div></div>' +
          '<span class="badge-estado ' + (vencida ? 'b-peligro' : 'b-alerta') + '">' + UI.fecha(t.FechaLimite) + '</span></li>';
      }).join('') + '</ul>' : vacioChart('fa-calendar-check', 'No hay tareas próximas a vencer');
    }

    if (d.insumos) {
      const lb = document.getElementById('lsBajo');
      const bajo = d.insumos.listaBajo || [];
      lb.innerHTML = bajo.length ? '<ul class="lista-mini">' + bajo.map(i => {
        const pct = Math.min(100, Math.round((i.Stock / i.Minimo) * 100));
        return '<li><div class="kpi-ico c-ambar" style="width:38px;height:38px;font-size:1rem"><i class="fa-solid fa-box"></i></div><div class="flex-grow-1 min-w-0">' +
          '<div class="d-flex justify-content-between small"><span class="fw-semibold text-truncate">' + UI.esc(i.Nombre) + '</span><span class="text-body-secondary">' +
          i.Stock + ' / ' + i.Minimo + ' ' + UI.esc(i.Unidad || '') + '</span></div>' +
          '<div class="progress mt-1" style="height:6px"><div class="progress-bar bg-warning" style="width:' + pct + '%"></div></div></div></li>';
      }).join('') + '</ul>' : vacioChart('fa-circle-check', 'Todos los insumos están sobre el stock mínimo');
    }

    if (d.equipos) {
      const pe = d.equipos.porEstado || {};
      const k = Object.keys(pe);
      if (k.length && k.some(x => pe[x] > 0)) {
        grafico('chEquipos', baseChart({
          chart: Object.assign(baseChart().chart, { type: 'bar', height: 280 }),
          series: [{ name: 'Unidades', data: k.map(x => pe[x]) }],
          xaxis: { categories: k, axisBorder: { show: false }, axisTicks: { show: false } },
          yaxis: ejeEntero(k.map(x => pe[x])),
          plotOptions: { bar: { borderRadius: 8, columnWidth: '48%', distributed: true } },
          colors: ['#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#64748b', primario],
          legend: { show: false }
        }));
      } else document.getElementById('chEquipos').innerHTML = vacioChart('fa-toolbox', 'Aún no hay equipos registrados');
    }

    if (d.usuarios) {
      const pr = d.usuarios.porRol || {};
      const k = Object.keys(pr);
      if (k.length) {
        grafico('chUsuarios', baseChart({
          chart: Object.assign(baseChart().chart, { type: 'bar', height: 280 }),
          series: [{ name: 'Usuarios', data: k.map(x => pr[x]) }],
          xaxis: Object.assign({ categories: k }, ejeEntero(k.map(x => pr[x]))),
          plotOptions: { bar: { horizontal: true, borderRadius: 7, barHeight: '55%' } },
          colors: [primario]
        }));
      } else document.getElementById('chUsuarios').innerHTML = vacioChart('fa-users', 'Sin usuarios activos');
    }
  }

  App.registrar('dashboard', {
    salir: destruir,
    alCambiarTema() { if (ultimo) pintar(ultimo); },
    render(el, ctx) {
      const u = App.estado.usuario;
      const nombre = String(u.Nombres || '').split(' ')[0];
      const hoy = new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      el.innerHTML = '<div class="saludo"><div class="d-flex flex-wrap justify-content-between align-items-center gap-2 position-relative" style="z-index:1">' +
        '<div><h3>' + saludo() + ', ' + UI.esc(nombre) + ' 👋</h3><p class="text-capitalize">' + UI.esc(hoy) + '</p></div>' +
        '<div class="d-flex gap-2 flex-wrap"><span class="badge rounded-pill px-3 py-2"><i class="fa-solid fa-user-shield me-1"></i>' + UI.esc(App.estado.rol.Nombre) + '</span>' +
        '<span class="badge rounded-pill px-3 py-2"><i class="fa-solid fa-location-dot me-1"></i>' + UI.esc(App.nombreDe('sedes', u.SedeID)) + '</span></div></div></div>' +
        '<div id="dashCuerpo"><div class="row g-3 mb-3">' + '<div class="col-6 col-lg-3"><div class="sk sk-bloque"></div></div>'.repeat(4) + '</div>' +
        '<div class="row g-3"><div class="col-lg-5"><div class="sk sk-chart"></div></div><div class="col-lg-7"><div class="sk sk-chart"></div></div></div></div>';

      API.swr('dashboard', {}, d => { if (ctx.vivo()) pintar(d); }).catch(err => {
        if (!ctx.vivo()) return;
        if (API.getCache('dashboard', {}) === null) document.getElementById('dashCuerpo').innerHTML = UI.errorBox(err.message);
        else UI.toast('No se pudo actualizar el dashboard: ' + err.message, 'warning');
      });
    }
  });
})();
