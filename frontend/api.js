export async function consultarGraphQL(query, variables = {}) {
    const respuesta = await fetch("/graphql", {
        method: "POST",
        credentials: "same-origin",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ query, variables })
    });

    let resultado;

    try {
        resultado = await respuesta.json();
    } catch {
        throw new Error("El servidor no ha devuelto una respuesta JSON válida.");
    }

    if (!respuesta.ok) {
        throw new Error(`Error HTTP ${respuesta.status} al consultar la API.`);
    }

    if (!resultado || typeof resultado !== "object") {
        throw new Error("La respuesta de la API no tiene el formato esperado.");
    }

    if (resultado.errors?.length) {
        throw new Error(
            resultado.errors.map((error) => error.message).join("\n")
        );
    }

    if (!Object.hasOwn(resultado, "data")) {
        throw new Error("La respuesta de la API no contiene datos.");
    }

    return resultado.data;
}