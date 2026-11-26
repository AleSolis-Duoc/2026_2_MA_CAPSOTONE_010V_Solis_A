import { useState } from "react";
import { apiFetch } from "../services/api";

export default function CalificarServicio({ reservaId, alPublicar }) {

    const [calificacion, setCalificacion] = useState(5);
    const [comentario, setComentario] = useState("");
    const [mensaje, setMensaje] = useState("");
    const [enviando, setEnviando] = useState(false);

    async function publicar(e) {
        e.preventDefault();
        setEnviando(true);
        setMensaje("");

        try {
            const respuesta = await apiFetch("/resenas", {
                method: "POST",
                body: JSON.stringify({
                    reserva_id: reservaId,
                    calificacion,
                    comentario: comentario.trim()
                })
            });

            const datos = await respuesta.json();

            if (!respuesta.ok) {
                throw new Error(
                    typeof datos.detail === "string"
                        ? datos.detail
                        : "No se pudo publicar la reseña"
                );
            }

            alPublicar(reservaId);

        } catch (error) {
            setMensaje(error.message);
        } finally {
            setEnviando(false);
        }
    }

    return (
        <form className="form-resena" onSubmit={publicar}>

            <h3>Calificar servicio</h3>

            <div className="estrellas">
                {[1, 2, 3, 4, 5].map(numero => (
                    <button
                        key={numero}
                        type="button"
                        aria-label={`${numero} estrellas`}
                        className={numero <= calificacion ? "activa" : ""}
                        onClick={() => setCalificacion(numero)}
                    >
                        ★
                    </button>
                ))}
            </div>

            <textarea
                placeholder="Cuéntanos tu experiencia..."
                value={comentario}
                onChange={e => setComentario(e.target.value)}
                maxLength={1000}
                rows={4}
                required
            />

            <button
                className="publicar-resena"
                type="submit"
                disabled={enviando}
            >
                {enviando ? "Publicando..." : "Publicar reseña"}
            </button>

            {mensaje && <p>{mensaje}</p>}

        </form>
    );
}