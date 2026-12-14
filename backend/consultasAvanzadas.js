//consultasAvanzadas.js: consultas con filtros, paginación, $lookup y $group.
//Se añaden a los resolvers en resolvers.js con "...consultasAvanzadas".

import { getDB } from './db.js';
import { ObjectId} from 'mongodb';

const PATRON_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MAX_POR_PAGINA = 50;

/**
Hace que los caracteres especiales de las expresiones se busquen tal cual y no rompan la consulta
@param {string} texto - Texto escrito por el usuario
@returns {string} Texto seguro para usar en $regex
*/
function escaparRegex(texto) {
    return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
/**
Convierte un intercambio de MongoDB al formato del esquema GraphQL.
@param {object} doc - Documento de la colección intercambios
@returns {object} Intercambio con id en texto y el autor sin contraseña
*/
function formatearIntercambio({ _id, autor, ...datos }) {
    return {
        ...datos,
        id: _id.toHexString(),
        autor: autor ? { id: autor._id.toHexString(), nombre: autor.nombre, email: autor.email } : null
    };
}

export const consultasAvanzadas = {

     /**
     Busca intercambios con filtros opcionales, ordenados por fecha y paginados.
     Incluye los datos del autor con $lookup.
     @param {object} args
     @param {string} [args.tipo] - 'oferta' o 'peticion'.
     @param {string} [args.texto] - Texto a buscar en el título o la descripción.
     @param {string} [args.desde] - Fecha mínima (AAAA-MM-DD).
     @param {string} [args.hasta] - Fecha máxima (AAAA-MM-DD).
     @param {string} [args.usuarioId] - Solo los intercambios de este usuario.
     @param {string} [args.orden] - 'recientes' (por defecto) o 'antiguos'.
     @param {number} [args.pagina] - Número de página, empezando en 1.
     @param {number} [args.porPagina] - Resultados por página (máximo 50).
     @returns {Promise<object>} Página con los intercambios y los datos de paginación.
     */
    buscarIntercambios: async ({ tipo, texto, desde, hasta, usuarioId, orden, pagina, porPagina }) => {
        // 1. Validar la paginación
        if (pagina < 1) {
            throw new Error('La página debe ser 1 o mayor.');
        }
        if (porPagina < 1 || porPagina > MAX_POR_PAGINA) {
            throw new Error(`porPagina debe estar entre 1 y ${MAX_POR_PAGINA}.`);
        }

        // 2. Construir el filtro: solo se añaden los criterios que lleguen
        const filtro = {};

        if (tipo) {
            if (!['oferta', 'peticion'].includes(tipo)) {
                throw new Error("El tipo debe ser 'oferta' o 'peticion'.");
            }

            filtro.tipo = tipo;
        }

        if (usuarioId) {
            if (!ObjectId.isValid(usuarioId)) {
                throw new Error('El identificador del usuario no es válido.');
            }

            filtro.usuarioId = usuarioId;
        }

        if (texto && texto.trim()) {

            // $regex con la opción "i" busca el texto sin distinguir mayúsculas
            const busqueda = { $regex: escaparRegex(texto.trim()), $options: 'i' };
            // $or basta con que aparezca en el título o en la descripción
            filtro.$or = [{ titulo: busqueda }, { descripcion: busqueda }];
        }

        if (desde || hasta) {
            filtro.fecha = {};
            if (desde) {
                if(!PATRON_FECHA.test(desde)) throw new Error('"desde" debe tener formato AAAA-MM-DD.');
                filtro.fecha.$gte = desde;
            }

            if(hasta) {
                if(!PATRON_FECHA.test(hasta)) throw new Error('"hasta" debe de tener el formato AAAA-MM-DD');
                filtro.fecha.$lte = hasta;
            }
        }

        // 3. Orden: 1 = ascendente, -1 = descendente.
        // El _id desempata fechas iguales
        const sentido = orden === 'antiguos' ? 1 : -1;

        // 4. Pipeline de agregación hace que los documentos pasen por cada etapa en orden
        /*
         * $match: filtra los intercambios con los criterios del paso 2
         * $sort: ordena por fechas
         * $facet: hace dos cálculos a la vez sobre los mismos resultados
         * total: $count cuenta cuántos intercambios cumplen el requisito
         * items: la página perdida:
         *      $skip: se salta los de las páginas anteriores
         *      $limit se queda solo con los de esta página
         *      $lookup es el "JOIN" de MongoDB: Trae el autor de la colección
         * $lookup devuelve un Array y $unwind lo convierte en un solo objeto
         */
        const db = getDB();
        const [resultado] = await db.collection('intercambios').aggregate([
            { $match: filtro },
            { $sort: { fecha: sentido, _id: sentido } },
            {
                $facet: {
                    total: [{ $count: 'n' }],
                    items: [
                        { $skip: (pagina - 1) * porPagina },
                        { $limit: porPagina },
                        {
                            $lookup: {
                                from: 'usuarios',
                                let: { autorId: { $convert: { input: '$usuarioId', to: 'objectId', onError: null, onNull: null }}},
                                pipeline: [
                                    { $match: { $expr: { $eq: ['$_id', '$$autorId'] } } },
                                    { $project: { password: 0 } }
                                ],
                                as: 'autor'
                            }
                        },

                        { $unwind: { path: '$autor', preserveNullAndEmptyArrays: true } }
                    ]
                }
            }
        ]).toArray();

        const total = resultado.total.length > 0 ? resultado.total[0].n : 0;

        return {
            items: resultado.items.map(formatearIntercambio),
            total,
            pagina,
            porPagina,
            totalPaginas: Math.ceil(total / porPagina)
        };
    },

    resumenIntercambios: async () => {
        const db = getDB();
        const grupos = await db.collection('intercambios').aggregate([
            /**
             * Estaadísticas de intercambios agrupadas por tipo, con $group.
             * @returns {Promise<Array>{tipo: string, total: number, ultimaFecha: string}>>}
             */
            {
                $group: {
                    _id: '$tipo',
                    total: { $sum: 1 },
                    ultimaFecha: { $max: '$fecha' }
                }
            },
            { $sort: { _id: 1 } }
        ]).toArray();

        return grupos.map((grupo) => ({
            tipo: grupo._id,
            total: grupo.total,
            ultimaFecha: grupo.ultimaFecha
        }));
    }
};