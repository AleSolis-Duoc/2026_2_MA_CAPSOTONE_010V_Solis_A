from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


class UsuarioBase(BaseModel):
    nombre: str
    apellido: str
    email: str
    password: str
    telefono: Optional[str] = None
    tipo_usuario: str
    categoria_id: Optional[int] = None
    categoria_personalizada: Optional[str] = None


class UsuarioCrear(UsuarioBase):
    pass


class UsuarioRespuesta(BaseModel):
    id: int
    nombre: str
    apellido: str
    email: str
    telefono: Optional[str] = None
    tipo_usuario: str

    class Config:
        from_attributes = True


class TrabajadorBase(BaseModel):
    usuario_id: int
    categoria_id: int
    nombre_publico: str
    biografia: Optional[str] = None
    ciudad: Optional[str] = None
    disponible: bool = True
    categoria_personalizada: Optional[str] = None


class TrabajadorCrear(TrabajadorBase):
    pass


class TrabajadorRespuesta(TrabajadorBase):
    id: int

    class Config:
        from_attributes = True


class LoginDatos(BaseModel):
    email: str
    password: str


class ClientePerfilActualizar(BaseModel):
    nombre: str
    apellido: str
    telefono: str | None = None
    ciudad: str | None = None
    comuna: str | None = None


class ClientePerfilRespuesta(ClientePerfilActualizar):
    usuario_id: int
    email: str


class ReservaCrear(BaseModel):
    trabajador_id: int
    descripcion: str
    fecha_inicio: datetime
    fecha_fin: datetime


class ReservaRespuesta(ReservaCrear):
    id: int
    cliente_id: int
    estado: str
    fecha_creacion: datetime

    class Config:
        from_attributes = True


class ReservaEstadoActualizar(BaseModel):
    estado: str


class ResenaCrear(BaseModel):
    reserva_id: int
    calificacion: int = Field(ge=1, le=5)
    comentario: str = Field(min_length=1, max_length=1000)


class ResenaRespuesta(ResenaCrear):
    id: int
    fecha_creacion: datetime

    class Config:
        from_attributes = True

class TrabajadorPerfilActualizar(BaseModel):
    nombre_publico: str = Field(min_length=1, max_length=100)
    biografia: str = Field(max_length=2000)
    ciudad: str = Field(max_length=100)
    disponible: bool