export const ALLOWED_FORMACION = [
  'Bachiller con media técnica',
  'Egresado técnico del SENA',
  'Estudiante o egresado de otra institución técnica',
  'Participante de cursos de ASYS Poly',
];

export const ALLOWED_PRACTICA = [
  'Sí, ya la realicé',
  'No, aún no la he realizado',
  'Actualmente en curso / buscando empresa',
];

export const ALLOWED_SOLICITANTE = [
  'Estudiante',
  'Padre',
  'Madre',
  'Acudiente',
];

export const ALLOWED_MODALIDAD = [
  'Pago de contado ($3.500.000 COP)',
  'Programa financiado (Cuota inicial $500.000 COP)',
  'Asesoramiento personalizado',
];

function cleanText(value, maxLen = 200) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function normalizeWhatsapp(raw) {
  const cleaned = cleanText(raw, 30);
  const digits = cleaned.replace(/\D/g, '');
  return { formatted: cleaned, digits };
}

export function validateLeadPayload(payload) {
  const errors = {};

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      valid: false,
      errors: { form: 'El cuerpo de la solicitud es inválido.' },
      data: null,
    };
  }

  const nombres = cleanText(payload.nombres, 100);
  const apellidos = cleanText(payload.apellidos, 100);
  const whatsappInfo = normalizeWhatsapp(payload.whatsapp);
  const email = cleanText(payload.email, 140).toLowerCase();
  const ciudad = cleanText(payload.ciudad, 100);
  const departamento = cleanText(payload.departamento, 100);
  const institucion = cleanText(payload.institucion, 160);
  const tipoFormacion = cleanText(payload.tipoFormacion, 100);
  const especialidad = cleanText(payload.especialidad, 140);
  const practicaEmpresarial = cleanText(payload.practicaEmpresarial, 80);
  const tipoSolicitante = cleanText(payload.tipoSolicitante, 50);
  const modalidadInteres = cleanText(payload.modalidadInteres, 100);
  const mensaje = cleanText(payload.mensaje || '', 600);
  const autorizacionDatos = payload.autorizacionDatos === true;
  const idempotencyKey = cleanText(payload.idempotencyKey || '', 80);

  if (nombres.length < 2) {
    errors.nombres = 'Ingresa tus nombres completos (mínimo 2 caracteres).';
  }
  if (apellidos.length < 2) {
    errors.apellidos = 'Ingresa tus apellidos completos (mínimo 2 caracteres).';
  }
  if (whatsappInfo.digits.length < 7 || whatsappInfo.digits.length > 15) {
    errors.whatsapp = 'Ingresa un número de WhatsApp válido (entre 7 y 15 dígitos).';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    errors.email = 'Ingresa un correo electrónico válido.';
  }
  if (ciudad.length < 2) {
    errors.ciudad = 'Indica la ciudad de residencia.';
  }
  if (departamento.length < 2) {
    errors.departamento = 'Indica el departamento.';
  }
  if (institucion.length < 2) {
    errors.institucion = 'Indica tu institución educativa o centro de formación.';
  }
  if (!ALLOWED_FORMACION.includes(tipoFormacion)) {
    errors.tipoFormacion = 'Selecciona un tipo de formación válido.';
  }
  if (especialidad.length < 2) {
    errors.especialidad = 'Indica tu especialidad o área técnica.';
  }
  if (!ALLOWED_PRACTICA.includes(practicaEmpresarial)) {
    errors.practicaEmpresarial = 'Selecciona el estado de tu práctica empresarial.';
  }
  if (!ALLOWED_SOLICITANTE.includes(tipoSolicitante)) {
    errors.tipoSolicitante = 'Selecciona quién solicita la información.';
  }
  if (!ALLOWED_MODALIDAD.includes(modalidadInteres)) {
    errors.modalidadInteres = 'Selecciona una modalidad de interés válida.';
  }
  if (!autorizacionDatos) {
    errors.autorizacionDatos =
      'Debes autorizar el tratamiento de datos personales y aceptar la política de privacidad.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, data: null };
  }

  return {
    valid: true,
    errors: {},
    data: {
      nombres,
      apellidos,
      whatsapp: whatsappInfo.formatted,
      whatsappDigits: whatsappInfo.digits,
      email,
      ciudad,
      departamento,
      institucion,
      tipoFormacion,
      especialidad,
      practicaEmpresarial,
      tipoSolicitante,
      modalidadInteres,
      mensaje,
      autorizacionDatos,
      idempotencyKey,
    },
  };
}
