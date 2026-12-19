/* ============================================================
   api.js — Cliente de la API (Google Apps Script) con caché local
   · POST text/plain → sin preflight CORS
   · swr(): muestra caché al instante y revalida en segundo plano
   ============================================================ */
const API = (() => {
  const LS = {
    get(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { limpiarCache(); } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* sin acceso */ } }
  };

  let token = LS.get('sa_token');
  const oyentes = {};
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  function on(ev, fn) { (oyentes[ev] = oyentes[ev] || []).push(fn); }
  function emit(ev, d) { (oyentes[ev] || []).forEach(fn => { try { fn(d); } catch (e) { console.error(e); } }); }

  function urlValida() {
    const u = (window.APP_CONFIG || {}).API_URL || '';
    return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u) && u.indexOf('PEGA_AQUI') < 0;
  }

  function error(msg, code) { const e = new Error(msg); e.code = code; return e; }

  async function call(action, data, opts) {
    opts = opts || {};
    const timeout = opts.timeout || 45000;
    const reintentos = opts.reintentos || 0;
    if (!urlValida()) throw error('Falta configurar la URL de la API (API_URL) en js/config.js', 'CFG');
    if (!navigator.onLine) throw error('Sin conexión a internet', 'RED');

    for (let intento = 0; ; intento++) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeout);
      try {
        const res = await fetch(APP_CONFIG.API_URL, {
          method: 'POST',
          redirect: 'follow',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: action, data: data || {}, token: token }),
          signal: ctrl.signal
        });
        clearTimeout(timer);
        if (!res.ok) throw Object.assign(new Error('HTTP ' + res.status), { red: true });
        let json;
        try { json = await res.json(); }
        catch (e) { throw error('Respuesta inválida del servidor. Revisa la implementación de Apps Script.', 'SRV'); }
        if (!json.ok) {
          let msg = json.error || 'Error desconocido';
          if (json.code === 'REQ' && /Acción no válida/.test(msg)) {
            msg = 'Esta función aún no está disponible en el servidor. El administrador debe actualizar la implementación de Apps Script a la versión ' +
              (APP_CONFIG.API_MIN || '') + ' o superior.';
          }
          const e = error(msg, json.code || 'ERR');
          if (e.code === 'AUTH') emit('auth', e);
          if (e.code === 'LICENCIA') emit('licencia', e);
          throw e;
        }
        return json.data;
      } catch (err) {
        clearTimeout(timer);
        const esRed = err.name === 'AbortError' || err.name === 'TypeError' || err.red;
        if (esRed && intento < reintentos) { await sleep(700 * (intento + 1)); continue; }
        if (esRed) {
          throw error(err.name === 'AbortError'
            ? 'El servidor tardó demasiado en responder. Intenta nuevamente.'
            : 'No se pudo conectar con el servidor.', 'RED');
        }
        throw err;
      }
    }
  }

  /** Lecturas: con 1 reintento automático ante fallos de red */
  const leer = (action, data, opts) => call(action, data, Object.assign({ reintentos: 1 }, opts));

  /** Varias acciones en una sola petición */
  const batch = calls => call('batch', { calls: calls }, { reintentos: 1 });

  function claveCache(action, data) {
    const boot = LS.get('sa_boot');
    const uid = boot && boot.usuario ? boot.usuario.ID : '';
    return 'sa_c_' + uid + '_' + action + '_' + JSON.stringify(data || {});
  }

  /** Stale-while-revalidate: onData(datos, desdeCache) se llama 1 o 2 veces */
  function swr(action, data, onData) {
    const k = claveCache(action, data);
    const previo = LS.get(k);
    if (previo !== null) onData(previo, true);
    return leer(action, data).then(v => {
      if (previo === null || JSON.stringify(previo) !== JSON.stringify(v)) {
        LS.set(k, v);
        onData(v, false);
      }
      return v;
    });
  }

  const getCache = (action, data) => LS.get(claveCache(action, data));
  const setCache = (action, data, v) => LS.set(claveCache(action, data), v);

  function limpiarCache() {
    try { Object.keys(localStorage).filter(k => k.indexOf('sa_c_') === 0).forEach(k => localStorage.removeItem(k)); } catch (e) { /* nada */ }
  }

  function setToken(t) { token = t; if (t) LS.set('sa_token', t); else LS.del('sa_token'); }

  return { call, leer, batch, swr, getCache, setCache, limpiarCache, setToken, getToken: () => token, on, LS, urlValida };
})();
