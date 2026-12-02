from fastapi import FastAPI, Depends, HTTPException
from pydantic import BaseModel, StrictBool
import os
from io import BytesIO
import cloudinary
import cloudinary.uploader

from fastapi import UploadFile, File
from models import Portafolio
from dotenv import load_dotenv

class EstadoUsuario(BaseModel):
    activo: StrictBool

class AutorizacionUsuario(BaseModel):
    estado: str

from sqlalchemy.orm import Session
from datetime import datetime, timezone
from models import Reserva
from schemas import (
    ReservaCrear,
    ReservaRespuesta,
    ReservaEstadoActualizar
)
from database import engine, SessionLocal
from models import Usuario, Trabajador, Cliente
from sqlalchemy import text
from schemas import (
    UsuarioCrear,
    UsuarioRespuesta,
    TrabajadorCrear,
    TrabajadorRespuesta,
    LoginDatos
)
from security import (
    hash_password,
    verificar_password,
    crear_token,
    verificar_token
)
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.middleware.cors import CORSMiddleware
app = FastAPI()
load_dotenv()

cloudinary.config(
    cloud_name=os.getenv("CLOUDINARY_CLOUD_NAME"),
    api_key=os.getenv("CLOUDINARY_API_KEY"),
    api_secret=os.getenv("CLOUDINARY_API_SECRET"),
    secure=True
)
from schemas import ClientePerfilActualizar, ClientePerfilRespuesta
from models import Resena
from schemas import ResenaCrear, ResenaRespuesta


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://ofimatch-cl.vercel.app",
        "https://proyecto-apt-as-2026.vercel.app"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def registrar_evento(db, usuario_id, evento, detalle=None):
    db.execute(text("INSERT INTO historial_actividad (usuario_id, evento, detalle) VALUES (:id, :evento, :detalle)"), {"id": usuario_id, "evento": evento, "detalle": detalle})


def estado_cuenta(db, usuario_id):
    return db.execute(text("SELECT estado_autorizacion FROM usuarios WHERE id=:id"), {"id": usuario_id}).scalar()


def obtener_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()
seguridad = HTTPBearer(auto_error=False)


def obtener_usuario_actual(
    credenciales: HTTPAuthorizationCredentials = Depends(seguridad),
    db: Session = Depends(obtener_db)
):

    if credenciales is None:
        raise HTTPException(
            status_code=401,
            detail="No autenticado"
        )

    usuario_id = verificar_token(credenciales.credentials)

    if usuario_id is None:
        raise HTTPException(
            status_code=401,
            detail="Token inválido o expirado"
        )

    usuario = db.query(Usuario).filter(
        Usuario.id == usuario_id
    ).first()

    if usuario is None:
        raise HTTPException(
            status_code=401,
            detail="Usuario no encontrado"
        )

    if not usuario.activo or estado_cuenta(db, usuario.id) != "autorizado":
        raise HTTPException(status_code=401, detail="Cuenta no autorizada o suspendida")

    return usuario

@app.get("/")
def inicio():
    return {"mensaje": "API de OfiMatch funcionando"}


@app.get("/test-db")
def test_db():
    try:
        with engine.connect():
            return {"mensaje": "Conexión a PostgreSQL exitosa"}
    except Exception as e:
        return {"error": str(e)}


@app.get("/trabajadores", response_model=list[TrabajadorRespuesta])
def obtener_trabajadores(db: Session = Depends(obtener_db)):
    trabajadores = db.query(Trabajador).join(Usuario, Usuario.id == Trabajador.usuario_id).filter(Usuario.activo.is_(True)).all()
    return trabajadores

@app.get("/trabajadores/detalle")
def obtener_trabajadores_detalle(db: Session = Depends(obtener_db)):
    resultado = db.execute(
        text("""
            SELECT
                t.id,
                u.nombre,
                u.apellido,
                c.nombre AS categoria,
                t.categoria_personalizada,
                t.biografia,
                t.ciudad,
                t.disponible,
                t.foto_perfil
            FROM trabajadores t
            JOIN usuarios u ON u.id = t.usuario_id
            LEFT JOIN categorias c ON c.id = t.categoria_id
            WHERE u.activo = TRUE
            ORDER BY t.id
        """)
    )

    trabajadores = []

    for fila in resultado:
        categoria = fila.categoria or "Sin categoría"

        if categoria == "Otro" and fila.categoria_personalizada:
            categoria = fila.categoria_personalizada

        trabajadores.append({
            "id": fila.id,
            "nombre": f"{fila.nombre} {fila.apellido}",
            "categoria": categoria,
            "ciudad": fila.ciudad,
            "descripcion": fila.biografia,
            "foto_perfil": fila.foto_perfil,
            "disponible": fila.disponible
        })

    return trabajadores



