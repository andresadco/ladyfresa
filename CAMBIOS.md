# 🍓 Lady Fresa — v6.1: Categorías personalizables (HOTFIX)

## Cambio crítico (v6.1)
Arreglado bug donde la vista de "detalle de un mes" (Historial → tocar mes) tenía una variable local `cats` que ocultaba el estado global, rompiendo el render. Ahora se llama `catTot` (totales por categoría).

## v6.0: Categorías personalizables

Las **11 categorías hardcoded** ahora viven en una tabla de Supabase y se administran desde la app.

### En la barra superior (sólo admins)
- **⚙️ Sucursales** (antes era "Admin")
- **📂 Categorías** (nuevo)

### Panel de Categorías
- Lista por sucursal (Todas / 🌐 Globales / cada sucursal)
- Cada categoría muestra: emoji, nombre, color, ámbito (Global o sucursal), cuántos gastos usa
- ✏️ Editar | ⏸ Desactivar | 🗑 Eliminar (sólo si no tiene gastos)

### Crear nueva categoría
- Nombre + clave técnica autogenerada
- 50+ emojis, 24 colores
- Ámbito: 🌐 Global o sólo una sucursal

### Migración aplicada por mí en Supabase
- Tabla `categorias` con 22 entradas (11 originales + 11 nuevas: Nómina, Renta, Mobiliario, Servicios Pro, Servicios, Permisos, Transporte, Compras varias, Ferretería, Consumo empleados, Caja chica)
- 114 gastos reclasificados de "Otros" a sus categorías reales

### Implementación técnica
- `CATS` (constante) → `cats` (estado de Supabase, con `CATS_DEFAULT` como fallback)
- `exportExcel` y `GastoRow` reciben `cats` como prop
- Realtime: canal "c-*" escucha cambios en `categorias`

## ✅ Verificado
- `vite build` compila sin errores
- Renderiza el splash inicial en entorno JSDOM sin errores de runtime

## 30-nov-2026 · Rediseño, etapa 1
- Marca Lady Fresa en todo el app: vino, logo, Lilita One y DM Sans (antes rosa y emoji).
- Entrada nueva con logo; el app lo usan Andrés, José Luis y Apolo.
- Portada de dirección: gastos de hoy, tres cifras y "Te toca a ti" (aprobar, pagar, recolectar).
- Portada de operación (Apolo): "Tu día" como lista para palomear, sin cifras del negocio.
- Registrar gasto rápido: monto, tienda (siempre se elige), proveedor; la categoría y la forma de pago se proponen con lo último de ese proveedor. Botón de guardar fijo abajo.
- Menú "Más": por pagar, tendencias, Groventia Group, ajustes, papelera y cerrar sesión.
- La fecha de "hoy" ahora es la de Ciudad de México (antes, después de las 6 pm tomaba el día siguiente).

## 30-nov-2026 · Rediseño, etapa 2
- Nota siempre a la vista en Registrar gasto (antes estaba detrás de un botón).
- Toda la app con la paleta de la marca: fuera verdes, azules, ámbar y colores por tienda o categoría; sin emojis en botones y títulos.
- Renglón de gasto nuevo: fecha legible ("lun 30 nov"), categoría, nota visible, "Sin ticket", Editar y Borrar con texto.
- Recolección: botón para aprobar de un jalón las que cuadran (las que traen faltante se revisan una por una) e historial del mes con "Ver meses anteriores".
- Venta, compra de fresa y merma: quien registra ya viene puesto (quien entró) y solo aparecen Andrés, José Luis y Apolo.
- Montos negativos como "−$150,205" y sin decimales de más.

## 30-nov-2026 · Rediseño, etapa 3
- Resumen con la venta completa: se trae cada 30 minutos del punto de venta (tabla `ventas_pos_dia`; antes del 3-nov usa el histórico de Parrot). "Queda del mes" = venta total − todos los gastos. Solo la ven los socios.
- Resumen y Tendencias en una sola sección con dos pestañas; la comparativa por tienda y la gráfica de 6 meses usan la venta completa.
- Arreglada la gráfica de "qué días se vende más" (las barras no se dibujaban).
- Quien registró un gasto puede subirle el ticket después desde la portada ("Subir ticket"), sin poder cambiar nada más.
- Portada de Groventia Group con acceso a la inversión.

## 30-nov-2026 · Rediseño, etapa 4
- Compra de fresa con el acomodo nuevo: proveedor, caja, precio (con "la última fue…"), cajas por tienda, total, y pago/fecha/quién en filas con "Cambiar"; guardar fijo abajo.
- Merma: mismas preguntas en orden (tienda, qué, cuánto, por qué) y sin "quién registra".
- Registrar gasto: opción "Todas", que reparte el monto en partes iguales entre las tiendas de Groventia (un gasto por tienda).
- Tarjeta Santander ya no genera crédito: se guarda como pagado al momento. Solo Amex lleva corte y fecha de pago.
