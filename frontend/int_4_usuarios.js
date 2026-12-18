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

    let usuarioEditando = null;
    const cancelarEdicion = document.getElementById("cancelar-edicion");
    const campoPassword = formulario.elements.namedItem("password");

    function terminarEdicion() {
        usuarioEditando = null;
        formulario.reset();
        campoPassword.required = true;
        campoPassword.placeholder = "";
        botonAlta.textContent = "Registrar usuario";
        cancelarEdicion.hidden = true;
    }

    cancelarEdicion.addEventListener("click", terminarEdicion);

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

            
            const editar = document.createElement("button");
            editar.type = "button";
            editar.className = "btn btn-primary btn-sm me-2";
            editar.textContent = "Editar";

            editar.addEventListener("click", () => {
                usuarioEditando = usuario;
                formulario.elements.namedItem("nombre").value = usuario.nombre;
                formulario.elements.namedItem("email").value = usuario.email;
                formulario.elements.namedItem("rol").value = usuario.rol;
                campoPassword.value = "";
                campoPassword.required = false;
                campoPassword.placeholder = "Vacía para conservar la contraseña";
                botonAlta.textContent = "Guardar cambios";
                cancelarEdicion.hidden = false;
                formulario.elements.namedItem("nombre").focus();
            });

            acciones.append(editar, boton);

            fila.append(acciones);
            listado.append(fila);
        });
    }

    formulario.addEventListener("submit", async (evento) => {
        evento.preventDefault();

        const editando = usuarioEditando;
        const cambios = {
            nombre: formulario.elements.namedItem("nombre").value.trim(),
            email: formulario.elements.namedItem("email").value.trim(),
            password: campoPassword.value
        };

        if (usuarioActivo.rol === "admin") {
            cambios.rol = formulario.elements.namedItem("rol").value;
        }

        // Evita cambiar de registro mientras se está guardando.
        const controles = [...document.querySelectorAll("input, button")];
        const estados = controles.map((control) => control.disabled);
        controles.forEach((control) => { control.disabled = true; });

        try {
            if (editando) {
                const actualizado = await actualizarUsuario(editando.id, cambios);

                if (actualizado.id === usuarioActivo.id) {
                    usuarioActivo = actualizado;
                    indicador.textContent = actualizado.nombre;
                    
                    document.getElementById("grupo-rol").hidden =
                        actualizado.rol !== "admin";
                }
            } else {
                await altaUsuario(
                    cambios.nombre,
                    cambios.email,
                    cambios.password,
                    cambios.rol ?? "usuario"
                );
            }
        } catch (error) {
            mostrarError(error);
            return;
        } finally {
            controles.forEach((control, indice) => {
                control.disabled = estados[indice];
            });
        }

        terminarEdicion();
        alert(editando ? "Usuario actualizado." : "Usuario registrado.");

        try {
            await mostrarUsuarios();
        } catch (error) {
            mostrarError(error);
        }   
    });

    try {
        usuarioActivo = await obtenerUsuarioActivo();

        if (!usuarioActivo) {
            window.location.href = "login.html";
            return;
        }

        indicador.textContent = usuarioActivo.nombre;
        document.getElementById("grupo-rol").hidden =
            usuarioActivo.rol !== "admin";
        await mostrarUsuarios();
    } catch (error) {
        mostrarError(error);
    }
});