@app.get("/trabajadores/{trabajador_id}")
def obtener_trabajador(trabajador_id: int, db: Session = Depends(obtener_db)):

    trabajador = db.query(Trabajador).filter(
        Trabajador.id == trabajador_id
    ).first()

    if trabajador is None:
        raise HTTPException(
            status_code=404,
            detail="Trabajador no encontrado"
        )

    usuario = db.query(Usuario).filter(
        Usuario.id == trabajador.usuario_id
    ).first()

    if usuario is None or not usuario.activo:
        raise HTTPException(status_code=404, detail="Trabajador no encontrado")

    categoria = db.execute(
        text("""
            SELECT nombre
            FROM categorias
            WHERE id = :categoria_id
        """),
        {"categoria_id": trabajador.categoria_id}
    ).fetchone()

    nombre_categoria = categoria.nombre if categoria else "Sin categoría"

    if nombre_categoria == "Otro" and trabajador.categoria_personalizada:
        nombre_categoria = trabajador.categoria_personalizada

    return {
    "id": trabajador.id,
    "usuario_id": trabajador.usuario_id,
    "foto_perfil": trabajador.foto_perfil,
    "nombre_publico": trabajador.nombre_publico,
    "nombre": f"{usuario.nombre} {usuario.apellido}",
    "categoria": nombre_categoria,
    "telefono": usuario.telefono,
    "biografia": trabajador.biografia,
    "ciudad": trabajador.ciudad,
    "disponible": trabajador.disponible
}


@app.post("/trabajadores", response_model=TrabajadorRespuesta)
def crear_trabajador(
    trabajador: TrabajadorCrear,
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(obtener_db)
):
    if usuario.tipo_usuario != "trabajador":
        raise HTTPException(status_code=403, detail="Acceso denegado")

    if trabajador.usuario_id != usuario.id:
        raise HTTPException(status_code=403, detail="Acceso denegado")

    existente = db.query(Trabajador).filter(
        Trabajador.usuario_id == usuario.id
    ).first()

    if existente:
        raise HTTPException(
            status_code=409,
            detail="Ya existe un perfil de trabajador"
        )

    nuevo_trabajador = Trabajador(
        usuario_id=usuario.id,
        categoria_id=trabajador.categoria_id,
        nombre_publico=trabajador.nombre_publico,
        biografia=trabajador.biografia,
        ciudad=trabajador.ciudad,
        disponible=trabajador.disponible,
        categoria_personalizada=trabajador.categoria_personalizada
    )

    db.add(nuevo_trabajador)
    db.commit()
    db.refresh(nuevo_trabajador)

    return nuevo_trabajador


@app.put("/trabajadores/{trabajador_id}", response_model=TrabajadorRespuesta)
def actualizar_trabajador(
    trabajador_id: int,
    datos: TrabajadorCrear,
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(obtener_db)
):
    trabajador = db.query(Trabajador).filter(
        Trabajador.id == trabajador_id
    ).first()

    if trabajador is None:
        raise HTTPException(
            status_code=404,
            detail="Trabajador no encontrado"
        )

    if usuario.tipo_usuario != "trabajador" or trabajador.usuario_id != usuario.id:
        raise HTTPException(status_code=403, detail="Acceso denegado")

    if datos.usuario_id != usuario.id:
        raise HTTPException(status_code=403, detail="Acceso denegado")

    trabajador.categoria_id = datos.categoria_id
    trabajador.nombre_publico = datos.nombre_publico
    trabajador.biografia = datos.biografia
    trabajador.ciudad = datos.ciudad
    trabajador.disponible = datos.disponible
    trabajador.categoria_personalizada = datos.categoria_personalizada

    db.commit()
    db.refresh(trabajador)

    return trabajador


@app.delete("/trabajadores/{trabajador_id}")
def eliminar_trabajador(
    trabajador_id: int,
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(obtener_db)
):
    raise HTTPException(
        status_code=403,
        detail="La eliminación de perfiles no está habilitada"
    )
