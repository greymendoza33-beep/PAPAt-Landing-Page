(() => {
  const WA_BASE = 'https://wa.me/573332774949';
  const WA_DEFAULT_MESSAGE =
    'Hola, estoy interesado/a en el programa PAPAt del Politécnico ASYS Poly. Quiero conocer los requisitos, la financiación y el proceso de inscripción.';

  const navToggle = document.getElementById('navToggle');
  const mainNav = document.getElementById('mainNav');

  if (navToggle && mainNav) {
    navToggle.addEventListener('click', () => {
      const open = mainNav.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', String(open));
    });

    mainNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        mainNav.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // FAQ Accordion
  document.querySelectorAll('.faq-question').forEach((btn) => {
    btn.addEventListener('click', () => {
      const expanded = btn.getAttribute('aria-expanded') === 'true';
      const answer = btn.nextElementSibling;
      const icon = btn.querySelector('.faq-icon');

      btn.setAttribute('aria-expanded', String(!expanded));
      if (answer) answer.hidden = expanded;
      if (icon) icon.textContent = expanded ? '+' : '−';
    });
  });

  // Scroll Progress Bar
  const scrollProgress = document.getElementById('scrollProgress');
  if (scrollProgress) {
    const updateProgress = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
      scrollProgress.style.width = `${pct.toFixed(1)}%`;
    };
    window.addEventListener('scroll', updateProgress, { passive: true });
    updateProgress();
  }

  // Interactive Pricing Mode Switcher
  const switcherBtns = document.querySelectorAll('.switcher-btn');
  const planCards = document.querySelectorAll('[data-plan-card]');
  const modalidadSelect = document.getElementById('modalidadInteres');

  switcherBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-switch-plan');
      switcherBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      planCards.forEach((card) => {
        card.classList.toggle('is-highlighted', card.getAttribute('data-plan-card') === target);
      });
      if (modalidadSelect) {
        modalidadSelect.value =
          target === 'contado'
            ? 'Pago de contado ($3.500.000 COP)'
            : 'Programa financiado (Cuota inicial $500.000 COP)';
        clearFieldError('modalidadInteres');
      }
    });
  });

  // Subtle Pointer Magnet on primary CTAs (desktop fine pointer + no reduced motion)
  if (
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    document.querySelectorAll('.cta-magnet').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        const rect = btn.getBoundingClientRect();
        const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.18;
        const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.18;
        btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.transform = '';
      });
    });
  }

  // Plan pre-selection buttons
  document.querySelectorAll('.select-plan-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const plan = btn.getAttribute('data-plan');
      if (modalidadSelect && plan) {
        modalidadSelect.value = plan;
        clearFieldError('modalidadInteres');
      }
      document.getElementById('registro')?.scrollIntoView({ behavior: 'smooth' });
      document.getElementById('nombres')?.focus({ preventScroll: true });
    });
  });

  // Privacy Modal
  const privacyModal = document.getElementById('privacyModal');
  const openPrivacyTriggers = [
    document.getElementById('openPrivacyModal'),
    document.getElementById('openPrivacyFooter'),
  ];
  const closePrivacyTriggers = [
    document.getElementById('closePrivacyModal'),
    document.getElementById('acceptPrivacyBtn'),
  ];

  openPrivacyTriggers.forEach((el) => {
    el?.addEventListener('click', () => {
      if (privacyModal) privacyModal.hidden = false;
    });
  });

  closePrivacyTriggers.forEach((el) => {
    el?.addEventListener('click', () => {
      if (privacyModal) privacyModal.hidden = true;
    });
  });

  privacyModal?.addEventListener('click', (e) => {
    if (e.target === privacyModal) {
      privacyModal.hidden = true;
    }
  });

  // Form Logic + Double-click & Duplicate Prevention
  const form = document.getElementById('papatForm');
  const submitBtn = document.getElementById('submitBtn');
  const formStatus = document.getElementById('formStatus');
  const successPanel = document.getElementById('formSuccessPanel');
  const successMessage = document.getElementById('successMessage');
  const successLeadId = document.getElementById('successLeadId');
  const successLeadDate = document.getElementById('successLeadDate');
  const successWaLink = document.getElementById('successWaLink');
  const newRegisterBtn = document.getElementById('newRegisterBtn');

  function makeIdempotencyKey() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return `papat-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  let currentIdempotencyKey = makeIdempotencyKey();
  let isSubmitting = false;

  function clearFieldError(name) {
    const errEl = document.getElementById(`error-${name}`);
    const fieldEl = errEl?.closest('.field');
    if (errEl) errEl.textContent = '';
    fieldEl?.classList.remove('has-error');
  }

  function setFieldError(name, msg) {
    const errEl = document.getElementById(`error-${name}`);
    const fieldEl = errEl?.closest('.field');
    if (errEl) errEl.textContent = msg;
    fieldEl?.classList.add('has-error');
  }

  function clearAllErrors() {
    document.querySelectorAll('.field-error').forEach((el) => {
      el.textContent = '';
      el.closest('.field')?.classList.remove('has-error');
    });
    if (formStatus) {
      formStatus.hidden = true;
      formStatus.textContent = '';
      formStatus.className = 'form-status';
    }
  }

  function showStatus(message, type = 'error') {
    if (!formStatus) return;
    formStatus.hidden = false;
    formStatus.className = `form-status ${type}`;
    formStatus.textContent = message;
  }

  function collectPayload() {
    const getVal = (id) => (document.getElementById(id)?.value || '').trim();
    return {
      nombres: getVal('nombres'),
      apellidos: getVal('apellidos'),
      whatsapp: getVal('whatsapp'),
      email: getVal('email'),
      ciudad: getVal('ciudad'),
      departamento: getVal('departamento'),
      institucion: getVal('institucion'),
      tipoFormacion: getVal('tipoFormacion'),
      especialidad: getVal('especialidad'),
      practicaEmpresarial: getVal('practicaEmpresarial'),
      tipoSolicitante: getVal('tipoSolicitante'),
      modalidadInteres: getVal('modalidadInteres'),
      mensaje: getVal('mensaje'),
      autorizacionDatos: Boolean(document.getElementById('autorizacionDatos')?.checked),
      idempotencyKey: currentIdempotencyKey,
    };
  }

  function validateClient(data) {
    const errors = {};
    const digits = data.whatsapp.replace(/\D/g, '');

    if (data.nombres.length < 2) errors.nombres = 'Ingresa tus nombres completos.';
    if (data.apellidos.length < 2) errors.apellidos = 'Ingresa tus apellidos.';
    if (digits.length < 7 || digits.length > 15) {
      errors.whatsapp = 'Ingresa un WhatsApp válido (7 a 15 dígitos).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) {
      errors.email = 'Ingresa un correo electrónico válido.';
    }
    if (data.ciudad.length < 2) errors.ciudad = 'Indica tu ciudad.';
    if (data.departamento.length < 2) errors.departamento = 'Indica tu departamento.';
    if (data.institucion.length < 2) errors.institucion = 'Indica tu institución educativa.';
    if (!data.tipoFormacion) errors.tipoFormacion = 'Selecciona tu tipo de formación.';
    if (data.especialidad.length < 2) errors.especialidad = 'Indica tu especialidad técnica.';
    if (!data.practicaEmpresarial) {
      errors.practicaEmpresarial = 'Selecciona si ya realizaste tu práctica.';
    }
    if (!data.tipoSolicitante) errors.tipoSolicitante = 'Selecciona quién solicita información.';
    if (!data.modalidadInteres) errors.modalidadInteres = 'Selecciona una modalidad de interés.';
    if (!data.autorizacionDatos) {
      errors.autorizacionDatos =
        'Debes autorizar el tratamiento de datos personales para continuar.';
    }
    return errors;
  }

  form?.querySelectorAll('input, select, textarea').forEach((el) => {
    const handler = () => clearFieldError(el.name);
    el.addEventListener('input', handler);
    el.addEventListener('change', handler);
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    clearAllErrors();
    const payload = collectPayload();
    const clientErrors = validateClient(payload);

    if (Object.keys(clientErrors).length > 0) {
      let firstKey = null;
      for (const [key, msg] of Object.entries(clientErrors)) {
        if (!firstKey) firstKey = key;
        setFieldError(key, msg);
      }
      showStatus('Por favor completa los campos obligatorios resaltados en rojo.', 'error');
      document.getElementById(firstKey)?.focus();
      return;
    }

    isSubmitting = true;
    submitBtn?.classList.add('is-loading');
    if (submitBtn) submitBtn.disabled = true;

    try {
      const response = await fetch('/api/registro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.ok) {
        if (result?.errors && typeof result.errors === 'object') {
          for (const [field, msg] of Object.entries(result.errors)) {
            setFieldError(field, msg);
          }
        }

        const msg =
          result?.message ||
          'No pudimos completar tu registro en este momento. Tus datos siguen intactos; intenta nuevamente o escríbenos por WhatsApp.';
        showStatus(msg, response.status === 409 ? 'info' : 'error');
        return;
      }

      // Confirmed write from backend
      if (form) form.hidden = true;
      if (successPanel) successPanel.hidden = false;
      if (successMessage) successMessage.textContent = result.message;
      if (successLeadId) successLeadId.textContent = result.data?.id || 'Registrado';
      if (successLeadDate) successLeadDate.textContent = result.data?.fechaRegistro || 'Hoy';

      if (successWaLink) {
        const customWaText = `${WA_DEFAULT_MESSAGE} Mi código de registro es ${result.data?.id || ''} (${payload.nombres} ${payload.apellidos}, modalidad: ${payload.modalidadInteres}).`;
        successWaLink.href = `${WA_BASE}?text=${encodeURIComponent(customWaText)}`;
      }
    } catch {
      showStatus(
        'Error de red al conectar con el servidor. Tus datos no se perdieron; revisa tu conexión e intenta de nuevo o contáctanos por WhatsApp.',
        'error'
      );
    } finally {
      isSubmitting = false;
      submitBtn?.classList.remove('is-loading');
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  newRegisterBtn?.addEventListener('click', () => {
    form?.reset();
    clearAllErrors();
    currentIdempotencyKey = makeIdempotencyKey();
    if (successPanel) successPanel.hidden = true;
    if (form) form.hidden = false;
  });
})();