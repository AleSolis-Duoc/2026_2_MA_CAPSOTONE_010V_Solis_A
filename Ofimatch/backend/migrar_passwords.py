from database import SessionLocal
from models import Usuario
from security import hash_password

db = SessionLocal()

try:
    usuarios = db.query(Usuario).all()
    migrados = 0

    for usuario in usuarios:

        if not usuario.password.startswith("$argon2"):
            usuario.password = hash_password(usuario.password)
            migrados += 1

    db.commit()

    print(f"Contraseñas migradas: {migrados}")

except Exception:
    db.rollback()
    raise

finally:
    db.close()