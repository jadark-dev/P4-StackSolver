//El archivo server.js sirve como punto de entrada para la aplicación y se encarga de arrancar Express.
//También se encarga de configurar el endpoint de GraphQL

import express from 'express';
import dotenv from 'dotenv';
import { conectarDB } from './db.js';
import { graphqlHTTP } from 'express-graphql';
import { schema } from './schema.js';
import { resolvers } from './resolvers.js';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from './config.js';
import { fileURLToPath } from 'node:url';

//cargamos las variables del archivo .env que son las credenciales de MongoDB
dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

//Express sirve también el frontend: web y API comparten origen y no hace falta CORS
const rutaFrontend = fileURLToPath(new URL('../frontend', import.meta.url));
app.use(express.static(rutaFrontend));

// 2. ELIMINADA la línea: const JWT_SECRET = process.env.JWT_SECRET || '...';
// Ahora se usa la que viene importada de config.js

//Conectamos a MongoDB antes de arrancar el servidor
conectarDB().then(() => {
    
    // Configuramos el endpoint pasando una función (Middleware) para extraer el usuario
    app.use('/graphql', graphqlHTTP((req) => {
        
        // Extraemos el token de la cabecera "Authorization: Bearer <token>"
        const authHeader = req.headers.authorization || '';
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
        
        let user = null;
        if (token) {
            try {
                // Verificamos la firma del token y lo decodificamos
                user = jwt.verify(token, JWT_SECRET);
            } catch (error) {
                console.log("Token inválido o expirado");
            }
        }

        // Retornamos la configuración de GraphQL incluyendo el contexto
        return {
            schema: schema,
            rootValue: resolvers,
            graphiql: true, // Interfaz gráfica
            context: { user } // Pasamos el usuario a los resolvers
        };
    }));

    //Arrancamos el servidor para escuchar peticiones
    app.listen(PORT, () => {
        console.log(`Servidor GraphQL escuchando en http://localhost:${PORT}/graphql`);
    });
}).catch(err => {
    console.error("No se puede iniciar el servidor porque falló la conexión a la BD");
});

