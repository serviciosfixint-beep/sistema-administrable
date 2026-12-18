/* ============================================================
   config.js — Configuración del frontend
   1) Pega aquí la URL de tu implementación de Apps Script (termina en /exec)
   2) Cada vez que publiques cambios del frontend, sube VERSION (y en sw.js)
   ============================================================ */
window.APP_CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycbxj-zIkZv4G9w8HW5vSYUZLZRmjlqGeqRwljdC0ubF1hCO9QWkiJgQmFZY6zlcwRlsT/exec',
  NOMBRE_APP: 'Sistema Administrable',
  VERSION: '1.3.1',
  API_MIN: '1.3.0',         // versión mínima del backend (Apps Script) que necesita este frontend
  NOTIF_INTERVALO: 60000   // ms entre consultas del contador de notificaciones
};
