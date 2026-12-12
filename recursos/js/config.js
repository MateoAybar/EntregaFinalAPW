// datos públicos de conexión a la API REST de Supabase.
// la clave publicable puede ir en el front: los permisos los controlan las reglas (RLS) de la base.
const SUPABASE_URL = 'https://bfeabszncpdgwfsuqqtq.supabase.co'
const SUPABASE_KEY = 'sb_publishable_rh-dSsZAxmm9fDVMmL8qRw_NCLmU27b'

// archivo local que simula la API si la remota no responde.
const RUTA_JSON_LOCAL = './recursos/datos/productos.json'

const IMAGEN_POR_DEFECTO = './recursos/imagenes/sin-foto.svg'

// número de WhatsApp del negocio en formato internacional, sin + ni espacios (ej. 5493511234567).
// mientras esté vacío, el botón flotante y el envío del pedido por WhatsApp no se muestran.
const WHATSAPP_NUMERO = ''

// cantidad de cuotas en las que se divide el precio en cuotas. con 0 se muestra solo el total.
const CANTIDAD_CUOTAS = 0

export { SUPABASE_URL, SUPABASE_KEY, RUTA_JSON_LOCAL, IMAGEN_POR_DEFECTO, WHATSAPP_NUMERO, CANTIDAD_CUOTAS }
