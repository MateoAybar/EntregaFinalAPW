// ----------------------------------------------------------------------
// carrito.js
//
// Qué hace: maneja todo lo que pasa desde que elegís una prenda hasta que mandás el pedido.
// Dónde se usa: producto.html (la ficha), carrito.html y confirmacion.html. Se fija qué página está abierta y hace solo lo de esa página.
// Usa: productos.js (traer productos), funciones.js, validaciones.js, promos.js y config.js.
//
// Cómo funciona:
//   1. En la FICHA: muestra el producto, deja elegir color y talle según el stock y lo agrega al carrito.
//   2. En el CARRITO: lista las prendas, aplica la promo, calcula envío y total según el medio de pago y valida los datos de entrega.
//   3. En la CONFIRMACIÓN: muestra el resumen, arma el mensaje y abre WhatsApp, y guarda el pedido en "Mi cuenta".
// ----------------------------------------------------------------------
import { cargarProductos } from './productos.js'
import {
    obtenerCarrito,
    guardarCarrito,
    vaciarCarrito,
    renderizarDetalleProducto,
    renderizarCatalogo,
    obtenerIdProductoSeleccionado,
    escaparHTML,
    formatearPrecio,
    stockDisponible,
    precioSegunPago,
    calcularSubtotal
} from './funciones.js'
import {
    validarNombre,
    validarTelefono,
    validarDireccion,
    validarCodigoPostal,
    validarFormulario,
    validarAlCorregir
} from './validaciones.js'
import { actualizarContador } from './encabezado.js'
import { conectarGrilla } from './tarjetas.js'
import { descuentoCarteras, armarMensajeWhatsapp, enlaceWhatsapp } from './promos.js'
import { WHATSAPP_NUMERO, FIN_PROMOS } from './config.js'

const COSTO_ENVIO_FIJO = 3500

const contenedorDetalle = document.getElementById('contenedor-detalle-producto')
const contenedorCarrito = document.getElementById('contenedor-carrito')
const confirmacionCompra = document.getElementById('confirmacion-compra')

let productosUrban = []
let productosCargados = false

// La confirmación no necesita traer los productos: usa el pedido que quedó guardado.
if (contenedorDetalle || contenedorCarrito) {
    try {
        productosUrban = await cargarProductos()
        productosCargados = true
    } catch (error) {
        console.error(error)
        const contenedor = contenedorCarrito || contenedorDetalle
        contenedor.innerHTML = '<p class="ficha__aviso" role="alert">No se pudieron cargar los productos. Revisá tu conexión y recargá la página.</p>'
    }
}

function mostrarDialogo(titulo, mensaje) {
    const dialogo = document.getElementById('dialogo')
    if (!dialogo) return
    document.getElementById('dialogo-titulo').textContent = titulo
    document.getElementById('dialogo-texto').textContent = mensaje
    dialogo.showModal()
}

// Cuántas unidades de ese color y talle ya están en el carrito (para no pasarse del stock).
function cantidadEnCarrito(id, color, talle) {
    return obtenerCarrito()
        .filter((item) => item.id === id && item.color === color && item.talle === talle)
        .reduce((total, item) => total + item.cantidad, 0)
}

// FICHA DEL PRODUCTO

if (contenedorDetalle && productosCargados) {
    const producto = productosUrban.find((item) => item.id === obtenerIdProductoSeleccionado())

    if (!producto) {
        contenedorDetalle.innerHTML = `
            <div class="aviso">
                <h1 class="aviso__titulo">Prenda no encontrada</h1>
                <p>Puede que ya no tenga stock. Buscá otra en el catálogo.</p>
                <p class="aviso__acciones"><a class="boton boton--primario" href="./catalogo.html">Ver catálogo</a></p>
            </div>
        `
    } else {
        renderizarDetalleProducto(contenedorDetalle, producto)
        activarFormularioCompra(producto)
    }
}

