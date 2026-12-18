//Pruebas de los modelos. Se ejecutan con: docker compose exec api npm test
//Usan una base de datos propia (StackSolverP4_pruebas), que se borra al terminar.

import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { conectarDB } from '../db.js';
import { Usuario } from '../modelos/Usuario.js';
import { Intercambio } from '../modelos/Intercambio.js';
import { Seleccion } from '../modelos/Seleccion.js';

const conCodigo = (codigo) => (error) => error.extensions?.code === codigo;
const ana = { nombre: 'Ana', email: 'ana@prueba.com', password: 'secreta1' };
const oferta = (usuarioId, cambios) => ({
    tipo: 'oferta', titulo: 'Inglés', email: 'ana@prueba.com',
    fecha: '2026-12-20', descripcion: 'Clases de inglés', usuarioId, ...cambios
});

before(() => conectarDB('StackSolverP4_pruebas'));
beforeEach(() => Promise.all([Usuario.deleteMany(), Intercambio.deleteMany(), Seleccion.deleteMany()]));
after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
});

test('la contraseña se cifra, no sale en las consultas y el rol por defecto es usuario', async () => {
    const { _id } = await Usuario.create({ ...ana, email: '  ANA@Prueba.com ' });
    const normal = await Usuario.findById(_id).lean();
    const conClave = await Usuario.findById(_id).select('+password').lean();

    assert.equal(normal.password, undefined);
    assert.equal(normal.email, 'ana@prueba.com');
    assert.equal(normal.rol, 'usuario');
    assert.match(conClave.password, /^\$2[aby]\$10\$/);
});

test('guardar sin cambiar la contraseña no la vuelve a cifrar', async () => {
    const { _id } = await Usuario.create(ana);
    const usuario = await Usuario.findById(_id);
    usuario.nombre = 'Ana María';
    await usuario.save();

    assert.equal((await Usuario.comprobarCredenciales(ana.email, ana.password)).nombre, 'Ana María');
});

test('comprobarCredenciales rechaza igual una clave mala que un correo inexistente', async () => {
    await Usuario.create(ana);
    await assert.rejects(Usuario.comprobarCredenciales(ana.email, 'otra'), conCodigo('CREDENCIALES'));
    await assert.rejects(Usuario.comprobarCredenciales('nadie@prueba.com', 'otra'), conCodigo('CREDENCIALES'));
});

test('no se puede cambiar la contraseña con updateOne', async () => {
    await Usuario.create(ana);
    await assert.rejects(Usuario.updateOne({ email: ana.email }, { password: 'sincifrar' }), /save\(\)/);
    await assert.rejects(Usuario.updateOne({ email: ana.email }, { $set: { password: 'sincifrar' } }), /save\(\)/);
});

test('usuarios: correo repetido y datos incorrectos', async () => {
    await Usuario.create(ana);
    await assert.rejects(Usuario.create({ ...ana, email: 'ANA@prueba.com' }), conCodigo('DUPLICADO'));

    for (const cambio of [{ email: 'mal' }, { password: '123' }, { password: '       ' }, { password: 'ñ'.repeat(40) }, { nombre: '  ' }, { rol: 'jefe' }]) {
        await assert.rejects(
            Usuario.create({ ...ana, email: 'otra@prueba.com', ...cambio }),
            conCodigo('DATOS_INVALIDOS'), JSON.stringify(cambio));
    }
});

test('intercambios: datos incorrectos, id mal escrito y autor inexistente', async () => {
    const { id } = await Usuario.create(ana);

    for (const cambio of [{ tipo: 'venta' }, { fecha: '2026-02-30' }, { fecha: '20/12/2026' }, { titulo: ' ' }, { usuarioId: 'abc' }]) {
        await assert.rejects(Intercambio.create(oferta(id, cambio)), conCodigo('DATOS_INVALIDOS'), JSON.stringify(cambio));
    }
    await assert.rejects(Intercambio.create(oferta(new mongoose.Types.ObjectId())), conCodigo('NO_ENCONTRADO'));
    await assert.rejects(Intercambio.findById('abc'), conCodigo('DATOS_INVALIDOS'));
});

test('editar un intercambio valida los datos y no cambia el autor', async () => {
    const [a, b] = await Usuario.create([ana, { ...ana, email: 'b@prueba.com' }]);
    const intercambio = await Intercambio.create(oferta(a.id));

    await assert.rejects(Intercambio.updateOne({ _id: intercambio.id }, { tipo: 'venta' }), conCodigo('DATOS_INVALIDOS'));
    intercambio.set({ titulo: 'Francés', usuarioId: b.id });
    await intercambio.save();

    const guardado = await Intercambio.findById(intercambio.id).lean();
    assert.equal(guardado.titulo, 'Francés');
    assert.equal(guardado.usuarioId.toString(), a.id);
});

test('una selección no se puede repetir', async () => {
    const usuario = await Usuario.create(ana);
    const intercambio = await Intercambio.create(oferta(usuario.id));
    const seleccion = { usuarioId: usuario.id, intercambioId: intercambio.id };

    await Seleccion.create(seleccion);
    await assert.rejects(Seleccion.create(seleccion), conCodigo('DUPLICADO'));
});

test('borrar en cascada no toca los datos de los demás', async () => {
    const [a, b] = await Usuario.create([ana, { ...ana, email: 'b@prueba.com' }]);
    const [deA, deB, otroDeB] = await Intercambio.create([oferta(a.id), oferta(b.id), oferta(b.id)]);
    await Seleccion.create([
        { usuarioId: b.id, intercambioId: deA.id },
        { usuarioId: a.id, intercambioId: deB.id },
        { usuarioId: b.id, intercambioId: deB.id },
        { usuarioId: b.id, intercambioId: otroDeB.id }
    ]);

    await otroDeB.deleteOne();
    assert.equal(await Seleccion.countDocuments(), 3);

    await a.deleteOne();
    assert.deepEqual(await Intercambio.distinct('_id'), [deB._id]);
    const quedan = await Seleccion.find().lean();
    assert.equal(quedan.length, 1);
    assert.equal(quedan[0].usuarioId.toString(), b.id);
});

test('los índices existen en MongoDB', async () => {
    const nombres = async (modelo) => (await modelo.collection.indexes()).map((indice) => indice.name);

    assert.ok((await nombres(Usuario)).includes('email_1'));
    assert.ok((await nombres(Intercambio)).includes('tipo_1_fecha_-1'));
    assert.ok((await nombres(Seleccion)).includes('usuarioId_1_intercambioId_1'));
});
