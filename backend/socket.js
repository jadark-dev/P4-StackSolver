// backend/socket.js
import { Server } from 'socket.io';

let io = null;

export function initSocket(httpsServer, sessionMiddleware) {
    io = new Server(httpsServer, {
        cors: { origin: 'https://localhost:4000', credentials: true }
    });

    // Reutiliza la sesión de Express para autenticar sockets
    io.engine.use(sessionMiddleware);

    io.use((socket, next) => {
        const session = socket.request.session;
        if (session && session.user) {
            socket.user = session.user;
            next();
        } else {
            next(new Error('No autenticado'));
        }
    });

    io.on('connection', (socket) => {
        console.log(`Socket conectado: ${socket.user.email} (${socket.user.rol})`);
    });

    return io;
}

export function getIO() {
    return io;
}

