import {
    altaUsuario,
    borrarUsuario,
    obtenerUsuarioActivo,
    cerrarSesion,
    obtenerUsuarios
} from "./almacenaje.js";

document.addEventListener("DOMContentLoaded", async () => {
    const listado = document.getElementById("listado-usuarios");
    const formulario = document.getElementById("form-usuario");
    const indicador = document.getElementById("usuarioActivo");
    const botonAlta = formulario.querySelector('button[type="submit"]');

    let usuarioActivo = null;

    function mostrarError(error) {
        if (error.code === "NO_AUTENTICADO") {
            window.location.href = "login.html";
            return;
        }

        alert(error.message);
    }

    async function mostrarUsuarios() {
        const usuarios = await obtenerUsuarios();
        listado.replaceChildren();

        if (usuarios.length === 0) {
            const fila = document.createElement("tr");
            const celda = document.createElement("td");
            celda.colSpan = 4;
            celda.textContent = "No hay usuarios registrados.";
            fila.append(celda);
            listado.append(fila);
            return;
        }

        usuarios.forEach((usuario) => {
            const fila = document.createElement("tr");

            [usuario.nombre, usuario.email, usuario.rol].forEach((valor) => {
                const celda = document.createElement("td");
                celda.textContent = valor;
                fila.append(celda);
            });

            const acciones = document.createElement("td");
            const boton = document.createElement("button");
            boton.type = "button";
            boton.className = "btn btn-danger btn-sm";
            boton.textContent = "Dar de baja";

            boton.addEventListener("click", async () => {
                if (!confirm(`¿Quieres dar de baja a ${usuario.nombre}?`)) return;

                boton.disabled = true;

                try {
                    const eliminado = await borrarUsuario(usuario.id);

                    if (!eliminado) {
                        throw new Error("No se ha podido eliminar el usuario.");
                    }

                    if (usuario.id === usuarioActivo.id) {
                        try {
                            await cerrarSesion();
                        } finally {
                            window.location.href = "login.html";
                        }
                        return;
                    }

                    await mostrarUsuarios();
                } catch (error) {
                    mostrarError(error);
                } finally {
                    boton.disabled = false;
                }
            });

            acciones.append(boton);
            fila.append(acciones);
            listado.append(fila);
        });
    }

    formulario.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        botonAlta.disabled = true;

        try {
            await altaUsuario(
                formulario.elements.namedItem("nombre").value.trim(),
                formulario.elements.namedItem("email").value.trim(),
                formulario.elements.namedItem("password").value
            );

            formulario.reset();
            alert("Usuario registrado correctamente.");
        } catch (error) {
            mostrarError(error);
            botonAlta.disabled = false;
            return;
        }

        try {
            await mostrarUsuarios();
        } catch (error) {
            mostrarError(error);
        } finally {
            botonAlta.disabled = false;
        }
    });

    try {
        usuarioActivo = await obtenerUsuarioActivo();

        if (!usuarioActivo) {
            window.location.href = "login.html";
            return;
        }

        indicador.textContent = usuarioActivo.nombre;
        await mostrarUsuarios();
    } catch (error) {
        mostrarError(error);
    }
});
