//esquemasMongo.js: Contiene las reglas que MongoDB aplica a los documentos ($jsonSchema) e índices
//Esta es la medida de seguridad para que la base de datos rechace datos incorrectos
//aunque alguien se salte la API

//Formatos reutilizados en los dos esquemas.
const PATRON_EMAIL = '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$';
const PATRON_FECHA = '^\\d{4}-\\d{2}-\\d{2}$';
const PATRON_OBJECTID = '^[0-9a-fA-F]{24}$';
/**
Esquemas $jsonSchema de cada colección
bsonType: indica el tipo de dato
required: campos que son obligatorios
enum: valores permitidos
*/
const esquemas = {
    usuarios: {
        $jsonSchema: {
            bsonType: 'object',
            required: ['nombre', 'email', 'password'],
            properties: {
                nombre: { bsonType: 'string', minLength: 1, description: 'Nombre obligatorio' },
                email: { bsonType: 'string', pattern: PATRON_EMAIL, description: 'Email con formato válido' },
                //Usamos un hash de bcrypt que siempre mide 60 caracteres: Impide guardar contraseñas en texto plano
                password: { bsonType: 'string', minLength: 60, description: 'Hash de bcrypt' },
                // Rol del usuario: admin o usuario normal (P4)
                rol: { enum: ['admin', 'usuario'], description: "Solo 'admin' o 'usuario'" }
            }
        }
    },
    intercambios: {
        $jsonSchema: {
            bsonType: 'object',
            required: ['tipo', 'titulo', 'email', 'fecha', 'descripcion', 'usuarioId',],
            properties: {
                tipo: { enum: ['oferta', 'peticion'], description: "Solo 'oferta' o 'peticion'"},
                titulo: { bsonType: 'string', minLength: 1 },
                email: { bsonType: 'string', pattern: PATRON_EMAIL },
                fecha: { bsonType: 'string', pattern: PATRON_FECHA },
                descripcion: { bsonType: 'string', minLength: 1 },
                usuarioId: { bsonType: 'string', pattern: PATRON_OBJECTID }
            }
        }
    }
};

/**
Aplica los esquemas de validación y crea los índices de búsqueda
Se llama solo una vez al conectar desde db.js
@param {import('mongodb').Db} db - Conexión a la  base de datos
@returns {Promise<void>}
*/
export async function prepararColecciones(db) {
    //Contiene las colecciones que ya existen en la base de datos
    const existentes = (await db.listCollections({}, { nameOnly: true }).toArray()).map((coleccion) => coleccion.name);

    for (const [nombre, validator] of Object.entries(esquemas)){
        //El valor 'moderate' valida los documentos nuevos y los ya válidos
        //sin bloquear los antiguos que no cumplan
        const opciones = { validator, validationLevel: 'moderate', validationAction: 'error' };
        try {
            if (existentes.includes(nombre)) {
                //La colección ya existe
                await db.command({ collMod: nombre, ...opciones });
            } else {
                //La colección no existe y se crea ya con la validación
                await db.createCollection(nombre, opciones);
            }
        } catch (error) {
            console.warn(`Aviso: no se pudo aplicar la validación a "${nombre}": ${error.message}`);
        }
    }

    //Estos índices aceleran los filtros y la ordenación de buscarIntercambios
    await db.collection('intercambios').createIndex({ tipo: 1, fecha:  -1 });
    await db.collection('intercambios').createIndex({ fecha: -1 });
    await db.collection('intercambios').createIndex({ usuarioId: 1 });

}