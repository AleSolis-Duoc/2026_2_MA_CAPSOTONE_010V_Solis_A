import { useEffect, useState } from "react";
import { apiFetch } from "../services/api";

export default function Admin() {
    const [estadisticas, setEstadisticas] = useState(null);
    const [usuarios, setUsuarios] = useState([]);
    const [filtro, setFiltro] = useState("");
    const [busqueda, setBusqueda] = useState("");
    const [mensaje, setMensaje] = useState("");
    const [procesando, setProcesando] = useState(false);

    useEffect(() => {
        async function cargar() {
            try {
                const [a, b] = await Promise.all([
                    apiFetch("/admin/estadisticas"),
                    apiFetch("/admin/usuarios")
                ]);
                if (!a.ok || !b.ok) throw new Error("No se pudo acceder al panel de administración.");
                setEstadisticas(await a.json());
                setUsuarios(await b.json());
            } catch (error) {
                setMensaje(error.message);
            }
        }
        cargar();
    }, []);

    async function cambiarEstado(usuario) {
        if (!window.confirm(`¿Deseas ${usuario.activo ? "suspender" : "reactivar"} esta cuenta?`)) return;
        setProcesando(true);
        setMensaje("");
        try {
            const respuesta = await apiFetch(`/admin/usuarios/${usuario.id}/estado`, {
                method: "PUT",
                body: JSON.stringify({ activo: !usuario.activo })
            });
            const datos = await respuesta.json();
            if (!respuesta.ok) throw new Error(typeof datos.detail === "string" ? datos.detail : "No se pudo actualizar la cuenta.");
            setUsuarios(lista => lista.map(u => u.id === datos.id ? {...u, activo: datos.activo} : u));
            setMensaje("Cuenta actualizada correctamente.");
        } catch (error) {
            setMensaje(error.message);
        } finally {
            setProcesando(false);
        }
    }

    const visibles = usuarios.filter(u =>
        (!filtro || u.tipo_usuario === filtro) &&
        `${u.nombre} ${u.email}`.toLowerCase().includes(busqueda.toLowerCase())
    );

    return (
        <main className="admin">
            <section className="admin-header">
                <h1>Panel de administración</h1>
                <p>Administración general de la plataforma OfiMatch.</p>
            </section>
            {mensaje && <p role="status">{mensaje}</p>}
            {estadisticas && <>
                <section className="admin-estadisticas">
                    {[
                        ["Usuarios registrados", "usuarios"],
                        ["Trabajadores", "trabajadores"],
                        ["Clientes", "clientes"],
                        ["Reservas", "reservas"]
                    ].map(([titulo, clave]) => (
                        <div className="admin-stat" key={clave}>
                            <span>{titulo}</span>
                            <strong>{estadisticas[clave]}</strong>
                        </div>
                    ))}
                </section>
                <section className="admin-seccion">
                    <h2>Gestión de usuarios</h2>
                    <div className="admin-opciones">
                        <button onClick={() => setFiltro("")}>Todos</button>
                        <button onClick={() => setFiltro("trabajador")}>Trabajadores</button>
                        <button onClick={() => setFiltro("cliente")}>Clientes</button>
                    </div>
                    <input className="admin-busqueda" placeholder="Buscar nombre o correo" value={busqueda} onChange={e => setBusqueda(e.target.value)} />
                    <p>{visibles.length} cuentas</p>
                    <div className="admin-tabla">
                        <div className="admin-fila admin-fila-cabecera">
                            <span>Usuario</span><span>Tipo</span><span>Fecha</span><span>Estado y acción</span>
                        </div>
                        {visibles.map(u => (
                            <div className="admin-fila" key={u.id}>
                                <span><strong>{u.nombre}</strong><br/><small>{u.email}</small></span>
                                <span>{u.tipo_usuario}</span>
                                <span>{u.fecha_registro ? new Date(u.fecha_registro).toLocaleDateString("es-CL") : "—"}</span>
                                <span>
                                    {u.activo ? "Activo" : "Suspendido"}
                                    {u.tipo_usuario !== "admin" && <button className={u.activo ? "btn-rechazar" : "btn-aceptar"} style={{display:"block", marginTop:8}} disabled={procesando} onClick={() => cambiarEstado(u)}>
                                        {u.activo ? "Suspender" : "Reactivar"}
                                    </button>}
                                </span>
                            </div>
                        ))}
                    </div>
                </section>
            </>}
        </main>
    );
}
