import { validateLeadPayload } from '../utils/validation.js';
import { ComposioIntegrationError } from '../services/composioSheets.js';

export function createRegistroHandler({ sheetsService, duplicateGuard }) {
  return async function handleRegistro(req, res, body) {
    const validation = validateLeadPayload(body);
    if (!validation.valid) {
      return res.json(400, {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Por favor revisa los campos resaltados antes de enviar.',
        errors: validation.errors,
      });
    }

    const leadData = validation.data;
    const dupCheck = duplicateGuard.check(leadData);

    if (dupCheck.status === 'in_flight') {
      return res.json(409, {
        ok: false,
        code: 'SUBMISSION_IN_PROGRESS',
        message: 'Tu registro ya se está procesando. Espera un momento por favor.',
      });
    }

    if (dupCheck.status === 'duplicate_key') {
      return res.json(200, {
        ok: true,
        duplicatePrevented: true,
        message: 'Tu inscripción ya fue registrada correctamente.',
        data: dupCheck.previous,
      });
    }

    if (dupCheck.status === 'duplicate_recent') {
      return res.json(409, {
        ok: false,
        code: 'DUPLICATE_RECENT_LEAD',
        message:
          'Ya recibimos una solicitud reciente con este WhatsApp y correo. Un asesor de ASYS Poly se comunicará contigo pronto o puedes escribirnos directo por WhatsApp.',
        data: dupCheck.previous,
      });
    }

    duplicateGuard.acquire(leadData);
    try {
      const saved = await sheetsService.appendLeadRow(leadData);
      duplicateGuard.markCompleted(leadData, saved);

      return res.json(201, {
        ok: true,
        duplicatePrevented: false,
        message:
          '¡Inscripción registrada con éxito! Un asesor del Politécnico ASYS Poly se pondrá en contacto contigo.',
        data: saved,
      });
    } catch (err) {
      if (err instanceof ComposioIntegrationError) {
        console.error('[registro] Composio error:', err.code, err.message);
        return res.json(err.statusCode, {
          ok: false,
          code: err.code,
          message:
            err.code === 'CONFIG_MISSING'
              ? 'El registro automático está pendiente de activación de la hoja de destino. Por favor conserva tus datos y contáctanos por WhatsApp para atención inmediata.'
              : 'No pudimos guardar tu registro en este momento por un problema temporal de conexión. Tus datos no se han perdido: intenta nuevamente o escríbenos por WhatsApp.',
        });
      }

      console.error('[registro] Unexpected error:', err);
      return res.json(500, {
        ok: false,
        code: 'INTERNAL_ERROR',
        message:
          'Ocurrió un error inesperado al procesar tu solicitud. Tus datos siguen en el formulario; por favor intenta de nuevo.',
      });
    } finally {
      duplicateGuard.release(leadData);
    }
  };
}