@app.post("/usuarios", response_model=UsuarioRespuesta)
def crear_usuario(usuario: UsuarioCrear, db: Session = Depends(obtener_db)):

    if usuario.tipo_usuario not in ("cliente", "trabajador"):
        raise HTTPException(
            status_code=400,
            detail="Tipo de usuario no permitido"
        )

    usuario_existente = db.query(Usuario).filter(
        Usuario.email == usuario.email
    ).first()

    if usuario_existente:
        raise HTTPException(
            status_code=400,
            detail="El correo ya está registrado"
        )

    nuevo_usuario = Usuario(
        nombre=usuario.nombre,
        apellido=usuario.apellido,
        email=usuario.email,
        password=hash_password(usuario.password),
        telefono=usuario.telefono,
        tipo_usuario=usuario.tipo_usuario,
        activo=False
    )

    db.add(nuevo_usuario)
    db.flush()
    db.execute(text("UPDATE usuarios SET estado_autorizacion='pendiente' WHERE id=:id"), {"id": nuevo_usuario.id})
    registrar_evento(db, nuevo_usuario.id, "Registro de cuenta")

    if usuario.tipo_usuario == "trabajador":

        nuevo_trabajador = Trabajador(
            usuario_id=nuevo_usuario.id,
            categoria_id=usuario.categoria_id,
            categoria_personalizada=usuario.categoria_personalizada,
            nombre_publico=f"{usuario.nombre} {usuario.apellido}",
            biografia="",
            ciudad="Santiago",
            disponible=True
        )

        db.add(nuevo_trabajador)

    elif usuario.tipo_usuario == "cliente":

        nuevo_cliente = Cliente(
            usuario_id=nuevo_usuario.id
        )

        db.add(nuevo_cliente)

    db.commit()
    db.refresh(nuevo_usuario)

    return nuevo_usuario

@app.post("/login")
def login(datos: LoginDatos, db: Session = Depends(obtener_db)):

    usuario = db.query(Usuario).filter(
        Usuario.email == datos.email
    ).first()

    if usuario is None:
        raise HTTPException(
            status_code=401,
            detail="Correo o contraseña incorrectos"
        )

    password_correcta = verificar_password(
        datos.password,
        usuario.password
    )

    if not password_correcta:
        raise HTTPException(
            status_code=401,
            detail="Correo o contraseña incorrectos"
        )

    estado = estado_cuenta(db, usuario.id)
    if not usuario.activo or estado != "autorizado":
        raise HTTPException(status_code=403, detail={"pendiente": "Cuenta pendiente de autorización", "rechazado": "Cuenta rechazada"}.get(estado, "Cuenta suspendida"))
    db.execute(text("UPDATE usuarios SET ultima_actividad=NOW() WHERE id=:id"), {"id": usuario.id})
    registrar_evento(db, usuario.id, "Inicio de sesión")
    db.commit()

    token = crear_token(usuario.id)

    return {
        "mensaje": "Inicio de sesión correcto",
        "usuario_id": usuario.id,
        "nombre": usuario.nombre,
        "tipo_usuario": usuario.tipo_usuario,
        "access_token": token,
        "token_type": "bearer"
    }

def obtener_admin(usuario: Usuario = Depends(obtener_usuario_actual)):
    if usuario.tipo_usuario != "admin":
        raise HTTPException(status_code=403, detail="Acceso denegado")
    return usuario


@app.post("/usuarios/actividad")
def actividad(usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(obtener_db)):
    db.execute(text("UPDATE usuarios SET ultima_actividad=NOW() WHERE id=:id AND activo=TRUE AND estado_autorizacion='autorizado'"), {"id": usuario.id})
    db.commit()
    return {"ok": True}


@app.get("/admin/estadisticas")
def obtener_estadisticas(admin: Usuario = Depends(obtener_admin), db: Session = Depends(obtener_db)):
    datos = db.execute(text("""SELECT COUNT(*) AS usuarios,
        COUNT(*) FILTER (WHERE tipo_usuario='trabajador') AS trabajadores,
        COUNT(*) FILTER (WHERE tipo_usuario='cliente') AS clientes,
        COUNT(*) FILTER (WHERE estado_autorizacion='pendiente') AS pendientes,
        COUNT(*) FILTER (WHERE estado_autorizacion='suspendido') AS suspendidos,
        COUNT(*) FILTER (WHERE activo AND estado_autorizacion='autorizado' AND ultima_actividad > NOW()-INTERVAL '45 seconds') AS conectados
        FROM usuarios""")).mappings().one()
    return {**dict(datos), "reservas": db.query(Reserva).count()}


@app.get("/admin/usuarios")
def listar_usuarios(admin: Usuario = Depends(obtener_admin), db: Session = Depends(obtener_db)):
    filas = db.execute(text("""SELECT id, nombre || ' ' || apellido AS nombre, email, tipo_usuario, fecha_registro, activo, estado_autorizacion, ultima_actividad,
        COALESCE(activo AND estado_autorizacion='autorizado' AND ultima_actividad > NOW()-INTERVAL '45 seconds', FALSE) AS conectado
        FROM usuarios ORDER BY id DESC""")).mappings().all()
    return [dict(f) for f in filas]


