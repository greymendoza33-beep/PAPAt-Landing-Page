import { getConfig } from '../../src/config/env.js';
import { validateLeadPayload } from '../../src/utils/validation.js';
import { DuplicateGuard } from '../../src/utils/dedupe.js';
import {
  createComposioSheetsService,
  ComposioIntegrationError,
} from '../../src/services/composioSheets.js';

const sharedDuplicateGuard = new DuplicateGuard();

function jsonResponse(status, body, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

export function createNetlifyRegistroHandler({
  config = getConfig(),
  sheetsService,
  duplicateGuard = sharedDuplicateGuard,
} = {}) {
  const service = sheetsService || createComposioSheetsService(config);

  return async function handleRegistro(req) {
    const corsHeaders = {};
    const origin = req.headers.get('origin');
    if (config.allowedOrigin && origin && origin === config.allowedOrigin) {
      corsHeaders['Access-Control-Allow-Origin'] = config.allowedOrigin;
      corsHeaders.Vary = 'Origin';
    }

    if (req.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          ...corsHeaders,
          'Access-Control-Allow-Methods': 'POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
        },
      });
    }

    if (req.method !== 'POST') {
      return jsonResponse(405, { ok: false, message: 'Método no permitido.' }, corsHeaders);
    }

    const contentType = (req.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('application/json')) {
      return jsonResponse(
        415,
        {
          ok: false,
          code: 'UNSUPPORTED_MEDIA_TYPE',
          message: 'El envío debe realizarse en formato application/json.',
        },
        corsHeaders
      );
    }

    let body;
    try {
      const rawText = await req.text();
      if (Buffer.byteLength(rawText, 'utf8') > 32 * 1024) {
        return jsonResponse(
          413,
          {
            ok: false,
            code: 'PAYLOAD_TOO_LARGE',
            message: 'La solicitud excede el tamaño permitido.',
          },
          corsHeaders
        );
      }
      body = rawText ? JSON.parse(rawText) : {};
    } catch {
      return jsonResponse(
        400,
        {
          ok: false,
          code: 'INVALID_JSON',
          message: 'El formato de los datos enviados no es válido.',
        },
        corsHeaders
      );
    }

    const validation = validateLeadPayload(body);
    if (!validation.valid) {
      return jsonResponse(
        400,
        {
          ok: false,
          code: 'VALIDATION_ERROR',
          message: 'Por favor revisa los campos resaltados antes de enviar.',
          errors: validation.errors,
        },
        corsHeaders
      );
    }

    const leadData = validation.data;
    const dupCheck = duplicateGuard.check(leadData);

    if (dupCheck.status === 'in_flight') {
      return jsonResponse(
        409,
        {
          ok: false,
          code: 'SUBMISSION_IN_PROGRESS',
          message: 'Tu registro ya se está procesando. Espera un momento por favor.',
        },
        corsHeaders
      );
    }

    if (dupCheck.status === 'duplicate_key') {
      return jsonResponse(
        200,
        {
          ok: true,
          duplicatePrevented: true,
          message: 'Tu inscripción ya fue registrada correctamente.',
          data: dupCheck.previous,
        },
        corsHeaders
      );
    }

    if (dupCheck.status === 'duplicate_recent') {
      return jsonResponse(
        409,
        {
          ok: false,
          code: 'DUPLICATE_RECENT_LEAD',
          message:
            'Ya recibimos una solicitud reciente con este WhatsApp y correo. Un asesor de ASYS Poly se comunicará contigo pronto o puedes escribirnos directo por WhatsApp.',
          data: dupCheck.previous,
        },
        corsHeaders
      );
    }

    duplicateGuard.acquire(leadData);
    try {
      const saved = await service.appendLeadRow(leadData);
      duplicateGuard.markCompleted(leadData, saved);

      return jsonResponse(
        201,
        {
          ok: true,
          duplicatePrevented: false,
          message:
            '¡Inscripción registrada con éxito! Un asesor del Politécnico ASYS Poly se pondrá en contacto contigo.',
          data: saved,
        },
        corsHeaders
      );
    } catch (err) {
      if (err instanceof ComposioIntegrationError) {
        console.error('[netlify:registro] Composio error:', err.code, err.message);
        return jsonResponse(
          err.statusCode,
          {
            ok: false,
            code: err.code,
            message:
              err.code === 'CONFIG_MISSING'
                ? 'El registro automático está pendiente de activación de la hoja de destino. Por favor conserva tus datos y contáctanos por WhatsApp para atención inmediata.'
                : 'No pudimos guardar tu registro en este momento por un problema temporal de conexión. Tus datos no se han perdido: intenta nuevamente o escríbenos por WhatsApp.',
          },
          corsHeaders
        );
      }

      console.error('[netlify:registro] Unexpected error:', err);
      return jsonResponse(
        500,
        {
          ok: false,
          code: 'INTERNAL_ERROR',
          message:
            'Ocurrió un error inesperado al procesar tu solicitud. Tus datos siguen en el formulario; por favor intenta de nuevo.',
        },
        corsHeaders
      );
    } finally {
      duplicateGuard.release(leadData);
    }
  };
}

export default async function handler(req) {
  return createNetlifyRegistroHandler()(req);
}
