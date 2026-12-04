import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLocalEnv, getConfig } from '../src/config/env.js';
import { createComposioSheetsService } from '../src/services/composioSheets.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

loadLocalEnv(path.resolve(__dirname, '..', '.env'));
const config = getConfig();
const sheets = createComposioSheetsService(config);

async function run() {
  console.log('Verificando configuración Composio + Google Sheets...');
  console.log({
    hasApiKey: Boolean(config.composioApiKey),
    connectedAccountId: config.composioConnectedAccountId,
    hasSpreadsheetId: Boolean(config.spreadsheetId),
    sheetTabName: config.sheetTabName,
  });

  if (!sheets.isReady()) {
    console.error(
      'ERROR: Faltan COMPOSIO_API_KEY o GOOGLE_SPREADSHEET_ID en .env. Configúralos antes de ejecutar la prueba real.'
    );
    process.exit(1);
  }

  const testLead = {
    nombres: 'Prueba Técnica',
    apellidos: 'ASYS Poly',
    whatsapp: '+57 333 277 4949',
    email: 'pruebas.papat@asyspoly.edu.co',
    ciudad: 'Rionegro',
    departamento: 'Antioquia',
    institucion: 'Politécnico ASYS Poly',
    tipoFormacion: 'Bachiller con media técnica',
    especialidad: 'Desarrollo de Software e IA',
    practicaEmpresarial: 'No, aún no la he realizado',
    tipoSolicitante: 'Estudiante',
    modalidadInteres: 'Programa financiado (Cuota inicial $500.000 COP)',
    mensaje: 'Registro de verificación automática de integración Composio + Google Sheets',
    autorizacionDatos: true,
  };

  const result = await sheets.appendLeadRow(testLead);
  console.log('Escritura real completada en Google Sheets:', result);
}

run().catch((err) => {
  console.error('Falló la prueba real contra Google Sheets:', err);
  process.exit(1);
});
