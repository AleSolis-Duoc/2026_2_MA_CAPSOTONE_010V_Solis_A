import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import ResenasTrabajador from "../components/ResenasTrabajador";
import { API_URL } from "../services/api";

function PerfilTrabajador() {

    const { trabajadorId } = useParams();

    const [trabajador, setTrabajador] = useState(null);
    const [imagenes, setImagenes] = useState([]);
    const [imagenSeleccionada, setImagenSeleccionada] = useState(null);

    const usuario = JSON.parse(
        localStorage.getItem("usuario")
    );

    // Obtener información del trabajador
    useEffect(() => {

        let url = null;

        if (trabajadorId) {
            url = `${API_URL}/trabajadores/${trabajadorId}`;
        } else if (usuario) {
            url = `${API_URL}/trabajadores/usuario/${usuario.usuario_id}`;
        }

        if (!url) return;

        fetch(url)
            .then((respuesta) => {

                if (!respuesta.ok) {
                    throw new Error("No se pudo obtener el trabajador");
                }

                return respuesta.json();
            })
            .then((datos) => {
                setTrabajador(datos);
            })
            .catch((error) => {
                console.error("Error al obtener trabajador:", error);
            });

    }, [trabajadorId]);


    // Cargar portafolio guardado
    useEffect(() => {

        if (!trabajador) return;

        const guardadas = localStorage.getItem(
            `portfolio_${trabajador.id}`
        );

        setImagenes(guardadas ? JSON.parse(guardadas) : []);

    }, [trabajador]);


    // Seleccionar imágenes
    const seleccionarImagenes = (e) => {

        if (!trabajador) return;

        const archivos = Array.from(e.target.files);

        archivos.forEach((archivo) => {

            const lector = new FileReader();

            lector.onload = () => {

                const nuevaImagen = {
                    nombre: archivo.name,
                    url: lector.result
                };

                setImagenes((anteriores) => {

                    const nuevasImagenes = [
                        ...anteriores,
                        nuevaImagen
                    ];

                    localStorage.setItem(
                        `portfolio_${trabajador.id}`,
                        JSON.stringify(nuevasImagenes)
                    );

                    return nuevasImagenes;
                });

            };

            lector.readAsDataURL(archivo);
        });

    };


    if (!trabajador) {

        return (
            <main className="perfil-trabajador">
                <p>Cargando perfil...</p>
            </main>
        );

    }


    return (

        <main className="perfil-trabajador">

            <section className="perfil-header">

                <div>

                    <h1>
                        {trabajador.nombre_publico || trabajador.nombre}
                    </h1>

                    <p className="perfil-categoria">
                        {trabajador.categoria}
                    </p>

                    <p>
                        {trabajador.ciudad}
                    </p>

                    <p className="perfil-descripcion">
                        {trabajador.biografia ||
                            "Este trabajador todavía no ha agregado una descripción."}
                    </p>

                </div>


                <div className="perfil-acciones">

                    {usuario?.tipo_usuario === "cliente" && (
                        <Link
                            className="reservas-button"
                            to={`/reservar/${trabajador.id}`}
                        >
                            Reservar servicio
                        </Link>
                    )}

                    {!usuario && (
                        <Link
                            className="reservas-button"
                            to="/login"
                        >
                            Inicia sesión para reservar
                        </Link>
                    )}

                    <button
                        className="contactar-button"
                        onClick={() => {

                            const telefono = String(trabajador.telefono || "")
                                .replace(/\D/g, "");

                            if (!telefono) {
                                alert("Este profesional no tiene un teléfono registrado.");
                                return;
                            }

                            const telefonoWhatsApp = telefono.startsWith("56")
                                ? telefono
                                : `56${telefono}`;

                            const mensaje = encodeURIComponent(
                                "Hola, vi tu perfil en OfiMatch y me gustaría consultar por tus servicios."
                            );

                            window.open(
                                `https://wa.me/${telefonoWhatsApp}?text=${mensaje}`,
                                "_blank",
                                "noopener,noreferrer"
                            );
                        }}
                    >
                        Contactar
                    </button>

                </div>

            </section>


            <section className="portfolio">

                <div className="portfolio-header">

                    <div>
                        <h2>Portafolio</h2>
                        <p>Una muestra de los trabajos de este profesional.</p>
                    </div>

                    {!trabajadorId && (
                        <label className="portfolio-upload-button">
                            <span>+ Agregar imágenes</span>
                            <input
                                type="file"
                                accept="image/*"
                                multiple
                                onChange={seleccionarImagenes}
                            />
                        </label>
                    )}

                </div>

                {imagenes.length === 0 ? (
                    <p className="portfolio-vacio">
                        Este trabajador todavía no tiene imágenes en su portafolio.
                    </p>
                ) : (
                    <div className="portfolio-grid">

                        {imagenes.map((imagen, index) => (

                            <button
                                className="portfolio-item"
                                key={index}
                                type="button"
                                onClick={() => setImagenSeleccionada(imagen.url)}
                                aria-label={`Ver imagen: ${imagen.nombre}`}
                            >
                                <img
                                    src={imagen.url}
                                    alt={imagen.nombre}
                                    loading="lazy"
                                />
                            </button>

                        ))}

                    </div>
                )}

                {imagenSeleccionada && (

                    <div
                        className="portfolio-modal"
                        onClick={() => setImagenSeleccionada(null)}
                    >

                        <button
                            className="portfolio-modal-cerrar"
                            type="button"
                            onClick={() => setImagenSeleccionada(null)}
                            aria-label="Cerrar imagen"
                        >
                            ×
                        </button>

                        <img
                            src={imagenSeleccionada}
                            alt="Imagen ampliada del portafolio"
                            onClick={(e) => e.stopPropagation()}
                        />

                    </div>

                )}

            </section>


            {/* Reseñas y calificaciones */}
            <ResenasTrabajador trabajadorId={trabajador.id} />


        </main>

    );

}

export default PerfilTrabajador;