def aplicar_autorizacion(db, admin, usuario_id, estado):
    usuario = db.query(Usuario).filter(Usuario.id == usuario_id).with_for_update().first()
    if usuario is None:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    if usuario.tipo_usuario == "admin":
        raise HTTPException(status_code=403, detail="No se puede modificar una cuenta administradora")
    anterior = estado_cuenta(db, usuario_id)
    permitidos = {"pendiente": {"autorizado", "rechazado"}, "autorizado": {"suspendido"}, "suspendido": {"autorizado"}, "rechazado": {"autorizado"}}
    if estado not in permitidos.get(anterior, set()):
        raise HTTPException(status_code=400, detail="Cambio de estado no permitido")
    usuario.activo = estado == "autorizado"
    db.execute(text("UPDATE usuarios SET estado_autorizacion=:estado, ultima_actividad=NULL WHERE id=:id"), {"estado": estado, "id": usuario_id})
    registrar_evento(db, admin.id, "Cambio de autorización", f"Cuenta #{usuario_id}: {anterior} → {estado}")
    db.commit()
    return {"id": usuario_id, "activo": usuario.activo, "estado_autorizacion": estado}


@app.put("/admin/usuarios/{usuario_id}/autorizacion")
def autorizar_usuario(usuario_id: int, datos: AutorizacionUsuario, admin: Usuario = Depends(obtener_admin), db: Session = Depends(obtener_db)):
    return aplicar_autorizacion(db, admin, usuario_id, datos.estado)


@app.put("/admin/usuarios/{usuario_id}/estado")
def cambiar_estado_usuario(usuario_id: int, datos: EstadoUsuario, admin: Usuario = Depends(obtener_admin), db: Session = Depends(obtener_db)):
    return aplicar_autorizacion(db, admin, usuario_id, "autorizado" if datos.activo else "suspendido")


@app.get("/admin/historial")
def historial(admin: Usuario = Depends(obtener_admin), db: Session = Depends(obtener_db)):
    filas = db.execute(text("""SELECT h.id, h.fecha, h.evento, h.detalle, COALESCE(u.nombre || ' ' || u.apellido, 'Usuario') AS nombre
        FROM historial_actividad h LEFT JOIN usuarios u ON u.id=h.usuario_id ORDER BY h.id DESC LIMIT 50""")).mappings().all()
    return [dict(f) for f in filas]


@app.get("/categorias")
def obtener_categorias(db: Session = Depends(obtener_db)):

    resultado = db.execute(
        text("SELECT id, nombre FROM categorias ORDER BY id")
    )

    categorias = []

    for fila in resultado:
        categorias.append({
            "id": fila.id,
            "nombre": fila.nombre
        })

    return categorias

@app.get("/trabajadores/usuario/{usuario_id}")
def obtener_trabajador_por_usuario(
    usuario_id: int,
    db: Session = Depends(obtener_db)
):

    trabajador = db.query(Trabajador).filter(
        Trabajador.usuario_id == usuario_id
    ).first()

    if trabajador is None:
        raise HTTPException(
            status_code=404,
            detail="Trabajador no encontrado"
        )

    usuario = db.query(Usuario).filter(
        Usuario.id == usuario_id
    ).first()

    if usuario is None or not usuario.activo:
        raise HTTPException(status_code=404, detail="Trabajador no encontrado")

    categoria = db.execute(
        text("""
            SELECT nombre
            FROM categorias
            WHERE id = :categoria_id
        """),
        {"categoria_id": trabajador.categoria_id}
    ).fetchone()

    nombre_categoria = categoria.nombre if categoria else "Sin categoría"

    if nombre_categoria == "Otro" and trabajador.categoria_personalizada:
        nombre_categoria = trabajador.categoria_personalizada

    return {
    "id": trabajador.id,
    "usuario_id": trabajador.usuario_id,
    "foto_perfil": trabajador.foto_perfil,
    "nombre_publico": trabajador.nombre_publico,
    "nombre": f"{usuario.nombre} {usuario.apellido}",
    "telefono": usuario.telefono,
    "categoria": nombre_categoria,
    "biografia": trabajador.biografia,
    "ciudad": trabajador.ciudad,
    "disponible": trabajador.disponible
}
@app.get("/usuarios/me", response_model=UsuarioRespuesta)
def obtener_mi_perfil(
    usuario: Usuario = Depends(obtener_usuario_actual)
):
    return usuario

