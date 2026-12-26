# Qué cocino hoy

App web instalable (PWA) para elegir qué cocinar según los ingredientes y utensilios que hay en la cocina.

- Marca lo que tienes en **Mi cocina** y la app sugiere recetas que puedes hacer ya o a las que les faltan 1 o 2 ingredientes.
- Filtros por momento del día, tipo de plato, dificultad, origen y porciones.
- Favoritas, historial de lo cocinado (lo reciente baja en la lista) y recetas ocultas.
- Lista de alimentos que no se comen (alergias) y aviso o filtro para lactosa.
- Fotos propias de cada plato, guardadas en el celular.
- Funciona sin internet una vez instalada.

## Instalar en Android

1. Abre la página de GitHub Pages en **Chrome**.
2. Menú ⋮ → **Agregar a pantalla de inicio** (o **Instalar app**).

Los datos (lista, historial, fotos) se guardan solo en ese celular. Usa **Ajustes → Respaldo** de vez en cuando.

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html` | Estructura y estilos |
| `app.js` | Lógica de la app |
| `recetas.json` | Catálogo de ingredientes, utensilios y recetas |
| `sw.js` | Service worker para uso sin internet |
| `manifest.webmanifest`, `icon-*` | Datos para instalarla como app |

## Agregar una receta

Añade un objeto en `recetas` dentro de `recetas.json`:

```json
{"id":"mi_receta","n":"Nombre","m":["almuerzo"],"t":"pollo","d":1,"min":30,"p":2,"co":1,
 "i":[["pollo",400,"g"],["tomate",2,"und"],["cilantro",1,"cda",1,"opcional y con nota"]],
 "s":["Paso 1","Paso 2"]}
```

- `m`: momentos (`desayuno`, `almuerzo`, `cena`, `picar`). `t`: tipo. `d`: dificultad 1–3. `p`: porciones base. `co`: 1 si es colombiana. `u`: utensilios requeridos (`horno`, `licuadora`).
- Cada ingrediente: `[id, cantidad o null, unidad, opcional (1), nota]`. El `id` debe existir en `ingredientes`.

Al cambiar archivos, sube la versión de `CACHE` en `sw.js` para que los celulares reciban la actualización.
