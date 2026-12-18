import {
    obtenerIntercambios,
    obtenerUsuarioActivo,
    obtenerSeleccion,
    guardarSeleccion,
    quitarDeSeleccion
} from "./almacenaje.js";

document.addEventListener('DOMContentLoaded', async () => {
    //Actualizamos el nombre en la barra superior
    function gestionarError(error) {
        if (error.code === "NO_AUTENTICADO") {
            window.location.href = "login.html";
            return;
        }

        alert(error.message);
    }

    try {
        const usuarioActivo = await obtenerUsuarioActivo();

        if (!usuarioActivo) {
            window.location.href = "login.html";
            return;
        }

        document.getElementById("usuarioActivo").textContent =
            usuarioActivo.nombre;
    } catch (error) {
        gestionarError(error);
        return;
    }
    
    
    const listado = document.querySelector("#listado-dashboard");
    if (!listado) return;

    const seleccion = document.getElementById("seleccion-intercambios");

    seleccion.addEventListener("dragover", (evento) => {
        evento.preventDefault();
    });

    seleccion.addEventListener("drop", async (evento) => {
        evento.preventDefault();

        const idTarjeta = evento.dataTransfer.getData("text/plain");
        const tarjeta = document.getElementById(idTarjeta);

        if (!tarjeta || tarjeta.parentElement !== listado) return;

        const intercambioId = tarjeta.dataset.intercambioId;

        try {
            await guardarSeleccion(intercambioId);
            await actualizarDashboard();
        } catch (error) {
            console.error("Error al guardar la selección:", error);
            gestionarError(error);
        }
    });

    listado.addEventListener("dragover", (evento) => {
    evento.preventDefault();
    });

    listado.addEventListener("drop", async (evento) => {
        evento.preventDefault();

        const idTarjeta = evento.dataTransfer.getData("text/plain");
        const tarjeta = document.getElementById(idTarjeta);

        if (!tarjeta || tarjeta.parentElement !== seleccion) return;

        const intercambioId = tarjeta.dataset.intercambioId;

        try {
            await quitarDeSeleccion(intercambioId);
            await actualizarDashboard();
        } catch (error) {
            console.error("Error al quitar la selección:", error);
            gestionarError(error);
        }
    });

    async function actualizarDashboard() {
    //1.Obtenemos los datos almacenados en arrays
    let intercambios = [];
    let idsSeleccionados = [];

    try {
        intercambios = await obtenerIntercambios();
        idsSeleccionados = await obtenerSeleccion();
        listado.replaceChildren();
        seleccion.replaceChildren();
    } catch (error) {
        console.error("Error al cargar el dashboard:", error);
        listado.textContent = "No se han podido cargar los intercambios.";
        gestionarError(error);
        return;
    }

    //2.Si no hay intercambios se muestra un mensaje
    if (!intercambios || intercambios.length === 0) {
        listado.innerHTML = '<p class="text-center text-muted mt-4">No hay intercambios disponibles.</p>';
        return;
    }

    //3.Si hay intercambios se muestran las tarjetas en el dashboard

    intercambios.forEach((intercambio) => {
    const esOferta = intercambio.tipo === "oferta";

    const tarjeta = document.createElement("article");
    tarjeta.id = `intercambio-${intercambio.id}`;
    tarjeta.dataset.intercambioId = intercambio.id;
    tarjeta.draggable = true;

    tarjeta.addEventListener("dragstart", (evento) => {
        evento.dataTransfer.setData("text/plain", tarjeta.id);
    });
    tarjeta.className = esOferta
        ? "tarjeta tarjeta-verde"
        : "tarjeta tarjeta-azul";

    const contenido = document.createElement("div");
    contenido.className = "tarjeta-contenido";

    const tipo = document.createElement("p");
    tipo.className = "fw-bold";
    tipo.textContent = esOferta ? "Oferta" : "Petición";

    const titulo = document.createElement("h2");
    titulo.className = "h5";
    titulo.textContent = intercambio.titulo;

    const fecha = document.createElement("p");
    fecha.textContent = intercambio.fecha
        ? `Fecha: ${intercambio.fecha}`
        : "Fecha no indicada";

    const descripcion = document.createElement("p");
    descripcion.className = "tarjeta-descripcion";
    descripcion.textContent = intercambio.descripcion.length > 120
        ? `${intercambio.descripcion.slice(0, 120)}…`
        : intercambio.descripcion;

    const autor = intercambio.autor;

    const pie = document.createElement("div");
    pie.className = "tarjeta-footer";
    pie.textContent = `Publicado por: ${autor ? autor.nombre : "Usuario no disponible"}`;

    const totalSelecciones = document.createElement("p");
    totalSelecciones.textContent =
        `Selecciones: ${intercambio.totalSelecciones}`;

    contenido.append(tipo, titulo, fecha, descripcion, totalSelecciones);
    tarjeta.append(contenido, pie);
    if (idsSeleccionados.includes(intercambio.id)) {
        seleccion.append(tarjeta);
    } else {
        listado.append(tarjeta);
    }
    });
}

await actualizarDashboard();

if (typeof window.io === "function") {
    const socket = window.io();

    let actualizando = false;
    let pendiente = false;

    async function refrescarPorEvento() {
        pendiente = true;

        if (actualizando) return;

        actualizando = true;

        try {
            while (pendiente) {
                pendiente = false;
                await actualizarDashboard();
            }
        } finally {
            actualizando = false;
        }
    }

    const eventos = [
        "connect",
        "intercambio:creado",
        "intercambio:actualizado",
        "intercambio:borrado",
        "seleccion:total",
        "seleccion:propia"
    ];

    eventos.forEach((evento) => {
        socket.on(evento, refrescarPorEvento);
    });

    socket.on("connect_error", (error) => {
        console.error("No se pudo conectar con Socket.IO:", error.message);
    });

    window.addEventListener("pagehide", () => {
        socket.disconnect();
    }, { once: true });
} else {
    console.warn("El cliente de Socket.IO no está disponible.");
}

});