@app.get("/clientes/me", response_model=ClientePerfilRespuesta)
def obtener_perfil_cliente(
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(obtener_db)
):
    if usuario.tipo_usuario != "cliente":
        raise HTTPException(status_code=403, detail="Acceso denegado")

    cliente = db.query(Cliente).filter(
        Cliente.usuario_id == usuario.id
    ).first()

    if cliente is None:
        raise HTTPException(status_code=404, detail="Perfil no encontrado")

    return {
        "usuario_id": usuario.id,
        "nombre": usuario.nombre,
        "apellido": usuario.apellido,
        "email": usuario.email,
        "telefono": usuario.telefono,
        "ciudad": cliente.ciudad,
        "comuna": cliente.comuna
    }

@app.put("/clientes/me", response_model=ClientePerfilRespuesta)
def actualizar_perfil_cliente(
    datos: ClientePerfilActualizar,
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(obtener_db)
):
    if usuario.tipo_usuario != "cliente":
        raise HTTPException(status_code=403, detail="Acceso denegado")

    cliente = db.query(Cliente).filter(
        Cliente.usuario_id == usuario.id
    ).first()

    if cliente is None:
        raise HTTPException(status_code=404, detail="Perfil no encontrado")

    usuario.nombre = datos.nombre
    usuario.apellido = datos.apellido
    usuario.telefono = datos.telefono

    cliente.ciudad = datos.ciudad
    cliente.comuna = datos.comuna

    db.commit()

    return {
        "usuario_id": usuario.id,
        "nombre": usuario.nombre,
        "apellido": usuario.apellido,
        "email": usuario.email,
        "telefono": usuario.telefono,
        "ciudad": cliente.ciudad,
        "comuna": cliente.comuna
    }

@app.post("/reservas", response_model=ReservaRespuesta)
def crear_reserva(
    datos: ReservaCrear,
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(obtener_db)
):
    if usuario.tipo_usuario != "cliente":
        raise HTTPException(
            status_code=403,
            detail="Solo los clientes pueden solicitar reservas"
        )

    cliente = db.query(Cliente).filter(
        Cliente.usuario_id == usuario.id
    ).first()

    if cliente is None:
        raise HTTPException(status_code=404, detail="Cliente no encontrado")

    trabajador = db.query(Trabajador).filter(
        Trabajador.id == datos.trabajador_id
    ).with_for_update().first()

    if trabajador is None:
        raise HTTPException(status_code=404, detail="Trabajador no encontrado")

    cuenta_trabajador = db.query(Usuario).filter(Usuario.id == trabajador.usuario_id).first()
    if cuenta_trabajador is None or not cuenta_trabajador.activo:
        raise HTTPException(status_code=400, detail="Trabajador no disponible")

    if not trabajador.disponible:
        raise HTTPException(status_code=400, detail="Trabajador no disponible")

    if datos.fecha_inicio.utcoffset() is None or datos.fecha_fin.utcoffset() is None:
        raise HTTPException(status_code=400, detail="Debe indicar la zona horaria")

    if datos.fecha_inicio <= datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="La fecha debe ser futura")

    if datos.fecha_fin <= datos.fecha_inicio:
        raise HTTPException(status_code=400, detail="Horario inválido")

    if not datos.descripcion.strip():
        raise HTTPException(status_code=400, detail="Ingrese una descripción")

    conflicto = db.query(Reserva).filter(
        Reserva.trabajador_id == trabajador.id,
        Reserva.estado.in_(["pendiente", "aceptada"]),
        Reserva.fecha_inicio < datos.fecha_fin,
        Reserva.fecha_fin > datos.fecha_inicio
    ).first()

    if conflicto:
        raise HTTPException(
            status_code=409,
            detail="El horario solicitado ya está ocupado"
        )

    reserva = Reserva(
        cliente_id=cliente.id,
        trabajador_id=trabajador.id,
        descripcion=datos.descripcion.strip(),
        fecha_inicio=datos.fecha_inicio,
        fecha_fin=datos.fecha_fin,
        estado="pendiente"
    )

    db.add(reserva)
    registrar_evento(db, usuario.id, "Solicitud de reserva")
    db.commit()
    db.refresh(reserva)

    return reserva

