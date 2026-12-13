// lógica pura del panel de gestión: no toca el DOM ni la red, así se puede probar con node:test.
import { descuentoCarteras } from '../promos.js'

// el precio de lista (tarjeta) es el de contado + 32 %, igual que en la planilla del negocio.
const RECARGO_LISTA = 0.32

const ESTADOS_VENTA = ['pendiente', 'confirmada', 'pagada', 'enviada', 'entregada', 'cancelada']
const MEDIOS_PAGO = ['efectivo', 'transferencia', 'tarjeta']
const CANALES = ['whatsapp', 'instagram', 'local', 'web', 'otro']
const METODOS_ENVIO = ['retiro', 'moto', 'correo', 'otro']
const CATEGORIAS_GASTO = ['alquiler', 'servicios', 'sueldos', 'publicidad', 'envios', 'impuestos', 'insumos', 'otros']

function redondear(valor) {
    return Math.round((Number(valor) || 0) * 100) / 100
}

function precioListaDesdeContado(contado, recargo = RECARGO_LISTA) {
    const numero = Number(contado)
    if (!Number.isFinite(numero) || numero < 0) return null
    return Math.round(numero * (1 + recargo))
}

// precio unitario según el medio de pago: con tarjeta, el de lista; en efectivo o transferencia, el de contado.
function precioPorMedio(producto, medioPago) {
    const contado = Number(producto?.precio_contado) || 0
    if (medioPago !== 'tarjeta') return contado
    const lista = Number(producto?.precio_lista)
    return lista > 0 ? lista : precioListaDesdeContado(contado)
}

// porcentaje de ganancia sobre el precio de venta. null si falta el costo o el precio.
function margen(precio, costo) {
    const p = Number(precio)
    const c = Number(costo)
    if (!(p > 0) || costo === null || costo === undefined || costo === '' || !Number.isFinite(c)) return null
    return Math.round(((p - c) / p) * 1000) / 10
}

// lineas: [{ categoria, precio, cantidad }]. promoCarteras: { activa, hasta } o null.
function totalesVenta(lineas, { costoEnvio = 0, descuentoExtra = 0, promoCarteras = null, fecha = new Date() } = {}) {
    const subtotal = lineas.reduce((total, linea) => total + (Number(linea.precio) || 0) * (Number(linea.cantidad) || 0), 0)
    let descuentoPromo = 0
    if (promoCarteras && promoCarteras.activa) {
        const finPromo = promoCarteras.hasta ? `${promoCarteras.hasta}T23:59:59-03:00` : null
        descuentoPromo = descuentoCarteras(lineas, fecha, finPromo)
    }
    const extra = Math.max(Number(descuentoExtra) || 0, 0)
    const descuento = Math.min(descuentoPromo + extra, subtotal)
    const envio = Math.max(Number(costoEnvio) || 0, 0)
    return {
        subtotal: redondear(subtotal),
        descuentoPromo: redondear(descuentoPromo),
        descuento: redondear(descuento),
        envio: redondear(envio),
        total: redondear(Math.max(subtotal - descuento + envio, 0))
    }
}

// errores de una venta antes de mandarla. Devuelve un objeto campo → mensaje (vacío si está bien).
function validarVenta(venta) {
    const errores = {}
    if (!venta.cliente_nombre || venta.cliente_nombre.trim().length < 2) errores.cliente_nombre = 'Escribí el nombre del cliente.'
    if (!MEDIOS_PAGO.includes(venta.medio_pago)) errores.medio_pago = 'Elegí el medio de pago.'
    if (!Array.isArray(venta.items) || venta.items.length === 0) errores.items = 'Agregá al menos un producto.'
    else if (venta.items.some((item) => !(item.cantidad > 0))) errores.items = 'Hay una cantidad inválida.'
    else if (venta.items.some((item) => item.stock !== undefined && item.cantidad > item.stock)) errores.items = 'Hay un producto con menos stock que la cantidad pedida.'
    if (venta.cliente_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(venta.cliente_email)) errores.cliente_email = 'El correo no es válido.'
    return errores
}

// junta en una sola línea los productos repetidos (misma variante).
function agregarItem(items, nuevo) {
    const existente = items.find((item) => item.variante_id === nuevo.variante_id)
    if (!existente) return [...items, { ...nuevo }]
    return items.map((item) => (item.variante_id === nuevo.variante_id
        ? { ...item, cantidad: item.cantidad + nuevo.cantidad }
        : item))
}

// resumen de un período. ventas con sus venta_items; gastos y compras con su monto/total.
function resumenFinanzas(ventas = [], gastos = [], compras = []) {
    const validas = ventas.filter((venta) => venta.estado !== 'cancelada')
    const sumar = (lista, campo) => lista.reduce((total, fila) => total + (Number(fila[campo]) || 0), 0)
    const ingresos = sumar(validas, 'total')
    const subtotal = sumar(validas, 'subtotal')
    const descuentos = sumar(validas, 'descuento')
    const envios = sumar(validas, 'costo_envio')
    const items = validas.flatMap((venta) => venta.venta_items || [])
    const costoMercaderia = items.reduce((total, item) => total + (Number(item.costo_unitario) || 0) * (Number(item.cantidad) || 0), 0)
    const unidades = items.reduce((total, item) => total + (Number(item.cantidad) || 0), 0)
    const ventaNeta = subtotal - descuentos
    const gananciaBruta = ventaNeta - costoMercaderia
    const totalGastos = sumar(gastos, 'monto')
    const totalCompras = sumar(compras, 'total')
    const porMedio = {}
    validas.forEach((venta) => {
        porMedio[venta.medio_pago] = (porMedio[venta.medio_pago] || 0) + (Number(venta.total) || 0)
    })
    const porCategoria = {}
    items.forEach((item) => {
        const clave = item.categoria || 'sin categoría'
        porCategoria[clave] = (porCategoria[clave] || 0) + (Number(item.precio_unitario) || 0) * (Number(item.cantidad) || 0)
    })
    return {
        cantidadVentas: validas.length,
        canceladas: ventas.length - validas.length,
        unidades,
        ingresos: redondear(ingresos),
        descuentos: redondear(descuentos),
        envios: redondear(envios),
        ventaNeta: redondear(ventaNeta),
        costoMercaderia: redondear(costoMercaderia),
        gananciaBruta: redondear(gananciaBruta),
        margenBruto: ventaNeta > 0 ? Math.round((gananciaBruta / ventaNeta) * 1000) / 10 : null,
        ticketPromedio: validas.length ? redondear(ingresos / validas.length) : 0,
        gastos: redondear(totalGastos),
        compras: redondear(totalCompras),
        resultado: redondear(gananciaBruta - totalGastos),
        porMedio,
        porCategoria
    }
}

