// auth/resolversSesion.js: login, logout y usuarioActivo.
// El login usa Usuario.comprobarCredenciales del modelo de Mongoose.

import { ErrorApi } from '../errores.js';
import { Usuario } from '../modelos/Usuario.js';

export const resolversSesion = {

    login: async ({ email, password }, context) => {
        if (!email || !password) {
            throw new ErrorApi('DATOS_INVALIDOS', 'El correo y la contraseña son obligatorios.');
        }

        // Devuelve { id, nombre, email, rol } o lanza ErrorApi('CREDENCIALES', ...)
        const usuario = await Usuario.comprobarCredenciales(email, password);

        // Guardamos el usuario en la sesión de Express
        context.req.session.usuario = {
            id: usuario.id,
            nombre: usuario.nombre,
            email: usuario.email,
            rol: usuario.rol
        };

        return usuario;
    },

    logout: async (_args, context) => {
        if (!context.req.session) return true;
        await new Promise((resolve, reject) =>
            context.req.session.destroy((err) => (err ? reject(err) : resolve()))
        );
        return true;
    },

    usuarioActivo: async (_args, context) => {
        return context.usuario || null;
    }
};
