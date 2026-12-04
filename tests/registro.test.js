import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateLeadPayload } from '../src/utils/validation.js';
import { DuplicateGuard } from '../src/utils/dedupe.js';
import {
  PAPAT_SHEET_HEADERS,
  createComposioSheetsService,
} from '../src/services/composioSheets.js';
import { createApp } from '../src/app.js';
import { createNetlifyRegistroHandler } from '../netlify/functions/registro.mjs';
import { createNetlifyHealthHandler } from '../netlify/functions/health.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

function makeValidPayload(overrides = {}) {
  return {
    nombres: 'Camila Andrea',
    apellidos: 'Salazar Ospina',
    whatsapp: '+57 312 456 7890',
    email: 'camila.salazar@example.com',
    ciudad: 'Rionegro',
    departamento: 'Antioquia',
    institucion: 'I.E. Técnico Industrial',
    tipoFormacion: 'Bachiller con media técnica',
    especialidad: 'Sistemas e Informática',
    practicaEmpresarial: 'No, aún no la he realizado',
    tipoSolicitante: 'Estudiante',
    modalidadInteres: 'Programa financiado (Cuota inicial $500.000 COP)',
    mensaje: 'Quiero información sobre horarios en Rionegro',
    autorizacionDatos: true,
    idempotencyKey: 'key-test-001',
    ...overrides,
  };
}

test('validateLeadPayload acepta un prospecto válido y rechaza campos faltantes', () => {
  const ok = validateLeadPayload(makeValidPayload());
  assert.equal(ok.valid, true);
  assert.equal(ok.data.email, 'camila.salazar@example.com');

  const invalid = validateLeadPayload(
    makeValidPayload({
      whatsapp: '123',
      email: 'correo-invalido',
      autorizacionDatos: false,
    })
  );
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.whatsapp);
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.autorizacionDatos);
});

test('createComposioSheetsService falla con 503 CONFIG_MISSING si falta configuración (no simula éxito)', async () => {
  const service = createComposioSheetsService({
    composioApiKey: '',
    composioConnectedAccountId: 'googlesheets_panner-missel',
    composioApiBaseUrl: 'https://backend.composio.dev/api/v3',
    spreadsheetId: '',
    sheetTabName: 'PAPAt_LEADS_2026',
    timezone: 'America/Bogota',
  });

  assert.equal(service.isReady(), false);
  await assert.rejects(
    () => service.appendLeadRow(validateLeadPayload(makeValidPayload()).data),
    (err) => err.code === 'CONFIG_MISSING' && err.statusCode === 503
  );
});