// valor del stock: a costo (si se conoce) y a precio de contado.
function valorStock(productos = []) {
    let unidades = 0
    let aCosto = 0
    let aContado = 0
    let sinCosto = 0
    productos.forEach((producto) => {
        const stock = (producto.variantes || []).reduce((total, variante) => total + (Number(variante.stock) || 0), 0)
        unidades += stock
        aContado += stock * (Number(producto.precio_contado) || 0)
        const costo = costoDe(producto)
        if (costo === null) {
            if (stock > 0) sinCosto += 1
        } else {
            aCosto += stock * costo
        }
    })
    return { unidades, aCosto: redondear(aCosto), aContado: redondear(aContado), productosSinCosto: sinCosto }
}

// PostgREST devuelve la relación 1 a 1 como objeto o como lista según la versión: se aceptan las dos.
function costoDe(producto) {
    const relacion = producto?.producto_costos
    const fila = Array.isArray(relacion) ? relacion[0] : relacion
    if (!fila || fila.precio_costo === null || fila.precio_costo === undefined) return null
    return Number(fila.precio_costo)
}

function variantesConStockBajo(productos = [], umbral = 1) {
    return productos
        .filter((producto) => producto.activo)
        .flatMap((producto) => (producto.variantes || []).map((variante) => ({ ...variante, producto })))
        .filter((variante) => variante.stock <= umbral)
        .sort((a, b) => a.stock - b.stock || a.producto.nombre.localeCompare(b.producto.nombre, 'es'))
}

// campos que cambiaron entre dos versiones de un registro (para la auditoría).
const CAMPOS_IGNORADOS = ['updated_at', 'created_at']
function diferencias(antes, despues) {
    if (!antes || !despues) return []
    const campos = new Set([...Object.keys(antes), ...Object.keys(despues)])
    return [...campos]
        .filter((campo) => !CAMPOS_IGNORADOS.includes(campo))
        .filter((campo) => JSON.stringify(antes[campo]) !== JSON.stringify(despues[campo]))
        .map((campo) => ({ campo, antes: antes[campo], despues: despues[campo] }))
}

// texto CSV con ; (lo abre bien Excel en español) y comillas cuando hace falta.
function aCSV(filas, columnas) {
    const celda = (valor) => {
        const texto = valor === null || valor === undefined ? '' : String(valor)
        return /[";\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto
    }
    const encabezado = columnas.map((columna) => celda(columna.titulo)).join(';')
    const cuerpo = filas.map((fila) => columnas.map((columna) => celda(columna.valor(fila))).join(';'))
    return [encabezado, ...cuerpo].join('\r\n')
}

// '2026-12' → inicio y fin del mes en hora de Argentina, listos para filtrar en la API.
function rangoMes(mes) {
    const coincide = /^(\d{4})-(\d{2})$/.exec(mes || '')
    if (!coincide) return null
    const anio = Number(coincide[1])
    const numeroMes = Number(coincide[2])
    if (numeroMes < 1 || numeroMes > 12) return null
    const siguiente = numeroMes === 12 ? `${anio + 1}-01` : `${anio}-${String(numeroMes + 1).padStart(2, '0')}`
    return {
        desde: `${mes}-01T00:00:00-03:00`,
        hasta: `${siguiente}-01T00:00:00-03:00`,
        desdeFecha: `${mes}-01`,
        hastaFecha: `${siguiente}-01`
    }
}

function mesActual(fecha = new Date()) {
    const partes = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Cordoba', year: 'numeric', month: '2-digit' }).formatToParts(fecha)
    const valor = (tipo) => partes.find((parte) => parte.type === tipo).value
    return `${valor('year')}-${valor('month')}`
}

function telefonoParaWhatsapp(telefono) {
    const digitos = String(telefono || '').replace(/\D/g, '')
    if (digitos.length < 8) return null
    if (digitos.startsWith('54')) return digitos
    const sinCero = digitos.replace(/^0/, '')
    return `549${sinCero.replace(/^(\d{2,4})15/, '$1')}`
}

export {
    RECARGO_LISTA,
    ESTADOS_VENTA,
    MEDIOS_PAGO,
    CANALES,
    METODOS_ENVIO,
    CATEGORIAS_GASTO,
    precioListaDesdeContado,
    precioPorMedio,
    margen,
    totalesVenta,
    validarVenta,
    agregarItem,
    resumenFinanzas,
    valorStock,
    costoDe,
    variantesConStockBajo,
    diferencias,
    aCSV,
    rangoMes,
    mesActual,
    telefonoParaWhatsapp
}
