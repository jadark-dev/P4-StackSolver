//db.js: conexión con MongoDB mediante Mongoose

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { Usuario } from './modelos/Usuario.js';
import { Intercambio } from './modelos/Intercambio.js';
import { Seleccion } from './modelos/Seleccion.js';

dotenv.config();

//updateOne y similares no pasan las validaciones del esquema si no se activa esto
mongoose.set('runValidators', true);

mongoose.connection.on('disconnected', () => console.warn('Conexión con MongoDB perdida; Mongoose reintentará.'));

/**
 * Conecta con MongoDB, espera a que existan los índices y crea el administrador inicial.
 * @param {string} [nombreBD] - Las pruebas usan otra base de datos para no tocar la real
 */
export async function conectarDB(nombreBD = 'StackSolverP4') {
    await mongoose.connect(process.env.MONGODB_URI, {
        dbName: nombreBD,
        maxPoolSize: 10,               //Hasta 10 conexiones abiertas que se reutilizan entre peticiones
        serverSelectionTimeoutMS: 8000 //Si la base de datos no responde en 8 s, error claro
    });

    //init() termina cuando los índices están creados. Sin esperar, los primeros
    //registros podrían colarse con el correo repetido
    await Promise.all([Usuario.init(), Intercambio.init(), Seleccion.init()]);

    await crearAdminInicial();
    console.log('Conectado a MongoDB con Mongoose.');
}

//El correo y la contraseña del administrador salen del .env: el repositorio es público
async function crearAdminInicial() {
    const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

    if (await Usuario.exists({ rol: 'admin' })) return;

    if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
        console.warn('No hay ningún administrador. Define ADMIN_EMAIL y ADMIN_PASSWORD en el .env.');
        return;
    }

    await Usuario.create({ nombre: 'Administrador', email: ADMIN_EMAIL, password: ADMIN_PASSWORD, rol: 'admin' });
    console.log(`Administrador creado: ${ADMIN_EMAIL}`);
}