@app.get("/reservas/me")
def obtener_mis_reservas(
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(obtener_db)
):
    consulta = db.query(Reserva)

    if usuario.tipo_usuario == "cliente":

        cliente = db.query(Cliente).filter(
            Cliente.usuario_id == usuario.id
        ).first()

        if cliente is None:
            raise HTTPException(status_code=404, detail="Cliente no encontrado")

        consulta = consulta.filter(
            Reserva.cliente_id == cliente.id
        )

    elif usuario.tipo_usuario == "trabajador":

        trabajador = db.query(Trabajador).filter(
            Trabajador.usuario_id == usuario.id
        ).first()

        if trabajador is None:
            raise HTTPException(status_code=404, detail="Trabajador no encontrado")

        consulta = consulta.filter(
            Reserva.trabajador_id == trabajador.id
        )

    else:
        raise HTTPException(status_code=403, detail="Acceso denegado")

    reservas = consulta.order_by(
        Reserva.fecha_inicio.desc()
    ).all()

    resultado = []

    for reserva in reservas:

        trabajador = db.query(Trabajador).filter(
            Trabajador.id == reserva.trabajador_id
        ).first()

        cliente = db.query(Cliente).filter(
            Cliente.id == reserva.cliente_id
        ).first()

        usuario_cliente = db.query(Usuario).filter(
            Usuario.id == cliente.usuario_id
        ).first()

        resultado.append({
            "id": reserva.id,
            "cliente_id": reserva.cliente_id,
            "trabajador_id": reserva.trabajador_id,
            "nombre_cliente": f"{usuario_cliente.nombre} {usuario_cliente.apellido}",
            "nombre_trabajador": trabajador.nombre_publico,
            "descripcion": reserva.descripcion,
            "fecha_inicio": reserva.fecha_inicio,
            "fecha_fin": reserva.fecha_fin,
            "estado": reserva.estado,
            "fecha_creacion": reserva.fecha_creacion
        })

    return resultado

@app.put("/reservas/{reserva_id}/estado", response_model=ReservaRespuesta)
def actualizar_estado_reserva(
    reserva_id: int,
    datos: ReservaEstadoActualizar,
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(obtener_db)
):
    reserva = db.query(Reserva).filter(
        Reserva.id == reserva_id
    ).with_for_update().first()

    if reserva is None:
        raise HTTPException(status_code=404, detail="Reserva no encontrada")

    nuevo_estado = datos.estado

    if usuario.tipo_usuario == "trabajador":

        trabajador = db.query(Trabajador).filter(
            Trabajador.usuario_id == usuario.id
        ).first()

        if trabajador is None or reserva.trabajador_id != trabajador.id:
            raise HTTPException(status_code=403, detail="Acceso denegado")

        transiciones = {
            "pendiente": ["aceptada", "rechazada"],
            "aceptada": ["completada", "cancelada"]
        }

    elif usuario.tipo_usuario == "cliente":

        cliente = db.query(Cliente).filter(
            Cliente.usuario_id == usuario.id
        ).first()

        if cliente is None or reserva.cliente_id != cliente.id:
            raise HTTPException(status_code=403, detail="Acceso denegado")

        transiciones = {
            "pendiente": ["cancelada"],
            "aceptada": ["cancelada"]
        }

    else:
        raise HTTPException(status_code=403, detail="Acceso denegado")

    if nuevo_estado not in transiciones.get(reserva.estado, []):
        raise HTTPException(
            status_code=400,
            detail="Cambio de estado no permitido"
        )

    ahora = datetime.now(timezone.utc)

    if nuevo_estado == "aceptada" and reserva.fecha_inicio <= ahora:
        raise HTTPException(status_code=400, detail="La reserva ya comenzó")

    if nuevo_estado == "completada" and reserva.fecha_fin > ahora:
        raise HTTPException(status_code=400, detail="El servicio aún no termina")

    reserva.estado = nuevo_estado
    registrar_evento(db, usuario.id, "Cambio de reserva", nuevo_estado)
    db.commit()
    db.refresh(reserva)

    return reserva

@app.post("/resenas", response_model=ResenaRespuesta)
def crear_resena(
    datos: ResenaCrear,
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(obtener_db)
):
    if usuario.tipo_usuario != "cliente":
        raise HTTPException(status_code=403, detail="Acceso denegado")

    cliente = db.query(Cliente).filter(
        Cliente.usuario_id == usuario.id
    ).first()

    reserva = db.query(Reserva).filter(
        Reserva.id == datos.reserva_id
    ).with_for_update().first()

    if reserva is None:
        raise HTTPException(status_code=404, detail="Reserva no encontrada")

    if cliente is None or reserva.cliente_id != cliente.id:
        raise HTTPException(status_code=403, detail="Acceso denegado")

    if reserva.estado != "completada":
        raise HTTPException(
            status_code=400,
            detail="El servicio debe estar completado"
        )

    existente = db.query(Resena).filter(
        Resena.reserva_id == reserva.id
    ).first()

    if existente:
        raise HTTPException(
            status_code=409,
            detail="Ya calificaste este servicio"
        )

    if not datos.comentario.strip():
        raise HTTPException(status_code=400, detail="Ingrese un comentario")

    resena = Resena(
        reserva_id=reserva.id,
        calificacion=datos.calificacion,
        comentario=datos.comentario.strip()
    )

    db.add(resena)
    registrar_evento(db, usuario.id, "Publicó una reseña")
    db.commit()
    db.refresh(resena)

    return resena

