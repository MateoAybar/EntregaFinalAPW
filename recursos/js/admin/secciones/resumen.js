import { api } from '../api.js'
import { h, vaciar, precio, fechaHora, tabla, tarjetaDato, insignia, capitalizar } from '../ui.js'
import { cargarCatalogo, nombreProducto, textoVariante } from '../datos.js'
import { resumenFinanzas, valorStock, variantesConStockBajo, rangoMes, mesActual } from '../calculos.js'

const TIPO_ESTADO = { pendiente: 'alerta', confirmada: 'neutra', pagada: 'ok', enviada: 'info', entregada: 'ok', cancelada: 'peligro' }

function insigniaEstado(estado) {
    return insignia(capitalizar(estado), TIPO_ESTADO[estado] || 'neutra')
}

export default {
    id: 'resumen',
    titulo: 'Resumen',
    icono: '◧',
    async render(contenedor, contexto) {
        const rango = rangoMes(mesActual())
        const [productos, ventasMes, ultimas, porEnviar] = await Promise.all([
            cargarCatalogo(true),
            api(`ventas?select=id,total,subtotal,descuento,costo_envio,estado,medio_pago,venta_items(cantidad,precio_unitario,costo_unitario,categoria)&fecha=gte.${encodeURIComponent(rango.desde)}&fecha=lt.${encodeURIComponent(rango.hasta)}`),
            api('ventas?select=id,fecha,cliente_nombre,total,estado,medio_pago&order=fecha.desc&limit=6'),
            api('ventas?select=id&estado=in.(confirmada,pagada)&envio_metodo=neq.retiro')
        ])
        const finanzas = resumenFinanzas(ventasMes)
        const stock = valorStock(productos)
        const bajos = variantesConStockBajo(productos, 1)
        const activos = productos.filter((producto) => producto.activo).length
        const nombreMes = new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${rango.desdeFecha}T12:00:00Z`))

        vaciar(contenedor,
            h('div', { class: 'seccion-panel__cabecera' },
                h('h1', { id: 'titulo-resumen', class: 'seccion-panel__titulo' }, 'Resumen'),
                h('p', { class: 'seccion-panel__bajada' }, `Hola, ${contexto.nombre}. Así viene ${nombreMes}.`)),
            h('div', { class: 'datos-panel' },
                tarjetaDato('Vendido en el mes', precio(finanzas.ingresos), `${finanzas.cantidadVentas} ventas · ${finanzas.unidades} prendas`),
                tarjetaDato('Ticket promedio', precio(finanzas.ticketPromedio)),
                contexto.esAdmin ? tarjetaDato('Ganancia bruta', precio(finanzas.gananciaBruta), finanzas.margenBruto === null ? 'Sin ventas todavía' : `Margen ${finanzas.margenBruto} %`) : null,
                tarjetaDato('Envíos por despachar', String(porEnviar.length), porEnviar.length ? 'Ver en Envíos' : 'Todo al día'),
                tarjetaDato('Stock', `${stock.unidades} prendas`, `${activos} productos activos`),
                contexto.esAdmin ? tarjetaDato('Stock valorizado a costo', precio(stock.aCosto), stock.productosSinCosto ? `${stock.productosSinCosto} productos con stock sin costo cargado` : `A precio de contado: ${precio(stock.aContado)}`) : null),
            h('div', { class: 'columnas-panel' },
                h('section', { class: 'bloque-panel', 'aria-labelledby': 'titulo-ultimas' },
                    h('div', { class: 'bloque-panel__cabecera' },
                        h('h2', { id: 'titulo-ultimas' }, 'Últimas ventas'),
                        h('a', { class: 'boton boton--secundario', href: '#/ventas' }, 'Ir a ventas')),
                    tabla({
                        titulo: 'Últimas ventas',
                        vacio: 'Todavía no hay ventas cargadas. Las ventas se registran desde la sección Ventas.',
                        filas: ultimas,
                        columnas: [
                            { titulo: 'N.º', valor: (venta) => `#${venta.id}` },
                            { titulo: 'Fecha', valor: (venta) => fechaHora(venta.fecha) },
                            { titulo: 'Cliente', valor: (venta) => venta.cliente_nombre },
                            { titulo: 'Total', clase: 'numero', valor: (venta) => precio(venta.total) },
                            { titulo: 'Estado', valor: (venta) => insigniaEstado(venta.estado) }
                        ]
                    })),
                h('section', { class: 'bloque-panel', 'aria-labelledby': 'titulo-bajos' },
                    h('div', { class: 'bloque-panel__cabecera' },
                        h('h2', { id: 'titulo-bajos' }, `Para reponer (${bajos.length})`),
                        h('a', { class: 'boton boton--secundario', href: '#/stock' }, 'Ir a stock')),
                    h('p', { class: 'bloque-panel__nota' }, 'Variantes de productos activos con 1 unidad o sin stock.'),
                    tabla({
                        titulo: 'Variantes para reponer',
                        vacio: 'No hay variantes con stock bajo.',
                        filas: bajos.slice(0, 12),
                        columnas: [
                            { titulo: 'Producto', valor: (variante) => nombreProducto(variante.producto) },
                            { titulo: 'Variante', valor: (variante) => textoVariante(variante) },
                            { titulo: 'Stock', clase: 'numero', valor: (variante) => insignia(String(variante.stock), variante.stock === 0 ? 'peligro' : 'alerta') }
                        ]
                    }))))
    }
}

export { insigniaEstado }
