import { consultarGraphQL } from "./api.js";

export async function obtenerUsuarioActivo() {
    const datos = await consultarGraphQL(`
        query {
            usuarioActivo {
                id
                nombre
                email
                rol
            }
        }
    `);

    return datos.usuarioActivo;
}

export async function iniciarSesion(email, password) {
    const datos = await consultarGraphQL(`
        mutation Login($email: String!, $password: String!) {
            login(email: $email, password: $password) {
                id
                nombre
                email
                rol
            }
        }
    `, { email, password });

    return datos.login;
}

export async function cerrarSesion() {
    const datos = await consultarGraphQL(`
        mutation {
            logout
        }
    `);

    return datos.logout;
}