@app.get("/resenas/trabajador/{trabajador_id}")
def obtener_resenas_trabajador(
    trabajador_id: int,
    db: Session = Depends(obtener_db)
):
    resenas = db.query(Resena, Usuario).join(
        Reserva, Resena.reserva_id == Reserva.id
    ).join(
        Cliente, Reserva.cliente_id == Cliente.id
    ).join(
        Usuario, Cliente.usuario_id == Usuario.id
    ).filter(
        Reserva.trabajador_id == trabajador_id
    ).order_by(
        Resena.fecha_creacion.desc()
    ).all()

    resultado = []

    for resena, usuario in resenas:
        resultado.append({
            "id": resena.id,
            "nombre_cliente": usuario.nombre,
            "calificacion": resena.calificacion,
            "comentario": resena.comentario,
            "fecha_creacion": resena.fecha_creacion
        })

    promedio = (
        round(
            sum(r["calificacion"] for r in resultado) / len(resultado),
            1
        )
        if resultado else 0
    )

    return {
        "promedio": promedio,
        "total": len(resultado),
        "resenas": resultado
    }

@app.get("/resenas/me")
def obtener_mis_resenas(
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(obtener_db)
):
    if usuario.tipo_usuario != "cliente":
        raise HTTPException(status_code=403, detail="Acceso denegado")

    resenas = db.query(Resena).join(
        Reserva, Resena.reserva_id == Reserva.id
    ).join(
        Cliente, Reserva.cliente_id == Cliente.id
    ).filter(
        Cliente.usuario_id == usuario.id
    ).all()

    return [resena.reserva_id for resena in resenas]
# PORTAFOLIO DE TRABAJADORES

@app.get("/portafolios/{trabajador_id}")
def obtener_portafolio(
    trabajador_id: int,
    db: Session = Depends(obtener_db)
):
    trabajador = db.query(Trabajador).join(
        Usuario, Usuario.id == Trabajador.usuario_id
    ).filter(
        Trabajador.id == trabajador_id,
        Usuario.activo.is_(True)
    ).first()

    if trabajador is None:
        raise HTTPException(
            status_code=404,
            detail="Trabajador no encontrado"
        )

    imagenes = db.query(Portafolio).filter(
        Portafolio.trabajador_id == trabajador_id
    ).order_by(Portafolio.id.desc()).all()

    return [
        {
            "id": imagen.id,
            "nombre": imagen.nombre,
            "url": imagen.url
        }
        for imagen in imagenes
    ]


@app.post("/portafolios", status_code=201)
def subir_imagen_portafolio(
    archivo: UploadFile = File(...),
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(obtener_db)
):
    if usuario.tipo_usuario != "trabajador":
        raise HTTPException(
            status_code=403,
            detail="Acceso denegado"
        )

    trabajador = db.query(Trabajador).filter(
        Trabajador.usuario_id == usuario.id
    ).with_for_update().first()

    if trabajador is None:
        raise HTTPException(
            status_code=404,
            detail="Perfil no encontrado"
        )

    cantidad = db.query(Portafolio).filter(
        Portafolio.trabajador_id == trabajador.id
    ).count()

    if cantidad >= 10:
        raise HTTPException(
            status_code=400,
            detail="Máximo de 10 imágenes por portafolio"
        )

    formatos = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ]

    if archivo.content_type not in formatos:
        raise HTTPException(
            status_code=400,
            detail="Formato permitido: JPG, PNG o WEBP"
        )

    contenido = archivo.file.read(5 * 1024 * 1024 + 1)

    if len(contenido) > 5 * 1024 * 1024:
        raise HTTPException(
            status_code=400,
            detail="La imagen supera los 5 MB"
        )

    if not contenido:
        raise HTTPException(
            status_code=400,
            detail="Archivo vacío"
        )

    try:
        resultado = cloudinary.uploader.upload(
            BytesIO(contenido),
            folder=f"ofimatch/portafolios/{trabajador.id}",
            resource_type="image",
            allowed_formats=["jpg", "jpeg", "png", "webp"]
        )

    except Exception as e:
        print("ERROR CLOUDINARY:", str(e), flush=True)

        raise HTTPException(
            status_code=502,
            detail="No se pudo subir la imagen a Cloudinary"
        )
    imagen = Portafolio(
        trabajador_id=trabajador.id,
        nombre=(archivo.filename or "imagen")[:255],
        url=resultado["secure_url"],
        public_id=resultado["public_id"]
    )

    try:
        db.add(imagen)
        registrar_evento(db, usuario.id, "Subió imagen al portafolio")
        db.commit()

    except Exception:
        db.rollback()

        try:
            cloudinary.uploader.destroy(
                resultado["public_id"]
            )
        except Exception:
            pass

        raise HTTPException(
            status_code=500,
            detail="No se pudo guardar la imagen"
        )

    db.refresh(imagen)

    return {
        "id": imagen.id,
        "nombre": imagen.nombre,
        "url": imagen.url
    }


