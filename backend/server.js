// server.js: arranque de Express, GraphQL, sesión, HTTPS condicional y Socket.IO.

import express from 'express';
import dotenv from 'dotenv';
import session from 'express-session';
import { graphqlHTTP } from 'express-graphql';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import https from 'node:https';
import http from 'node:http';

import { conectarDB } from './db.js';
import { schema } from './schema.js';
import { resolvers } from './resolvers.js';
import { initSocket } from './tiempoReal.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

// Servir el frontend
const rutaFrontend = fileURLToPath(new URL('../frontend', import.meta.url));
app.use(express.static(rutaFrontend));

// HTTPS solo si existen los certificados locales (certs/ está en .gitignore)
const hayCerts = fs.existsSync('certs/server-key.pem') && fs.existsSync('certs/server-cert.pem');

// Middleware de sesión reutilizable por GraphQL y Socket.IO
const sessionMiddleware = session({
    secret: process.env.SESSION_SECRET || 'dev_session_secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: hayCerts,        // true con HTTPS; false en HTTP (Docker/CodeSandbox)
        sameSite: 'lax',
        maxAge: 24 * 60 * 60 * 1000
    }
});

app.use(sessionMiddleware);

// GraphQL: contexto del contrato { usuario, req }
app.use('/graphql', graphqlHTTP((req) => ({
    schema,
    rootValue: resolvers,
    graphiql: true,
    context: {
        usuario: req.session.usuario || null,
        req
    }
})));

conectarDB().then(() => {
    let servidor;

    if (hayCerts) {
        servidor = https.createServer({
            key: fs.readFileSync('certs/server-key.pem'),
            cert: fs.readFileSync('certs/server-cert.pem')
        }, app);
    } else {
        servidor = http.createServer(app);
    }

    initSocket(servidor, sessionMiddleware);

    servidor.listen(PORT, () => {
        const protocolo = hayCerts ? 'https' : 'http';
        console.log(`Servidor GraphQL escuchando en ${protocolo}://localhost:${PORT}/graphql`);
    });
}).catch((err) => {
    console.error('No se puede iniciar el servidor porque falló la conexión a la BD', err);
});


