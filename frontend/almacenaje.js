import { consultarGraphQL } from "./api.js";

export {
    obtenerUsuarioActivo,
    cerrarSesion
} from "./sesion.js";

//GESTIÓN DE USUARIOS (GraphQL)
export async function obtenerUsuarios() {
    const datos = await consultarGraphQL(`
        query {
            getUsuarios {
                id
                nombre
                email
                rol
            }
        }
    `);

    return datos.getUsuarios;
}

export async function altaUsuario(nombre, email, password, rol = "usuario") {
    const datos = await consultarGraphQL(`
        mutation CrearUsuario(
            $nombre: String!,
            $email: String!,
            $password: String!,
            $rol: Rol!
        ) {
            crearUsuario(
                nombre: $nombre,
                email: $email,
                password: $password,
                rol: $rol
            ) {
                id
                nombre
                email
                rol
            }
        }
    `, { nombre, email, password, rol });

    return datos.crearUsuario;
}

export async function actualizarUsuario(id, cambios) {
    const variables = {
        id,
        nombre: cambios.nombre.trim(),
        email: cambios.email.trim()
    };

    if (cambios.password) {
        variables.password = cambios.password;
    }

    if (cambios.rol) {
        variables.rol = cambios.rol;
    }

    const datos = await consultarGraphQL(`
        mutation ActualizarUsuario(
            $id: ID!,
            $nombre: String!,
            $email: String!,
            $password: String,
            $rol: Rol
        ) {
            actualizarUsuario(
                id: $id,
                nombre: $nombre,
                email: $email,
                password: $password,
                rol: $rol
            ) {
                id
                nombre
                email
                rol
            }
        }
    `, variables);

    return datos.actualizarUsuario;
}

export async function borrarUsuario(id) {
    const datos = await consultarGraphQL(`
        mutation BorrarUsuario($id: ID!) {
            borrarUsuario(id: $id)
        }
    `, { id });

    return datos.borrarUsuario;
}

//------------------------------------------------------------------------------------------------
// INTERCAMBIOS Y SELECCIONES MEDIANTE GRAPHQL

const camposIntercambio = `
    id
    tipo
    titulo
    email
    fecha
    descripcion
    autor { id nombre }
    totalSelecciones
`;

export async function obtenerIntercambios() {
    const datos = await consultarGraphQL(`
        query {
            getIntercambios {
                ${camposIntercambio}
            }
        }
    `);

    return datos.getIntercambios;
}

export async function obtenerIntercambiosGestion() {
    const datos = await consultarGraphQL(`
        query {
            gestionIntercambios {
                ${camposIntercambio}
            }
        }
    `);

    return datos.gestionIntercambios;
}

export async function guardarIntercambio(intercambio) {
    const { tipo, titulo, email, fecha, descripcion } = intercambio;

    const datos = await consultarGraphQL(`
        mutation CrearIntercambio(
            $tipo: TipoIntercambio!,
            $titulo: String!,
            $email: String!,
            $fecha: String!,
            $descripcion: String!
        ) {
            crearIntercambio(
                tipo: $tipo,
                titulo: $titulo,
                email: $email,
                fecha: $fecha,
                descripcion: $descripcion
            ) {
                ${camposIntercambio}
            }
        }
    `, { tipo, titulo, email, fecha, descripcion });

    return datos.crearIntercambio;
}

export async function actualizarIntercambio(id, intercambio) {
    const { tipo, titulo, email, fecha, descripcion } = intercambio;

    const datos = await consultarGraphQL(`
        mutation ActualizarIntercambio(
            $id: ID!,
            $tipo: TipoIntercambio!,
            $titulo: String!,
            $email: String!,
            $fecha: String!,
            $descripcion: String!
        ) {
            actualizarIntercambio(
                id: $id,
                tipo: $tipo,
                titulo: $titulo,
                email: $email,
                fecha: $fecha,
                descripcion: $descripcion
            ) {
                ${camposIntercambio}
            }
        }
    `, { id, tipo, titulo, email, fecha, descripcion });

    return datos.actualizarIntercambio;
}

export async function borrarIntercambio(id) {
    const datos = await consultarGraphQL(`
        mutation BorrarIntercambio($id: ID!) {
            borrarIntercambio(id: $id)
        }
    `, { id });

    return datos.borrarIntercambio;
}

export async function obtenerSeleccion() {
    const datos = await consultarGraphQL(`
        query {
            obtenerSeleccion
        }
    `);

    return datos.obtenerSeleccion;
}

export async function guardarSeleccion(intercambioId) {
    const datos = await consultarGraphQL(`
        mutation GuardarSeleccion($intercambioId: ID!) {
            guardarSeleccion(intercambioId: $intercambioId)
        }
    `, { intercambioId });

    return datos.guardarSeleccion;
}

export async function quitarDeSeleccion(intercambioId) {
    const datos = await consultarGraphQL(`
        mutation QuitarSeleccion($intercambioId: ID!) {
            quitarDeSeleccion(intercambioId: $intercambioId)
        }
    `, { intercambioId });

    return datos.quitarDeSeleccion;
}
