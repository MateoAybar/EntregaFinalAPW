import { SUPABASE_URL, SUPABASE_KEY, RUTA_JSON_LOCAL, IMAGEN_POR_DEFECTO } from './config.js'

const ORDEN_TALLES = ['ÚNICO', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL']

// Ordena los talles como los ordenaría una persona: primero S, M, L... y después los números de menor a mayor.
function ordenarTalles(talles) {
    return [...talles].sort((a, b) => {
        const indiceA = ORDEN_TALLES.indexOf(String(a).toUpperCase())
        const indiceB = ORDEN_TALLES.indexOf(String(b).toUpperCase())

        if (indiceA !== -1 && indiceB !== -1) return indiceA - indiceB
        if (indiceA !== -1) return -1
        if (indiceB !== -1) return 1
        return Number(a) - Number(b)
    })
}

// Pasa los nombres de MAYÚSCULAS a formato título: "JEAN MOM DESGASTE" queda "Jean Mom Desgaste".
function formatearNombre(texto) {
    return String(texto || '')
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/(^|[\s(\-/])(\p{L})/gu, (coincidencia, separador, letra) => separador + letra.toUpperCase())
}

// La base devuelve cada producto con sus talles y colores en un formato propio. Esta función lo
// traduce al formato que usa la tienda. El JSON de respaldo tiene la misma forma, así que sirve para los dos.
function adaptarProductoApi(fila) {
    const variantes = (fila.variantes || [])
        .filter((variante) => variante.stock > 0)
        .map((variante) => ({
            talle: variante.talle,
            color: formatearNombre(variante.color),
            stock: variante.stock
        }))

    return {
        id: String(fila.id),
        nombre: formatearNombre(fila.nombre),
        categoria: String(fila.categoria || 'general').toLowerCase(),
        descripcion: fila.descripcion || '',
        imagen: fila.imagen_url || IMAGEN_POR_DEFECTO,
        precio: Number(fila.precio_contado) || 0,
        precioCuota: Number(fila.precio_cuota) || null,
        precioLista: Number(fila.precio_lista) || null,
        variantes,
        talles: ordenarTalles([...new Set(variantes.map((variante) => variante.talle))]),
        colores: [...new Set(variantes.map((variante) => variante.color))]
    }
}

async function cargarDesdeApi() {
    const parametros = new URLSearchParams({
        select: 'id,nombre,categoria,descripcion,imagen_url,precio_contado,precio_cuota,precio_lista,variantes(talle,color,stock)',
        activo: 'eq.true',
        order: 'nombre.asc'
    })

    const respuesta = await fetch(`${SUPABASE_URL}/rest/v1/productos?${parametros}`, {
        headers: { apikey: SUPABASE_KEY },
        // Si la base tarda más de 8 segundos, cortamos el pedido y pasamos al respaldo.
        signal: AbortSignal.timeout(8000)
    })

    if (!respuesta.ok) {
        throw new Error(`La API respondió con el estado ${respuesta.status}`)
    }

    const filas = await respuesta.json()

    if (!Array.isArray(filas)) {
        throw new Error('La API no devolvió una lista de productos.')
    }

    // Solo mostramos productos que tengan stock en al menos un talle y color.
    return filas.map(adaptarProductoApi).filter((producto) => producto.variantes.length > 0)
}

async function cargarDesdeJson() {
    const respuesta = await fetch(RUTA_JSON_LOCAL)

    if (!respuesta.ok) {
        throw new Error(`No se pudieron cargar los productos: ${respuesta.status}`)
    }

    const filas = await respuesta.json()

    if (!Array.isArray(filas)) {
        throw new Error('El archivo de productos no contiene una lista válida.')
    }

    return filas.map(adaptarProductoApi).filter((producto) => producto.variantes.length > 0)
}

// Esta es la función que usan todas las páginas para traer los productos:
// primero prueba con la base online (fetch) y, si algo falla, el catch carga el JSON local.
async function cargarProductos() {
    try {
        return await cargarDesdeApi()
    } catch (error) {
        console.warn('No se pudo usar la API, se cargan los productos del JSON local.', error)
        return cargarDesdeJson()
    }
}

export { cargarProductos, adaptarProductoApi, ordenarTalles, formatearNombre }
