//consultasAvanzadas.js: lecturas de intercambios con agregaciones ($match, $facet, $lookup, $group)

import mongoose from 'mongoose';
import { ErrorApi } from './errores.js';
import { exigirPermiso } from './auth/permisos.js';
import { Intercambio, TIPOS } from './modelos/Intercambio.js';
import { esFechaReal } from './modelos/validaciones.js';

const MAX_POR_PAGINA = 50;

//Los caracteres especiales de las expresiones regulares se buscan tal cual
const escaparRegex = (texto) => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

//aggregate() no convierte los tipos como hace find(): el id hay que convertirlo a mano
export function aObjectId(id) {
    if (!mongoose.isObjectIdOrHexString(id)) {
        throw new ErrorApi('DATOS_INVALIDOS', 'El identificador no es válido.');
    }
    return new mongoose.Types.ObjectId(id);
}

//Etapas que añaden el autor (solo su nombre) y cuántas veces se ha seleccionado
const COMPLETAR = [
    { $lookup: { from: 'usuarios', localField: 'usuarioId', foreignField: '_id', pipeline: [{ $project: { nombre: 1 } }], as: 'autor' } },
    { $unwind: { path: '$autor', preserveNullAndEmptyArrays: true } },
    { $lookup: { from: 'selecciones', localField: '_id', foreignField: 'intercambioId', as: 'selecciones' } },
    { $set: { totalSelecciones: { $size: '$selecciones' } } },
    { $unset: 'selecciones' }
];

//De documento de MongoDB a tipo Intercambio de GraphQL
function formatear({ _id, autor, ...datos }) {
    return { ...datos, id: String(_id), autor: autor ? { id: String(autor._id), nombre: autor.nombre } : null };
}

/**
 * Lista completa de intercambios que cumplen un filtro, los más recientes primero.
 * @param {object} [filtro]
 */
export async function listarIntercambios(filtro = {}) {
    const docs = await Intercambio.aggregate([{ $match: filtro }, { $sort: { fecha: -1, _id: -1 } }, ...COMPLETAR]);
    return docs.map(formatear);
}

/** Un intercambio con autor y total: es lo que devuelven las mutaciones y los eventos */
export async function intercambioCompleto(id) {
    const [intercambio] = await listarIntercambios({ _id: aObjectId(id) });
    return intercambio;
}

export const consultasAvanzadas = {

    /** Búsqueda con filtros opcionales, ordenada por fecha y paginada */
    buscarIntercambios: async ({ tipo, texto, desde, hasta, usuarioId, orden, pagina, porPagina }, context) => {
        exigirPermiso(context, 'intercambio:ver');

        if (pagina < 1) throw new ErrorApi('DATOS_INVALIDOS', 'La página debe ser 1 o mayor.');
        if (porPagina < 1 || porPagina > MAX_POR_PAGINA) {
            throw new ErrorApi('DATOS_INVALIDOS', `porPagina debe estar entre 1 y ${MAX_POR_PAGINA}.`);
        }

        //Solo se añaden al filtro los criterios que llegan
        const filtro = {};
        if (tipo && TIPOS.includes(tipo)) filtro.tipo = tipo;
        if (usuarioId) filtro.usuarioId = aObjectId(usuarioId);
        if (texto?.trim()) {
            const busqueda = { $regex: escaparRegex(texto.trim()), $options: 'i' };
            filtro.$or = [{ titulo: busqueda }, { descripcion: busqueda }];
        }
        for (const [nombre, valor, operador] of [['desde', desde, '$gte'], ['hasta', hasta, '$lte']]) {
            if (!valor) continue;
            if (!esFechaReal(valor)) throw new ErrorApi('DATOS_INVALIDOS', `"${nombre}" debe tener formato AAAA-MM-DD.`);
            filtro.fecha = { ...filtro.fecha, [operador]: valor };
        }

        const sentido = orden === 'antiguos' ? 1 : -1;

        //$facet calcula a la vez el total y la página pedida
        const [resultado] = await Intercambio.aggregate([
            { $match: filtro },
            { $sort: { fecha: sentido, _id: sentido } },
            {
                $facet: {
                    total: [{ $count: 'n' }],
                    items: [{ $skip: (pagina - 1) * porPagina }, { $limit: porPagina }, ...COMPLETAR]
                }
            }
        ]);

        const total = resultado.total[0]?.n ?? 0;
        return {
            items: resultado.items.map(formatear),
            total,
            pagina,
            porPagina,
            totalPaginas: Math.ceil(total / porPagina)
        };
    },

    /** Cuántos intercambios hay de cada tipo y la fecha del último */
    resumenIntercambios: async (_args, context) => {
        exigirPermiso(context, 'intercambio:ver');

        const grupos = await Intercambio.aggregate([
            { $group: { _id: '$tipo', total: { $sum: 1 }, ultimaFecha: { $max: '$fecha' } } },
            { $sort: { _id: 1 } }
        ]);
        return grupos.map(({ _id, ...resto }) => ({ tipo: _id, ...resto }));
    }
};
