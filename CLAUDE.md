# CLAUDE.md — Punto Silicio La Cruz

Rules and facts for integrating Figma designs into this repository via the Figma MCP
server. This is a **static, build-less, vanilla HTML/CSS/JS** site, not a React/Vue app.
Do not assume a component framework, bundler, or utility CSS library exists.

> **Current design language:** "Punto Silicio OS" (retro desktop OS): light gray desktop,
> white windows with a `#0078D7` title bar, 1px borders, 0–4px radii, 1px-max shadows,
> one blue accent, red only for errors, bitmap display font for headings/labels and a
> humanist sans for body. The old Tailwind + Lucide + GSAP/particles design is **retired**.

---

## 1. Design System Structure

### 1.1 Token definitions — single source of truth

- File: `front-end/css/tokens.css` (49 lines, pure CSS custom properties on `:root`).
- Naming: every token is prefixed `--ps-` (Punto Silicio). All values are literal hex /
  rem / px; **no preprocessor, no JSON token file, no Style Dictionary, no Tailwind
  `@theme`**. Editing `tokens.css` is the only token transformation step.
- Order matters: every page loads `tokens.css` **then** `retro-os.css`.

```css
/* front-end/css/tokens.css */
:root{
  /* Color — system */
  --ps-gray:#A0A0A0; --ps-white:#F0F0F0; --ps-blue:#0078D7; --ps-blue-dark:#005A9E;
  --ps-blue-fill:#0068BD; /* fill for white normal-size text, 5.65:1 AA */
  --ps-blue-soft:#E5F1FB; --ps-red:#E81123; --ps-red-dark:#A30D19;
  --ps-ink:#1F1F1F; --ps-ink-soft:#4D4D4D; --ps-line:#7A7A7A; --ps-line-strong:#1F1F1F;
  --ps-window:#FFFFFF; --ps-desktop:#F0F0F0; --ps-surface-muted:#F7F7F7;
  --ps-disabled:#E4E4E4; --ps-disabled-ink:#5C5C5C;
  /* Color — characters/illustration ONLY (never UI) */
  --ps-cat-gray:#696F7B; --ps-cat-navy:#1C599A; --ps-cap-yellow:#F9B933; --ps-mint:#9BE7D4;
  /* Typography */
  --ps-font-display:'Pixelify Sans','Pixelify Fallback','IBM Plex Sans',monospace;
  --ps-font-body:'IBM Plex Sans','Plex Fallback','Segoe UI',Roboto,Arial,sans-serif;
  --ps-font-mono:ui-monospace,'Cascadia Mono',Consolas,'Liberation Mono',Menlo,monospace;
  --ps-font-price:'IBM Plex Sans','Plex Fallback','Segoe UI',Arial,sans-serif;
  /* Type scale */
  --ps-text-xs:.8125rem; --ps-text-sm:.875rem; --ps-text-base:1rem; --ps-text-md:1.0625rem;
  --ps-text-lg:1.1875rem; --ps-text-xl:1.375rem;
  --ps-h1:clamp(2rem,3.4vw + .95rem,3.25rem);
  --ps-h2:clamp(1.5rem,2.4vw + .75rem,2.25rem);
  --ps-h3:clamp(1.1875rem,1.2vw + .9rem,1.5rem);
  --ps-leading-tight:1.12; --ps-leading-snug:1.3; --ps-leading-body:1.6;
  /* Spacing — 4px scale */
  --ps-space-1:4px; --ps-space-2:8px; --ps-space-3:12px; --ps-space-4:16px;
  --ps-space-5:24px; --ps-space-6:32px; --ps-space-7:48px; --ps-space-8:64px;
  /* Layout */
  --ps-container:1160px; --ps-gutter:clamp(12px,4vw,32px); --ps-tap:44px;
  /* Borders, radii, shadows */
  --ps-border:1px solid var(--ps-line-strong); --ps-border-soft:1px solid var(--ps-line);
  --ps-radius:2px; --ps-radius-window:4px;
  --ps-shadow-window:1px 1px 0 rgba(31,31,31,.22);
  --ps-shadow-control:1px 1px 0 rgba(31,31,31,.28);
  --ps-shadow-dialog:1px 1px 0 rgba(8,18,28,.55);
  /* Focus */
  --ps-focus:2px solid var(--ps-blue); --ps-focus-offset:2px; --ps-focus-inverse:2px solid #FFFFFF;
  /* Layers */
  --ps-z-header:100; --ps-z-dialog:1000; --ps-z-toast:1200; --ps-aspect:1 / 1;
}
```

