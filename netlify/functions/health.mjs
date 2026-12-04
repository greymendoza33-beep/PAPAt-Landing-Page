import { getConfig } from '../../src/config/env.js';
import { createComposioSheetsService } from '../../src/services/composioSheets.js';

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function createNetlifyHealthHandler({ config = getConfig(), sheetsService } = {}) {
  const service = sheetsService || createComposioSheetsService(config);

  return async function handleHealth(req) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return jsonResponse(405, { ok: false, message: 'Método no permitido.' });
    }

    return jsonResponse(200, {
      ok: true,
      runtime: 'netlify-functions',
      service: 'papat-asys-poly-landing',
      readyForLiveWrites: service.isReady(),
      configured: {
        composioApiKey: Boolean(config.composioApiKey),
        connectedAccountId: config.composioConnectedAccountId || null,
        spreadsheetId: Boolean(config.spreadsheetId),
        sheetTabName: config.sheetTabName,
      },
    });
  };
}

export default async function handler(req) {
  return createNetlifyHealthHandler()(req);
}
