//errores.js: error común de la API. Lleva uno de los códigos acordados en el contrato.

/**
 * GraphQL copia "extensions" en la respuesta, así que el frontend puede leer
 * errors[0].extensions.code y decidir qué hacer sin depender del texto.
 */
export class ErrorApi extends Error {
    /**
     * @param {'NO_AUTENTICADO'|'CREDENCIALES'|'SIN_PERMISO'|'DATOS_INVALIDOS'|'DUPLICADO'|'NO_ENCONTRADO'} codigo
     * @param {string} mensaje - Texto que puede leer el usuario
     */
    constructor(codigo, mensaje) {
        super(mensaje);
        this.name = 'ErrorApi';
        this.extensions = { code: codigo };
    }
}
