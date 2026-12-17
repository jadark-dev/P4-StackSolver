//El archivo resolvers.js dirige la lógica de la aplicación y cada función del schema.js tiene un equivalente aquí
//Este se conecta directamente a las colecciones de MongoDB

import { getDB } from './db.js';
import { ObjectId } from 'mongodb';
import bcrypt from 'bcryptjs';
import { consultasAvanzadas } from './consultasAvanzadas.js';

// Helper de control de acceso basado en roles (P4)
function requireRole(user, roles) {
    if (!user) {
        throw new Error('No autenticado');
    }
    if (!roles.includes(user.rol)) {
        throw new Error('Sin permiso');
    }
}

export const resolvers = {

    //Consultas avanzadas: filtros, paginación, $lookup y $group (consultasAvanzadas.js)
    ...consultasAvanzadas,

    // ==========================================
    // AUTENTICACIÓN Y SESIÓN (P4)
    // ==========================================

    login: async ({ email, password }, context) => {
        const db = getDB();
        const emailLimpio = email.trim().toLowerCase();

        const usuario = await db.collection("usuarios").findOne({ email: emailLimpio });

        // Mensaje unificado para evitar enumeración de usuarios
        if (!usuario) {
            throw new Error("Email o contraseña incorrectas");
        }

        const passwordValida = await bcrypt.compare(password, usuario.password);
        if (!passwordValida) {
            throw new Error("Email o contraseña incorrectas");
        }

        // Guardamos el usuario en la sesión del servidor
        context.session.user = {
            id: usuario._id.toString(),
            nombre: usuario.nombre,
            email: usuario.email,
            rol: usuario.rol || 'usuario'
        };

        return context.session.user;
    },

    logout: async (_, context) => {
        if (!context.session) return true;
        await new Promise((resolve, reject) =>
            context.session.destroy(err => (err ? reject(err) : resolve()))
        );
        return true;
    },

    usuarioActivo: async (_, context) => {
        return context.user || null;
    },

    // ==========================================
    // MUTATIONS (Escritura)
    // ==========================================

    crearUsuario: async ({ nombre, email, password }, context) => {
        requireRole(context.user, ['admin']);

        const nombreLimpio = nombre.trim();
        const emailLimpio = email.trim().toLowerCase();

        if (!nombreLimpio || !emailLimpio || !password.trim()) {
            throw new Error("Nombre, correo y contraseña son obligatorios.");
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLimpio)) {
            throw new Error("El correo electrónico no tiene un formato válido.");
        }

        const db = getDB();

        const usuarioExistente = await db.collection("usuarios").findOne({
            email: emailLimpio
        });

        if (usuarioExistente) {
            throw new Error("Ya existe un usuario con ese correo electrónico.");
        }

        const passwordEncriptada = await bcrypt.hash(password, 10);

        const nuevoUsuario = {
            nombre: nombreLimpio,
            email: emailLimpio,
            password: passwordEncriptada,
            rol: 'usuario'
        };

        const resultado = await db.collection("usuarios").insertOne(nuevoUsuario);

        return {
            id: resultado.insertedId.toHexString(),
            nombre: nuevoUsuario.nombre,
            email: nuevoUsuario.email,
            rol: nuevoUsuario.rol
        };
    },

    actualizarUsuario: async ({ id, nombre, email, password }, context) => {
        requireRole(context.user, ['admin', 'usuario']);

        // Un usuario normal solo puede editarse a sí mismo
        if (context.user.rol !== 'admin' && context.user.id !== id) {
            throw new Error('Sin permiso');
        }

        if (!ObjectId.isValid(id)) {
            throw new Error("El identificador del usuario no es válido.");
        }

        const nombreLimpio = nombre.trim();
        const emailLimpio = email.trim().toLowerCase();

        if (!nombreLimpio || !emailLimpio || !password.trim()) {
            throw new Error("Nombre, correo y contraseña son obligatorios.");
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLimpio)) {
            throw new Error("El correo electrónico no tiene un formato válido.");
        }

        const db = getDB();
        const identificador = new ObjectId(id);

        const correoOcupado = await db.collection("usuarios").findOne({
            email: emailLimpio,
            _id: { $ne: identificador }
        });

        if (correoOcupado) {
            throw new Error("Ya existe otro usuario con ese correo electrónico.");
        }

        const passwordEncriptada = await bcrypt.hash(password, 10);

        const datos = {
            nombre: nombreLimpio,
            email: emailLimpio,
            password: passwordEncriptada
        };

        const resultado = await db.collection("usuarios").updateOne(
            { _id: identificador },
            { $set: datos }
        );

        if (resultado.matchedCount === 0) {
            throw new Error("No existe un usuario con ese identificador.");
        }

        const usuarioActualizado = await db.collection("usuarios").findOne({ _id: identificador });

        return {
            id: identificador.toHexString(),
            nombre: datos.nombre,
            email: datos.email,
            rol: usuarioActualizado.rol || 'usuario'
        };
    },

    borrarUsuario: async ({ id }, context) => {
        requireRole(context.user, ['admin']);

        if (!ObjectId.isValid(id)) {
            throw new Error("El identificador del usuario no es válido.");
        }

        const db = getDB();

        // Buscar los IDs de los intercambios del usuario antes de borrarlos
        const intercambiosUsuario = await db.collection("intercambios").find({ usuarioId: id }).toArray();
        const idsIntercambios = intercambiosUsuario.map(i => i._id.toHexString());

        // Borrar las selecciones de OTROS usuarios que apuntaban a esos intercambios
        if (idsIntercambios.length > 0) {
            await db.collection("selecciones").deleteMany({ intercambioId: { $in: idsIntercambios } });
        }

        // Borrar los intercambios del usuario
        await db.collection("intercambios").deleteMany({ usuarioId: id });

        // Borrar las selecciones hechas por el propio usuario
        await db.collection("selecciones").deleteMany({ usuarioId: id });

        // Finalmente, borrar al usuario
        const resultado = await db.collection("usuarios").deleteOne({
            _id: new ObjectId(id)
        });

        if (resultado.deletedCount === 0) {
            throw new Error("No existe un usuario con ese identificador.");
        }

        return "Usuario y todos sus datos asociados eliminados correctamente";
    },

    crearIntercambio: async ({ tipo, titulo, email, fecha, descripcion, usuarioId }, context) => {
        requireRole(context.user, ['admin', 'usuario']);

        // Un usuario normal solo puede crear intercambios a su nombre
        if (context.user.rol !== 'admin' && context.user.id !== usuarioId) {
            throw new Error('Sin permiso');
        }

        const nuevoIntercambio = {
            tipo: tipo.trim(),
            titulo: titulo.trim(),
            email: email.trim().toLowerCase(),
            fecha: fecha.trim(),
            descripcion: descripcion.trim(),
            usuarioId: usuarioId.trim()
        };

        if (Object.values(nuevoIntercambio).some((valor) => valor === "")) {
            throw new Error("Todos los campos del intercambio son obligatorios.");
        }

        if (!["oferta", "peticion"].includes(nuevoIntercambio.tipo)) {
            throw new Error("El tipo debe ser 'oferta' o 'peticion'.");
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nuevoIntercambio.email)) {
            throw new Error("El correo electrónico no tiene un formato válido.");
        }

        const fechaValida = /^\d{4}-\d{2}-\d{2}$/.test(nuevoIntercambio.fecha);
        const fechaInterpretada = new Date(`${nuevoIntercambio.fecha}T00:00:00.000Z`);

        if (
            !fechaValida ||
            Number.isNaN(fechaInterpretada.getTime()) ||
            fechaInterpretada.toISOString().slice(0, 10) !== nuevoIntercambio.fecha
        ) {
            throw new Error("Introduce una fecha válida con formato YYYY-MM-DD.");
        }

        if (!ObjectId.isValid(nuevoIntercambio.usuarioId)) {
            throw new Error("El identificador del autor no es válido.");
        }

        const db = getDB();

        const autor = await db.collection("usuarios").findOne({
            _id: new ObjectId(nuevoIntercambio.usuarioId)
        });

        if (!autor) {
            throw new Error("No existe un usuario con el identificador del autor.");
        }

        const resultado = await db.collection("intercambios")
            .insertOne(nuevoIntercambio);

        // Notificar por Socket.IO (P4: tiempo real)
        try {
            const { getIO } = await import('./socket.js');
            const io = getIO();
            if (io) {
                io.emit('intercambio:actualizado', {
                    ...nuevoIntercambio,
                    id: resultado.insertedId.toHexString()
                });
            }
        } catch (e) {
            console.warn('No se pudo emitir evento de socket:', e.message);
        }

        return {
            ...nuevoIntercambio,
            id: resultado.insertedId.toHexString()
        };
    },

    actualizarIntercambio: async ({ id, tipo, titulo, email, fecha, descripcion, usuarioId }, context) => {
        requireRole(context.user, ['admin', 'usuario']);

        if (!ObjectId.isValid(id) || !ObjectId.isValid(usuarioId)) {
            throw new Error("El identificador del intercambio o del autor no es válido.");
        }

        const db = getDB();
        const identificador = new ObjectId(id);

        // Un usuario normal solo puede editar sus propios intercambios
        const intercambioExistente = await db.collection("intercambios").findOne({ _id: identificador });
        if (!intercambioExistente) {
            throw new Error("No existe un intercambio con ese identificador.");
        }
        if (context.user.rol !== 'admin' && context.user.id !== intercambioExistente.usuarioId) {
            throw new Error('Sin permiso');
        }

        const datos = {
            tipo: tipo.trim(),
            titulo: titulo.trim(),
            email: email.trim().toLowerCase(),
            fecha: fecha.trim(),
            descripcion: descripcion.trim(),
            usuarioId: new ObjectId(usuarioId).toHexString()
        };

        if (Object.values(datos).some((valor) => valor === "")) {
            throw new Error("Todos los campos del intercambio son obligatorios.");
        }

        if (!["oferta", "peticion"].includes(datos.tipo)) {
            throw new Error("El tipo debe ser 'oferta' o 'peticion'.");
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.email)) {
            throw new Error("El correo electrónico no tiene un formato válido.");
        }

        const fechaInterpretada = new Date(`${datos.fecha}T00:00:00.000Z`);

        if (
            !/^\d{4}-\d{2}-\d{2}$/.test(datos.fecha) ||
            Number.isNaN(fechaInterpretada.getTime()) ||
            fechaInterpretada.toISOString().slice(0, 10) !== datos.fecha
        ) {
            throw new Error("Introduce una fecha válida con formato YYYY-MM-DD.");
        }

        const autor = await db.collection("usuarios").findOne({
            _id: new ObjectId(datos.usuarioId)
        });

        if (!autor) {
            throw new Error("No existe un usuario con el identificador del autor.");
        }

        const resultado = await db.collection("intercambios").updateOne(
            { _id: identificador },
            { $set: datos }
        );

        if (resultado.matchedCount === 0) {
            throw new Error("No existe un intercambio con ese identificador.");
        }

        const actualizado = { ...datos, id: identificador.toHexString() };

        try {
            const { getIO } = await import('./socket.js');
            const io = getIO();
            if (io) io.emit('intercambio:actualizado', actualizado);
        } catch (e) {
            console.warn('No se pudo emitir evento de socket:', e.message);
        }

        return actualizado;
    },

    borrarIntercambio: async ({ id }, context) => {
        requireRole(context.user, ['admin', 'usuario']);

        if (!ObjectId.isValid(id)) {
            throw new Error("El identificador del intercambio no es válido.");
        }

        const db = getDB();
        const identificador = new ObjectId(id);

        const intercambioExistente = await db.collection("intercambios").findOne({ _id: identificador });
        if (!intercambioExistente) {
            throw new Error("No existe un intercambio con ese identificador.");
        }
        if (context.user.rol !== 'admin' && context.user.id !== intercambioExistente.usuarioId) {
            throw new Error('Sin permiso');
        }

        await db.collection("intercambios").deleteOne({ _id: identificador });

        // Borrado en cascada
        await db.collection("selecciones").deleteMany({ intercambioId: id });

        try {
            const { getIO } = await import('./socket.js');
            const io = getIO();
            if (io) io.emit('intercambio:actualizado', { id, eliminado: true });
        } catch (e) {
            console.warn('No se pudo emitir evento de socket:', e.message);
        }

        return "Intercambio eliminado correctamente";
    },

    guardarSeleccion: async ({ usuarioId, intercambioId }, context) => {
        requireRole(context.user, ['admin', 'usuario']);

        if (context.user.rol !== 'admin' && context.user.id !== usuarioId) {
            throw new Error('Sin permiso');
        }

        if (!ObjectId.isValid(usuarioId) || !ObjectId.isValid(intercambioId)) {
            throw new Error("Los identificadores no son válidos.");
        }

        const db = getDB();

        const usuario = await db.collection("usuarios").findOne({
            _id: new ObjectId(usuarioId)
        });

        const intercambio = await db.collection("intercambios").findOne({
            _id: new ObjectId(intercambioId)
        });

        if (!usuario || !intercambio) {
            throw new Error("El usuario o el intercambio no existe.");
        }

        await db.collection("selecciones").updateOne(
            { usuarioId, intercambioId },
            { $set: { usuarioId, intercambioId } },
            { upsert: true }
        );

        try {
            const { getIO } = await import('./socket.js');
            const io = getIO();
            if (io) io.emit('seleccion:actualizada', { usuarioId, intercambioId, accion: 'guardar' });
        } catch (e) {
            console.warn('No se pudo emitir evento de socket:', e.message);
        }

        return true;
    },

    quitarDeSeleccion: async ({ usuarioId, intercambioId }, context) => {
        requireRole(context.user, ['admin', 'usuario']);

        if (context.user.rol !== 'admin' && context.user.id !== usuarioId) {
            throw new Error('Sin permiso');
        }

        if (!ObjectId.isValid(usuarioId) || !ObjectId.isValid(intercambioId)) {
            throw new Error("Los identificadores no son válidos.");
        }

        const db = getDB();

        const resultado = await db.collection("selecciones").deleteOne({
            usuarioId,
            intercambioId
        });

        try {
            const { getIO } = await import('./socket.js');
            const io = getIO();
            if (io) io.emit('seleccion:actualizada', { usuarioId, intercambioId, accion: 'quitar' });
        } catch (e) {
            console.warn('No se pudo emitir evento de socket:', e.message);
        }

        return resultado.deletedCount === 1;
    },

    // ==========================================
    // QUERIES (Lectura)
    // ==========================================

    getUsuarios: async (_, context) => {
        requireRole(context.user, ['admin']);
        const db = getDB();
        const usuarios = await db.collection("usuarios").find().toArray();

        return usuarios.map(({ _id, password, ...datos }) => ({
            ...datos,
            id: _id.toHexString(),
            rol: datos.rol || 'usuario'
        }));
    },

    getIntercambios: async (_, context) => {
        requireRole(context.user, ['admin', 'usuario']);
        const db = getDB();
        const filtro = context.user.rol === 'admin' ? {} : { usuarioId: context.user.id };
        const intercambios = await db.collection("intercambios").find(filtro).toArray();

        return intercambios.map(({ _id, ...datos }) => ({
            ...datos,
            id: _id.toHexString()
        }));
    },

    obtenerSeleccion: async ({ usuarioId }, context) => {
        requireRole(context.user, ['admin', 'usuario']);

        if (context.user.rol !== 'admin' && context.user.id !== usuarioId) {
            throw new Error('Sin permiso');
        }

        if (!ObjectId.isValid(usuarioId)) {
            throw new Error("El identificador del usuario no es válido.");
        }

        const db = getDB();
        const selecciones = await db.collection("selecciones").find({
            usuarioId: usuarioId
        }).toArray();

        return selecciones.map((seleccion) => seleccion.intercambioId);
    }
};


