import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { apiFetch } from "../services/api";

export default function Reservar() {

    const { trabajadorId } = useParams();
    const navigate = useNavigate();

    const [descripcion, setDescripcion] = useState("");
    const [inicio, setInicio] = useState("");
    const [fin, setFin] = useState("");
    const [mensaje, setMensaje] = useState("");
    const [enviando, setEnviando] = useState(false);

    async function solicitarReserva(e) {
        e.preventDefault();
        setMensaje("");

        if (new Date(inicio) <= new Date()) {
            setMensaje("Debes seleccionar una fecha futura.");
            return;
        }

        if (new Date(fin) <= new Date(inicio)) {
            setMensaje("El horario de término debe ser posterior al inicio.");
            return;
        }

        setEnviando(true);

        try {
            const respuesta = await apiFetch("/reservas", {
                method: "POST",
                body: JSON.stringify({
                    trabajador_id: Number(trabajadorId),
                    descripcion: descripcion.trim(),
                    fecha_inicio: new Date(inicio).toISOString(),
                    fecha_fin: new Date(fin).toISOString()
                })
            });

            const datos = await respuesta.json();

            if (!respuesta.ok) {
                throw new Error(
                    typeof datos.detail === "string"
                        ? datos.detail
                        : "No se pudo crear la reserva"
                );
            }

            navigate("/mis-reservas");

        } catch (error) {
            setMensaje(error.message);
        } finally {
            setEnviando(false);
        }
    }

    return (
        <div className="perfil-cliente">
            <h1>Reservar servicio</h1>
            <p>Selecciona el horario y describe el servicio que necesitas.</p>

            <form onSubmit={solicitarReserva}>

                <label>Descripción del servicio</label>
                <textarea
                    value={descripcion}
                    onChange={e => setDescripcion(e.target.value)}
                    placeholder="Describe el trabajo que necesitas..."
                    rows={5}
                    maxLength={2000}
                    required
                />

                <label>Fecha y hora de inicio</label>
                <input
                    type="datetime-local"
                    value={inicio}
                    onChange={e => setInicio(e.target.value)}
                    required
                />

                <label>Fecha y hora de término</label>
                <input
                    type="datetime-local"
                    value={fin}
                    min={inicio}
                    onChange={e => setFin(e.target.value)}
                    required
                />

                <button type="submit" disabled={enviando}>
                    {enviando ? "Enviando..." : "Solicitar reserva"}
                </button>

                {mensaje && <p>{mensaje}</p>}

            </form>
        </div>
    );
}