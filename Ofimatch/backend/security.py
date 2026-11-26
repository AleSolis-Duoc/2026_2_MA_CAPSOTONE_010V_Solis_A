import os
import jwt

from datetime import datetime, timedelta, timezone
from dotenv import load_dotenv
from pwdlib import PasswordHash

load_dotenv()

SECRET_KEY = os.environ["SECRET_KEY"]
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 120

password_hash = PasswordHash.recommended()


def hash_password(password: str):
    return password_hash.hash(password)


def verificar_password(password: str, hashed_password: str):
    return password_hash.verify(password, hashed_password)


def crear_token(usuario_id: int):

    expiracion = datetime.now(timezone.utc) + timedelta(
        minutes=ACCESS_TOKEN_EXPIRE_MINUTES
    )

    datos = {
        "sub": str(usuario_id),
        "exp": expiracion
    }

    return jwt.encode(
        datos,
        SECRET_KEY,
        algorithm=ALGORITHM
    )

def verificar_token(token: str):

    try:
        datos = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM],
            options={"require": ["sub", "exp"]}
        )

        return int(datos["sub"])

    except (jwt.InvalidTokenError, ValueError, TypeError):
        return None