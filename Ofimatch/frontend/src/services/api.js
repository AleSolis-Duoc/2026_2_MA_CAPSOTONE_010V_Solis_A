export const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

export async function apiFetch(ruta, opciones = {}) {

    const usuario = JSON.parse(
        localStorage.getItem("usuario")
    );

    const headers = {
        "Content-Type": "application/json",
        ...opciones.headers
    };

    if (usuario?.access_token) {
        headers.Authorization = `Bearer ${usuario.access_token}`;
    }

    const respuesta = await fetch(`${API_URL}${ruta}`, {
        ...opciones,
        headers
    });

    if (respuesta.status === 401) {
        localStorage.removeItem("usuario");
        window.location.href = "/login";
        throw new Error("Sesión inválida o expirada");
    }

    return respuesta;
}