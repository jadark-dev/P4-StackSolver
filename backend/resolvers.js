//resolvers.js: la lógica de cada operación del schema.js, usando los modelos de Mongoose.
//Cada resolver recibe (argumentos, context), con context = { usuario, req }.

import { ErrorApi } from './errores.js';
import { exigirPermiso } from './auth/permisos.js';
import { resolversSesion } from './auth/resolversSesion.js';
import { publicar } from './tiempoReal.js';
import { Usuario } from './modelos/Usuario.js';
import { Intercambio } from './modelos/Intercambio.js';
import { Seleccion } from './modelos/Seleccion.js';
import { consultasAvanzadas, listarIntercambios, intercambioCompleto, aObjectId } from './consultasAvanzadas.js';

//Nunca se devuelve el documento entero: solo los campos públicos
const aUsuario = ({ _id, nombre, email, rol }) => ({ id: String(_id), nombre, email, rol });

//Busca un documento por id o lanza NO_ENCONTRADO
async function buscar(modelo, id, nombre) {
    const documento = await modelo.findById(id);
    if (!documento) throw new ErrorApi('NO_ENCONTRADO', `No existe ${nombre} con ese identificador.`);
    return documento;
}

//Avisa a todos de cuántas selecciones tiene ahora un intercambio
async function publicarTotal(intercambioId) {
    const total = await Seleccion.countDocuments({ intercambioId });
    publicar('intercambios', 'seleccion:total', { intercambioId: String(intercambioId), total });
}

export const resolvers = {

    ...resolversSesion,     //login, logout y usuarioActivo
    ...consultasAvanzadas,  //buscarIntercambios y resumenIntercambios

    // ========== USUARIOS ==========

    getUsuarios: async (_args, context) => {
        exigirPermiso(context, 'usuario:ver');
        //El admin ve a todos; un usuario normal, solo a sí mismo
        const filtro = context.usuario.rol === 'admin' ? {} : { _id: context.usuario.id };
        const usuarios = await Usuario.find(filtro).sort({ nombre: 1 }).lean();
        return usuarios.map(aUsuario);
    },

    //Es el registro, así que no exige sesión. Solo el admin puede elegir el rol
    crearUsuario: async ({ nombre, email, password, rol }, context) => {
        const esAdmin = context.usuario?.rol === 'admin';
        const usuario = await Usuario.create({ nombre, email, password, rol: esAdmin ? rol ?? 'usuario' : 'usuario' });
        return aUsuario(usuario);
    },

    actualizarUsuario: async ({ id, nombre, email, password, rol }, context) => {
        exigirPermiso(context, 'usuario:actualizar', id);
        const usuario = await buscar(Usuario, id, 'un usuario');

        if (rol && rol !== usuario.rol) {
            if (context.usuario.rol !== 'admin') throw new ErrorApi('SIN_PERMISO', 'No puedes cambiar el rol.');
            usuario.rol = rol;
        }
        usuario.nombre = nombre;
        usuario.email = email;
        if (password) usuario.password = password; //Si no llega, se conserva la que había

        await usuario.save(); //save() valida y ejecuta el hook que cifra la contraseña
        return aUsuario(usuario);
    },

    borrarUsuario: async ({ id }, context) => {
        exigirPermiso(context, 'usuario:borrar', id);
        const usuario = await buscar(Usuario, id, 'un usuario');

        //Hay que apuntar qué va a cambiar antes de borrar, para avisar después
        const borrados = await Intercambio.distinct('_id', { usuarioId: usuario._id });
        const afectados = await Seleccion.distinct('intercambioId', { usuarioId: usuario._id, intercambioId: { $nin: borrados } });

        await usuario.deleteOne(); //El hook del modelo borra en cascada

        for (const idBorrado of borrados) publicar('intercambios', 'intercambio:borrado', { id: String(idBorrado) });
        for (const idAfectado of afectados) await publicarTotal(idAfectado);
        return true;
    },

    // ========== INTERCAMBIOS ==========

    //Dashboard: todos los ven
    getIntercambios: async (_args, context) => {
        exigirPermiso(context, 'intercambio:ver');
        return listarIntercambios();
    },

    //Pantalla de gestión: cada usuario solo los suyos; el admin, todos
    gestionIntercambios: async (_args, context) => {
        exigirPermiso(context, 'intercambio:ver');
        return listarIntercambios(context.usuario.rol === 'admin' ? {} : { usuarioId: aObjectId(context.usuario.id) });
    },

    crearIntercambio: async (datos, context) => {
        exigirPermiso(context, 'intercambio:crear');
        //El autor sale de la sesión, nunca de lo que envíe el navegador
        const { id } = await Intercambio.create({ ...datos, usuarioId: context.usuario.id });

        const intercambio = await intercambioCompleto(id);
        publicar('intercambios', 'intercambio:creado', intercambio);
        return intercambio;
    },

    actualizarIntercambio: async ({ id, tipo, titulo, email, fecha, descripcion }, context) => {
        exigirPermiso(context, 'intercambio:actualizar'); //Primero, que haya sesión
        const documento = await buscar(Intercambio, id, 'un intercambio');
        exigirPermiso(context, 'intercambio:actualizar', String(documento.usuarioId)); //Después, que sea suyo

        documento.set({ tipo, titulo, email, fecha, descripcion });
        await documento.save();

        const intercambio = await intercambioCompleto(id);
        publicar('intercambios', 'intercambio:actualizado', intercambio);
        return intercambio;
    },

    borrarIntercambio: async ({ id }, context) => {
        exigirPermiso(context, 'intercambio:borrar');
        const documento = await buscar(Intercambio, id, 'un intercambio');
        exigirPermiso(context, 'intercambio:borrar', String(documento.usuarioId));

        await documento.deleteOne(); //El hook borra sus selecciones
        publicar('intercambios', 'intercambio:borrado', { id });
        return true;
    },

    // ========== SELECCIONES (siempre las del usuario de la sesión) ==========

    obtenerSeleccion: async (_args, context) => {
        exigirPermiso(context, 'seleccion:gestionar');
        const selecciones = await Seleccion.find({ usuarioId: context.usuario.id }).lean();
        return selecciones.map((seleccion) => String(seleccion.intercambioId));
    },

    guardarSeleccion: async ({ intercambioId }, context) => {
        exigirPermiso(context, 'seleccion:gestionar');
        await buscar(Intercambio, intercambioId, 'un intercambio');

        const clave = { usuarioId: context.usuario.id, intercambioId };
        await Seleccion.updateOne(clave, clave, { upsert: true }); //upsert: si ya estaba, no se duplica

        await publicarTotal(intercambioId);
        publicar(`usuario:${context.usuario.id}`, 'seleccion:propia', { intercambioId, seleccionado: true });
        return true;
    },

    quitarDeSeleccion: async ({ intercambioId }, context) => {
        exigirPermiso(context, 'seleccion:gestionar');
        const { deletedCount } = await Seleccion.deleteOne({ usuarioId: context.usuario.id, intercambioId });

        if (deletedCount) {
            await publicarTotal(intercambioId);
            publicar(`usuario:${context.usuario.id}`, 'seleccion:propia', { intercambioId, seleccionado: false });
        }
        return deletedCount === 1;
    }
};
