import { useEffect, useState } from "react";
import { apiFetch } from "../services/api";
import CalificarServicio from "../components/CalificarServicio";

export default function MisReservas() {

    const [reservas, setReservas] = useState([]);
    const [mensaje, setMensaje] = useState("");
    const [cargando, setCargando] = useState(true);
    const [procesando, setProcesando] = useState(null);
    const [calificadas, setCalificadas] = useState([]);
    const [resenasCargadas, setResenasCargadas] = useState(false);
    const usuario = JSON.parse(localStorage.getItem("usuario"));
    const esTrabajador = usuario?.tipo_usuario === "trabajador";

    useEffect(() => {
        cargarReservas();
    }, []);

    async function cargarReservas() {
        try {
            const respuesta = await apiFetch("/reservas/me");

            if (!respuesta.ok) {
                throw new Error("No se pudieron cargar las reservas");
            }

            setReservas(await respuesta.json());

        } catch (error) {
            setMensaje(error.message);
        } finally {
            setCargando(false);
        }
    }

    useEffect(() => {
        if (!esTrabajador) {
            cargarCalificadas();
        }
    }, []);

    async function cargarCalificadas() {
        try {
            const respuesta = await apiFetch("/resenas/me");

            if (respuesta.ok) {
                setCalificadas(await respuesta.json());
                setResenasCargadas(true);
            }
        } catch (error) {
            console.error(error);
        }
    }
    async function cambiarEstado(id, estado) {

        setMensaje("");
        setProcesando(id);

        try {
            const respuesta = await apiFetch(
                `/reservas/${id}/estado`,
                {
                    method: "PUT",
                    body: JSON.stringify({ estado })
                }
            );

            const datos = await respuesta.json();

            if (!respuesta.ok) {
                throw new Error(
                    typeof datos.detail === "string"
                        ? datos.detail
                        : "No se pudo actualizar la reserva"
                );
            }

            setReservas(anteriores =>
                anteriores.map(reserva =>
                    reserva.id === id
                        ? { ...reserva, estado: datos.estado }
                        : reserva
                )
            );

            setMensaje("Reserva actualizada correctamente.");

        } catch (error) {
            setMensaje(error.message);
        } finally {
            setProcesando(null);
        }
    }

    function formatearFecha(fecha) {
        return new Date(fecha).toLocaleString("es-CL", {
            dateStyle: "short",
            timeStyle: "short",
            timeZone: "America/Santiago"
        });
    }

    return (
        <main className="mis-reservas">

            <h1>
                {esTrabajador
                    ? "Solicitudes de servicio"
                    : "Mis reservas"}
            </h1>

            {mensaje && <p>{mensaje}</p>}

            {cargando && <p>Cargando reservas...</p>}

            {!cargando && reservas.length === 0 && (
                <p>No tienes reservas registradas.</p>
            )}

            {reservas.map(reserva => (

                <article className="reserva-card" key={reserva.id}>

                    <div className="reserva-header">

                        <h2>
                            {esTrabajador
                                ? reserva.nombre_cliente
                                : reserva.nombre_trabajador}
                        </h2>

                        <span className={`estado-reserva ${reserva.estado}`}>
                            {reserva.estado}
                        </span>

                    </div>

                    <p>{reserva.descripcion}</p>

                    <p>
                        <strong>Inicio: </strong>
                        {formatearFecha(reserva.fecha_inicio)}
                    </p>

                    <p>
                        <strong>Término: </strong>
                        {formatearFecha(reserva.fecha_fin)}
                    </p>

                    <div className="reserva-acciones">

                        {esTrabajador && reserva.estado === "pendiente" && (
                            <>
                                <button
                                    className="btn-aceptar"
                                    disabled={
                                        procesando !== null ||
                                        new Date(reserva.fecha_inicio) <= new Date()
                                    }
                                    onClick={() => cambiarEstado(reserva.id, "aceptada")}
                                >
                                    Aceptar
                                </button>

                                <button
                                    className="btn-rechazar"
                                    disabled={procesando !== null}
                                    onClick={() => cambiarEstado(reserva.id, "rechazada")}
                                >
                                    Rechazar
                                </button>
                            </>
                        )}

                        {esTrabajador &&
                            reserva.estado === "aceptada" &&
                            new Date(reserva.fecha_fin) <= new Date() && (

                                <button
                                    className="btn-aceptar"
                                    disabled={procesando !== null}
                                    onClick={() => cambiarEstado(reserva.id, "completada")}
                                >
                                    Completar servicio
                                </button>
                            )}

                        {(
                            reserva.estado === "aceptada" ||
                            (!esTrabajador && reserva.estado === "pendiente")
                        ) && (

                                <button
                                    className="btn-rechazar"
                                    disabled={procesando !== null}
                                    onClick={() => {
                                        if (window.confirm("¿Deseas cancelar esta reserva?")) {
                                            cambiarEstado(reserva.id, "cancelada");
                                        }
                                    }}
                                >
                                    Cancelar
                                </button>

                            )}

                    </div>
                    {!esTrabajador &&
                        reserva.estado === "completada" &&
                        resenasCargadas && (

                            calificadas.includes(reserva.id) ? (
                                <p className="resena-publicada">
                                    ✓ Servicio calificado
                                </p>
                            ) : (
                                <CalificarServicio
                                    reservaId={reserva.id}
                                    alPublicar={id =>
                                        setCalificadas(anteriores => [...anteriores, id])
                                    }
                                />
                            )
                        )}
                </article>

            ))}

        </main>
    );
}