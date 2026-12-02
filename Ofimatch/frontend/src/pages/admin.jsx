import { useEffect, useState, useRef } from "react";
import { apiFetch } from "../services/api";

export default function Admin() {
    const [datos, setDatos] = useState(null);
    const [filtro, setFiltro] = useState("");
    const [estado, setEstado] = useState("");
    const [busqueda, setBusqueda] = useState("");
    const [mensaje, setMensaje] = useState("");
    const [error, setError] = useState("");
    const [procesando, setProcesando] = useState(false);
    const ocupado = useRef(false);
    const fecha = v => v ? new Date(v).toLocaleString("es-CL") : "—";
    async function cargar() {
        if (ocupado.current) return;
        ocupado.current = true;
        try {
            const respuestas = await Promise.all(["estadisticas", "usuarios", "historial"].map(r => apiFetch(`/admin/${r}`)));
            if (respuestas.some(r => !r.ok)) throw new Error("No se pudo consultar el panel.");
            const [estadisticas, usuarios, historial] = await Promise.all(respuestas.map(r => r.json()));
            setDatos({estadisticas, usuarios, historial, hora: new Date()});
            setError("");
        } catch (e) { setError(e.message); }
        finally { ocupado.current = false; }
    }
    useEffect(() => {
        cargar();
        const timer = setInterval(cargar, 5000);
        return () => clearInterval(timer);
    }, []);
    async function cambiar(u, nuevo) {
        if (!window.confirm(`¿Cambiar la cuenta de ${u.nombre} a ${nuevo}?`)) return;
        setProcesando(true); setMensaje("");
        try {
            const r = await apiFetch(`/admin/usuarios/${u.id}/autorizacion`, {method:"PUT", body:JSON.stringify({estado:nuevo})});
            const d = await r.json();
            if (!r.ok) throw new Error(typeof d.detail === "string" ? d.detail : "No se pudo actualizar.");
            setMensaje("Cuenta actualizada correctamente.");
            await cargar();
        } catch(e) { setMensaje(e.message); }
        finally { setProcesando(false); }
    }
    const visibles = (datos?.usuarios || []).filter(u => (!filtro || u.tipo_usuario === filtro) && (!estado || (estado === "conectado" ? u.conectado : u.estado_autorizacion === estado)) && `${u.nombre} ${u.email}`.toLowerCase().includes(busqueda.toLowerCase()));
    const boton = (u, nuevo, texto, peligro=false) => <button className={peligro ? "btn-rechazar" : "btn-aceptar"} style={{margin:4}} disabled={procesando} onClick={() => cambiar(u,nuevo)}>{texto}</button>;
    return <main className="admin">
        <section className="admin-header"><h1>Panel de administración</h1><p>Autorización y monitoreo de OfiMatch</p><small>Actualización cada 5 segundos · Última consulta: {fecha(datos?.hora)}</small></section>
        {error && <p role="alert" style={{color:"#b91c1c"}}>{error} (los datos pueden estar desactualizados)</p>}
        {mensaje && <p role="status">{mensaje}</p>}
        {!datos && !error && <p>Cargando panel...</p>}
        {datos && <>
            <section className="admin-estadisticas">{[["Usuarios registrados","usuarios"],["Actividad reciente","conectados"],["Pendientes","pendientes"],["Suspendidos","suspendidos"],["Trabajadores","trabajadores"],["Clientes","clientes"],["Reservas","reservas"]].map(([titulo,clave]) => <div className="admin-stat" key={clave}><span>{titulo}</span><strong>{datos.estadisticas[clave]}</strong></div>)}</section>
            <section className="admin-seccion"><h2>Gestión de usuarios</h2><p>Actividad reciente: señal recibida durante los últimos 45 segundos.</p>
                <div className="admin-opciones">{[["","Todos"],["trabajador","Trabajadores"],["cliente","Clientes"]].map(([v,t]) => <button key={v} onClick={()=>setFiltro(v)}>{t}</button>)}</div>
                <select value={estado} onChange={e=>setEstado(e.target.value)} aria-label="Filtrar estado" style={{padding:10,margin:8}}>{[["","Todos los estados"],["pendiente","Pendientes"],["autorizado","Autorizados"],["rechazado","Rechazados"],["suspendido","Suspendidos"],["conectado","Actividad reciente"]].map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>
                <input className="admin-busqueda" placeholder="Buscar nombre o correo" value={busqueda} onChange={e=>setBusqueda(e.target.value)}/><p>{visibles.length} cuentas</p>
                <div className="admin-tabla" style={{overflowX:"auto"}}><div style={{minWidth:650}}>
                    <div className="admin-fila admin-fila-cabecera"><span>Usuario</span><span>Tipo</span><span>Última actividad</span><span>Autorización</span></div>
                    {visibles.map(u=><div className="admin-fila" key={u.id}><span><strong>{u.nombre}</strong><br/><small>{u.email}</small></span><span>{u.tipo_usuario}</span><span><strong style={{color:u.conectado?"#15803d":"#666"}}>● {u.conectado?"Actividad reciente":"Sin actividad reciente"}</strong><br/><small>{fecha(u.ultima_actividad)}</small></span><span><strong>{u.estado_autorizacion}</strong>{u.tipo_usuario!=="admin" && <div>{u.estado_autorizacion==="pendiente"?<>{boton(u,"autorizado","Autorizar")}{boton(u,"rechazado","Rechazar",true)}</>:u.estado_autorizacion==="autorizado"?boton(u,"suspendido","Suspender",true):boton(u,"autorizado","Autorizar / Reactivar")}</div>}</span></div>)}
                </div></div>
            </section>
            <section className="admin-seccion"><h2>Historial de actividad</h2><p>Últimos 50 eventos registrados por el servidor.</p><div style={{overflowX:"auto"}}><table style={{width:"100%",textAlign:"left",borderSpacing:"10px"}}><thead><tr><th>Fecha</th><th>Usuario</th><th>Evento</th><th>Detalle</th></tr></thead><tbody>{datos.historial.map(h=><tr key={h.id}><td>{fecha(h.fecha)}</td><td>{h.nombre}</td><td>{h.evento}</td><td>{h.detalle || "—"}</td></tr>)}</tbody></table></div>{!datos.historial.length && <p>Todavía no hay eventos.</p>}</section>
        </>}
    </main>;
}