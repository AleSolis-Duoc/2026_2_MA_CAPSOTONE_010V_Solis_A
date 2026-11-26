import { useEffect, useState } from "react";
import { apiFetch } from "../services/api";

export default function PerfilCliente() {

    const [perfil, setPerfil] = useState(null);
    const [mensaje, setMensaje] = useState("");
    const [guardando, setGuardando] = useState(false);

    useEffect(() => {
        cargarPerfil();
    }, []);

    async function cargarPerfil() {
        try {
            const respuesta = await apiFetch("/clientes/me");

            if (!respuesta.ok) {
                throw new Error("No se pudo cargar el perfil");
            }

            setPerfil(await respuesta.json());

        } catch (error) {
            setMensaje(error.message);
        }
    }

    function manejarCambio(e) {
        setPerfil(anterior => ({
            ...anterior,
            [e.target.name]: e.target.value
        }));
    }

    async function guardarPerfil(e) {
        e.preventDefault();
        setGuardando(true);
        setMensaje("");

        try {
            const respuesta = await apiFetch("/clientes/me", {
                method: "PUT",
                body: JSON.stringify(perfil)
            });

            if (!respuesta.ok) {
                throw new Error("No se pudo actualizar el perfil");
            }

            const datos = await respuesta.json();
            setPerfil(datos);

            const usuario = JSON.parse(
                localStorage.getItem("usuario")
            );

            if (usuario) {
                usuario.nombre = datos.nombre;

                localStorage.setItem(
                    "usuario",
                    JSON.stringify(usuario)
                );
            }

            setMensaje("Perfil actualizado correctamente.");

        } catch (error) {
            setMensaje(error.message);

        } finally {
            setGuardando(false);
        }
    }

    if (!perfil) {
        return <p>{mensaje || "Cargando perfil..."}</p>;
    }

    return (
        <div className="perfil-cliente">
            <h1>Mi perfil</h1>
            <p>Administra tu información personal.</p>

            <form onSubmit={guardarPerfil}>

                <label>Nombre</label>
                <input
                    name="nombre"
                    value={perfil.nombre}
                    onChange={manejarCambio}
                    maxLength={100}
                    required
                />

                <label>Apellido</label>
                <input
                    name="apellido"
                    value={perfil.apellido}
                    onChange={manejarCambio}
                    maxLength={100}
                    required
                />

                <label>Correo electrónico</label>
                <input
                    type="email"
                    value={perfil.email}
                    disabled
                />

                <label>Teléfono</label>
                <input
                    type="tel"
                    name="telefono"
                    value={perfil.telefono || ""}
                    onChange={manejarCambio}
                    maxLength={20}
                />

                <label>Ciudad</label>
                <input
                    name="ciudad"
                    value={perfil.ciudad || ""}
                    onChange={manejarCambio}
                    maxLength={100}
                />

                <label>Comuna</label>
                <input
                    name="comuna"
                    value={perfil.comuna || ""}
                    onChange={manejarCambio}
                    maxLength={100}
                />

                <button type="submit" disabled={guardando}>
                    {guardando ? "Guardando..." : "Guardar cambios"}
                </button>

                {mensaje && <p>{mensaje}</p>}

            </form>
        </div>
    );
}