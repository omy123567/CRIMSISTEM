# Guía Completa de Despliegue Endurecido en Ubuntu Server
## Sistema de Gestión Policial y Pericial (Sis.Pol. • Crimini-Sistem)

Esta guía detalla los pasos para instalar, endurecer y publicar la plataforma en un servidor con **Ubuntu Server** (versiones 20.04, 22.04 o 24.04 LTS).

---

### 1. Requisitos del Servidor y Puertos de Red
- **Sistema Operativo:** Ubuntu Server 20.04 LTS / 22.04 LTS / 24.04 LTS.
- **Hardware Mínimo Recomendado:** 2 vCPU / 2-4 GB RAM / 20 GB SSD.
- **Puertos de Red Externos:**
  - `80` (HTTP - solo redirección a HTTPS) y `443` (HTTPS TLS 1.2/1.3).
  - `22` (SSH con llave pública únicamente).
  - `3000`: **Cerrado al exterior** (`127.0.0.1:3000`, accesible solo localmente vía Nginx).

---

### 2. Opción A: Despliegue Automatizado Endurecido (Recomendado)
```bash
cd /ruta/donde/subiste/el/proyecto
chmod +x deploy-ubuntu.sh
sudo ./deploy-ubuntu.sh
```
El script crea el usuario de servicio sin privilegios `sispol`, protege `.env` (`chmod 600`) y `data/` (`chmod 700`), genera secretos locales aleatorios sin mostrarlos por consola, mantiene cerrado el puerto `3000` en UFW y configura PM2 bajo el usuario `sispol`.

---

### 3. Opción B: Despliegue Manual Paso a Paso

#### Paso 1: Actualizar el Sistema y Crear Usuario Sin Privilegios
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git ufw nginx build-essential openssl fail2ban
sudo useradd --system --shell /usr/sbin/nologin --home-dir /var/www/sispol sispol || true
```

#### Paso 2: Instalar Node.js 22 LTS y PM2
```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
```

#### Paso 3: Ubicar la Aplicación en `/var/www/sispol`
```bash
sudo mkdir -p /var/www/sispol/data /var/www/sispol/logs
sudo rsync -av --exclude 'node_modules' --exclude 'dist' --exclude 'data' --exclude '.env' ./ /var/www/sispol/
cd /var/www/sispol
```

#### Paso 4: Configurar Variables de Entorno (`.env`) y Permisos
```bash
sudo cp .env.example .env
sudo nano .env
```
Variables obligatorias en producción:
```env
PORT="3000"
HOST="127.0.0.1"
NODE_ENV="production"
TRUST_PROXY="true"
APP_URL="https://sispol.policiaformosa.gob.ar"
SESSION_SECRET="GENERAR_CON_openssl_rand_-hex_32"
INITIAL_ADMIN_USER="superadmin"
INITIAL_ADMIN_PASSWORD="CLAVE_TEMPORAL_SEGURA_SOLO_PRIMER_ARRANQUE"
GEMINI_API_KEY="TU_CLAVE_DE_GEMINI_API"
```
Protege los archivos sensibles y asigna propiedad al usuario `sispol`:
```bash
sudo chmod 600 /var/www/sispol/.env
sudo chmod 700 /var/www/sispol/data
sudo chmod 600 /var/www/sispol/data/* 2>/dev/null || true
```

#### Paso 5: Compilar e Iniciar con PM2 bajo `sispol`
```bash
sudo npm ci
sudo npm run build
sudo chown -R sispol:sispol /var/www/sispol

sudo -u sispol bash -c "cd /var/www/sispol && pm2 start ecosystem.config.cjs --env production"
sudo -u sispol pm2 save
sudo pm2 startup systemd -u sispol --hp /var/www/sispol
```
*(Una vez que el superusuario inicial inicie sesión y cambie su contraseña, elimina `INITIAL_ADMIN_PASSWORD` de `.env`.)*

---

### 4. Configurar Nginx con HTTPS (TLS 1.2/1.3)
```bash
sudo cp nginx.conf.example /etc/nginx/sites-available/sispol
sudo nano /etc/nginx/sites-available/sispol # Ajustar server_name
sudo ln -s /etc/nginx/sites-available/sispol /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d sispol.policiaformosa.gob.ar
sudo nginx -t && sudo systemctl reload nginx
```

---

### 5. Hardening del Servidor (UFW, SSH, Fail2Ban y VPN)
1. **Firewall UFW (sin exponer puerto 3000):**
   ```bash
   sudo ufw allow 22/tcp
   sudo ufw allow 80/tcp
   sudo ufw allow 443/tcp
   sudo ufw delete allow 3000/tcp 2>/dev/null || true
   sudo ufw enable
   ```
2. **SSH (`/etc/ssh/sshd_config`):** deshabilitar `PermitRootLogin no` y `PasswordAuthentication no` (usar exclusivamente llaves SSH).
3. **Fail2Ban:** habilitar `sudo systemctl enable --now fail2ban` para proteger SSH y Nginx frente a escaneos/fuerza bruta.
4. **Acceso por VPN / Lista Blanca:** si el uso es exclusivamente institucional, restringir los puertos `443` y `22` en UFW a los rangos de la VPN policial (WireGuard/OpenVPN).

---

### 6. Copias de Seguridad Cifradas Fuera del Servidor
Programar respaldo diario cifrado de `/var/www/sispol/data/sispol_database.json` y `/var/www/sispol/data/.session_secret` hacia almacenamiento externo/off-site y probar restauraciones periódicamente.

---

### 7. Mantenimiento Frecuente
- `sudo -u sispol pm2 status`
- `sudo -u sispol pm2 logs sispol-server`
- `cd /var/www/sispol && sudo -u sispol npm ci && sudo -u sispol npm run build && sudo -u sispol pm2 reload sispol-server`
