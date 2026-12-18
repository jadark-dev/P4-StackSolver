import {
    obtenerUsuarioActivo,
    iniciarSesion
} from "./sesion.js";

function mostrarUsuarioActivo(usuario) {
    const indicador = document.getElementById("usuarioActivo");
    indicador.textContent = usuario?.nombre ?? "-no login-";
}

document.addEventListener("DOMContentLoaded", async () => {
    const formulario = document.getElementById("loginForm");
    const mensaje = document.getElementById("mensaje");
    const boton = formulario.querySelector('button[type="submit"]');

    mostrarUsuarioActivo(null);

    formulario.addEventListener("submit", async (evento) => {
        evento.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        boton.disabled = true;
        mensaje.className = "mt-3 text-center text-muted";
        mensaje.textContent = "Iniciando sesión…";

        try {
            const usuario = await iniciarSesion(email, password);

            if (!usuario) {
                throw new Error("No se ha recibido el usuario de la sesión.");
            }

            mostrarUsuarioActivo(usuario);
            window.location.href = "index.html";
        } catch (error) {
            mensaje.className = "mt-3 text-center text-danger";
            mensaje.textContent = error.message;
        } finally {
            boton.disabled = false;
        }
    });

    try {
        const usuario = await obtenerUsuarioActivo();
        mostrarUsuarioActivo(usuario);
    } catch (error) {
        mensaje.className = "mt-3 text-center text-danger";
        mensaje.textContent = error.message;
    }
});