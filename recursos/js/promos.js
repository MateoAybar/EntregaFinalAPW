// promociones y mensaje de WhatsApp. son funciones puras: reciben datos y devuelven resultados,
// sin tocar el DOM ni el almacenamiento, así se pueden probar con node:test.

const CATEGORIA_CARTERAS = 'carteras y bolsos'

// promo carteras: con 2 unidades, 10 % off en la más barata; con 3 o más, 10 % off en todas.
// recibe líneas { categoria, precio, cantidad } y devuelve el descuento en pesos (entero).
function descuentoCarteras(lineas, fecha = new Date(), finPromo = null) {
    if (finPromo && fecha > new Date(finPromo)) return 0

    // una entrada por unidad, para poder elegir la más barata.
    const precios = lineas
        .filter((linea) => linea.categoria === CATEGORIA_CARTERAS)
        .flatMap((linea) => Array.from({ length: linea.cantidad }, () => Number(linea.precio) || 0))

    if (precios.length < 2) return 0
    if (precios.length === 2) return Math.round(Math.max(...precios) * 0.1)
    return Math.round(precios.reduce((total, precio) => total + precio, 0) * 0.1)
}

// días, horas y minutos que faltan hasta una fecha. todo en 0 si ya pasó.
function tiempoRestante(destino, ahora = new Date()) {
    const milisegundos = Math.max(0, new Date(destino) - ahora)
    const minutosTotales = Math.floor(milisegundos / 60000)
    return {
        dias: Math.floor(minutosTotales / 1440),
        horas: Math.floor((minutosTotales % 1440) / 60),
        minutos: minutosTotales % 60
    }
}

// texto del pedido para mandar por WhatsApp.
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
