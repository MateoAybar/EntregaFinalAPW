// ----------------------------------------------------------------------
// funciones.js
//
// Qué hace: la caja de herramientas de la tienda: formatear precios, filtrar y ordenar productos, armar las tarjetas y la ficha, y guardar el carrito en el navegador.
// Dónde se usa: lo importan casi todas las páginas (catálogo, ofertas, inicio, carrito).
// ----------------------------------------------------------------------
// Las funciones de filtros y cálculos no tocan la página: reciben datos y devuelven un resultado.
// Por eso se pueden probar con los tests sin abrir el navegador.

// Antes de poner un texto en la página lo "limpiamos", para que nadie pueda meter código HTML desde la base.
function escaparHTML(texto) {
    return String(texto ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}

// Muestra los precios como en Argentina: 20000 queda "$ 20.000".
function formatearPrecio(valor) {
    const numero = Number(valor) || 0
    return `$ ${Math.round(numero).toLocaleString('es-AR')}`
}

// Cuántas unidades hay de un color y talle. Si no se sabe, devuelve null.
function stockDisponible(producto, color, talle) {
    const variante = producto.variantes.find((item) => item.color === color && item.talle === talle)
    if (!variante) return 0
    return variante.stock
}

// FILTROS: cada uno recibe la lista de productos y devuelve solo los que cumplen la condición.

function filtrarPorTalle(productos, talle) {
    return productos.filter((producto) => {
        return producto.talles.some((item) => String(item).toUpperCase() === String(talle).toUpperCase())
    })
}

function filtrarPorCategoria(productos, categoria) {
    return productos.filter((producto) => {
        return producto.categoria === String(categoria).toLowerCase()
    })
}

function filtrarPorTexto(productos, texto) {
    const busqueda = String(texto ?? '').trim().toLowerCase()
    if (busqueda === '') return productos

    return productos.filter((producto) => {
        const datosProducto = `${producto.nombre} ${producto.descripcion} ${producto.categoria} ${producto.colores.join(' ')}`
        return datosProducto.toLowerCase().includes(busqueda)
    })
}

function filtrarPorPrecio(productos, precioMaximo) {
    return productos.filter((producto) => {
        return producto.precio <= precioMaximo
    })
}

// Ordena una copia de la lista; la original queda igual.
function ordenarProductos(productos, criterio) {
    const copia = [...productos]
    if (criterio === 'precio-asc') return copia.sort((a, b) => a.precio - b.precio)
    if (criterio === 'precio-desc') return copia.sort((a, b) => b.precio - a.precio)
    return copia.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
}

// Precio de cada prenda según cómo paga: con tarjeta va el precio de lista, en efectivo o transferencia el de contado.
function precioSegunPago(producto, medioPago = 'efectivo') {
    if (medioPago === 'tarjeta' && producto.precioLista) return producto.precioLista
    return producto.precio
}

// Suma el total del carrito. Cada línea guarda qué producto, talle, color y cantidad; el precio sale del producto.
function calcularSubtotal(carrito, productos, medioPago = 'efectivo') {
    return carrito.reduce((total, linea) => {
        const producto = productos.find((item) => item.id === linea.id)
        return total + (producto ? precioSegunPago(producto, medioPago) * linea.cantidad : 0)
    }, 0)
}

// ARMADO DE LA PÁGINA: funciones que crean el HTML de tarjetas, precios y ficha.

// Total de unidades sumando todos los talles y colores.
function stockTotal(producto) {
    if (producto.variantes.some((variante) => variante.stock === null)) return null
    return producto.variantes.reduce((total, variante) => total + variante.stock, 0)
}

// Cuánto se ahorra pagando de contado frente al precio de lista, en porcentaje.
function porcentajeAhorro(producto) {
    if (!producto.precioLista || producto.precioLista <= producto.precio) return 0
    return Math.round((1 - producto.precio / producto.precioLista) * 100)
}

// Las cajitas de precio (lista y contado) que aparecen en las tarjetas y en la ficha.
function crearPrecios(producto, grande = false) {
    const ahorro = porcentajeAhorro(producto)
    const lista = producto.precioLista
        ? `<div class="precios__fila"><dt>Lista</dt><dd>${formatearPrecio(producto.precioLista)}</dd></div>`
        : ''

    return `
        <dl class="precios${grande ? ' precios--grande' : ''}">
            ${lista}
            <div class="precios__fila precios__fila--contado"><dt>Efectivo${ahorro ? ` −${ahorro}&nbsp;%` : ''}</dt><dd>${formatearPrecio(producto.precio)}</dd></div>
        </dl>
    `
}

// La tarjeta de un producto que se ve en el catálogo, en ofertas y en los carruseles del inicio.
function crearTarjetaProducto(producto, indice = 0) {
    const id = escaparHTML(producto.id)
    const nombre = escaparHTML(producto.nombre)
    const enlace = `producto.html?id=${encodeURIComponent(producto.id)}`
    const variasOpciones = producto.variantes.length !== 1
    const ahorro = porcentajeAhorro(producto)
    const unidades = stockTotal(producto)

    const insignias = [
        ahorro ? `<li class="insignia insignia--ahorro">−${ahorro}&nbsp;% efectivo</li>` : '',
        unidades === 1 ? '<li class="insignia insignia--ultima">Última unidad</li>' : ''
    ].join('')

    return `
        <li style="--i: ${indice}">
            <article class="tarjeta-producto">
                <div class="tarjeta-producto__media">
                    <img class="tarjeta-producto__imagen" src="${escaparHTML(producto.imagen)}" alt="" width="400" height="500" loading="lazy">
                    <ul class="insignias">${insignias}</ul>
                </div>
                <h3 class="tarjeta-producto__nombre">
                    <a class="tarjeta-producto__enlace" href="${enlace}" data-id="${id}">${nombre}</a>
                </h3>
                ${crearPrecios(producto)}
                <p class="tarjeta-producto__talles">Talles: ${producto.talles.map(escaparHTML).join(' · ')}</p>
                <button class="boton boton--primario tarjeta-producto__boton" type="button" data-id="${id}">
                    ${variasOpciones ? 'Ver más' : 'Agregar'}<span class="visualmente-oculto">: ${nombre}</span>
                    <span class="boton__flecha" aria-hidden="true">→</span>
                </button>
            </article>
        </li>
    `
}

function renderizarCatalogo(contenedor, productos, mensajeVacio = 'No hay prendas que coincidan con los filtros. Probá quitando alguno.') {
    if (!contenedor) {
        return
    }

    if (productos.length === 0) {
        contenedor.innerHTML = `<li class="grilla-productos__aviso">${escaparHTML(mensajeVacio)}</li>`
        return
    }

    contenedor.innerHTML = productos.map((producto, indice) => crearTarjetaProducto(producto, indice)).join('')
}

// Botones para elegir color o talle (son radios con forma de chip).
function crearOpciones(nombre, valores) {
    return valores.map((valor, indice) => {
        const id = `${nombre}-${indice}`
        return `
            <li class="opcion">
                <input class="opcion__control" type="radio" id="${id}" name="${nombre}" value="${escaparHTML(valor)}" required>
                <label class="opcion__etiqueta" for="${id}">${escaparHTML(valor)}</label>
            </li>
        `
    }).join('')
}

// La ficha completa del producto. Qué talles se pueden elegir según el color lo maneja carrito.js.
function renderizarDetalleProducto(contenedor, producto) {
    if (!contenedor || !producto) {
        return
    }

    const nombre = escaparHTML(producto.nombre)
    const descripcion = producto.descripcion
        ? `<p>${escaparHTML(producto.descripcion)}</p>`
        : ''
    const unidades = stockTotal(producto)

    contenedor.innerHTML = `
        <div class="ficha__media">
            <img class="ficha__imagen" src="${escaparHTML(producto.imagen)}" alt="Foto de ${nombre}" width="800" height="1000">
            <ul class="insignias">
                ${porcentajeAhorro(producto) ? `<li class="insignia insignia--ahorro">−${porcentajeAhorro(producto)}&nbsp;% efectivo</li>` : ''}
                ${unidades === 1 ? '<li class="insignia insignia--ultima">Última unidad</li>' : ''}
            </ul>
        </div>

        <div class="ficha__datos">
            <p class="ficha__categoria">${escaparHTML(producto.categoria)}</p>
            <h1 class="ficha__titulo">${nombre}</h1>

            ${crearPrecios(producto, true)}

            ${descripcion}

            <form class="ficha__formulario" novalidate>
                <input type="hidden" name="id" value="${escaparHTML(producto.id)}">

                <fieldset class="campo">
                    <legend class="campo__etiqueta">Color</legend>
                    <ul class="opciones" id="opciones-color">${crearOpciones('color', producto.colores)}</ul>
                </fieldset>

                <fieldset class="campo">
                    <legend class="campo__etiqueta">Talle</legend>
                    <ul class="opciones" id="opciones-talle">${crearOpciones('talle', producto.talles)}</ul>
                </fieldset>

                <div class="campo">
                    <label class="campo__etiqueta" for="input-cantidad">Cantidad</label>
                    <input class="campo__control ficha__cantidad" type="number" id="input-cantidad" name="cantidad" value="1" min="1" required inputmode="numeric" aria-describedby="stock-detalle error-compra">
                </div>

                <p class="ficha__stock" id="stock-detalle" aria-live="polite"></p>
                <p class="campo__error" id="error-compra" role="alert"></p>

                <button class="boton boton--primario boton--grande boton--ancho" type="submit" id="boton-agregar-detalle">
                    Agregar al carrito <span class="boton__flecha" aria-hidden="true">→</span>
                </button>
            </form>
        </div>
    `

    const rutaProducto = document.getElementById('ruta-producto')
    if (rutaProducto) {
        rutaProducto.textContent = producto.nombre
    }

    document.title = `${producto.nombre} | CBA.URBAN`
}

// CARRITO: leer, guardar y vaciar el carrito, que vive en el localStorage del navegador.

function obtenerIdProductoSeleccionado() {
    try {
        const idParam = new URLSearchParams(window.location.search).get('id')
        if (idParam) {
            return idParam
        }
    } catch (error) {
        console.log(error)
    }

    try {
        const idGuardado = localStorage.getItem('productoSeleccionado')
        if (idGuardado) {
            return idGuardado
        }
    } catch (error) {
        console.log(error)
    }

    return null
}

function obtenerCarrito() {
    try {
        const guardado = localStorage.getItem('carrito')
        if (guardado) {
            return normalizarCarrito(JSON.parse(guardado))
        }
    } catch (error) {
        console.log(error)
    }
    return []
}

// Si la misma prenda (mismo talle y color) quedó en dos líneas, las junta en una sumando las cantidades.
function normalizarCarrito(carrito) {
    if (!Array.isArray(carrito)) {
        return []
    }

    const carritoNormalizado = []

    carrito.forEach((articulo) => {
        if (!articulo || typeof articulo !== 'object') {
            return
        }

        const linea = {
            id: String(articulo.id ?? ''),
            talle: articulo.talle || 'Sin especificar',
            color: articulo.color || 'Sin especificar',
            cantidad: Math.max(1, Math.floor(Number(articulo.cantidad)) || 1)
        }

        const existente = carritoNormalizado.find((item) => {
            return item.id === linea.id && item.talle === linea.talle && item.color === linea.color
        })

        if (existente) {
            existente.cantidad += linea.cantidad
        } else if (linea.id !== '') {
            carritoNormalizado.push(linea)
        }
    })

    return carritoNormalizado
}

function guardarCarrito(carrito) {
    try {
        localStorage.setItem('carrito', JSON.stringify(normalizarCarrito(carrito)))
    } catch (error) {
        console.log(error)
    }
}

function vaciarCarrito() {
    try {
        localStorage.removeItem('carrito')
    } catch (error) {
        console.log(error)
    }
}

export {
    escaparHTML,
    formatearPrecio,
    stockDisponible,
    stockTotal,
    porcentajeAhorro,
    crearPrecios,
    filtrarPorTalle,
    filtrarPorCategoria,
    filtrarPorPrecio,
    filtrarPorTexto,
    ordenarProductos,
    precioSegunPago,
    calcularSubtotal,
    crearTarjetaProducto,
    renderizarCatalogo,
    renderizarDetalleProducto,
    obtenerIdProductoSeleccionado,
    normalizarCarrito,
    obtenerCarrito,
    guardarCarrito,
    vaciarCarrito
}
