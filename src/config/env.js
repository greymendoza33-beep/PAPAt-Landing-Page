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

export function getConfig() {
  return {
    port: Number.parseInt(process.env.PORT || '3000', 10),
    host: process.env.HOST || '0.0.0.0',
    nodeEnv: process.env.NODE_ENV || 'development',
    composioApiKey: (process.env.COMPOSIO_API_KEY || '').trim(),
    composioConnectedAccountId: (
      process.env.COMPOSIO_CONNECTED_ACCOUNT_ID || 'googlesheets_panner-missel'
    ).trim(),
    composioApiBaseUrl: (
      process.env.COMPOSIO_API_BASE_URL || 'https://backend.composio.dev/api/v3'
    )
      .trim()
      .replace(/\/+$/, ''),
    spreadsheetId: (process.env.GOOGLE_SPREADSHEET_ID || '').trim(),
    sheetTabName: (process.env.GOOGLE_SHEET_TAB_NAME || 'PAPAt_LEADS_2026').trim(),
    allowedOrigin: (process.env.ALLOWED_ORIGIN || '').trim(),
    timezone: (process.env.APP_TIMEZONE || 'America/Bogota').trim(),
  };
}
