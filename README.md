# Landing Page Oficial — Programa PAPAt | Politécnico ASYS Poly

Aplicación web full-stack funcional para la captación de estudiantes y padres de familia interesados en el programa **PAPAt** del **Politécnico ASYS Poly** (*"Poly te ayuda a triunfar"*), con registro automático en **Google Sheets** mediante **Composio** y contacto comercial directo por **WhatsApp**.

## Características principales

- **13 secciones comerciales e informativas** diseñadas con identidad institucional (rojo institucional, amarillo dorado, blanco y detalles negros) y logo ASYS Poly con proporciones preservadas.
- **Oferta económica y transparencia laboral**:
  - Pago de contado: **$3.500.000 COP**.
  - Programa PAPAt financiado: Valor total **$3.800.000 COP** con cuota inicial destacada de **$500.000 COP** y saldo financiado de **$3.300.000 COP** pagadero conforme al esquema acordado al vincularse laboralmente.
  - Promoción anunciada hasta el 20 de diciembre con aviso de confirmación de vigencia.
  - Proyección referencial en el oriente colombiano (3 a 6 meses estimados, ingreso promedio proyectado de $1.500.000 COP/mes sujeto a condiciones aplicables, sin garantías automáticas).
- **Formulario de 13 campos + autorización de datos personales**:
  - Validación en frontend y backend (`POST /api/registro`).
  - Prevención de duplicados por doble clic (`idempotencyKey`) y envíos repetidos recientes.
  - Preservación de los datos ingresados ante errores (nunca simula registros exitosos).
- **Integración segura en backend con Composio + Google Sheets**:
  - Crea automáticamente la pestaña `PAPAt_LEADS_2026` y los 18 encabezados requeridos si aún no existen.
  - Inserta una fila nueva por cada registro con `ESTADO = NUEVO`, fecha/hora de Colombia (`America/Bogota`) y `ID` único.
  - Cero credenciales expuestas en el frontend.
- **WhatsApp Comercial**: Enlace directo a `+57 333 277 4949` (`https://wa.me/573332774949`) con mensaje prellenado.

## Estructura del proyecto

```text
landing de asys/
├── public/
│   ├── assets/
│   │   └── logo-asys-poly.svg   # Logo institucional ASYS Poly (proporciones 1:1 preservadas)
│   ├── app.js                   # Lógica de navegación, FAQ, planes, validación y envío
│   ├── index.html               # Landing page completa (13 secciones + modal privacidad)
│   └── styles.css               # Estilos responsive (móvil, tablet y escritorio)
├── scripts/
│   └── test-sheets-write.js     # Script de verificación real contra Google Sheets
├── src/
│   ├── config/env.js            # Carga segura de variables de entorno (.env)
│   ├── routes/registro.js       # Controlador POST /api/registro
│   ├── services/composioSheets.js # Cliente Composio v3 + creación de pestaña y append
│   ├── utils/dedupe.js          # Prevención de duplicados e idempotencia
│   ├── utils/validation.js      # Sanitización y validación de los 13 campos
│   └── app.js                   # Servidor HTTP, seguridad CSP, rate limit y estáticos
├── tests/
│   └── registro.test.js         # Pruebas automatizadas unitarias y de integración HTTP
├── .env.example                 # Plantilla de variables de entorno
├── package.json
├── README.md
└── server.js                    # Punto de entrada del servidor
```

## Requisitos previos

- **Node.js 20.12+** (probado en Node.js v26.13.0; no requiere dependencias externas de npm).
- Cuenta de **Composio** con la integración de Google Sheets conectada (`googlesheets_panner-missel`).
- El **ID de la hoja de cálculo de Google Sheets** destino.

## Ejecución local

1. Copia `.env.example` a `.env` en la raíz del proyecto:

   ```bash
   cp .env.example .env
   ```

2. Completa tus credenciales en `.env`:

   ```env
   PORT=3000
   HOST=0.0.0.0
   NODE_ENV=development
   COMPOSIO_API_KEY=tu_api_key_de_composio
   COMPOSIO_CONNECTED_ACCOUNT_ID=googlesheets_panner-missel
   GOOGLE_SPREADSHEET_ID=id_de_tu_hoja_de_google_sheets
   GOOGLE_SHEET_TAB_NAME=PAPAt_LEADS_2026
   APP_TIMEZONE=America/Bogota
   ```

3. Inicia el servidor:

   ```bash
   npm start
   ```

4. Abre en tu navegador: `http://localhost:3000`

5. Verifica el estado de salud del backend:

   ```text
   GET http://localhost:3000/api/health
   ```

## Pruebas

- **Pruebas automatizadas de validación, servidor y flujo Composio**:

  ```bash
  npm test
  ```

- **Prueba de escritura real en Google Sheets** (requiere `COMPOSIO_API_KEY` y `GOOGLE_SPREADSHEET_ID` configurados en `.env`):

  ```bash
  npm run test:sheets
  ```

## Publicación en producción

Esta aplicación no requiere paso de compilación (*build*) ni dependencias externas de `node_modules`. Puedes desplegarla directamente en **Render**, **Railway**, **Fly.io**, **Google Cloud Run** o cualquier **VPS con Node.js 20+**:

1. Sube el repositorio (sin incluir `.env`, ya ignorado en `.gitignore`).
2. Configura las variables de entorno en el panel del proveedor (`COMPOSIO_API_KEY`, `COMPOSIO_CONNECTED_ACCOUNT_ID`, `GOOGLE_SPREADSHEET_ID`, `GOOGLE_SHEET_TAB_NAME=PAPAt_LEADS_2026`, `NODE_ENV=production`, `ALLOWED_ORIGIN=https://tu-dominio.com`).
3. Define como comando de arranque: `npm start`.
4. Activa HTTPS en tu dominio personalizado (por ejemplo `https://papat.asyspoly.edu.co`).
5. Si deseas usar el archivo raster original del logo (`.jpeg`/`.png`) en lugar del SVG vectorial incluido, guárdalo en `public/assets/` y actualiza la ruta `src` en `public/index.html` manteniendo `object-fit: contain`.