@app.delete("/portafolios/{imagen_id}")
def eliminar_imagen_portafolio(
    imagen_id: int,
    usuario: Usuario = Depends(obtener_usuario_actual),
    db: Session = Depends(obtener_db)
):
    if usuario.tipo_usuario != "trabajador":
        raise HTTPException(
            status_code=403,
            detail="Acceso denegado"
        )

    trabajador = db.query(Trabajador).filter(
        Trabajador.usuario_id == usuario.id
    ).with_for_update().first()

    if trabajador is None:
        raise HTTPException(
            status_code=404,
            detail="Perfil no encontrado"
        )

    imagen = db.query(Portafolio).filter(
        Portafolio.id == imagen_id,
        Portafolio.trabajador_id == trabajador.id
    ).first()

    if imagen is None:
        raise HTTPException(
            status_code=404,
            detail="Imagen no encontrada"
        )

    try:
        resultado = cloudinary.uploader.destroy(
            imagen.public_id,
            invalidate=True
        )

        if resultado.get("result") not in ("ok", "not found"):
            raise RuntimeError("Error al eliminar")

    except Exception:
        raise HTTPException(
            status_code=502,
            detail="No se pudo eliminar la imagen de Cloudinary"
        )

    db.delete(imagen)
    db.commit()

    return {"mensaje": "Imagen eliminada correctamente"}

from schemas import TrabajadorPerfilActualizar

@app.put("/trabajadores/me/perfil")
def editar_mi_perfil(datos: TrabajadorPerfilActualizar, usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(obtener_db)):
    if usuario.tipo_usuario != "trabajador":
        raise HTTPException(status_code=403, detail="Acceso denegado")
    trabajador = db.query(Trabajador).filter(Trabajador.usuario_id == usuario.id).first()
    if trabajador is None:
        raise HTTPException(status_code=404, detail="Perfil no encontrado")
    if not datos.nombre_publico.strip():
        raise HTTPException(status_code=400, detail="Ingrese un nombre público")
    trabajador.nombre_publico = datos.nombre_publico.strip()
    trabajador.biografia = datos.biografia.strip()
    trabajador.ciudad = datos.ciudad.strip()
    trabajador.disponible = datos.disponible
    registrar_evento(db, usuario.id, "Editó perfil de trabajador")
    db.commit()
    return {"nombre_publico": trabajador.nombre_publico, "biografia": trabajador.biografia, "ciudad": trabajador.ciudad, "disponible": trabajador.disponible}

@app.post("/trabajadores/me/foto")
def cambiar_foto_perfil(archivo: UploadFile = File(...), usuario: Usuario = Depends(obtener_usuario_actual), db: Session = Depends(obtener_db)):
    if usuario.tipo_usuario != "trabajador":
        raise HTTPException(status_code=403, detail="Acceso denegado")
    trabajador = db.query(Trabajador).filter(Trabajador.usuario_id == usuario.id).with_for_update().first()
    if trabajador is None:
        raise HTTPException(status_code=404, detail="Perfil no encontrado")
    contenido = archivo.file.read(5 * 1024 * 1024 + 1)
    if archivo.content_type not in ("image/jpeg", "image/png", "image/webp") or not contenido or len(contenido) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Seleccione una imagen JPG, PNG o WEBP de hasta 5 MB")
    anterior = trabajador.foto_perfil_public_id
    try:
        resultado = cloudinary.uploader.upload(BytesIO(contenido), folder="ofimatch/perfiles", resource_type="image", allowed_formats=["jpg", "jpeg", "png", "webp"])
    except Exception:
        raise HTTPException(status_code=502, detail="No se pudo subir la foto de perfil")
    url = resultado["secure_url"]
    trabajador.foto_perfil = url
    trabajador.foto_perfil_public_id = resultado["public_id"]
    try:
        db.commit()
    except Exception:
        db.rollback()
        try:
            cloudinary.uploader.destroy(resultado["public_id"])
        except Exception:
            pass
        raise HTTPException(status_code=500, detail="No se pudo guardar la foto")
    if anterior:
        try:
            cloudinary.uploader.destroy(anterior, invalidate=True)
        except Exception:
            pass
    return {"foto_perfil": url}