function activarFormularioCompra(producto) {
    const formCompra = contenedorDetalle.querySelector('.ficha__formulario')
    const radiosColor = [...formCompra.elements.color.length ? formCompra.elements.color : [formCompra.elements.color]]
    const radiosTalle = [...formCompra.elements.talle.length ? formCompra.elements.talle : [formCompra.elements.talle]]
    const inputCantidad = document.getElementById('input-cantidad')
    const textoStock = document.getElementById('stock-detalle')
    const errorCompra = document.getElementById('error-compra')

    const colorElegido = () => radiosColor.find((radio) => radio.checked)?.value
    const talleElegido = () => radiosTalle.find((radio) => radio.checked)?.value

    // Cuando cambiás el color, solo quedan habilitados los talles que tienen stock en ese color.
    function actualizarTalles() {
        const tallesDelColor = producto.variantes
            .filter((variante) => variante.color === colorElegido())
            .map((variante) => variante.talle)

        radiosTalle.forEach((radio) => {
            radio.disabled = !tallesDelColor.includes(radio.value)
            radio.closest('.opcion').hidden = radio.disabled
            if (radio.disabled) radio.checked = false
        })

        const disponibles = radiosTalle.filter((radio) => !radio.disabled)
        if (disponibles.length === 1) disponibles[0].checked = true
        actualizarStock()
    }

    function actualizarStock() {
        errorCompra.textContent = ''

        if (!talleElegido()) {
            textoStock.textContent = 'Elegí un talle para ver el stock.'
            inputCantidad.removeAttribute('max')
            return
        }

        const stock = stockDisponible(producto, colorElegido(), talleElegido())
        if (stock === null) {
            textoStock.textContent = 'Disponible'
            inputCantidad.removeAttribute('max')
            return
        }

        const disponible = stock - cantidadEnCarrito(producto.id, colorElegido(), talleElegido())
        textoStock.textContent = disponible > 0
            ? `${disponible} ${disponible === 1 ? 'unidad disponible' : 'unidades disponibles'}`
            : 'Ya agregaste todas las unidades de este talle y color.'
        inputCantidad.max = Math.max(disponible, 1)
    }

    radiosColor.forEach((radio) => radio.addEventListener('change', actualizarTalles))
    radiosTalle.forEach((radio) => radio.addEventListener('change', actualizarStock))

    radiosColor[0].checked = true
    actualizarTalles()

    formCompra.addEventListener('submit', (evento) => {
        evento.preventDefault()

        const cantidad = Number(inputCantidad.value)
        const color = colorElegido()
        const talle = talleElegido()

        if (!talle) {
            errorCompra.textContent = 'Elegí un talle.'
            radiosTalle.find((radio) => !radio.disabled)?.focus()
            return
        }

        if (!Number.isInteger(cantidad) || cantidad < 1) {
            errorCompra.textContent = 'La cantidad tiene que ser un número entero mayor que cero.'
            inputCantidad.focus()
            return
        }

        const stock = stockDisponible(producto, color, talle)
        if (stock !== null && cantidad + cantidadEnCarrito(producto.id, color, talle) > stock) {
            errorCompra.textContent = 'No hay stock suficiente para esa cantidad.'
            inputCantidad.focus()
            return
        }

        const carrito = obtenerCarrito()
        carrito.push({ id: producto.id, talle, color, cantidad })
        guardarCarrito(carrito)
        actualizarContador(true)
        actualizarStock()
        mostrarDialogo('Agregado al carrito', `${producto.nombre}, talle ${talle}, color ${color}, ${cantidad} ${cantidad === 1 ? 'unidad' : 'unidades'}.`)
    })
}

// CARRITO

