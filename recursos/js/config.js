// ----------------------------------------------------------------------
// config.js
//
// Qué hace: guarda los datos fijos que usa el resto del código, así se cambian en un solo lugar.
// Dónde se usa: lo importan productos.js, carrito.js, encabezado.js y destacados.js.
// ----------------------------------------------------------------------
//
// Dirección de la base de datos (Supabase) y su clave pública. Que sea pública no es un problema:
// lo que cada uno puede ver o tocar lo decide la base, no esta clave.
const SUPABASE_URL = 'https://bfeabszncpdgwfsuqqtq.supabase.co'
const SUPABASE_KEY = 'sb_publishable_rh-dSsZAxmm9fDVMmL8qRw_NCLmU27b'

// Si la base no contesta, los productos se leen de este archivo, que tiene el mismo formato.
const RUTA_JSON_LOCAL = './recursos/datos/productos.json'

const IMAGEN_POR_DEFECTO = './recursos/imagenes/sin-foto.svg'

// WhatsApp del negocio, con código de país y sin + ni espacios.
// Si se deja vacío, el botón de WhatsApp y el envío del pedido no aparecen.
const WHATSAPP_NUMERO = '5493513030297'

// Hasta cuándo valen las promos de Navidad (hora de Argentina).
const FIN_PROMOS = '2026-12-31T23:59:59-03:00'

// El día de Navidad, para la cuenta regresiva del banner.
const NAVIDAD = '2026-12-25T00:00:00-03:00'

export { SUPABASE_URL, SUPABASE_KEY, RUTA_JSON_LOCAL, IMAGEN_POR_DEFECTO, WHATSAPP_NUMERO, FIN_PROMOS, NAVIDAD }
