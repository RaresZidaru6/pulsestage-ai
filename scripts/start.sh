#!/usr/bin/env sh
# Pornește PulseStage AI pe Linux și macOS (echivalentul lui scripts/start.ps1).
# Utilizare (din rădăcina repo-ului):
#   sh scripts/start.sh            # build + backend :8001 + aplicație (preview) :5173
#   sh scripts/start.sh --dev      # Vite în modul dezvoltare
#   sh scripts/start.sh --check    # doar verificări, nu pornește nimic
# Ctrl+C oprește ambele servere.
set -eu

DEV=0
CHECK=0
for arg in "$@"; do
  case "$arg" in
    --dev|-Dev) DEV=1 ;;
    --check|-CheckOnly) CHECK=1 ;;
    *) echo "Argument necunoscut: $arg" >&2; exit 2 ;;
  esac
done

ROOT=$(cd "$(dirname "$0")/.." && pwd)
BACKEND="$ROOT/backend"
FRONTEND="$ROOT/Frontend"
API_PORT=8001
APP_PORT=5173

step() { printf '\n==> %s\n' "$1"; }
fail() { printf 'EROARE: %s\n' "$1" >&2; exit 1; }

port_busy() {
  if command -v lsof >/dev/null 2>&1; then
    lsof -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1
  else
    return 1
  fi
}

lan_ip() {
  ip=$(hostname -I 2>/dev/null | awk '{print $1}') || ip=""
  if [ -z "$ip" ] && command -v ipconfig >/dev/null 2>&1; then
    ip=$(ipconfig getifaddr en0 2>/dev/null || true)
  fi
  printf '%s' "$ip"
}

PIDS=""
cleanup() {
  for pid in $PIDS; do
    pkill -P "$pid" 2>/dev/null || true
    kill "$pid" 2>/dev/null || true
  done
  PIDS=""
}
trap cleanup EXIT INT TERM

# 1. Verificări de cerințe
step 'Verific Python 3.12+'
PY=""
if command -v python3 >/dev/null 2>&1; then PY=python3
elif command -v python >/dev/null 2>&1; then PY=python
else fail 'Nu găsesc python3 în PATH. Instalează Python 3.12+ și deschide un terminal nou.'
fi
"$PY" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 12) else 1)' \
  || fail "Este necesar Python 3.12+ ($("$PY" --version 2>&1)). Instalează o versiune nouă."
echo "$("$PY" --version): OK"

step 'Verific Node.js și npm'
command -v npm >/dev/null 2>&1 || fail 'Nu găsesc npm în PATH. Instalează Node.js LTS de la nodejs.org.'
command -v node >/dev/null 2>&1 || fail 'Nu găsesc node în PATH. Instalează Node.js LTS.'
echo "Node $(node -v), npm $(npm -v): OK"

step 'Verific porturile'
for port in "$API_PORT" "$APP_PORT"; do
  if port_busy "$port"; then
    if [ "$CHECK" -eq 1 ]; then
      echo "Atenție: portul $port e ocupat. La pornire trebuie eliberat."
    else
      fail "Portul $port e deja ocupat. Oprește aplicația care îl folosește și rulează din nou."
    fi
  else
    echo "Portul $port e liber: OK"
  fi
done

LAN=$(lan_ip)
show_urls() {
  host_=${LAN:-localhost}
  echo ''
  echo 'Adrese (deschide pe laptop sau pe telefon, aceeași rețea Wi-Fi):'
  if [ -z "$LAN" ]; then
    echo '  IP-ul din LAN nu a fost găsit. Verifică cu „ip addr” sau „ifconfig”.'
  else
    echo "  IP din LAN:            $LAN"
  fi
  echo "  Aplicație participant: http://$host_:$APP_PORT"
  echo "  Panou organizator:     http://$host_:$API_PORT/admin"
  echo "  Panou vechi (rezervă): http://$host_:$API_PORT/admin/legacy"
  echo "  Interfața de staff:    http://$host_:$API_PORT/staff"
  echo "  Documentație API:      http://$host_:$API_PORT/docs"
  echo ''
}

if [ "$CHECK" -eq 1 ]; then
  step 'Mod verificare: nu instalez, nu construiesc și nu pornesc nimic'
  show_urls
  exit 0
fi

# 2. Instalare și build
step 'Instalez dependențele backend (pip)'
"$PY" -m pip install -r "$BACKEND/requirements.txt" \
  || fail 'pip nu a putut instala dependențele. Dacă apare „externally-managed”, folosește un venv: python3 -m venv .venv && . .venv/bin/activate'

step 'Instalez dependențele aplicației (npm)'
if [ -d "$FRONTEND/node_modules" ]; then
  echo 'Frontend/node_modules există: sar peste instalare (șterge folderul ca să reinstalezi).'
else
  (cd "$FRONTEND" && npm install) || fail 'npm install a eșuat.'
fi

step 'Construiesc aplicația (ca /admin și /staff să fie servite de backend)'
(cd "$FRONTEND" && npm run build) || fail 'Build-ul a eșuat (vezi erorile de mai sus).'

# 3. Pornire
step "Pornesc backend-ul pe portul $API_PORT"
(cd "$BACKEND" && exec "$PY" -m uvicorn main:app --port "$API_PORT" --host 0.0.0.0) &
BACK_PID=$!
PIDS="$BACK_PID"

healthy=0
i=0
while [ "$i" -lt 30 ]; do
  if command -v curl >/dev/null 2>&1 && curl -fsS "http://127.0.0.1:$API_PORT/api/health" >/dev/null 2>&1; then
    healthy=1
    break
  fi
  if ! kill -0 "$BACK_PID" 2>/dev/null; then break; fi
  sleep 1
  i=$((i + 1))
done
[ "$healthy" -eq 1 ] || fail 'Backend-ul nu răspunde la /api/health (sau curl lipsește). Verifică mesajele de mai sus.'
echo 'Backend OK (/api/health răspunde).'

if [ "$DEV" -eq 1 ]; then
  step "Pornesc Vite în modul dezvoltare pe portul $APP_PORT"
  (cd "$FRONTEND" && exec npm run dev -- --host 0.0.0.0 --port "$APP_PORT" --strictPort) &
else
  step "Pornesc aplicația (build servit cu preview) pe portul $APP_PORT"
  (cd "$FRONTEND" && exec npm run preview -- --host 0.0.0.0 --port "$APP_PORT" --strictPort) &
fi
APP_PID=$!
PIDS="$BACK_PID $APP_PID"

show_urls
echo 'Pornit. Apasă Ctrl+C ca să oprești serverele.'

while kill -0 "$BACK_PID" 2>/dev/null && kill -0 "$APP_PID" 2>/dev/null; do
  sleep 2
done
echo 'Un server s-a oprit. Opresc restul.'
exit 1
