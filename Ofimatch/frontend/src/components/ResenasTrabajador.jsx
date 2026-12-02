import { useEffect, useState } from "react";
import { API_URL } from "../services/api";

export default function ResenasTrabajador({ trabajadorId }) {

    const [datos, setDatos] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {

        if (!trabajadorId) return;

        setDatos(null);
        setError("");

        fetch(
            `${API_URL}/resenas/trabajador/${trabajadorId}`
        )
            .then(respuesta => {
                if (!respuesta.ok) {
                    throw new Error("No se pudieron cargar las reseñas");
                }

                return respuesta.json();
            })
            .then(setDatos)
            .catch(error => setError(error.message));

    }, [trabajadorId]);

    if (error) return <p>{error}</p>;
    if (!datos) return <p>Cargando reseñas...</p>;

    return (
        <section className="seccion-resenas">

            <h2>Reseñas y calificaciones</h2>

            {datos.total === 0 ? (
                <p>Este profesional aún no tiene reseñas.</p>
            ) : (
                <>
                    <div className="promedio-resenas">

                        <strong>{datos.promedio.toFixed(1)} / 5</strong>

                        <span className="estrellas-publicas">
                            {"★".repeat(Math.round(datos.promedio))}
                            {"☆".repeat(5 - Math.round(datos.promedio))}
                        </span>

                        <p>{datos.total} calificaciones</p>

                    </div>

                    {datos.resenas.map(resena => (

                        <article className="resena-card" key={resena.id}>

                            <strong>{resena.nombre_cliente}</strong>

                            <div className="estrellas-publicas">
                                {"★".repeat(resena.calificacion)}
                                {"☆".repeat(5 - resena.calificacion)}
                            </div>

                            <p>{resena.comentario}</p>

                            <small>
                                {new Date(resena.fecha_creacion)
                                    .toLocaleDateString("es-CL")}
                            </small>

                        </article>

                    ))}
                </>
            )}

        </section>
    );
}