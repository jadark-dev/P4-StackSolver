//pluginErrores.js: plugin de Mongoose que traduce los errores de la base de datos a ErrorApi.
//Un plugin es una función que recibe un esquema y le añade comportamiento; así los tres
//modelos comparten este código en lugar de repetirlo.

import { ErrorApi } from '../errores.js';

/**
 * @param {Error} error - Error original de Mongoose o de MongoDB
 * @returns {Error} Un ErrorApi si sabemos traducirlo; si no, el mismo error
 */
function traducir(error) {
    //Fallan las validaciones del esquema: juntamos los mensajes de todos los campos
    if (error.name === 'ValidationError') {
        const mensajes = Object.values(error.errors).map((detalle) =>
            //CastError: el valor no se puede convertir al tipo del campo (por ejemplo, un id mal escrito)
            detalle.name === 'CastError' ? `El valor de "${detalle.path}" no es válido.` : detalle.message
        );
        return new ErrorApi('DATOS_INVALIDOS', mensajes.join(' '));
    }

    //Se busca con un id que no tiene formato de ObjectId
    if (error.name === 'CastError') {
        return new ErrorApi('DATOS_INVALIDOS', `El valor de "${error.path}" no es válido.`);
    }

    //11000 es el código de MongoDB cuando se repite un valor en un índice único
    if (error.code === 11000) {
        const esEmail = Object.keys(error.keyPattern ?? {}).includes('email');
        return new ErrorApi('DUPLICADO', esEmail
            ? 'Ya existe un usuario con ese correo electrónico.'
            : 'Ese registro ya existe.');
    }

    return error;
}

/** @param {import('mongoose').Schema} esquema */
export function pluginErrores(esquema) {
    //Un hook "post" con tres parámetros solo se ejecuta cuando la operación ha fallado
    const alFallar = (error, _resultado, next) => next(traducir(error));

    esquema.post('save', alFallar);
    esquema.post(/^(find|update|delete|count)/, alFallar);
}
