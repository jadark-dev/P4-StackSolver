// El archivo server.js sirve como punto de entrada para la aplicación y se encarga de arrancar Express.
// También se encarga de configurar el endpoint de GraphQL, la sesión, HTTPS y Socket.IO.

import express from 'express';
import dotenv from 'dotenv';
import { conectarDB } from './db.js';
import { graphqlHTTP } from 'express-graphql';
import { schema } from './schema.js';
import { resolvers } from './resolvers.js';
import session from 'express-session';
import https from 'node:https';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initSocket } from './socket.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

// Express sirve también el frontend: web y API comparten origen y no hace falta CORS
const rutaFrontend = fileURLToPath(new URL('../frontend', import.meta.url));
app.use(express.static(rutaFrontend));

// Middleware de sesión (reutilizable por GraphQL y por Socket.IO)
const sessionMiddleware = session({
    secret: process.env.SESSION_SECRET || 'dev_session_secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        // En local con certificado autofirmado y HTTPS usamos secure: true.
        // Si pruebas en HTTP puro, ponlo en false.
        secure: process.env.NODE_ENV === 'production' ? true : true,
        sameSite: 'lax',
        maxAge: 24 * 60 * 60 * 1000
    }
});

app.use(sessionMiddleware);

// Configuramos el endpoint pasando una función para construir el contexto
app.use('/graphql', graphqlHTTP((req) => ({
    schema,
    rootValue: resolvers,
    graphiql: true,
    context: {
        user: req.session.user || null,
        session: req.session
    }
})));

// Conectamos a MongoDB antes de arrancar el servidor
conectarDB().then(() => {
    const key = fs.readFileSync('certs/server-key.pem');
    const cert = fs.readFileSync('certs/server-cert.pem');

    const httpsServer = https.createServer({ key, cert }, app);

    // Socket.IO sobre el mismo servidor HTTPS, reutilizando la sesión
    initSocket(httpsServer, sessionMiddleware);

    httpsServer.listen(PORT, () => {
        console.log(`Servidor GraphQL escuchando en https://localhost:${PORT}/graphql`);
    });
}).catch(err => {
    console.error("No se puede iniciar el servidor porque falló la conexión a la BD", err);
});
