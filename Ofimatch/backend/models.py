from sqlalchemy import Column, Integer, String, Text, Boolean
from sqlalchemy import DateTime, ForeignKey
from sqlalchemy.sql import func
from database import Base


class Usuario(Base):
    __tablename__ = "usuarios"

    id = Column(Integer, primary_key=True)
    nombre = Column(String(100), nullable=False)
    apellido = Column(String(100), nullable=False)
    email = Column(String(150), unique=True, nullable=False)
    password = Column(Text, nullable=False)
    telefono = Column(String(20))
    tipo_usuario = Column(String(15), nullable=False)
    activo = Column(Boolean, nullable=False, default=True)
    ultima_actividad = Column(DateTime(timezone=True))
    fecha_registro = Column(DateTime, server_default=func.now())


class Trabajador(Base):
    __tablename__ = "trabajadores"

    id = Column(Integer, primary_key=True)
    usuario_id = Column(Integer, nullable=False)
    categoria_id = Column(Integer, nullable=False)
    nombre_publico = Column(String(100), nullable=False)
    biografia = Column(Text)
    ciudad = Column(String(100))
    disponible = Column(Boolean, default=True)
    categoria_personalizada = Column(String(100))
    foto_perfil = Column(Text)
    foto_perfil_public_id = Column(Text)


class Cliente(Base):
    __tablename__ = "clientes"

    id = Column(Integer, primary_key=True)
    usuario_id = Column(Integer, nullable=False)
    ciudad = Column(String(100))
    comuna = Column(String(100))


class Reserva(Base):
    __tablename__ = "reservas"

    id = Column(Integer, primary_key=True)

    cliente_id = Column(
        Integer,
        ForeignKey("clientes.id"),
        nullable=False
    )

    trabajador_id = Column(
        Integer,
        ForeignKey("trabajadores.id"),
        nullable=False
    )

    descripcion = Column(Text, nullable=False)

    fecha_inicio = Column(
        DateTime(timezone=True),
        nullable=False
    )

    fecha_fin = Column(
        DateTime(timezone=True),
        nullable=False
    )

    estado = Column(
        String(20),
        nullable=False,
        default="pendiente"
    )

    fecha_creacion = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )


class Resena(Base):
    __tablename__ = "resenas"

    id = Column(Integer, primary_key=True)

    reserva_id = Column(
        Integer,
        ForeignKey("reservas.id"),
        nullable=False,
        unique=True
    )

    calificacion = Column(Integer, nullable=False)

    comentario = Column(Text, nullable=False)

    fecha_creacion = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

class Portafolio(Base):
    __tablename__ = "portafolios"

    id = Column(Integer, primary_key=True)

    trabajador_id = Column(
        Integer,
        ForeignKey("trabajadores.id", ondelete="CASCADE"),
        nullable=False
    )

    nombre = Column(String(255), nullable=False)

    url = Column(Text, nullable=False)

    public_id = Column(
        Text,
        nullable=False,
        unique=True
    )

    fecha_creacion = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )