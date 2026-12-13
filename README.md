# CBA.URBAN

Tienda web de **CBA.URBAN**, negocio de ropa urbana de Córdoba. Catálogo con stock real, carrito con promociones y pedidos que se confirman por WhatsApp.

Entrega final de **Aplicaciones Web 1** (Colegio Universitario IES Siglo 21). Alumno: Mateo Aybar.

- Sitio publicado: https://mateoaybar.github.io/EntregaFinalAPW/
- Repositorio: https://github.com/MateoAybar/EntregaFinalAPW

## Páginas

| Página | Archivo | Qué hace |
| --- | --- | --- |
| Inicio | `index.html` | Banner de promos, carruseles por categoría, cómo comprar |
| Catálogo | `catalogo.html` | Productos de la API con filtros por categoría, talle, precio y orden |
| Producto | `producto.html` | Ficha con talles y colores según stock |
| Precios de contado | `ofertas.html` | Prendas con mayor ahorro pagando en efectivo |
| Carrito | `carrito.html` | Líneas, promo carteras, envío y datos de entrega |
| Confirmación | `confirmacion.html` | Resumen y envío del pedido por WhatsApp |
| Contacto | `contacto.html` | Formulario validado en HTML y JavaScript |
| Mi cuenta | `perfil.html` | Datos y pedidos guardados en `localStorage` |

## Estructura

```
index.html y demás páginas    en la raíz del proyecto
recursos/
  datos/productos.json        copia del catálogo con el mismo formato que la API (respaldo)
  estilos/                    base.css compartido + un CSS por página (nomenclatura BEM)
  fuentes/                    Anton y Archivo (licencia SIL OFL)
  imagenes/
  js/                         módulos ES (import/export)
tests/                        tests con node:test
docs/                         informes de las etapas anteriores
.github/workflows/ci-cd.yml   integración y despliegue continuo
```

## Datos

Los productos se leen con `fetch` desde la API REST de Supabase (`productos.js`). Si la API no responde, el `catch` carga `recursos/datos/productos.json`, que tiene el mismo formato. Las reglas de acceso de la base solo dejan leer productos activos; los costos, el stock interno y las deudas son privados.

## Panel de gestión (`admin.html`)

Panel interno para el dueño y los vendedores. No está enlazado desde la tienda y pide iniciar sesión con una cuenta de Supabase.

| Sección | Qué hace | Quién la ve |
| --- | --- | --- |
| Resumen | Ventas del mes, ganancia, envíos pendientes, stock y prendas para reponer | Todos |
| Productos | Alta, edición, fotos, precios, costos, talles y colores; mostrar u ocultar en la tienda | Todos (editar: administrador) |
| Stock | Stock por variante, ajustes manuales e historial de movimientos | Todos (ajustar: administrador) |
| Ventas | Registrar ventas de WhatsApp, Instagram o el local; el stock se descuenta solo y vuelve si se cancela | Todos |
| Envíos | Pedidos para despachar o retirar, código de seguimiento y tarifas | Todos (tarifas: administrador) |
| Compras | Mercadería de proveedores: suma stock y actualiza costos | Administrador |
| Finanzas | Resultado del mes, gastos y planilla de deudas | Administrador |
| Promociones | Alta y vigencia de promos | Administrador |
| Usuarios | Crear cuentas y asignar roles | Administrador |
| Auditoría | Quién cambió qué y cuándo | Administrador |

Roles: `admin`, `vendedor` y `pendiente` (toda cuenta nueva, sin acceso). Los permisos los controla la base con reglas RLS y funciones (`registrar_venta`, `cambiar_estado_venta`, `registrar_compra`, `listar_usuarios`, `cambiar_rol`), no el navegador. La lógica de cálculo del panel está en `recursos/js/admin/calculos.js` y tiene sus tests en `tests/admin.test.js`.

## Cómo correrlo

```bash
npm install      # solo hace falta para el servidor de desarrollo
npm run dev      # abre el sitio con five-server
npm test         # corre los tests (no necesita instalar nada)
npm run test:cobertura
npm run validar:html
```

## CI/CD

El workflow `.github/workflows/ci-cd.yml` se ejecuta en cada push y pull request:

1. **Tests** con `node --test`: unitarios (promos, filtros, carrito, validaciones, adaptador de la API, cálculos del panel) y de integración (carga de productos con `fetch` simulado y respaldo con el JSON).
2. **Validación del HTML** con `html-validate`.
3. **Publicación en GitHub Pages**, solo si los dos pasos anteriores pasan y el cambio está en `master`.
