import fs from 'node:fs';
import path from 'node:path';

/**
 * Parses a local .env file without external dependencies.
 * Existing process.env values always take precedence over .env entries.
 */
export function loadLocalEnv(envPath = path.resolve(process.cwd(), '.env')) {
  if (!fs.existsSync(envPath)) {
    return;
  }

  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }

    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }

    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function readEnv(key, fallback = '') {
  const netlifyVal =
    typeof globalThis !== 'undefined' && globalThis.Netlify?.env?.get
      ? globalThis.Netlify.env.get(key)
      : undefined;
  const val = netlifyVal !== undefined ? netlifyVal : process.env[key];
  return (val !== undefined ? String(val) : fallback).trim();
}

export function getConfig() {
  return {
    port: Number.parseInt(readEnv('PORT', '3000'), 10),
    host: readEnv('HOST', '0.0.0.0'),
    nodeEnv: readEnv('NODE_ENV', 'development'),
    composioApiKey: readEnv('COMPOSIO_API_KEY'),
    composioConnectedAccountId: readEnv(
      'COMPOSIO_CONNECTED_ACCOUNT_ID',
      'googlesheets_panner-missel'
    ),
    composioApiBaseUrl: readEnv(
      'COMPOSIO_API_BASE_URL',
      'https://backend.composio.dev/api/v3'
    ).replace(/\/+$/, ''),
    spreadsheetId: readEnv('GOOGLE_SPREADSHEET_ID'),
    sheetTabName: readEnv('GOOGLE_SHEET_TAB_NAME', 'PAPAt_LEADS_2026'),
    allowedOrigin: readEnv('ALLOWED_ORIGIN'),
    timezone: readEnv('APP_TIMEZONE', 'America/Bogota'),
  };
}
