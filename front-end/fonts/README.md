# Fuentes autoalojadas

Archivos WOFF2 servidos desde este mismo origen (sin dependencia de Google Fonts en
tiempo de ejecución). Descargados el **2026-12-20** desde la CDN de Google Fonts
(`fonts.gstatic.com`), resolviendo las URLs a través de la API CSS2 con un
User-Agent moderno para obtener WOFF2 en lugar de TTF.

## Archivos

| Archivo | Familia | Peso (`font-weight`) | Subset | Licencia | Tamaño |
|---|---|---|---|---|---|
| `pixelify-sans-latin.woff2` | Pixelify Sans | `400 700` (variable) | latin | OFL 1.1 | 11.73 KiB (12 016 B) |
| `ibm-plex-sans-400-latin.woff2` | IBM Plex Sans | `400 700` (variable) | latin | OFL 1.1 | 44.64 KiB (45 712 B) |
| **Total (2 caras WOFF2)** | | | | | **56.37 KiB (57 728 B)** |

Presupuesto del plan: ≤ 120 KiB → **cumple**, con ~63 KiB de margen.

## Origen exacto

| Archivo | URL de descarga |
|---|---|
| `pixelify-sans-latin.woff2` | `https://fonts.gstatic.com/s/pixelifysans/v3/CHylV-3HFUT7aC4iv1TxGDR9Jn0Eiw.woff2` |
| `ibm-plex-sans-400-latin.woff2` | `https://fonts.gstatic.com/s/ibmplexsans/v23/zYXzKVElMYYaJe8bpLHnCwDKr932-G7dytD-Dmu1syxeKYY.woff2` |

Las URLs se obtuvieron de los bloques `/* latin */` de:

```
https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@400..700&display=swap
https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;600&display=swap
```

SHA-256:

```
4a5633a0c9c1b73abd133a56d3716c2d8df2ed03cb987346f72194aeb224f382  pixelify-sans-latin.woff2
e2291e842cf5af167122a22881a740c7f2dda7716f1e8cd76680264f4a859470  ibm-plex-sans-400-latin.woff2
```

## Notas técnicas

### Pixelify Sans es una cara variable real

`pixelify-sans-latin.woff2` contiene la tabla `fvar` con un único eje
`wght` (`min=400`, `default=400`, `max=700`) e instancias Regular/Medium/SemiBold/Bold.
Por eso el `@font-face` debe declarar `font-weight: 400 700;` y no un peso suelto.

### IBM Plex Sans: un solo archivo variable para 400–700

Google Fonts sirve para `wght@400;600` **la misma URL** en el subset latin: el archivo
es variable (`fvar` con `wght` de 100 a 700, `default=400`). Originalmente se guardaron
dos copias (`ibm-plex-sans-400-latin.woff2` e `ibm-plex-sans-600-latin.woff2`), byte a
byte idénticas, y el navegador descargaba 44,64 KiB dos veces.

Se eliminó la copia `600`. `tokens.css` declara ahora un único `@font-face` con
`font-weight: 400 700;` sobre `ibm-plex-sans-400-latin.woff2`, y el navegador instancia
el eje `wght` (400 para texto normal, 600 para `strong`/`b`). El `<link rel="preload">`
de los HTML sigue apuntando a ese mismo archivo.

### Cobertura de glifos (subset latin)

Inspeccionado con `fontTools` (v4.69.1) leyendo la tabla `cmap`:

| Glifo | Pixelify Sans latin | IBM Plex Sans latin (400–700) |
|---|---|---|
| `á é í ó ú` (U+00E1…) | ✅ | ✅ |
| `ñ` U+00F1 | ✅ | ✅ |
| `ü` U+00FC | ✅ | ✅ |
| `¿` U+00BF / `¡` U+00A1 | ✅ / ✅ | ✅ / ✅ |
| `€` U+20AC | ✅ | ✅ |
| **`₡` U+20A1 (colón)** | ❌ **ausente** | ❌ **ausente** |

**Ninguna de las dos familias incluye `₡` en el subset latin.** Es lo esperado: el
`unicode-range` de latin termina en `U+20AC` (euro), mientras que `U+20A1` cae en el
subset `latin-ext` (`U+20A0-20AB`).

Consecuencia práctica: los precios con `--ps-font-price` (IBM Plex Sans) mostrarán el
`₡` con la fuente de respaldo del sistema (p. ej. DejaVu Sans / Liberation Sans en
Linux, o la fuente por defecto en Windows/macOS), no con IBM Plex Sans. Se ve
aceptable pero no es tipográficamente consistente.

Si se quisiera resolver, habría que añadir las caras `latin-ext` (~19 KiB extra por
familia) y ampliar los `@font-face`; eso excede el presupuesto actual y queda fuera de
esta fase. URLs disponibles por si se decide después:

```
Pixelify Sans latin-ext:  https://fonts.gstatic.com/s/pixelifysans/v3/CHylV-3HFUT7aC4iv1TxGDR9JnMEi1lR.woff2
IBM Plex Sans latin-ext:  https://fonts.gstatic.com/s/ibmplexsans/v23/zYXzKVElMYYaJe8bpLHnCwDKr932-G7dytD-Dmu1syxQKYbABA.woff2
```

## Licencias

Ambas familias se distribuyen bajo **SIL Open Font License 1.1**, que permite
autoalojar, empaquetar y redistribuir las fuentes conservando el aviso de copyright:

- `OFL-PixelifySans.txt` — Copyright 2021 The Pixelify Sans Project Authors
  (https://github.com/eifetx/Pixelify-Sans)
- `OFL-IBMPlexSans.txt` — Copyright © 2017 IBM Corp. with Reserved Font Name "Plex"

Origen de los textos de licencia: `github.com/google/fonts` →
`ofl/pixelifysans/OFL.txt` y `ofl/ibmplexsans/OFL.txt`.
