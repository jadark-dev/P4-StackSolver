//El archivo schema.js se encarga de definirle a la API los datos que existen y que se puede hacer
import { buildSchema } from "graphql";

export const schema = buildSchema(`

    # TIPOS DE DATOS

    type Usuario {
        id: ID!
        nombre: String!
        email: String!
    }

    type Intercambio {
        id: ID!
        tipo: String!
        titulo: String!
        email: String!
        fecha: String!
        descripcion: String!
        usuarioId: String!
        autor: Usuario
    }

    type PaginaIntercambios {
        items: [Intercambio!]!
        total: Int!
        pagina: Int!
        porPagina: Int!
        totalPaginas: Int!
    }

    type ResumenTipo {
        tipo: String!
        total: Int!
        ultimaFecha: String
    }

    enum OrdenFecha {
        recientes
        antiguos
    }

    type AuthPayload {
        token: String!
        usuario: Usuario!
    }

    # Operaciones que nos permiten consultar datos
    type Query {
        getUsuarios: [Usuario]
        getIntercambios: [Intercambio]
        obtenerSeleccion(usuarioId: ID!): [ID!]!
        buscarIntercambios(
            tipo: String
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

    # Operaciones para modificar los datos (CRUDs)
    type Mutation {
        login(email: String!, password: String!): AuthPayload!
        crearUsuario(nombre: String!, email: String!, password: String!): Usuario
        actualizarUsuario(id: ID!, nombre: String!, email: String!, password: String!): Usuario
        borrarUsuario(id: ID!): String
        actualizarIntercambio(id: ID!, tipo: String!, titulo: String!, email: String!, fecha: String!, descripcion: String!, usuarioId: String!): Intercambio
        crearIntercambio(tipo: String!, titulo: String!, email: String!, fecha: String!, descripcion: String!, usuarioId: String!): Intercambio
        borrarIntercambio(id: ID!): String
        guardarSeleccion(usuarioId: ID!, intercambioId: ID!): Boolean!
        quitarDeSeleccion(usuarioId: ID!, intercambioId: ID!): Boolean!
    }
`);
