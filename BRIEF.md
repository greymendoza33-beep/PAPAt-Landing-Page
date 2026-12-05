# BRIEF.md — Rediseño Comercial PAPAt (Politécnico ASYS Poly)

Autor: Rediseño estratégico CRO / UX-UI aplicando `scroll-page-direction`, `premium-web-microinteractions` y `nanobanana-image-kit`.

## 1. Propósito, audiencia y conversión
- **Qué es:** Programa **PAPAt** del **Politécnico ASYS Poly** (*"Poly te ayuda a triunfar"*): carrera técnica de profundización, microcredenciales, IA aplicada, negocios digitales, Conexión Global Internacional y acompañamiento en vinculación empresarial en el oriente colombiano.
- **Para quién:** Bachilleres con media técnica, egresados técnicos del SENA, estudiantes de otras instituciones técnicas, participantes de cursos de ASYS Poly, y padres/acudientes que financian o acompañan la decisión.
- **Qué debe creer el visitante al final:** Que PAPAt ofrece una ruta realista, transparente y accesible (desde **$500.000 COP** de cuota inicial) para pasar de una base técnica inicial a un perfil competitivo en empresa y economía digital.
- **Acción después de leer (2 CTAs consistentes):**
  - Acción principal: **"Solicitar inscripción"** (lleva al formulario real conectado a `POST /api/registro` -> Google Sheets).
  - Acción directa: **"Hablar por WhatsApp"** (`https://wa.me/573332774949`).

## 2. Identidad y Gramática
- **Paleta institucional:** Blanco (`#ffffff`) y superficies claras (`#f7f5f2`), carbón profundo (`#111317`) para contraste editorial, **Rojo institucional** (`#c8102e`) como acento principal y **Amarillo dorado** (`#f2b705` / `#d99b00`) para énfasis de valor y CTA principal.
- **Gramática elegida:** **Escenario partido (`split stage`) + colapso al cierre.**
  - Confronta el punto de partida (*"Tu base técnica hoy"*) con el destino (*"Tu proyección con PAPAt"*), dividiendo visualmente el hero y el comparador de inversión, y colapsando en un cierre sostenido de conversión (formulario real + WhatsApp).
- **Puerta de huellas (`agent/skills/scroll-page-direction/references/huellas.md`):**
  - Difiere de las webs previas en: gramática (`escenario partido` educativo), nav (barra institucional con progreso de lectura y acceso directo a WhatsApp), hero (split 50/50 con fotografía editorial sin video), secuencia (pasos en rail horizontal + bento con spotlight + comparador interactivo de inversión), cierre (colapso a formulario real de 13 campos con Google Sheets) y firma (**Comparador interactivo de Ruta e Inversión PAPAt** que sincroniza la modalidad elegida con el formulario).

## 3. Partitura de efectos (4+ familias distintas, sin repetir consecutivamente)
1. **Hero 50/50 (`barrido` + `texto que se arma`):** Titular con énfasis editorial, subtítulo conciso, doble CTA y fotografía editorial en el panel derecho con tarjeta flotante de cuota inicial (**$500.000 COP**).
2. **¿Qué es PAPAt? y ¿A quién está dirigido? (`aparición` escalonada `.mi-reveal`):** Contraste claro de perfil de ingreso.
3. **¿Cómo funciona? (`paneo` horizontal en desktop / apilado limpio en móvil):** 4 etapas desde la admisión hasta el acompañamiento empresarial (3 a 6 meses estimado, ingreso proyectado **$1.500.000 COP/mes** con nota de transparencia).
4. **Beneficios, Profundización, Conexión Global e IA/Emprendimiento (`Bento` + `puntero` `.mi-spot`):** Rejilla asimétrica de alto contraste con imagen editorial de ecosistema digital.
5. **Precios y Financiación — El Pico (`superficie viva` interactiva):** Selector real entre Contado (**$3.500.000 COP**) y Financiado (**$3.800.000 COP**, cuota inicial **$500.000 COP**, saldo **$3.300.000 COP**) que preselecciona el formulario, más aviso de promoción hasta el 20 de diciembre.
6. **FAQ (`aparición` limpia):** Acordeón accesible para estudiantes y familias.
7. **Cierre sostenido (Formulario + WhatsApp):** Formulario de 13 campos conectado a `/api/registro` (Google Sheets vía Composio) + enlace directo `+57 333 277 4949`.

## 4. Reglas de transparencia y calidad (`gusto.md`)
- Cero cifras inventadas. Todas las cifras son reales del programa.
- Cero texto dentro de imágenes generadas.
- Respeto estricto de `prefers-reduced-motion` y contraste >= 4.5:1.
