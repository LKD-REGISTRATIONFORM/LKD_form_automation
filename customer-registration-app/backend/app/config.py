import json
import logging
import os

from dotenv import load_dotenv

logger = logging.getLogger(__name__)

# Load environment variables from backend/.env.
load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")

if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is missing from backend/.env")

# Browser origins allowed to call the API (comma separated).
#
# CORS is a browser rule, so it only matters for the Expo *web* build. The
# native Android app is not a browser and is not affected by it. The defaults
# are Expo web's dev-server addresses. Set CORS_ORIGINS in backend/.env to
# change them, e.g. when the web app is hosted somewhere.
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:8081,http://localhost:19006"
    ).split(",")
    if origin.strip()
]

# Default 5 employee credentials with Argon2id hashed passwords.
# Plaintext passwords for reference:
# EMP101: LkdPass@101
# EMP102: LkdPass@102
# EMP103: LkdPass@103
# EMP104: LkdPass@104
# EMP105: LkdPass@105
DEFAULT_EMPLOYEE_CREDENTIALS: dict[str, str] = {
    "EMP101": "$argon2id$v=19$m=65536,t=3,p=4$8W+omeQwwwwFoZaB8ixVSA$WcqsRlqJdEua6x8BLEZNyM0nva/oChofYAO2bl5dnb8",
    "EMP102": "$argon2id$v=19$m=65536,t=3,p=4$YljwDCEDICuFK9RCYY5YPQ$HUJol536cmZDv7GDTjf7lzfzw/7tpjNiKI0vyAlckNU",
    "EMP103": "$argon2id$v=19$m=65536,t=3,p=4$n4DXNL/lwPOQ8MNgWgIEfA$CgD1NFZBWVHD9N7eEyqewTSy5Snud+Sn+3Sq/N+6L28",
    "EMP104": "$argon2id$v=19$m=65536,t=3,p=4$JsoaobMI81LBXwol2HSWgA$KyYR5rCcRdsMhwHy8J+lydTdkzmRZrpuejIIaxmYJsM",
    "EMP105": "$argon2id$v=19$m=65536,t=3,p=4$aE1MwgKnKYOjKwMso8+tVg$9bhEfu2/Cw7g390gt8LOAxYLXCckeu4bQck4hR+Dgkw",
}


def load_employee_credentials() -> dict[str, str]:
    raw = os.getenv("EMPLOYEE_CREDENTIALS", "").strip()
    if not raw:
        return DEFAULT_EMPLOYEE_CREDENTIALS
    try:
        data = json.loads(raw)
        if isinstance(data, dict):
            return {str(k): str(v) for k, v in data.items()}
    except Exception as e:
        logger.warning("Failed to parse EMPLOYEE_CREDENTIALS env var: %s", e)
    return DEFAULT_EMPLOYEE_CREDENTIALS


EMPLOYEE_CREDENTIALS = load_employee_credentials()
SESSION_EXPIRY_HOURS = int(os.getenv("SESSION_EXPIRY_HOURS", "8"))
