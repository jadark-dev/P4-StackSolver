// auth/permisos.js: control de acceso basado en roles.
// Lanza NO_AUTENTICADO si no hay sesión y SIN_PERMISO si el rol o la propiedad no permiten la acción.
// El admin pasa siempre; un usuario normal solo si el dato es suyo.

import { ErrorApi } from '../errores.js';

export function exigirPermiso(context, accion, idPropietario = null) {
    if (!context || !context.usuario) {
        throw new ErrorApi('NO_AUTENTICADO', 'Debes iniciar sesión.');
    }

    if (context.usuario.rol === 'admin') {
        return;
    }

    // Acciones permitidas a un usuario normal
    const accionesPermitidas = [
        'intercambio:ver',
        'intercambio:crear',
        'intercambio:actualizar',
        'intercambio:borrar',
        'usuario:ver',
        'usuario:actualizar',
        'usuario:borrar',
        'seleccion:gestionar'
    ];

    if (!accionesPermitidas.includes(accion)) {
        throw new ErrorApi('SIN_PERMISO', 'No tienes permiso para realizar esta acción.');
    }

    // Si hay propietario, el usuario debe ser el dueño
    if (idPropietario !== null && String(idPropietario) !== String(context.usuario.id)) {
        throw new ErrorApi('SIN_PERMISO', 'No tienes permiso sobre este recurso.');
    }
}
