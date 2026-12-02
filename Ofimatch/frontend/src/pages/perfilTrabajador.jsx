import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import ResenasTrabajador from "../components/ResenasTrabajador";
import { API_URL } from "../services/api";

function PerfilTrabajador() {

    const { trabajadorId } = useParams();
    const [edicion, setEdicion] = useState(null);
    const [guardando, setGuardando] = useState(false);
    const [mensajeEdicion, setMensajeEdicion] = useState("");


    const [trabajador, setTrabajador] = useState(null);
    const [imagenes, setImagenes] = useState([]);
    const [imagenSeleccionada, setImagenSeleccionada] = useState(null);
    const [subiendo, setSubiendo] = useState(false);
    const [errorPortafolio, setErrorPortafolio] = useState("");
    const [errorPerfil, setErrorPerfil] = useState("");
    const [cargandoPortafolio, setCargandoPortafolio] = useState(true);

    const usuario = JSON.parse(
        localStorage.getItem("usuario")
    );

    const esPropietario =
        usuario?.tipo_usuario === "trabajador" &&
        usuario?.usuario_id === trabajador?.usuario_id;

    // Obtener información del trabajador
    useEffect(() => {

        let url = null;
        let cancelado = false;

        setTrabajador(null);
        setErrorPerfil("");
        setImagenes([]);
        setImagenSeleccionada(null);

        if (trabajadorId) {
            url = `${API_URL}/trabajadores/${trabajadorId}`;
        } else if (usuario) {
            url = `${API_URL}/trabajadores/usuario/${usuario.usuario_id}`;
        }

        if (!url) {
            setErrorPerfil("No se pudo identificar el perfil.");
            return;
        }

        fetch(url)
            .then((respuesta) => {

                if (!respuesta.ok) {
                    throw new Error("No se pudo obtener el trabajador");
                }

                return respuesta.json();
            })
            .then((datos) => {
                if (!cancelado) {
                    setTrabajador(datos);
                }
            })
            .catch((error) => {
                if (!cancelado) {
                    setErrorPerfil(error.message);
                }
            });

        return () => {
            cancelado = true;
        };

    }, [trabajadorId, usuario?.usuario_id]);


    // Cargar portafolio desde PostgreSQL
    useEffect(() => {

        if (!trabajador) return;

        let cancelado = false;

        setImagenes([]);
        setErrorPortafolio("");
        setCargandoPortafolio(true);

        fetch(`${API_URL}/portafolios/${trabajador.id}`)
            .then((respuesta) => {

                if (!respuesta.ok) {
                    throw new Error("No se pudo cargar el portafolio");
                }

                return respuesta.json();
            })
            .then((datos) => {
                if (!cancelado) {
                    setImagenes(datos);
                }
            })
            .catch((error) => {
                if (!cancelado) {
                    setErrorPortafolio(error.message);
                }
            })
            .finally(() => {
                if (!cancelado) {
                    setCargandoPortafolio(false);
                }
            });

        return () => {
            cancelado = true;
        };

    }, [trabajador?.id]);


    // Subir imágenes a Cloudinary
    const seleccionarImagenes = async (e) => {

        if (!esPropietario || subiendo) return;

        const archivos = Array.from(e.target.files);

        e.target.value = "";

        if (archivos.length === 0) return;

        if (imagenes.length + archivos.length > 10) {
            alert("Puedes tener un máximo de 10 imágenes.");
            return;
        }

        const formatosPermitidos = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        for (const archivo of archivos) {

            if (!formatosPermitidos.includes(archivo.type)) {
                alert("Solo se permiten imágenes JPG, PNG y WEBP.");
                return;
            }

            if (archivo.size > 5 * 1024 * 1024) {
                alert("Cada imagen debe pesar como máximo 5 MB.");
                return;
            }

        }

        setSubiendo(true);
        setErrorPortafolio("");

        try {

            for (const archivo of archivos) {

                const formulario = new FormData();

                formulario.append("archivo", archivo);

                const respuesta = await fetch(
                    `${API_URL}/portafolios`,
                    {
                        method: "POST",
                        headers: {
                            Authorization: `Bearer ${usuario.access_token}`
                        },
                        body: formulario
                    }
                );

                const datos = await respuesta.json();

                if (!respuesta.ok) {
                    throw new Error(
                        datos.detail || "Error al subir imagen"
                    );
                }

                setImagenes((anteriores) => [
                    datos,
                    ...anteriores
                ]);

            }

        } catch (error) {

            setErrorPortafolio(error.message);

        } finally {

            setSubiendo(false);

        }

    };


    // Eliminar imagen del portafolio
    const eliminarImagen = async (imagenId) => {

        if (!esPropietario || subiendo) return;

        if (!window.confirm("¿Deseas eliminar esta imagen?")) {
            return;
        }

        setSubiendo(true);
        setErrorPortafolio("");

        try {

            const respuesta = await fetch(
                `${API_URL}/portafolios/${imagenId}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${usuario.access_token}`
                    }
                }
            );

            const datos = await respuesta.json();

            if (!respuesta.ok) {
                throw new Error(
                    datos.detail || "Error al eliminar imagen"
                );
            }

            setImagenes((anteriores) =>
                anteriores.filter(
                    (imagen) => imagen.id !== imagenId
                )
            );

            setImagenSeleccionada(null);

        } catch (error) {

            setErrorPortafolio(error.message);

        } finally {

            setSubiendo(false);

        }

    };


    const guardarPerfil = async (e) => {
        e.preventDefault();
        setGuardando(true);
        setMensajeEdicion("");
        try {
            const respuesta = await fetch(`${API_URL}/trabajadores/me/perfil`, {
                method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${usuario.access_token}` },
                body: JSON.stringify(edicion)
            });
            const datos = await respuesta.json();
            if (!respuesta.ok) throw new Error(typeof datos.detail === "string" ? datos.detail : "No se pudo guardar el perfil");
            setTrabajador(prev => ({...prev, ...datos}));
            setEdicion(null);
            setMensajeEdicion("Perfil actualizado correctamente.");
        } catch (error) { setMensajeEdicion(error.message); }
        finally { setGuardando(false); }
    };
    const cambiarFoto = async (e) => {
        const archivo = e.target.files[0];
        e.target.value = "";
        if (!archivo) return;
        setGuardando(true);
        setMensajeEdicion("");
        try {
            const body = new FormData(); body.append("archivo", archivo);
            const respuesta = await fetch(`${API_URL}/trabajadores/me/foto`, {method: "POST", headers: {Authorization: `Bearer ${usuario.access_token}`}, body});
            const datos = await respuesta.json();
            if (!respuesta.ok) throw new Error(typeof datos.detail === "string" ? datos.detail : "No se pudo subir la foto");
            setTrabajador(prev => ({...prev, ...datos}));
            setMensajeEdicion("Foto actualizada correctamente.");
        } catch (error) { setMensajeEdicion(error.message); }
        finally { setGuardando(false); }
    };

    if (errorPerfil) {

        return (
            <main className="perfil-trabajador">
                <p>{errorPerfil}</p>
                <Link to="/">Volver al inicio</Link>
            </main>
        );

    }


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
                <div style={{flexShrink: 0}}>
                    {trabajador.foto_perfil ? <img src={trabajador.foto_perfil} alt="Foto de perfil" style={{width: 110, height: 110, borderRadius: "50%", objectFit: "cover"}} /> : <div style={{width:110,height:110,borderRadius:"50%",background:"#e1edfa",display:"grid",placeItems:"center",fontSize:36,color:"#1d5fa7"}}>{(trabajador.nombre_publico || trabajador.nombre || "?").charAt(0).toUpperCase()}</div>}
                    {esPropietario && <label className="portfolio-upload-button"><span>Cambiar foto</span><input type="file" accept="image/jpeg,image/png,image/webp" disabled={guardando} onChange={cambiarFoto}/></label>}
                </div>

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


            {esPropietario && <section className="portfolio">
                <button className="reservas-button" disabled={guardando} onClick={() => setEdicion(edicion ? null : {nombre_publico: trabajador.nombre_publico || trabajador.nombre, biografia: trabajador.biografia || "", ciudad: trabajador.ciudad || "", disponible: !!trabajador.disponible})}>{edicion ? "Cancelar edición" : "Editar perfil"}</button>
                {mensajeEdicion && <p role="status">{mensajeEdicion}</p>}
                {edicion && <form onSubmit={guardarPerfil} style={{display:"grid",gap:12,marginTop:16,maxWidth:600}}>
                    <label>Nombre público<input style={{display:"block",width:"100%",padding:8}} required maxLength={100} value={edicion.nombre_publico} onChange={e=>setEdicion({...edicion,nombre_publico:e.target.value})}/></label>
                    <label>Descripción<textarea style={{display:"block",width:"100%",padding:8}} rows={5} maxLength={2000} value={edicion.biografia} onChange={e=>setEdicion({...edicion,biografia:e.target.value})}/></label>
                    <label>Ciudad<input style={{display:"block",width:"100%",padding:8}} maxLength={100} value={edicion.ciudad} onChange={e=>setEdicion({...edicion,ciudad:e.target.value})}/></label>
                    <label><input type="checkbox" checked={edicion.disponible} onChange={e=>setEdicion({...edicion,disponible:e.target.checked})}/> Disponible para reservas</label>
                    <button className="reservas-button" disabled={guardando} type="submit">{guardando ? "Guardando..." : "Guardar cambios"}</button>
                </form>}
            </section>}
            <section className="portfolio">

                <div className="portfolio-header">

                    <div>
                        <h2>Portafolio</h2>
                        <p>Una muestra de los trabajos de este profesional.</p>
                    </div>

                    {esPropietario && (
                        <label className="portfolio-upload-button">

                            <span>
                                {subiendo
                                    ? "Procesando..."
                                    : "+ Agregar imágenes"}
                            </span>

                            <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                multiple
                                disabled={
                                    subiendo ||
                                    cargandoPortafolio ||
                                    imagenes.length >= 10
                                }
                                onChange={seleccionarImagenes}
                            />

                        </label>
                    )}

                </div>


                {errorPortafolio && (
                    <p style={{ color: "#b91c1c" }}>
                        {errorPortafolio}
                    </p>
                )}


                {esPropietario && (
                    <p style={{
                        color: "#666",
                        fontSize: "14px"
                    }}>
                        {imagenes.length}/10 imágenes · Máximo 5 MB por imagen
                    </p>
                )}


                {cargandoPortafolio ? (

                    <p>Cargando portafolio...</p>

                ) : imagenes.length === 0 ? (

                    <p className="portfolio-vacio">
                        {errorPortafolio
                            ? "Portafolio no disponible."
                            : "Este trabajador todavía no tiene imágenes en su portafolio."}
                    </p>

                ) : (

                    <div className="portfolio-grid">

                        {imagenes.map((imagen) => (

                            <div key={imagen.id}>

                                <button
                                    className="portfolio-item"
                                    type="button"
                                    onClick={() =>
                                        setImagenSeleccionada(imagen.url)
                                    }
                                    aria-label={`Ver imagen: ${imagen.nombre}`}
                                    style={{ width: "100%" }}
                                >

                                    <img
                                        src={imagen.url}
                                        alt={imagen.nombre}
                                        loading="lazy"
                                    />

                                </button>

                                {esPropietario && (
                                    <button
                                        type="button"
                                        disabled={subiendo}
                                        onClick={() =>
                                            eliminarImagen(imagen.id)
                                        }
                                        style={{
                                            background: "transparent",
                                            border: "none",
                                            color: "#b91c1c",
                                            cursor: "pointer",
                                            padding: "8px 0",
                                            fontSize: "13px"
                                        }}
                                    >
                                        Eliminar imagen
                                    </button>
                                )}

                            </div>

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