import crypto from 'node:crypto';

export const PAPAT_SHEET_HEADERS = [
  'ID',
  'FECHA_REGISTRO',
  'NOMBRES',
  'APELLIDOS',
  'WHATSAPP',
  'EMAIL',
  'CIUDAD',
  'DEPARTAMENTO',
  'INSTITUCION',
  'TIPO_FORMACION',
  'ESPECIALIDAD',
  'PRACTICA_EMPRESARIAL',
  'TIPO_SOLICITANTE',
  'MODALIDAD_INTERES',
  'MENSAJE',
  'AUTORIZACION_DATOS',
  'ESTADO',
  'ASESOR',
];

export class ComposioIntegrationError extends Error {
  constructor(message, { code = 'COMPOSIO_ERROR', statusCode = 502, details = null } = {}) {
    super(message);
    this.name = 'ComposioIntegrationError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function formatSheetTabRange(tabName, cellRange) {
  const escaped = tabName.replace(/'/g, "''");
  const quoted = /^[A-Za-z0-9_]+$/.test(tabName) ? tabName : `'${escaped}'`;
  return cellRange ? `${quoted}!${cellRange}` : quoted;
}

export function formatColombiaTimestamp(date = new Date(), timeZone = 'America/Bogota') {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const byType = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = byType.hour === '24' ? '00' : byType.hour;
  return `${byType.year}-${byType.month}-${byType.day} ${hour}:${byType.minute}:${byType.second}`;
}

export function generateLeadId() {
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  const timePart = Date.now().toString(36).slice(-4).toUpperCase();
  return `PAPAT-2026-${timePart}${randomPart}`;
}

export function createComposioSheetsService(config, { fetchImpl = fetch } = {}) {
  let verifiedSheetKey = null;
  let resolvedUserId = config.composioUserId || null;

  function assertConfigured() {
    const missing = [];
    if (!config.composioApiKey) missing.push('COMPOSIO_API_KEY');
    if (!config.composioConnectedAccountId) missing.push('COMPOSIO_CONNECTED_ACCOUNT_ID');
    if (!config.spreadsheetId) missing.push('GOOGLE_SPREADSHEET_ID');

    if (missing.length > 0) {
      throw new ComposioIntegrationError(
        `Falta configurar la integración con Google Sheets (${missing.join(', ')}).`,
        {
          code: 'CONFIG_MISSING',
          statusCode: 503,
          details: { missing },
        }
      );
    }
  }

  async function resolveUserId() {
    if (resolvedUserId) return resolvedUserId;

    const singleUrl = `${config.composioApiBaseUrl}/connected_accounts/${encodeURIComponent(config.composioConnectedAccountId)}`;
    try {
      const res = await fetchImpl(singleUrl, {
        method: 'GET',
        headers: { 'x-api-key': config.composioApiKey },
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        const uid = data?.user_id || data?.entity_id || null;
        if (uid) {
          resolvedUserId = uid;
          return resolvedUserId;
        }
      }
    } catch {
      // Fallback to listing connected accounts below
    }

    const listUrl = `${config.composioApiBaseUrl}/connected_accounts`;
    const listRes = await fetchImpl(listUrl, {
      method: 'GET',
      headers: { 'x-api-key': config.composioApiKey },
      signal: AbortSignal.timeout(10000),
    });
    if (listRes.ok) {
      const listData = await listRes.json().catch(() => null);
      const items = Array.isArray(listData?.items)
        ? listData.items
        : Array.isArray(listData)
          ? listData
          : [];
      const match = items.find((item) => item?.id === config.composioConnectedAccountId);
      const uid = match?.user_id || match?.entity_id || null;
      if (uid) {
        resolvedUserId = uid;
        return resolvedUserId;
      }
    }

    return null;
  }

  async function executeTool(toolSlug, args, { allowUserIdRetry = true } = {}) {
    assertConfigured();

    const url = `${config.composioApiBaseUrl}/tools/execute/${encodeURIComponent(toolSlug)}`;
    const bodyObj = {
      connected_account_id: config.composioConnectedAccountId,
      arguments: args,
    };
    if (resolvedUserId) {
      bodyObj.user_id = resolvedUserId;
    }

    let response;
    try {
      response = await fetchImpl(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': config.composioApiKey,
        },
        body: JSON.stringify(bodyObj),
        signal: AbortSignal.timeout(15000),
      });
    } catch (err) {
      throw new ComposioIntegrationError(
        'No fue posible comunicarse con el servicio de Composio.',
        {
          code: 'COMPOSIO_NETWORK_ERROR',
          statusCode: 502,
          details: err instanceof Error ? err.message : String(err),
        }
      );
    }

    let payload;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (
      !response.ok &&
      allowUserIdRetry &&
      !resolvedUserId &&
      response.status === 400 &&
      (payload?.error?.code === 1811 ||
        payload?.error?.slug === 'ActionExecute_ConnectedAccountEntityIdRequired')
    ) {
      const uid = await resolveUserId();
      if (uid) {
        return executeTool(toolSlug, args, { allowUserIdRetry: false });
      }
    }

    if (!response.ok) {
      const authFailure = response.status === 401 || response.status === 403;
      throw new ComposioIntegrationError(
        authFailure
          ? 'La credencial o conexión de Composio no está autorizada.'
          : `Error de Composio al ejecutar ${toolSlug} (HTTP ${response.status}).`,
        {
          code: authFailure ? 'COMPOSIO_AUTH_ERROR' : 'COMPOSIO_HTTP_ERROR',
          statusCode: 502,
          details: payload,
        }
      );
    }

    if (payload && payload.successful === false) {
      throw new ComposioIntegrationError(
        payload.error || `Composio reportó un fallo al ejecutar ${toolSlug}.`,
        {
          code: 'COMPOSIO_TOOL_FAILED',
          statusCode: 502,
          details: payload,
        }
      );
    }

    return payload?.data ?? payload ?? {};
  }

  async function ensureTargetTabAndHeaders() {
    const cacheKey = `${config.spreadsheetId}:${config.sheetTabName}`;
    if (verifiedSheetKey === cacheKey) {
      return;
    }

    const sheetInfo = await executeTool('GOOGLESHEETS_GET_SHEET_NAMES', {
      spreadsheet_id: config.spreadsheetId,
    });

    const sheetNames = Array.isArray(sheetInfo?.sheet_names)
      ? sheetInfo.sheet_names
      : Array.isArray(sheetInfo?.sheets)
        ? sheetInfo.sheets
        : [];

    const exists = sheetNames.includes(config.sheetTabName);
    if (!exists) {
      await executeTool('GOOGLESHEETS_ADD_SHEET', {
        spreadsheet_id: config.spreadsheetId,
        title: config.sheetTabName,
        force_unique: false,
      });

      await executeTool('GOOGLESHEETS_VALUES_UPDATE', {
        spreadsheet_id: config.spreadsheetId,
        range: formatSheetTabRange(config.sheetTabName, 'A1:R1'),
        value_input_option: 'RAW',
        values: [PAPAT_SHEET_HEADERS],
      });

      verifiedSheetKey = cacheKey;
      return;
    }

    const headerRead = await executeTool('GOOGLESHEETS_VALUES_GET', {
      spreadsheet_id: config.spreadsheetId,
      range: formatSheetTabRange(config.sheetTabName, 'A1:R1'),
    });

    const existingRow = Array.isArray(headerRead?.values?.[0]) ? headerRead.values[0] : [];
    const hasHeaders = existingRow.some((cell) => String(cell || '').trim().length > 0);

    if (!hasHeaders) {
      await executeTool('GOOGLESHEETS_VALUES_UPDATE', {
        spreadsheet_id: config.spreadsheetId,
        range: formatSheetTabRange(config.sheetTabName, 'A1:R1'),
        value_input_option: 'RAW',
        values: [PAPAT_SHEET_HEADERS],
      });
    }

    verifiedSheetKey = cacheKey;
  }

  async function appendLeadRow(leadData) {
    await ensureTargetTabAndHeaders();

    const id = generateLeadId();
    const fechaRegistro = formatColombiaTimestamp(new Date(), config.timezone);

    const row = [
      id,
      fechaRegistro,
      leadData.nombres,
      leadData.apellidos,
      leadData.whatsapp,
      leadData.email,
      leadData.ciudad,
      leadData.departamento,
      leadData.institucion,
      leadData.tipoFormacion,
      leadData.especialidad,
      leadData.practicaEmpresarial,
      leadData.tipoSolicitante,
      leadData.modalidadInteres,
      leadData.mensaje || '',
      leadData.autorizacionDatos ? 'SI' : 'NO',
      'NUEVO',
      '',
    ];

    const appendResult = await executeTool('GOOGLESHEETS_SPREADSHEETS_VALUES_APPEND', {
      spreadsheetId: config.spreadsheetId,
      range: formatSheetTabRange(config.sheetTabName, 'A:R'),
      valueInputOption: 'RAW',
      insertDataOption: 'INSERT_ROWS',
      majorDimension: 'ROWS',
      includeValuesInResponse: false,
      values: [row],
    });

    return {
      id,
      fechaRegistro,
      estado: 'NUEVO',
      sheetTabName: config.sheetTabName,
      updatedRange:
        appendResult?.updates?.updatedRange ||
        appendResult?.tableRange ||
        `${config.sheetTabName}!A:R`,
    };
  }

  return {
    isReady() {
      return Boolean(
        config.composioApiKey && config.composioConnectedAccountId && config.spreadsheetId
      );
    },
    ensureTargetTabAndHeaders,
    appendLeadRow,
  };
}
