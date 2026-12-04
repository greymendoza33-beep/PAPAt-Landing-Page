import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLocalEnv, getConfig } from './src/config/env.js';
import { createApp } from './src/app.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

loadLocalEnv(path.join(__dirname, '.env'));
const config = getConfig();

const server = createApp({
  config,
  publicDir: path.join(__dirname, 'public'),
});

server.listen(config.port, config.host, () => {
  console.log(
    `[PAPAt - ASYS Poly] Servidor iniciado en http://localhost:${config.port} (${config.nodeEnv})`
  );
  if (!config.composioApiKey || !config.spreadsheetId) {
    console.warn(
      '[PAPAt - ASYS Poly] Aviso: Configura COMPOSIO_API_KEY y GOOGLE_SPREADSHEET_ID en .env para habilitar el guardado en Google Sheets.'
    );
  }
});