if (contenedorCarrito && productosCargados) {
    const tituloCarrito = document.getElementById('titulo-carrito')
    const resumenSubtotal = document.getElementById('resumen-subtotal')
    const resumenEnvio = document.getElementById('resumen-envio')
    const resumenTotal = document.getElementById('resumen-total')
    const filaDescuento = document.getElementById('fila-descuento')
    const resumenDescuento = document.getElementById('resumen-descuento')
    const etiquetaTotal = resumenTotal.previousElementSibling
    const costoEnvioTexto = document.getElementById('costo-envio-texto')
    const codigoPostal = document.getElementById('cp-calc')
    const botonCalcularEnvio = document.getElementById('boton-calcular-envio')
    const formCheckout = document.getElementById('form-checkout')
    const medioPago = document.getElementById('medio-pago')
    const contenedorSugeridos = document.getElementById('contenedor-sugeridos')

    function medioElegido() {
        return medioPago?.value || 'efectivo'
    }

    // Descuento de la promo carteras, calculado con el precio del medio de pago que se eligió.
    function calcularDescuento(carrito, medio) {
        const lineas = carrito.map((linea) => {
            const producto = productosUrban.find((item) => item.id === linea.id)
            return { categoria: producto.categoria, precio: precioSegunPago(producto, medio), cantidad: linea.cantidad }
        })
        return descuentoCarteras(lineas, new Date(), FIN_PROMOS)
    }

    function renderizarPaginaCarrito() {
        let carrito = obtenerCarrito()

        // Si quedó en el carrito un producto que ya no existe (por ejemplo, de un catálogo viejo), lo sacamos.
        const carritoValido = carrito.filter((linea) => productosUrban.some((item) => item.id === linea.id))
        if (carritoValido.length !== carrito.length) {
            guardarCarrito(carritoValido)
            carrito = carritoValido
            actualizarContador()
        }

        const unidades = carrito.reduce((total, linea) => total + linea.cantidad, 0)
        tituloCarrito.textContent = unidades === 0 ? 'Mi carrito' : `Mi carrito (${unidades})`

        if (carrito.length === 0) {
            contenedorCarrito.innerHTML = `
                <li class="lista-carrito__aviso">
                    Tu carrito está vacío. <a href="./catalogo.html">Elegí prendas en el catálogo</a>.
                </li>
            `
            resumenSubtotal.textContent = formatearPrecio(0)
            resumenEnvio.textContent = formatearPrecio(0)
            resumenTotal.textContent = formatearPrecio(0)
            filaDescuento.hidden = true
            formCheckout.querySelector('[type="submit"]').disabled = true
            return
        }

        formCheckout.querySelector('[type="submit"]').disabled = false
        const medio = medioElegido()

        contenedorCarrito.innerHTML = carrito.map((linea, indice) => {
            const producto = productosUrban.find((item) => item.id === linea.id)
            const precio = precioSegunPago(producto, medio)
            return `
                <li class="linea-carrito">
                    <img class="linea-carrito__imagen" src="${escaparHTML(producto.imagen)}" alt="" width="80" height="100">
                    <div>
                        <h3 class="linea-carrito__nombre"><a href="./producto.html?id=${encodeURIComponent(producto.id)}">${escaparHTML(producto.nombre)}</a></h3>
                        <p class="linea-carrito__dato">Color ${escaparHTML(linea.color)}, talle ${escaparHTML(linea.talle)}</p>
                        <p class="linea-carrito__dato">${linea.cantidad} × ${formatearPrecio(precio)}</p>
                        <div class="linea-carrito__pie">
                            <span class="linea-carrito__importe">${formatearPrecio(precio * linea.cantidad)}</span>
                            <button class="linea-carrito__eliminar" type="button" data-indice="${indice}">
                                Quitar<span class="visualmente-oculto"> ${escaparHTML(producto.nombre)} del carrito</span>
                            </button>
                        </div>
                    </div>
                </li>
            `
        }).join('')

        const subtotal = calcularSubtotal(carrito, productosUrban, medio)
        const descuento = calcularDescuento(carrito, medio)
        resumenSubtotal.textContent = formatearPrecio(subtotal)
        filaDescuento.hidden = descuento === 0
        resumenDescuento.textContent = `− ${formatearPrecio(descuento)}`
        resumenEnvio.textContent = formatearPrecio(COSTO_ENVIO_FIJO)
        resumenTotal.textContent = formatearPrecio(subtotal - descuento + COSTO_ENVIO_FIJO)
        etiquetaTotal.textContent = medio === 'tarjeta' ? 'Total con tarjeta' : 'Total de contado'
    }

    // Al quitar una prenda primero se ve una animación corta y después se vuelve a dibujar el carrito.
    contenedorCarrito.addEventListener('click', (evento) => {
        const boton = evento.target.closest('.linea-carrito__eliminar')
        if (!boton) return

        const linea = boton.closest('.linea-carrito')
        const quitar = () => {
            const carrito = obtenerCarrito()
            carrito.splice(Number(boton.dataset.indice), 1)
            guardarCarrito(carrito)
            actualizarContador()
            renderizarPaginaCarrito()
            tituloCarrito.focus()
        }

        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            quitar()
            return
        }
        linea.classList.add('linea-carrito--saliendo')
        linea.addEventListener('transitionend', quitar, { once: true })
    })

    tituloCarrito.tabIndex = -1

    document.getElementById('form-envio').addEventListener('submit', (evento) => {
        evento.preventDefault()
        const error = validarCodigoPostal(codigoPostal.value)
        codigoPostal.setAttribute('aria-invalid', error ? 'true' : 'false')
        costoEnvioTexto.textContent = error || `Envío a ${codigoPostal.value.trim()}: ${formatearPrecio(COSTO_ENVIO_FIJO)} (costo fijo de referencia).`
        if (error) codigoPostal.focus()
    })

    medioPago.addEventListener('change', renderizarPaginaCarrito)

    // Sugeridos: tres prendas al azar que no estén en el carrito.
    const idsEnCarrito = obtenerCarrito().map((linea) => linea.id)
    const sugeridos = productosUrban
        .filter((producto) => !idsEnCarrito.includes(producto.id))
        .sort(() => Math.random() - 0.5)
        .slice(0, 4)
    renderizarCatalogo(contenedorSugeridos, sugeridos)
    conectarGrilla(contenedorSugeridos, productosUrban, renderizarPaginaCarrito)

    // Revisión del formulario de envío con JavaScript, además de las reglas que ya tiene el HTML.
    const reglas = {
        nombre: validarNombre,
        telefono: validarTelefono,
        direccion: validarDireccion
    }
    validarAlCorregir(formCheckout, reglas)

    formCheckout.addEventListener('submit', (evento) => {
        evento.preventDefault()

        const carrito = obtenerCarrito()
        if (carrito.length === 0) return

        if (validarCodigoPostal(codigoPostal.value)) {
            botonCalcularEnvio.click()
            return
        }

        if (!validarFormulario(formCheckout, reglas)) return

        const datos = new FormData(formCheckout)
        const medio = medioElegido()
        const subtotal = calcularSubtotal(carrito, productosUrban, medio)
        const descuento = calcularDescuento(carrito, medio)
        const pedido = {
            numero: Date.now().toString(36).toUpperCase(),
            fecha: new Date().toISOString(),
            nombre: datos.get('nombre').trim(),
            telefono: datos.get('telefono').trim(),
            direccion: datos.get('direccion').trim(),
            codigoPostal: codigoPostal.value.trim(),
            medioPago: medio,
            articulos: carrito.map((linea) => {
                const producto = productosUrban.find((item) => item.id === linea.id)
                return {
                    id: linea.id,
                    nombre: producto.nombre,
                    talle: linea.talle,
                    color: linea.color,
                    cantidad: linea.cantidad,
                    precio: precioSegunPago(producto, medio)
                }
            }),
            subtotal,
            descuento,
            envio: COSTO_ENVIO_FIJO,
            total: subtotal - descuento + COSTO_ENVIO_FIJO
        }

        // Guardamos el pedido antes de cambiar de página; la confirmación lo lee y recién ahí vacía el carrito.
        sessionStorage.setItem('pedidoPendiente', JSON.stringify(pedido))
        window.location.href = formCheckout.action
    })

    renderizarPaginaCarrito()
}

