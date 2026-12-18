//schema.js: define los datos de la API y las operaciones que se pueden pedir (contrato del P4)
import { buildSchema } from "graphql";

export const schema = buildSchema(`
    enum Rol { admin usuario }
    enum TipoIntercambio { oferta peticion }
    enum OrdenFecha { recientes antiguos }

    type Usuario {
        id: ID!
        nombre: String!
        email: String!
        rol: Rol!
    }

    # Lo único que un usuario normal ve de los demás
    type Autor {
        id: ID!
        nombre: String!
    }

    type Intercambio {
        id: ID!
        tipo: TipoIntercambio!
        titulo: String!
        email: String!
        fecha: String!
        descripcion: String!
        autor: Autor
        totalSelecciones: Int!
    }

    type PaginaIntercambios {
        items: [Intercambio!]!
        total: Int!
        pagina: Int!
        porPagina: Int!
        totalPaginas: Int!
    }

    type ResumenTipo {
        tipo: TipoIntercambio!
        total: Int!
        ultimaFecha: String
    }

    type Query {
        usuarioActivo: Usuario
        getUsuarios: [Usuario!]!
        getIntercambios: [Intercambio!]!
        gestionIntercambios: [Intercambio!]!
        obtenerSeleccion: [ID!]!
        buscarIntercambios(
            tipo: TipoIntercambio
            texto: String
            desde: String
            hasta: String
            usuarioId: ID
            orden: OrdenFecha = recientes
            pagina: Int = 1
            porPagina: Int = 10
        ): PaginaIntercambios!
        resumenIntercambios: [ResumenTipo!]!
    }

    type Mutation {
        login(email: String!, password: String!): Usuario!
        logout: Boolean!

        crearUsuario(nombre: String!, email: String!, password: String!, rol: Rol = usuario): Usuario!
        actualizarUsuario(id: ID!, nombre: String!, email: String!, password: String, rol: Rol): Usuario!
        borrarUsuario(id: ID!): Boolean!

        crearIntercambio(tipo: TipoIntercambio!, titulo: String!, email: String!, fecha: String!, descripcion: String!): Intercambio!
        actualizarIntercambio(id: ID!, tipo: TipoIntercambio!, titulo: String!, email: String!, fecha: String!, descripcion: String!): Intercambio!
        borrarIntercambio(id: ID!): Boolean!

        guardarSeleccion(intercambioId: ID!): Boolean!
        quitarDeSeleccion(intercambioId: ID!): Boolean!
    }
`);
