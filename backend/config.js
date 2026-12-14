import dotenv from 'dotenv';
dotenv.config();

if (!process.env.JWT_SECRET) {
    console.error("❌ ERROR FATAL: La variable JWT_SECRET no está definida en el archivo .env");
    process.exit(1); // Detiene el servidor
}

export const JWT_SECRET = process.env.JWT_SECRET;
