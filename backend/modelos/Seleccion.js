//Seleccion.js: modelo de la colección "selecciones" (qué intercambios ha elegido cada usuario)

import mongoose from 'mongoose';
import { pluginErrores } from './pluginErrores.js';

const { ObjectId } = mongoose.Schema.Types;

const esquemaSeleccion = new mongoose.Schema({
    usuarioId: { type: ObjectId, ref: 'Usuario', required: [true, 'El usuario es obligatorio.'] },
    intercambioId: { type: ObjectId, ref: 'Intercambio', required: [true, 'El intercambio es obligatorio.'] }
}, {
    collection: 'selecciones',
    timestamps: true
});

//ÍNDICES
esquemaSeleccion.index({ usuarioId: 1, intercambioId: 1 }, { unique: true }); //Evita selecciones repetidas
esquemaSeleccion.index({ intercambioId: 1 });                                  //Contar y borrar por intercambio

esquemaSeleccion.plugin(pluginErrores);

export const Seleccion = mongoose.model('Seleccion', esquemaSeleccion);