**Token rules to enforce when mapping Figma → CSS:**

- Use `var(--ps-*)` for every color, space, radius, shadow, font, and z-index. No raw
  hex values for UI (there are a few historical literals in `retro-os.css` like `#D4D4D4`,
  `#E4E4E4`, `#6E6E6E` for table rules/hover/placeholder; prefer tokens where one exists).
- **Do not** use character colors (`--ps-mint`, `--ps-cap-yellow`, `--ps-cat-*`) in UI
  controls or chrome; they belong to the Silicio mascot/illustrations only.
- **Contrast (WCAG AA):** `--ps-blue` (#0078D7) is for window title bars (large bold white
  text), borders, focus and accents — **never** normal white text on it (4.49:1). For blue
  backgrounds with normal white text use `--ps-blue-fill` (5.65:1) or `--ps-blue-dark`
  (7.1:1). `--ps-ink-soft` on `#F0F0F0` is 7.4:1.
- **Shadows max `1px 1px 0`**; no gradients, no blur/backdrop-filter, no heavy shadows.
- **Borders 1px**; radii only `--ps-radius` (2px) or `--ps-radius-window` (4px) (plus
  historical 1px/3px in component rules).
- **Prices in colones:** the `₡` glyph (U+20A1) is missing from the latin WOFF2 subsets.
  Always render prices inside `.os-price` / `.os-sim__price` (which set
  `--ps-font-price`, IBM Plex Sans) or apply `font-family: var(--ps-font-price)`
  explicitly. Never rely on Pixelify Sans for `₡`.
- **Min tap target:** `--ps-tap` (44px) for every interactive control.

### 1.2 Component library

- File: `front-end/css/retro-os.css` (254 lines, plain CSS classes). There is **no**
  component framework, no JSX, no Web Components, no Shadow DOM. Components are
  **BEM-style class names prefixed `os-`** (`block__element--modifier`) combined with a
  few global utilities. HTML in `front-end/html/{index,taller,web}.html` is hand-written
  and copies header/footer/modal markup (no templating/includes).
- States are expressed with classes + ARIA: `.is-selected`, `.is-active`, `.is-visible`,
  `.is-before`, `.is-after`, and `aria-pressed` / `aria-current="page"` / `aria-selected`.
- **Component contract document (gitignored, local reference):**
  `.plan/contrato-ui.md` — full markup snippets and JS state contracts for every component.
  `.plan/plan-rediseno-web-retro-os.md` is the design plan/budget. Do not put these paths
  in tracked docs; they are local references.

**Available component classes (in `front-end/css/retro-os.css`):**

