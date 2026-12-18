import {
    obtenerUsuarioActivo,
    cerrarSesion
} from "./sesion.js";

document.addEventListener("DOMContentLoaded", async () => {
    const boton = document.getElementById("cerrar-sesion");

    boton.addEventListener("click", async () => {
        boton.disabled = true;

        try {
            await cerrarSesion();
            window.location.href = "login.html";
        } catch (error) {
            if (error.code === "NO_AUTENTICADO") {
                window.location.href = "login.html";
                return;
            }

            alert(error.message);
            boton.disabled = false;
        }
    });

    try {
        const usuario = await obtenerUsuarioActivo();
        boton.hidden = !usuario;
    } catch (error) {
        console.error("No se pudo consultar la sesión:", error);
    }
});