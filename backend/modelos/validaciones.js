//validaciones.js: comprobaciones que usan varios modelos

export const PATRON_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Comprueba el formato AAAA-MM-DD y que el día exista (rechaza 2026-02-30).
 * @param {string} texto
 * @returns {boolean}
 */
export function esFechaReal(texto) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;

    const fecha = new Date(`${texto}T00:00:00.000Z`);
    return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === texto;
}
