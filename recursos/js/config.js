// datos públicos de conexión a la API REST de Supabase.
// la clave publicable puede ir en el front: los permisos los controlan las reglas (RLS) de la base.
const SUPABASE_URL = 'https://bfeabszncpdgwfsuqqtq.supabase.co'
const SUPABASE_KEY = 'sb_publishable_rh-dSsZAxmm9fDVMmL8qRw_NCLmU27b'

// archivo local que simula la API si la remota no responde.
const RUTA_JSON_LOCAL = './recursos/datos/productos.json'

const IMAGEN_POR_DEFECTO = './recursos/imagenes/sin-foto.svg'

export { SUPABASE_URL, SUPABASE_KEY, RUTA_JSON_LOCAL, IMAGEN_POR_DEFECTO }
