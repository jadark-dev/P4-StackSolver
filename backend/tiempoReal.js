// tiempoReal.js: Socket.IO sobre HTTPS, autenticado con la sesión de Express.
// Exporta publicar(sala, evento, datos) y las salas del contrato:
//   - 'intercambios'  -> todos los conectados
//   - 'usuario:<id>'  -> las pestañas de un mismo usuario

import { Server } from 'socket.io';

let io = null;

export function initSocket(servidor, sessionMiddleware) {
    io = new Server(servidor, {
        cors: { origin: true, credentials: true }
    });

    // Reutiliza la sesión de Express (misma cookie)
    io.engine.use(sessionMiddleware);

    // Autenticación del handshake: sin sesión no hay conexión
    io.use((socket, next) => {
        const session = socket.request.session;
        if (session && session.usuario) {
            socket.usuario = session.usuario;
            next();
        } else {
            next(new Error('NO_AUTENTICADO'));
        }
    });

    io.on('connection', (socket) => {
        const { id, email, rol } = socket.usuario;

        // Salas del contrato
        socket.join('intercambios');
        socket.join(`usuario:${id}`);

        console.log(`Socket conectado: ${email} (${rol})`);
    });

    return io;
}

export function publicar(sala, evento, datos) {
    if (!io) return;
    io.to(sala).emit(evento, datos);
}
