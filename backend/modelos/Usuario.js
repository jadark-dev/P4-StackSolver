//Usuario.js: modelo de la colección "usuarios"

import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ErrorApi } from '../errores.js';
import { pluginErrores } from './pluginErrores.js';
import { PATRON_EMAIL } from './validaciones.js';

export const ROLES = ['admin', 'usuario'];

const esquemaUsuario = new mongoose.Schema({
    nombre: {
        type: String,
        trim: true,
        required: [true, 'El nombre es obligatorio.'],
        maxlength: [80, 'El nombre no puede pasar de 80 caracteres.']
    },
    email: {
        type: String,
        trim: true,
        lowercase: true,
        required: [true, 'El correo es obligatorio.'],
        match: [PATRON_EMAIL, 'El correo electrónico no tiene un formato válido.'],
        unique: true //Crea un índice único: MongoDB rechaza los correos repetidos
    },
    password: {
        type: String,
        required: [true, 'La contraseña es obligatoria.'],
        minlength: [6, 'La contraseña debe tener al menos 6 caracteres.'],
        validate: {
            //bcrypt solo tiene en cuenta los primeros 72 bytes
            validator: (valor) => valor.trim() !== '' && Buffer.byteLength(valor) <= 72,
            message: 'La contraseña no puede estar en blanco ni pasar de 72 bytes.'
        },
        select: false //Las consultas no devuelven la contraseña salvo que se pida con +password
    },
    rol: {
        type: String,
        enum: { values: ROLES, message: 'El rol debe ser "admin" o "usuario".' },
        default: 'usuario'
    }
}, {
    collection: 'usuarios',
    timestamps: true //Añade createdAt y updatedAt
});

//HOOK: cifra la contraseña antes de guardar, solo si ha cambiado.
//Las validaciones ya se han hecho, así que el mínimo de 6 se aplica al texto original.
esquemaUsuario.pre('save', async function () {
    if (this.isModified('password')) {
        this.password = await bcrypt.hash(this.password, 10);
    }
});

//HOOK: updateOne y similares se saltan el hook anterior y guardarían la contraseña sin cifrar.
//Para cambiarla hay que cargar el usuario y usar save().
esquemaUsuario.pre(['updateOne', 'updateMany', 'findOneAndUpdate'], function () {
    const cambios = this.getUpdate() ?? {};
    if (cambios.password !== undefined || cambios.$set?.password !== undefined) {
        throw new Error('La contraseña solo se puede cambiar con save().');
    }
});

//HOOK: borrado en cascada. Se ejecuta con usuario.deleteOne().
//El usuario se borra el último: si algo falla a medias, se puede repetir la operación.
esquemaUsuario.pre('deleteOne', { document: true, query: false }, async function () {
    const Intercambio = mongoose.model('Intercambio');
    const Seleccion = mongoose.model('Seleccion');

    const idsIntercambios = await Intercambio.distinct('_id', { usuarioId: this._id });

    //Las selecciones del usuario y las que otros hicieron sobre sus intercambios
    await Seleccion.deleteMany({
        $or: [{ usuarioId: this._id }, { intercambioId: { $in: idsIntercambios } }]
    });
    await Intercambio.deleteMany({ usuarioId: this._id });
});

//Hash de relleno para comprobarCredenciales
const HASH_FALSO = bcrypt.hashSync('contraseña-que-no-usa-nadie', 10);

/**
 * Comprueba el correo y la contraseña. Lo usa el login.
 * @param {string} email
 * @param {string} password
 * @returns {Promise<object>} El usuario, sin la contraseña
 * @throws {ErrorApi} CREDENCIALES, con el mismo mensaje falle lo que falle
 */
esquemaUsuario.statics.comprobarCredenciales = async function (email, password) {
    const usuario = await this.findOne({ email: email.trim().toLowerCase() })
        .select('+password')
        .lean();

    //Si el correo no existe comparamos igualmente con un hash falso: la respuesta tarda
    //lo mismo y no se puede adivinar qué correos están registrados
    const coincide = await bcrypt.compare(password, usuario?.password ?? HASH_FALSO);

    if (!usuario || !coincide) {
        throw new ErrorApi('CREDENCIALES', 'Email o contraseña incorrectos.');
    }

    return { id: usuario._id.toString(), nombre: usuario.nombre, email: usuario.email, rol: usuario.rol };
};

esquemaUsuario.plugin(pluginErrores);

export const Usuario = mongoose.model('Usuario', esquemaUsuario);
