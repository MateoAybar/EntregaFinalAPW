// ----------------------------------------------------------------------
// promos.js
//
// Qué hace: calcula la promo de carteras, la cuenta regresiva y arma el mensaje del pedido para WhatsApp.
// Dónde se usa: lo importan carrito.js (carrito y confirmación) y destacados.js (banner del inicio).
// ----------------------------------------------------------------------
// No toca la página ni el navegador: recibe datos y devuelve resultados, así los tests lo pueden probar.

const CATEGORIA_CARTERAS = 'carteras y bolsos'

// Promo carteras: si llevás 2, la más barata tiene 10 % off; si llevás 3 o más, todas tienen 10 % off.
// Recibe las líneas del carrito y devuelve cuántos pesos se descuentan.
function descuentoCarteras(lineas, fecha = new Date(), finPromo = null) {
    if (finPromo && fecha > new Date(finPromo)) return 0

    // Una entrada por cada unidad, para poder encontrar la más barata.
    const precios = lineas
        .filter((linea) => linea.categoria === CATEGORIA_CARTERAS)
        .flatMap((linea) => Array.from({ length: linea.cantidad }, () => Number(linea.precio) || 0))

    if (precios.length < 2) return 0
    if (precios.length === 2) return Math.round(Math.min(...precios) * 0.1)
    return Math.round(precios.reduce((total, precio) => total + precio, 0) * 0.1)
}

// Cuántos días, horas y minutos faltan para una fecha. Si ya pasó, todo vuelve en cero.
function tiempoRestante(destino, ahora = new Date()) {
    const milisegundos = Math.max(0, new Date(destino) - ahora)
    const minutosTotales = Math.floor(milisegundos / 60000)
    return {
        dias: Math.floor(minutosTotales / 1440),
        horas: Math.floor((minutosTotales % 1440) / 60),
        minutos: minutosTotales % 60
    }
}

// Arma el texto del pedido que se manda por WhatsApp: número, prendas, promo, envío, total y datos de entrega.
function armarMensajeWhatsapp(pedido) {
    const formato = (valor) => `$ ${Math.round(valor).toLocaleString('es-AR')}`
    const pagos = { efectivo: 'Efectivo', transferencia: 'Transferencia', tarjeta: 'Tarjeta' }

    const lineas = [
        `Hola CBA.URBAN, quiero confirmar el pedido ${pedido.numero}:`,
        '',
        ...pedido.articulos.map((articulo) => `- ${articulo.nombre} (talle ${articulo.talle}, color ${articulo.color}) x${articulo.cantidad}: ${formato(articulo.precio * articulo.cantidad)}`),
        '',
        `Subtotal: ${formato(pedido.subtotal)}`
    ]

    if (pedido.descuento > 0) lineas.push(`Promo carteras: -${formato(pedido.descuento)}`)
    lineas.push(`Envío: ${formato(pedido.envio)}`)
    lineas.push(`Total: ${formato(pedido.total)}`)
    lineas.push('')
    lineas.push(`Pago: ${pagos[pedido.medioPago] || pedido.medioPago}`)
    lineas.push(`Nombre: ${pedido.nombre}`)
    lineas.push(`Teléfono: ${pedido.telefono}`)
    lineas.push(`Entrega: ${pedido.direccion} (CP ${pedido.codigoPostal})`)

    return lineas.join('\n')
}

function enlaceWhatsapp(numero, mensaje) {
    return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`
}

export { CATEGORIA_CARTERAS, descuentoCarteras, tiempoRestante, armarMensajeWhatsapp, enlaceWhatsapp }