| Group | Classes |
|---|---|
| Layout / utilities | `.container`, `.stack`, `.grid-2`, `.grid-3`, `.grid-auto`, `.hidden`, `.flex`, `.sr-only`, `.skip-link`, `.text-center`, `.muted`, `.mono`, `.eyebrow`, `.divider` |
| Media | `.os-icon` (size via `--icon-size`, default 1.25rem), `.os-img` (1:1 fluid), `.os-mascot` (circular, max 360px) |
| Menubar | `.os-menubar`, `.os-menubar__inner`, `.os-menubar__actions`, `.os-brand`, `.os-brand__logo`, `.os-brand__name`, `.os-brand__sub`, `.os-nav`, `.os-nav__link`, `.os-nav-strip`, `.os-cta`, `.os-copy-btn` |
| Buttons | `.os-btn` + `--primary` / `--secondary` / `--ghost` / `--danger` / `--full`, `.os-actions`, disabled via `[disabled]` or `aria-disabled="true"` |
| Windows | `.os-window`, `--compact`, `--accent`, `.os-window__bar`, `.os-window__title`, `.os-window__controls`, `.os-window__ctrl`, `.os-window__body` |
| Hero / stats | `.os-hero`, `.os-hero__content`, `.os-hero__title`, `.os-hero__lead`, `.os-hero__media`, `.os-hero__actions`, `.os-statbar`, `.os-stat`, `.os-stat__label` |
| Desktop shortcuts / folders | `.os-desktop-grid`, `.os-desktop-icon`, `.os-desktop-icon__glyph`, `.os-desktop-icon__title`, `.os-folders`, `.os-folder`, `.os-folder__icon`, `.os-folder__title` |
| Lists / rules | `.os-rules`, `.os-list-check`, `.os-feature-list`, `.os-feature-list__icon` |
| Pricing / tables | `.os-pricing`, `.os-price-card`, `.os-price-card--featured`, `.os-price`, `.os-table-wrap`, `.os-table`, `.os-table--stack` (cells need `data-label`), `.os-badge`, `.os-badge--time` |
| Forms | `.os-form-grid`, `.os-field`, `.os-field--full`, `.os-label`, `.os-input`, `.os-select`, `.os-textarea`, `.os-output`, `.os-output__box`, `.os-output__label` |
| Dialog / toast | `.os-dialog`, `.os-dialog__window`, `.os-dialog__head`, `.os-dialog__avatar`, `.os-dialog__titles`, `.os-dialog__title`, `.os-dialog__close`, `.os-dialog__body`, `.os-toast` (+ `.is-visible`) |
| Diagnostic simulator | `.os-sim`, `.os-sim__controls`, `.os-sim__group`, `.os-sim__label`, `.os-sim__options`, `.sim-device-btn`, `.sim-symptom-btn`, `.os-sim__output`, `.os-sim__head`, `.os-sim__title`, `.os-sim__price`, `.os-sim__desc`, `.os-sim__guide`, `.os-sim__mascot`, `.os-sim__bubble`, `.os-sim__message`, `.os-sim__message-label`, `.os-sim__actions` |
| Web lab | `.os-lab`, `.os-tabs`, `.os-tab`, `.lab-frame`, `.lab-toolbar`, `.lab-url`, `.lab-panel`, `.lab-panel__head`, `.lab-panel__foot`, `.lab-code-grid`, `.lab-code-card` (+ `--bad`/`--good`), `.lab-error-panel`, `.lab-code-card__title/__text`, `.lab-score-num`, `.lab-score-label`, etc. |
| Steps / CTA / footer | `.os-steps`, `.os-step`, `.os-step__num`, `.os-step__title`, `.os-cta-band`, `.os-footer`, `.os-footer__grid`, `.os-footer__brand`, `.os-footer__logo`, `.os-footer__heading`, `.os-footer__links`, `.os-footer__legal` |
| Motion | `.reveal` (`.is-visible`, requires `html.js`), `.pet-react`, `.pet-react--alt` |

- **No Storybook** and no component test harness beyond `node --test tests/*.test.mjs`
  (which tests JS logic, not visuals). Baseline screenshots live in
  `.plan/capturas-base/` (local, gitignored).

### 1.3 Frameworks & libraries

- **No UI framework** (no React/Vue/Svelte/Angular). Plain semantic HTML5 + CSS3 +
  vanilla JavaScript (IIFE/globals, no ES modules in the front-end).
- **No CSS framework.** Tailwind CSS v4 was used previously but has been **removed**:
  `front-end/css/{input,style,tailwind}.css`, `front-end/js/tailwin.config.js`, and
  `front-end/html/package.json` are deleted in the working tree (they still exist in git
  history). Do **not** reintroduce Tailwind classes (`bg-*`, `text-*`, etc.) or rebuild a
  Tailwind pipeline. `front-end/html/node_modules` is leftover and ignored — don't rely on it.
- **No icon library** (Lucide was removed from HTML). `front-end/js/app.js` still has an
  optional `window.lucide?.createIcons?.()` call in `initApp()`; tests stub
  `lucide: { createIcons: () => {} }` — keep the optional call or update the harness.
- **External runtime dependency:** Supabase JS v2 loaded on demand from jsDelivr in
  `front-end/js/supabase-client.js`; `front-end/js/app.js` has **zero** external deps.
- **Build system / bundler:** none for `front-end/`. Static files are deployed as-is by
  Vercel (`front-end/vercel.json` only redirects `/` → `/html/index.html`). No npm script
  compiles front-end assets.
