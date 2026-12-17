//Intercambio.js: modelo de la colección "intercambios"

import mongoose from 'mongoose';
import { ErrorApi } from '../errores.js';
import { pluginErrores } from './pluginErrores.js';
import { PATRON_EMAIL, esFechaReal } from './validaciones.js';

export const TIPOS = ['oferta', 'peticion'];

const esquemaIntercambio = new mongoose.Schema({
    tipo: {
        type: String,
        required: [true, 'El tipo es obligatorio.'],
        enum: { values: TIPOS, message: "El tipo debe ser 'oferta' o 'peticion'." }
    },
    titulo: {
        type: String,
        trim: true,
        required: [true, 'El título es obligatorio.'],
        maxlength: [100, 'El título no puede pasar de 100 caracteres.']
    },
    email: {
        type: String,
        trim: true,
        lowercase: true,
        required: [true, 'El correo es obligatorio.'],
        match: [PATRON_EMAIL, 'El correo electrónico no tiene un formato válido.']
    },
    fecha: {
        type: String, //Como texto AAAA-MM-DD se ordena bien y no hay líos de zona horaria
        trim: true,
        required: [true, 'La fecha es obligatoria.'],
        validate: { validator: esFechaReal, message: 'Introduce una fecha válida con formato AAAA-MM-DD.' }
    },
    descripcion: {
        type: String,
        trim: true,
        required: [true, 'La descripción es obligatoria.'],
        maxlength: [1000, 'La descripción no puede pasar de 1000 caracteres.']
    },
    //Referencia al autor. Mongoose convierte el texto a ObjectId automáticamente (casting)
    usuarioId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Usuario',
        required: [true, 'El autor es obligatorio.'],
        immutable: true //El autor no cambia aunque se edite el intercambio
    }
}, {
    collection: 'intercambios',
    timestamps: true
});

//ÍNDICES: uno por cada forma de consultar la colección
esquemaIntercambio.index({ fecha: -1 });               //Dashboard, ordenado por fecha
esquemaIntercambio.index({ tipo: 1, fecha: -1 });      //Filtro por tipo y resumen del gráfico
esquemaIntercambio.index({ usuarioId: 1, fecha: -1 }); //Pantalla de gestión: los de un usuario

//HOOK: no se puede publicar a nombre de un usuario que no existe
esquemaIntercambio.pre('save', async function () {
    if (this.isNew && !(await mongoose.model('Usuario').exists({ _id: this.usuarioId }))) {
        throw new ErrorApi('NO_ENCONTRADO', 'El autor del intercambio no existe.');
    }
});

//HOOK: al borrar un intercambio con intercambio.deleteOne() se borran sus selecciones
esquemaIntercambio.pre('deleteOne', { document: true, query: false }, async function () {
    await mongoose.model('Seleccion').deleteMany({ intercambioId: this._id });
});

esquemaIntercambio.plugin(pluginErrores);

export const Intercambio = mongoose.model('Intercambio', esquemaIntercambio);
