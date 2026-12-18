//Pruebas de la API: ejecutan consultas GraphQL reales sin arrancar el servidor.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { graphql } from 'graphql';
import { conectarDB } from '../db.js';
import { schema } from '../schema.js';
import { resolvers } from '../resolvers.js';
import { Usuario } from '../modelos/Usuario.js';

let ana, berta, admin, idIntercambio;

//Hace una petición como si fuera el usuario indicado (null = sin sesión)
const pedir = (usuario, source) => graphql({ schema, source, rootValue: resolvers, contextValue: { usuario } });
const codigo = async (usuario, source) => (await pedir(usuario, source)).errors?.[0].extensions?.code;
const datos = async (usuario, source) => {
    const respuesta = await pedir(usuario, source);
    assert.equal(respuesta.errors, undefined, respuesta.errors?.[0].message);
    //graphql devuelve objetos sin prototipo; se copian para poder compararlos
    return JSON.parse(JSON.stringify(respuesta.data));
};

const CREAR = 'mutation { crearIntercambio(tipo: oferta, titulo: "Inglés", email: "ana@prueba.com", fecha: "2026-12-20", descripcion: "Clases") { id autor { nombre } totalSelecciones } }';

before(async () => {
    console.debug = () => {};
    await conectarDB('StackSolverP4_pruebas_api');
    await mongoose.connection.dropDatabase();
    await Usuario.syncIndexes();
    const crear = async (nombre, rol) => {
        const u = await Usuario.create({ nombre, email: `${nombre}@prueba.com`, password: 'secreta1', rol });
        return { id: u.id, nombre, email: u.email, rol: u.rol };
    };
    ana = await crear('ana', 'usuario');
    berta = await crear('berta', 'usuario');
    admin = await crear('jefa', 'admin');
});
after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
});

test('sin sesión no se puede leer ni escribir', async () => {
    for (const consulta of ['{ getUsuarios { id } }', '{ getIntercambios { id } }', '{ resumenIntercambios { total } }', '{ obtenerSeleccion }', CREAR]) {
        assert.equal(await codigo(null, consulta), 'NO_AUTENTICADO', consulta);
    }
});

test('registro: nadie se hace admin solo', async () => {
    const { crearUsuario } = await datos(null, 'mutation { crearUsuario(nombre: "Carla", email: "carla@prueba.com", password: "secreta1", rol: admin) { rol } }');
    assert.equal(crearUsuario.rol, 'usuario');
});

test('cada usuario ve solo sus datos; el admin, todos', async () => {
    idIntercambio = (await datos(ana, CREAR)).crearIntercambio.id;

    assert.equal((await datos(ana, '{ getUsuarios { id } }')).getUsuarios.length, 1);
    assert.ok((await datos(admin, '{ getUsuarios { id } }')).getUsuarios.length >= 3);
    assert.equal((await datos(berta, '{ getIntercambios { id } }')).getIntercambios.length, 1);
    assert.equal((await datos(berta, '{ gestionIntercambios { id } }')).gestionIntercambios.length, 0);
    assert.equal((await datos(admin, '{ gestionIntercambios { id } }')).gestionIntercambios.length, 1);
});

test('no se puede tocar lo de otra persona', async () => {
    assert.equal(await codigo(berta, `mutation { borrarIntercambio(id: "${idIntercambio}") }`), 'SIN_PERMISO');
    assert.equal(await codigo(berta, `mutation { borrarUsuario(id: "${ana.id}") }`), 'SIN_PERMISO');
    assert.equal(await codigo(berta, `mutation { actualizarUsuario(id: "${berta.id}", nombre: "b", email: "${berta.email}", rol: admin) { id } }`), 'SIN_PERMISO');
});

test('selecciones: no se duplican y suman en el total', async () => {
    const guardar = `mutation { guardarSeleccion(intercambioId: "${idIntercambio}") }`;
    await datos(berta, guardar);
    await datos(berta, guardar);
    const { buscarIntercambios } = await datos(berta, '{ buscarIntercambios(texto: "ingl") { total items { totalSelecciones autor { nombre } } } }');
    assert.deepEqual(buscarIntercambios, { total: 1, items: [{ totalSelecciones: 1, autor: { nombre: 'ana' } }] });
    assert.deepEqual((await datos(berta, '{ obtenerSeleccion }')).obtenerSeleccion, [idIntercambio]);
});

test('errores de datos con su código', async () => {
    assert.equal(await codigo(ana, 'mutation { borrarIntercambio(id: "abc") }'), 'DATOS_INVALIDOS');
    assert.equal(await codigo(ana, `mutation { borrarIntercambio(id: "${new mongoose.Types.ObjectId()}") }`), 'NO_ENCONTRADO');
    assert.equal(await codigo(null, 'mutation { crearUsuario(nombre: "x", email: "ana@prueba.com", password: "secreta1") { id } }'), 'DUPLICADO');
});

test('editar, resumir y borrar en cascada', async () => {
    const editar = `mutation { actualizarIntercambio(id: "${idIntercambio}", tipo: peticion, titulo: "Francés", email: "ana@prueba.com", fecha: "2026-12-21", descripcion: "x") { titulo totalSelecciones } }`;
    assert.deepEqual((await datos(ana, editar)).actualizarIntercambio, { titulo: 'Francés', totalSelecciones: 1 });
    assert.deepEqual((await datos(ana, '{ resumenIntercambios { tipo total } }')).resumenIntercambios, [{ tipo: 'peticion', total: 1 }]);

    await datos(admin, `mutation { borrarUsuario(id: "${ana.id}") }`);
    assert.deepEqual((await datos(berta, '{ getIntercambios { id } }')).getIntercambios, []);
    assert.deepEqual((await datos(berta, '{ obtenerSeleccion }')).obtenerSeleccion, []);
});