- **Root `package.json`:** only scripts `npm test` (`node --test tests/*.test.mjs`) and
  `npm run test:security` (`node --test ... && npm audit --audit-level=high`); devDependency
  `supabase` CLI.
- **Separate Android admin app:** `admin-app/` uses Capacitor 6 (`admin-app/capacitor.config.json`,
  `webDir: www`) with plain HTML/CSS/JS in `admin-app/www/`, local
  `www/js/supabase.min.js` (synced via `npm run sync:supabase`), CSP meta tag in
  `admin-app/www/index.html`, and its own dark CSS in `admin-app/www/css/admin.css`.
  It does **not** share the `--ps-*` tokens or retro-OS components — leave its theme alone
  unless the task targets the admin app.

### 1.4 Asset management

- Location: `front-end/imgs/` (brand assets in `front-end/imgs/marca/`). Names are
  descriptive and kebab-case.
- Brand files exist in multiple formats/sizes — `avif`, `webp`, `png`:
  - `logo-{64,256,512}.{avif,webp,png}`
  - `mascota-{240,480}.{avif,webp,png}`
  - `etiqueta-320.{avif,webp,png}`
  - `monocromo-240.{avif,webp,png}`
  - `favicon.svg`, `favicon-32.png`, `apple-touch-icon-180.png`
- **Actual HTML usage today references only `.png` files** (e.g.
  `../imgs/marca/mascota-480.png`, `../imgs/marca/logo-256.png`,
  `../imgs/marca/mascota-240.png`). No `<picture>`, `<source>`, or `srcset` is used yet.
  If adding responsive images, preserve existing `.png` fallbacks and use relative paths
  `../imgs/marca/…` from `front-end/html/`.
- **Image rules:** always set `width` and `height` (prevents CLS), descriptive `alt`
  (or `alt=""` for decorative), `loading="lazy" decoding="async"` below the fold, and
  `fetchpriority="high"` only on the hero LCP mascot. Keep LCP image small; total visible
  image weight budget ≤ 600 KiB per page.
- **No CDN for assets.** All fonts/images are same-origin. Only runtime CDN request is the
  Supabase JS SDK. Fonts are self-hosted WOFF2 in `front-end/fonts/` and preloaded:

```html
<link rel="preload" href="../fonts/pixelify-sans-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="../fonts/ibm-plex-sans-400-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../css/tokens.css">
<link rel="stylesheet" href="../css/retro-os.css">
```

- Fonts: `Pixelify Sans` (display, variable 400–700) and `IBM Plex Sans` (body, variable
  400–700, single file `ibm-plex-sans-400-latin.woff2`), both OFL 1.1, plus local metric
  fallback `@font-face` faces (`Pixelify Fallback`, `Plex Fallback`). Details in
  `front-end/fonts/README.md`. Do not add remote Google Fonts links.
- Open Graph/Twitter meta tags and JSON-LD (`LocalBusiness`) live in each HTML `<head>`
  (e.g. `front-end/html/index.html`).

### 1.5 Icon system

- **Master sprite:** `front-end/imgs/iconos.svg` — 26 `<symbol id="i-…" viewBox="0 0 24 24">`
  icons, `fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"
  stroke-linejoin="round"`. Color inherited from text (`currentColor`).
- **Current HTML implementation:** each of `index.html`, `taller.html`, `web.html` embeds
  an **inline copy** of that sprite at the top of `<body>` (hidden `<svg width="0" height="0">`)
  and references it locally with `<use href="#i-name"/>`. There is a code comment noting
  it is a manual copy of `imgs/iconos.svg` ("sin build, actualizar ambos a mano"). The
  contract allows an external reference instead:
  `<use href="../imgs/iconos.svg#i-name"/>`, but that **requires serving over HTTP** (the
  external sprite fails on `file://`). **Rule:** when adding an icon, add the `<symbol>`
  to `front-end/imgs/iconos.svg` **and** to the inline sprite in all three HTML files
  (or convert all pages to the external sprite consistently).