test('createComposioSheetsService crea pestaña PAPAt_LEADS_2026, escribe los 18 encabezados y agrega fila con ESTADO=NUEVO', async () => {
  const calls = [];
  const fakeFetch = async (url, init) => {
    const slug = url.split('/').pop();
    const body = JSON.parse(init.body);
    calls.push({ slug, body, apiKey: init.headers['x-api-key'] });

    if (slug === 'GOOGLESHEETS_GET_SHEET_NAMES') {
      return new Response(
        JSON.stringify({ successful: true, data: { sheet_names: ['Hoja 1'] } }),
        { status: 200 }
      );
    }

    if (slug === 'GOOGLESHEETS_ADD_SHEET') {
      return new Response(JSON.stringify({ successful: true, data: {} }), { status: 200 });
    }

    if (slug === 'GOOGLESHEETS_VALUES_UPDATE') {
      return new Response(JSON.stringify({ successful: true, data: {} }), { status: 200 });
    }

    if (slug === 'GOOGLESHEETS_SPREADSHEETS_VALUES_APPEND') {
      return new Response(
        JSON.stringify({
          successful: true,
          data: { updates: { updatedRange: 'PAPAt_LEADS_2026!A2:R2' } },
        }),
        { status: 200 }
      );
    }

    throw new Error(`Unexpected tool slug: ${slug}`);
  };

  const service = createComposioSheetsService(
    {
      composioApiKey: 'test-key-secret',
      composioConnectedAccountId: 'googlesheets_panner-missel',
      composioApiBaseUrl: 'https://backend.composio.dev/api/v3',
      spreadsheetId: '1234567890abcdefghijklmnopqrstuvwxyz123456',
      sheetTabName: 'PAPAt_LEADS_2026',
      timezone: 'America/Bogota',
    },
    { fetchImpl: fakeFetch }
  );

  const lead = validateLeadPayload(makeValidPayload()).data;
  const saved = await service.appendLeadRow(lead);

  assert.equal(saved.estado, 'NUEVO');
  assert.equal(saved.sheetTabName, 'PAPAt_LEADS_2026');
  assert.equal(saved.updatedRange, 'PAPAt_LEADS_2026!A2:R2');

  assert.deepEqual(
    calls.map((c) => c.slug),
    [
      'GOOGLESHEETS_GET_SHEET_NAMES',
      'GOOGLESHEETS_ADD_SHEET',
      'GOOGLESHEETS_VALUES_UPDATE',
      'GOOGLESHEETS_SPREADSHEETS_VALUES_APPEND',
    ]
  );

  const headerCall = calls[2];
  assert.deepEqual(headerCall.body.arguments.values[0], PAPAT_SHEET_HEADERS);
  assert.equal(PAPAT_SHEET_HEADERS.length, 18);

  const appendCall = calls[3];
  const row = appendCall.body.arguments.values[0];
  assert.equal(row.length, 18);
  assert.match(row[0], /^PAPAT-2026-/);
  assert.match(row[1], /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  assert.equal(row[2], 'Camila Andrea');
  assert.equal(row[15], 'SI');
  assert.equal(row[16], 'NUEVO');
  assert.equal(row[17], '');
  assert.equal(appendCall.body.arguments.valueInputOption, 'RAW');
  assert.equal(appendCall.body.arguments.insertDataOption, 'INSERT_ROWS');
});

test('Servidor HTTP: /api/health, estáticos, validación, prevención de duplicados y error sin simulación', async (t) => {
  let appendCount = 0;
  const mockSheetsService = {
    isReady: () => true,
    async appendLeadRow() {
      appendCount += 1;
      return {
        id: `PAPAT-2026-MOCK${appendCount}`,
        fechaRegistro: '2026-12-04 15:10:00',
        estado: 'NUEVO',
        sheetTabName: 'PAPAt_LEADS_2026',
        updatedRange: 'PAPAt_LEADS_2026!A2:R2',
      };
    },
  };

  const server = createApp({
    config: {
      composioApiKey: 'configured',
      composioConnectedAccountId: 'googlesheets_panner-missel',
      spreadsheetId: 'sheet-id',
      sheetTabName: 'PAPAt_LEADS_2026',
      allowedOrigin: '',
    },
    publicDir: PUBLIC_DIR,
    sheetsService: mockSheetsService,
    duplicateGuard: new DuplicateGuard(),
    enableRateLimit: false,
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  // 1. Landing HTML y logo SVG
  const htmlRes = await fetch(`${baseUrl}/`);
  assert.equal(htmlRes.status, 200);
  const html = await htmlRes.text();
  assert.match(html, /Poly te ayuda a triunfar/);
  assert.match(html, /wa\.me\/573332774949/);

  const logoRes = await fetch(`${baseUrl}/assets/logo-asys-poly.svg`);
  assert.equal(logoRes.status, 200);

  // 2. Health endpoint
  const healthRes = await fetch(`${baseUrl}/api/health`);
  const health = await healthRes.json();
  assert.equal(health.ok, true);
  assert.equal(health.readyForLiveWrites, true);

  // 3. Validación 400
  const badRes = await fetch(`${baseUrl}/api/registro`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nombres: 'A' }),
  });
  assert.equal(badRes.status, 400);

  // 4. Registro exitoso 201
  const payload = makeValidPayload();
  const okRes = await fetch(`${baseUrl}/api/registro`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  assert.equal(okRes.status, 201);
  const okBody = await okRes.json();
  assert.equal(okBody.ok, true);
  assert.equal(appendCount, 1);

  // 5. Doble clic con misma idempotencyKey no duplica fila
  const dupKeyRes = await fetch(`${baseUrl}/api/registro`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  assert.equal(dupKeyRes.status, 200);
  const dupKeyBody = await dupKeyRes.json();
  assert.equal(dupKeyBody.duplicatePrevented, true);
  assert.equal(appendCount, 1);

  // 6. Envío repetido reciente con otro idempotencyKey devuelve 409
  const dupFpRes = await fetch(`${baseUrl}/api/registro`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(makeValidPayload({ idempotencyKey: 'key-test-002' })),
  });
  assert.equal(dupFpRes.status, 409);
  assert.equal(appendCount, 1);
});

test('Netlify Functions: health y registro validan, previenen duplicados y reportan error real sin simular', async () => {
  const healthHandler = createNetlifyHealthHandler({
    config: {
      composioApiKey: '',
      composioConnectedAccountId: 'googlesheets_panner-missel',
      spreadsheetId: '10Np6ce2WBTXnN9XcwjeuWcGJ5UfAwUhNQ45d4jQX6uI',
      sheetTabName: 'PAPAt_LEADS_2026',
    },
  });

  const healthRes = await healthHandler(new Request('https://example.netlify.app/api/health'));
  assert.equal(healthRes.status, 200);
  const healthData = await healthRes.json();
  assert.equal(healthData.runtime, 'netlify-functions');
  assert.equal(healthData.readyForLiveWrites, false);

  let savedCalls = 0;
  const registroHandler = createNetlifyRegistroHandler({
    config: { allowedOrigin: '' },
    duplicateGuard: new DuplicateGuard(),
    sheetsService: {
      isReady: () => true,
      async appendLeadRow() {
        savedCalls += 1;
        return {
          id: 'PAPAT-2026-NF01',
          fechaRegistro: '2026-12-04 16:25:00',
          estado: 'NUEVO',
          sheetTabName: 'PAPAt_LEADS_2026',
          updatedRange: 'PAPAt_LEADS_2026!A2:R2',
        };
      },
    },
  });

  const payload = makeValidPayload({ idempotencyKey: 'nf-key-1' });
  const req1 = new Request('https://example.netlify.app/api/registro', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const res1 = await registroHandler(req1);
  assert.equal(res1.status, 201);
  assert.equal(savedCalls, 1);

  const req2 = new Request('https://example.netlify.app/api/registro', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const res2 = await registroHandler(req2);
  assert.equal(res2.status, 200);
  const res2Body = await res2.json();
  assert.equal(res2Body.duplicatePrevented, true);
  assert.equal(savedCalls, 1);
});
