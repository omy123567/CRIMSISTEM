import 'dotenv/config';
import crypto from 'crypto';
import readline from 'readline';
import { initDatabase, saveDatabase } from '../server/dbManager';
import { hashPassword, sha256Hex, validatePasswordPolicy } from '../server/security';

function promptLine(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function promptSecret(question: string): Promise<string> {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
    return promptLine(question);
  }

  return new Promise((resolve, reject) => {
    process.stdout.write(question);
    const stdin = process.stdin;
    const wasRaw = Boolean((stdin as any).isRaw);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    let value = '';

    const cleanup = () => {
      stdin.removeListener('data', onData);
      try {
        stdin.setRawMode(wasRaw);
      } catch {
        // ignore
      }
      stdin.pause();
    };

    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          cleanup();
          process.stdout.write('\n');
          resolve(value.trim());
          return;
        }
        if (ch === '\u0003') {
          cleanup();
          process.stdout.write('\nOperación cancelada.\n');
          reject(new Error('CANCELLED'));
          return;
        }
        if (ch === '\u007f' || ch === '\b') {
          if (value.length > 0) {
            value = value.slice(0, -1);
            process.stdout.write('\b \b');
          }
          continue;
        }
        if (ch >= ' ') {
          value += ch;
          process.stdout.write('*');
        }
      }
    };

    stdin.on('data', onData);
  });
}

async function promptValidatedPassword(): Promise<string> {
  while (true) {
    const pass1 = await promptSecret(
      'Nueva contraseña (mín. 8 caracteres, mayúscula, minúscula y número): '
    );
    const policy = validatePasswordPolicy(pass1);
    if (!policy.valid) {
      console.error(`Error: ${policy.error}`);
      continue;
    }

    const pass2 = await promptSecret('Confirmar nueva contraseña: ');
    if (pass1 !== pass2) {
      console.error('Error: Las contraseñas no coinciden. Intente nuevamente.');
      continue;
    }
    return pass1;
  }
}