- Usage pattern (always decorative attributes; add `aria-label` on the button if the icon
  is the button's only content):

```html
<svg class="os-icon" aria-hidden="true" focusable="false"><use href="#i-wrench"/></svg>
<span class="os-icon" style="--icon-size:28px">…</span> <!-- size override via CSS var -->
```

- Naming convention: `i-` + lowercase kebab-case concept (`i-home`, `i-wrench`, `i-code`,
  `i-cpu`, `i-sliders`, `i-instagram`, `i-copy`, `i-arrow-right`, `i-check`, `i-x`,
  `i-alert`, `i-clock`, `i-map-pin`, `i-monitor`, `i-laptop`, `i-shield`, `i-zap`,
  `i-search`, `i-graduation`, `i-store`, `i-gamepad`, `i-thermometer`, `i-speedometer`,
  `i-save`, `i-layers`, `i-send`). 24×24 grid, stroke 1.5, no fills except tiny dots.
- Only the modal close `×` is a real button; window controls `_ □ ×` are decorative
  `aria-hidden="true"` spans. The select arrow is a data-URI SVG background in CSS.
- Suggested icon-per-concept mapping is documented in `.plan/contrato-ui.md` §4.

### 1.6 Styling approach

- **Methodology:** hand-authored plain CSS with `--ps-*` custom properties and `os-*`
  BEM components. Two stylesheets only: `tokens.css` (tokens + `@font-face`) and
  `retro-os.css` (reset, base elements, utilities, components, responsive overrides).
  No CSS Modules, no CSS-in-JS, no Sass, no preprocessor.
- **Global styles** live at the top of `retro-os.css`: `box-sizing:border-box` reset,
  `body` flex column min-height `100dvh` desktop background, heading/baseline styles,
  `:focus-visible { outline: var(--ps-focus); outline-offset: var(--ps-focus-offset) }`,
  `[hidden]{display:none!important}`, `.container`, `.sr-only`, `.skip-link`.
- Every page starts with a tiny inline script to enable progressive reveal:
  `<script>document.documentElement.classList.add('js')</script>` before CSS; `.reveal`
  starts hidden only under `html.js` and gets `.is-visible` via IntersectionObserver.
- **Responsive design is mobile-first** using `min-width` media queries and fluid
  `clamp()` values. Documented breakpoints (also listed at bottom of `tokens.css`):
  - `360px` — compact menubar adjustments (extra rules target `max-width:359px`)
  - `480px` — brand subtitle visible, wider CTA; below 480 `.os-actions` buttons go full width
  - `520px` — simulator options 2 columns
  - `600px` — `.os-steps` 2 columns
  - `640px` — `.os-form-grid` 2 columns
  - `768px` — `.grid-2`/`.grid-3`, statbar 4 cells, footer 3 columns; below 768
    `.os-table--stack` stacks rows as cards
  - `1024px` — inline nav replaces `.os-nav-strip`, 2-col hero/simulator/lab, 4-col steps
  - `1280px` — `.os-copy-btn` visible
- Touch ergonomics: min 44px targets, `touch-action: manipulation`, 16px mobile form
  inputs, `env(safe-area-inset-bottom)` on toast, no horizontal overflow down to 320px
  (the `.container` + `overflow-x:clip` pattern). `docs/FRONTEND_RESPONSIVE_TOUCH.md`
  describes an older Tailwind phase — treat its file references as historical, but the
  320–430px/touch requirements still apply.
- Motion: transitions only `opacity`/`transform`, 150–220ms; respect
  `@media (prefers-reduced-motion: reduce)` (already globally handled).
- **JS-driven classes to preserve** (tests and behavior depend on them):
  - Modal open/close toggles `.hidden` and `.flex` on `#contact-modal` (and status modal);
    `.os-dialog` supplies `display:flex` when visible.
  - Toast uses `.is-visible`.
  - Simulator buttons toggle `.is-selected` and `aria-pressed`.
  - Web lab uses `.is-before` / `.is-after` / `.is-active` on fixed IDs (`#btn-lab-before`,
    `#btn-lab-after`, `#lab-url-bar`, `#lab-status-pill`, `#lab-browser-canvas`,
    `#lab-diag-heading`, `#lab-lighthouse-score`, `#lab-code-details`). Do not assign
    Tailwind classes from JS; do not change those IDs/classes without updating `app.js`
    and tests.

### 1.7 Project structure & conventions

```text
.
├── front-end/                 # PUBLIC STATIC SITE (no build)
│   ├── html/index.html        # Inicio (8 sections, contact modal, inline sprite)
│   ├── html/taller.html       # División Técnica + diagnostic simulator (#diagnostico)
│   ├── html/web.html          # Estudio Web + web lab (#laboratorio-web)
│   ├── css/tokens.css         # design tokens + @font-face (load first)
│   ├── css/retro-os.css       # reset, utilities, os-* components, media queries
│   ├── js/app.js              # UI logic: reveal, modals, simulator, lab, toasts (no deps)
│   ├── js/supabase-client.js  # lazy-loads Supabase SDK; submitSolicitudContacto, consultarOrdenTaller
│   ├── fonts/                 # 2 WOFF2 + OFL licenses + README.md
│   ├── imgs/iconos.svg        # master icon sprite
│   ├── imgs/marca/            # AVIF/WebP/PNG logo, mascot, label, favicons
│   └── vercel.json            # redirect / -> /html/index.html
├── admin-app/                 # INDEPENDENT Capacitor 6 Android admin (www/ static, own dark theme)
│   ├── www/index.html, css/admin.css, js/admin.js, js/supabase.min.js
│   ├── capacitor.config.json
│   └── android/ ...           # Gradle project (build artifacts under build/)
├── supabase/                  # migrations, Edge Functions (dispatch-notifications, retry-notification)
├── tests/*.test.mjs           # node:test suites (frontend-edge-cases, security-and-bugs, edge-function)
├── docs/                      # local docs (gitignored) incl. API.md, security reports
├── .plan/                     # local design plan/contract/screenshots (.plan/contrato-ui.md, capturas-base/)
├── .agents/skills/            # Supabase skills (gitignored)
└── package.json               # only test scripts + supabase CLI
```

- **Page pattern** (all three HTML files): `<head>` metadata + preloads + `tokens.css` +
  `retro-os.css`; `<body>` begins with hidden inline SVG sprite, `.skip-link`,
  `<header class="os-menubar">` (both `.os-nav` and `.os-nav-strip`), `<main id="main-content" class="container stack">`,
  `<footer class="os-footer">`, `#contact-modal.os-dialog.hidden`, `#toast-banner.os-toast`,
  then deferred scripts `../js/supabase-client.js` and `../js/app.js`.
- **No feature folders / no SPA routing / no templating.** Each page is standalone and
  shares CSS/JS globally. Reusable markup blocks (header, footer, contact modal, toast)
  are **duplicated across pages** — edits must be applied to all three consistently.
- **Page-specific interactive contracts** (IDs and globals expected by `front-end/js/app.js`):
  - Contact modal: `#contact-modal`, `#contact-form`, `#modal-name`, `#modal-contact`,
    `#modal-service`, `#modal-equipment` (optional on `web.html`), `#modal-details`,
    `#modal-output-box`, `#modal-summary-text`, `#action-status-modal`; functions
    `openContactModal(service, details)`, `closeContactModal()`,
    `handleFormGenerate(event)`, `copyModalSummary()`, `copyInstagram()`, `showToast(msg)`.
  - Simulator (`taller.html`): `#sim-device-group`, `#sim-symptom-group`,
    `#sim-plan-title`, `#sim-plan-price`, `#sim-plan-desc`, `#sim-ready-message`,
    `#sim-time-badge`; `data-device` ∈ `Laptop|PC de Torre`; `data-symptom` ∈
    `calienta|lenta|bisagra|no_enciende`; functions `selectSimDevice`, `selectSimSymptom`,
    `updateDiagnosticOutput`, `copyDiagnosticMessage`, `sendDiagnosticToModal`.
  - Web lab (`web.html`): see §1.6 and `.plan/contrato-ui.md` §13; function
    `setWebLabState('before'|'after')`.
  - Supabase origin for forms is inferred from `location.pathname`
    (`index|web|taller`) and inserted into `solicitudes_contacto`; form validation mirrors
    SQL min lengths (name ≥ 2, contact ≥ 8, message ≥ 5). Keep these values.
- **Security conventions:** `admin.js` builds DOM with `textContent` helpers (no dynamic
  `innerHTML`); admin page enforces a strict CSP meta tag (self-only scripts/styles). In
  front-end, `app.js` writes user-visible output with `textContent`; the lab HTML constants
  are static strings. `docs/security-*.md` and `docs/PRUEBAS_SEGURIDAD.md` are local notes.
- **Tests:** run `npm test`. `tests/frontend-edge-cases.test.mjs` loads `front-end/js/app.js`
  and `supabase-client.js` in a vm harness expecting globals like `lucide.createIcons`,
  `IntersectionObserver`, and modal `.hidden`/`.flex` semantics. Do not break these IDs,
  globals or class toggles when redesigning.

---

## 2. Figma MCP Integration Rules (actionable checklist)

When converting a Figma frame into this codebase:

1. **Map Figma colors to `--ps-*` tokens first.** If Figma uses a color outside the
   palette, map to the nearest semantic token (`--ps-blue` for accents, `--ps-blue-fill`
   for filled primary surfaces, `--ps-ink`/`--ps-ink-soft` for text, `--ps-line*` for
   borders, `--ps-window`/`--ps-desktop` for surfaces). Only add a new token to
   `tokens.css` if the design system legitimately expands; never scatter raw hexes.
2. **Map Figma text styles** to `--ps-font-display` (Pixelify Sans: h1–h6, window titles,
   labels, buttons, eyebrow), `--ps-font-body` (IBM Plex Sans: paragraphs, form controls,
   list text), `--ps-font-mono` (code/status), `--ps-font-price` (prices with `₡`).
   Sizes: `--ps-h1/h2/h3` via `clamp()` for page/section headings, `--ps-text-*` for small
   UI text. Use `--ps-leading-*`.
3. **Map Figma auto-layout spacing** to the 4px scale `--ps-space-1..8`; containers use
   `--ps-container` + `--ps-gutter`; interactive elements use `--ps-tap` (44px) minimum.
4. **Reuse existing `.os-*` components** for buttons, windows, cards, forms, tabs,
   dialogs, toasts, lists, tables, footer, etc. Only extend `retro-os.css` with new
   BEM-named `.os-*` classes if Figma introduces a genuinely new pattern; reuse tokens in
   the new rules and add responsive rules mobile-first.
5. **Keep the visual rules:** 1px borders, radii ≤ 4px, shadows ≤ `1px 1px 0`, single
   blue accent, red only for errors, no gradients/blur, AA contrast (white text on
   `--ps-blue-fill`/`--ps-blue-dark`, not `--ps-blue` unless large bold title).
6. **Icons:** match Figma icons to the existing `i-*` sprite symbols first. If a new icon
   is required, draw it on a 24×24 grid, `stroke="currentColor"`, `stroke-width="1.5"`,
   round caps/joins, `fill="none"`, and add it to `front-end/imgs/iconos.svg` **and** to
   the inline sprite in all three HTML pages. Decorative SVGs get
   `aria-hidden="true" focusable="false"`.
7. **Images:** export into `front-end/imgs/marca/` (or a new subfolder) at the sizes and
   formats matching existing conventions; reference with relative `../imgs/...` paths;
   always include `width`, `height`, `alt`, `loading="lazy"`, `decoding="async"` (hero:
   `fetchpriority="high"` instead of lazy). Prefer existing mascot/logo assets over new
   generated artwork; do not invent new characters.
8. **Do not introduce** React/Vue, Tailwind, Lucide, GSAP, tsParticles, Google Fonts,
   CSS preprocessors, bundlers, or external CDNs for static assets.
9. **Copy structure across pages carefully:** header/nav/footer/modal/toast are duplicated
   in `index.html`, `taller.html`, `web.html`; keep them in sync. Keep the existing
   script/CSS load order and inline `html.js` script.
10. **Do not rename or remove** JS-hook IDs, form field names/IDs, modal `.hidden`/`.flex`
    toggling, lab/simulator state classes, or the Supabase integration contract. Verify
    with `npm test` after changes.
11. **Preview over HTTP**, not `file://` (preload, external sprite references, and fonts
    behave differently): e.g. `python3 -m http.server 8000 --directory front-end` then open
    `http://localhost:8000/html/index.html`.
12. **Responsive acceptance:** must work from 320px wide (no horizontal scroll) through
    desktop, preserve 44px tap targets and visible focus rings. Check existing breakpoints
    above instead of inventing new ones.
13. **Scope guard:** only touch `front-end/` for public-site design work. `admin-app/` has
    its own dark theme and CSP; `supabase/` and tests only change if the feature needs
    backend/test updates.
