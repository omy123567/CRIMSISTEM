#!/usr/bin/env bash
# ==============================================================================
# Script de Despliegue Automatizado para Ubuntu Server
# Sistema de Gestión Policial y Pericial (Sis.Pol.)
# ==============================================================================

set -e

echo "=========================================================="
echo "    Iniciando Despliegue de Sis.Pol. en Ubuntu Server     "
echo "=========================================================="

# 1. Verificar permisos de root o sudo
if [ "$EUID" -ne 0 ]; then
  echo "Por favor ejecute este script con sudo: sudo bash deploy-ubuntu.sh"
  exit 1
fi

APP_DIR="/var/www/sispol"
CURRENT_DIR=$(pwd)

# 2. Actualizar repositorios e instalar paquetes base
echo "--> [1/7] Actualizando paquetes del sistema..."
apt-get update -y
apt-get install -y curl git ufw nginx rsync openssl

# 3. Crear usuario de servicio sin privilegios
if ! id -u sispol >/dev/null 2>&1; then
  echo "--> [2/7] Creando usuario de servicio 'sispol'..."
  useradd --system --shell /usr/sbin/nologin --home-dir "$APP_DIR" sispol
fi

# 4. Instalar Node.js 22 LTS si no está disponible
if ! command -v node &> /dev/null || [ "$(node -v | cut -d'.' -f1 | tr -d 'v')" -lt 20 ]; then
  echo "--> [3/7] Instalando Node.js 22 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
else
  echo "--> Node.js ya está instalado: $(node -v)"
fi

# Instalar PM2 globalmente para administración de procesos
if ! command -v pm2 &> /dev/null; then
  echo "--> Instalando PM2..."
  npm install -g pm2
fi

# 5. Copiar o preparar directorio en /var/www/sispol
if [ "$CURRENT_DIR" != "$APP_DIR" ]; then
  echo "--> [4/7] Sincronizando archivos a $APP_DIR..."
  mkdir -p "$APP_DIR"
  rsync -av --exclude 'node_modules' --exclude 'dist' --exclude '.git' --exclude 'data' --exclude '.env' --exclude 'logs' "$CURRENT_DIR/" "$APP_DIR/"
  cd "$APP_DIR"
fi

# 6. Configurar archivo .env seguro (permisos 600)
if [ ! -f .env ]; then
  echo "--> [5/7] Creando archivo .env seguro desde .env.example..."
  cp .env.example .env
  GEN_SECRET=$(openssl rand -hex 32)
  sed -i "s|^SESSION_SECRET=.*|SESSION_SECRET=\"${GEN_SECRET}\"|" .env
  USER_COUNT=0
  if [ -s data/sispol_database.json ]; then
    USER_COUNT=$(node -e "try{const d=JSON.parse(require('fs').readFileSync('data/sispol_database.json','utf8'));console.log(Array.isArray(d.usuarios)?d.usuarios.length:0)}catch{console.log(0)}" 2>/dev/null || echo 0)
  fi
  if [ "$USER_COUNT" -eq 0 ]; then
    GEN_ADMIN_PASS="Sp$(openssl rand -base64 12 | tr -dc 'A-Za-z0-9' | head -c 12)9a"
    sed -i "s|^INITIAL_ADMIN_PASSWORD=.*|INITIAL_ADMIN_PASSWORD=\"${GEN_ADMIN_PASS}\"|" .env
    echo "Credencial inicial del Superusuario generada de forma segura dentro de $APP_DIR/.env (no se imprime en consola)."
  fi
  echo "Recuerde configurar APP_URL y GEMINI_API_KEY en $APP_DIR/.env."
fi
chmod 600 .env

# 7. Instalar dependencias del proyecto, compilar y proteger almacenamiento
echo "--> [6/7] Instalando dependencias de Node.js y compilando producción..."
npm ci || npm install
npm run build

mkdir -p "$APP_DIR/data" "$APP_DIR/logs"
chmod 700 "$APP_DIR/data"
chmod 600 "$APP_DIR/data"/* 2>/dev/null || true
chown -R sispol:sispol "$APP_DIR"

# 8. Configurar servicio PM2 bajo usuario sin privilegios 'sispol'
echo "--> [7/7] Iniciando la aplicación con PM2 como usuario 'sispol'..."
su -s /bin/bash sispol -c "cd '$APP_DIR' && (pm2 reload ecosystem.config.cjs --env production || pm2 start ecosystem.config.cjs --env production)"
su -s /bin/bash sispol -c "pm2 save"
pm2 startup systemd -u sispol --hp "$APP_DIR" || true

# Configurar Firewall UFW (Solo SSH, HTTP y HTTPS; puerto 3000 queda cerrado al exterior)
echo "--> Ajustando reglas de Firewall (UFW)..."
ufw allow 22/tcp || true
ufw allow 80/tcp || true
ufw allow 443/tcp || true
ufw delete allow 3000/tcp || true

echo "=========================================================="
echo "    ¡Despliegue completado con éxito!                     "
echo "=========================================================="
echo "Backend escuchando exclusivamente en loopback: http://127.0.0.1:3000"
echo "Configure Nginx con HTTPS (nginx.conf.example + certbot) para publicar el acceso."
echo ""
echo "Ver logs de la aplicación:"
echo "sudo -u sispol pm2 logs sispol-server"
echo "=========================================================="