async function main() {
  console.log('==========================================================');
  console.log('  Sis.Pol. • Restablecimiento de Superusuario (Consola)   ');
  console.log('==========================================================');

  const db = initDatabase();
  const usuarios = Array.isArray(db.usuarios) ? db.usuarios : [];
  const superusuarios = usuarios.filter(
    (u: any) => u && String(u.rol || '').toLowerCase() === 'superusuario'
  );

  let targetUser: any | null = null;
  let isNew = false;

  if (superusuarios.length === 0) {
    console.log('No se encontraron cuentas con rol Superusuario en la base de datos.');
    const createAns = await promptLine('¿Desea crear una cuenta Superusuario ahora? (s/N): ');
    if (!/^s(i)?$/i.test(createAns)) {
      console.log('Operación cancelada sin cambios.');
      return;
    }

    let username = '';
    while (true) {
      username = (await promptLine('Nombre de usuario (ej. superadmin): ')).toLowerCase();
      if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
        console.error(
          'Usuario inválido: use entre 3 y 40 caracteres (letras, números, punto, guión o guión bajo).'
        );
        continue;
      }
      if (usuarios.some((u: any) => String(u.username || '').toLowerCase() === username)) {
        console.error(`Ya existe una cuenta con el usuario "${username}".`);
        continue;
      }
      break;
    }

    const emailInput = (
      await promptLine('Correo institucional (Enter para usar superadmin@sispol.local): ')
    ).toLowerCase();
    const nombreInput = await promptLine(
      'Apellido y Nombre (Enter para "Administrador Superior D.G.P.C."): '
    );

    const newPass = await promptValidatedPassword();
    const nowIso = new Date().toISOString();

    targetUser = {
      id: `usr-${Date.now()}`,
      apellidoYNombre: nombreInput || 'Administrador Superior D.G.P.C.',
      email: emailInput || 'superadmin@sispol.local',
      username,
      password: '',
      passwordHash: hashPassword(newPass),
      tokenVersion: 1,
      debeCambiarPassword: false,
      delegacionId: db.delegaciones?.[0]?.id || 'del-laguna-blanca',
      rol: 'superusuario',
      puedeVerOtrasDelegaciones: true,
      delegacionesPermitidas: (db.delegaciones || []).map((d: any) => d.id),
      modulosPermitidos: [
        'dashboard',
        'personal',
        'licencias',
        'grupos',
        'expedientes',
        'falta-oficio',
        'moviles',
        'recargos',
        'guardias',
        'inspecciones',
        'intervenciones',
        'causas-policiales',
        'accidentologia',
        'personas',
        'vehiculos',
        'forense',
        'licenciados',
        'informes-tecnicos',
        'numerario',
        'memos-notas',
        'inventario',
        'reparaciones-dependencia',
        'entregas-elementos',
        'novedades-delegaciones',
        'charlas-prevencion',
        'charlas-academia',
        'usuarios',
        'auditoria',
        'config',
      ],
      puedeCrear: true,
      puedeVer: true,
      puedeModificar: true,
      puedeEliminar: true,
      puedeExportarPdf: true,
      puedeExportarCsv: true,
      puedeModificarActuacionesCargadas: true,
      puedeAdministrarModulos: true,
      puedeResetearContadores: true,
      puedeRecargarOtrasDelegaciones: true,
      puedeGestionarUsuarios: true,
      puedeConfirmarFotografias: true,
      puedeEntregarElementos: true,
      esSoloLectura: false,
      puedeCambiarPasswordOtros: true,
      puedeGestionar2faOtros: true,
      activo: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    usuarios.push(targetUser);
    db.usuarios = usuarios;
    isNew = true;
  } else if (superusuarios.length === 1) {
    targetUser = superusuarios[0];
    console.log(
      `Superusuario encontrado: @${targetUser.username} (${targetUser.apellidoYNombre || 'Sin nombre'})`
    );
  } else {
    console.log('Cuentas Superusuario encontradas:');
    superusuarios.forEach((u: any, idx: number) => {
      console.log(
        `  ${idx + 1}. @${u.username} — ${u.apellidoYNombre || 'Sin nombre'} (${u.email || 'sin correo'})`
      );
    });
    const choice = await promptLine(`Seleccione el número de cuenta [1-${superusuarios.length}] (1): `);
    const idx = choice ? parseInt(choice, 10) - 1 : 0;
    if (!Number.isInteger(idx) || idx < 0 || idx >= superusuarios.length) {
      console.error('Selección inválida. Operación cancelada.');
      process.exitCode = 1;
      return;
    }
    targetUser = superusuarios[idx];
  }

  if (!isNew && targetUser) {
    const newPass = await promptValidatedPassword();
    targetUser.passwordHash = hashPassword(newPass);
    targetUser.password = '';
    delete targetUser.offlineVerifier;
    targetUser.tokenVersion = Number(targetUser.tokenVersion || 1) + 1;
    targetUser.debeCambiarPassword = false;
    targetUser.activo = true;
    targetUser.updatedAt = new Date().toISOString();

    if (targetUser.totpEnabled) {
      const reset2fa = await promptLine(
        'Esta cuenta tiene Google Authenticator (2FA) activo. ¿Desea desactivarlo también? (s/N): '
      );
      if (/^s(i)?$/i.test(reset2fa)) {
        targetUser.totpEnabled = false;
        delete targetUser.totpSecret;
        delete targetUser.totpPendingSecret;
        delete targetUser.totpBackupCodesHashes;
        targetUser.trustedDevices = [];
        console.log('Autenticación 2FA y dispositivos de confianza desvinculados para esta cuenta.');
      }
    }
  }

  if (!Array.isArray(db.auditoria)) {
    db.auditoria = [];
  }
  const fechaHora = new Date().toISOString();
  const ipOrigen = 'console-cli';
  const descripcion = isNew
    ? `Superusuario @${targetUser.username} creado por consola CLI del servidor.`
    : `Contraseña de Superusuario @${targetUser.username} restablecida por consola CLI del servidor.`;
  const modulo = 'Autenticación';
  const accion = isNew ? 'CREAR' : 'CAMBIO_PASSWORD';
  db.auditoria.unshift({
    id: `aud-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    fechaHora,
    usuarioId: targetUser.id,
    username: targetUser.username,
    apellidoYNombre: targetUser.apellidoYNombre || 'Superusuario',
    rol: targetUser.rol,
    delegacionId: targetUser.delegacionId || 'sistema',
    modulo,
    accion,
    descripcion,
    ipOrigen,
    integrityHash: sha256Hex(
      `${fechaHora}|${targetUser.id}|${modulo}|${accion}|${descripcion}|${ipOrigen}`
    ),
  });

  saveDatabase(db);

  console.log('');
  console.log(`Listo: credenciales actualizadas y base firmada para @${targetUser.username}.`);
  console.log('Sesiones previas revocadas.');
  console.log(
    'Importante: si el servidor (PM2 / Node) ya estaba ejecutándose, reinícielo ahora para recargar los cambios desde disco (ej.: pm2 restart sispol-server).'
  );
}

main().catch((err) => {
  if (err && err.message === 'CANCELLED') {
    process.exit(1);
  }
  console.error('Error ejecutando restablecimiento:', err?.message || err);
  process.exit(1);
});
