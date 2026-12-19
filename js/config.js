/* ============================================================
   config.js — Configuración del frontend
   1) Pega aquí la URL de tu implementación de Apps Script (termina en /exec)
   2) Cada vez que publiques cambios del frontend, sube VERSION (y en sw.js)
   ============================================================ */
window.APP_CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycbyhzCNBWDCofgWt-GkOSBZRbK5l032QYHwI5DvOGkWBVEWqD-PsZ_GcUQBFM4eE1w2i/exec',
  NOMBRE_APP: 'Firstmed',
  VERSION: '1.4.0',
  API_MIN: '1.4.0',         // versión mínima del backend (Apps Script) que necesita este frontend
  GITHUB_REPO: 'serviciosfixint-beep/sistema-administrable',   // para el enlace "Actualizar ícono ahora"
  NOTIF_INTERVALO: 60000   // ms entre consultas del contador de notificaciones
};