// CONFIRMACIÓN DEL PEDIDO

if (confirmacionCompra) {
    let pedido = null
    try {
        pedido = JSON.parse(sessionStorage.getItem('pedidoPendiente') || 'null')
    } catch (error) {
        console.error(error)
    }

    if (!pedido || !Array.isArray(pedido.articulos) || pedido.articulos.length === 0) {
        confirmacionCompra.innerHTML = `
            <h1 class="aviso__titulo">No hay un pedido para confirmar</h1>
            <p>Revisá el carrito y completá los datos de envío.</p>
            <p class="aviso__acciones"><a class="boton boton--primario" href="./carrito.html">Ir al carrito</a></p>
        `
    } else {
        const nombresPago = { efectivo: 'Efectivo', transferencia: 'Transferencia', tarjeta: 'Tarjeta' }
        const articulosHTML = pedido.articulos.map((articulo) => `
            <li>${escaparHTML(articulo.nombre)}: talle ${escaparHTML(articulo.talle)}, color ${escaparHTML(articulo.color)}, ${articulo.cantidad} × ${formatearPrecio(articulo.precio)}</li>
        `).join('')

        const descuentoTexto = pedido.descuento > 0 ? ` − promo carteras ${formatearPrecio(pedido.descuento)}` : ''
        const botonWhatsapp = WHATSAPP_NUMERO
            ? `<a class="boton boton--primario boton--grande" id="enviar-whatsapp" href="${enlaceWhatsapp(WHATSAPP_NUMERO, armarMensajeWhatsapp(pedido))}" target="_blank" rel="noopener">Enviar pedido por WhatsApp <span class="boton__flecha" aria-hidden="true">→</span></a>`
            : ''

        confirmacionCompra.innerHTML = `
            <h1 class="aviso__titulo">Pedido armado</h1>
            <p>Gracias, ${escaparHTML(pedido.nombre)}. Tu pedido número <strong>${escaparHTML(pedido.numero)}</strong> quedó guardado. Mandalo por WhatsApp para que lo confirmemos y coordinemos el pago y el envío.</p>
            <ul class="aviso__lista">${articulosHTML}</ul>
            <p>Entrega: ${escaparHTML(pedido.direccion)} (CP ${escaparHTML(pedido.codigoPostal)}). Pago: ${nombresPago[pedido.medioPago] || pedido.medioPago}.</p>
            <p>Subtotal ${formatearPrecio(pedido.subtotal)}${descuentoTexto} + envío ${formatearPrecio(pedido.envio)} = <strong>${formatearPrecio(pedido.total)}</strong></p>
            <p class="aviso__acciones">
                ${botonWhatsapp}
                <a class="boton boton--secundario boton--grande" href="./catalogo.html">Seguir comprando</a>
            </p>
            <p class="aviso__estado" id="estado-whatsapp" role="status" aria-live="polite"></p>
        `

        // Aviso en pantalla cuando se abre WhatsApp.
        document.getElementById('enviar-whatsapp')?.addEventListener('click', () => {
            document.getElementById('estado-whatsapp').textContent = 'Abrimos WhatsApp con tu pedido. Si no se abrió, revisá que el navegador permita ventanas nuevas.'
        })

        // Guardamos el pedido en el historial de "Mi cuenta".
        try {
            const historial = JSON.parse(localStorage.getItem('historialPedidos') || '[]')
            historial.unshift(pedido)
            localStorage.setItem('historialPedidos', JSON.stringify(historial.slice(0, 20)))
        } catch (error) {
            console.error(error)
        }

        vaciarCarrito()
        sessionStorage.removeItem('pedidoPendiente')
        actualizarContador()
    }
}
