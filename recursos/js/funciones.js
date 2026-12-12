// funciones compartidas: formato, filtros, armado de HTML y persistencia del carrito.
// los filtros y el formato son funciones puras (no usan el DOM) y se prueban con node:test.

// evita que un texto de la base se interprete como HTML al insertarlo en la página.
function escaparHTML(texto) {
    return String(texto ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}

// 20000 -> "$ 20.000"
function formatearPrecio(valor) {
    const numero = Number(valor) || 0
    return `$ ${Math.round(numero).toLocaleString('es-AR')}`
}

// stock de una combinación color + talle. null significa que no se conoce.
function stockDisponible(producto, color, talle) {
    const variante = producto.variantes.find((item) => item.color === color && item.talle === talle)
    if (!variante) return 0
    return variante.stock
}

// filtros -------------------------------------------------------------------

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

// devuelve una copia ordenada; no modifica la lista original.
function ordenarProductos(productos, criterio) {
    const copia = [...productos]
    if (criterio === 'precio-asc') return copia.sort((a, b) => a.precio - b.precio)
    if (criterio === 'precio-desc') return copia.sort((a, b) => b.precio - a.precio)
    return copia.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
}

// precio unitario según el medio de pago: con tarjeta se cobra el precio de lista.
function precioSegunPago(producto, medioPago = 'efectivo') {
    if (medioPago === 'tarjeta' && producto.precioLista) return producto.precioLista
    return producto.precio
}

// suma del carrito: cada línea es { id, talle, color, cantidad } y el precio sale del producto.
function calcularSubtotal(carrito, productos, medioPago = 'efectivo') {
    return carrito.reduce((total, linea) => {
        const producto = productos.find((item) => item.id === linea.id)
        return total + (producto ? precioSegunPago(producto, medioPago) * linea.cantidad : 0)
    }, 0)
}

// armado de HTML ------------------------------------------------------------------

// tarjeta de un producto para las grillas (catálogo, ofertas y sugeridos).
function crearTarjetaProducto(producto, indice = 0) {
    const id = escaparHTML(producto.id)
    const nombre = escaparHTML(producto.nombre)
    const enlace = `producto.html?id=${encodeURIComponent(producto.id)}`
    const variasOpciones = producto.variantes.length !== 1
    const precioLista = producto.precioLista
        ? `<p class="tarjeta-producto__dato">Con tarjeta: ${formatearPrecio(producto.precioLista)}</p>`
        : ''

    return `
        <li style="--i: ${indice}">
            <article class="tarjeta-producto">
                <div class="tarjeta-producto__media">
                    <img class="tarjeta-producto__imagen" src="${escaparHTML(producto.imagen)}" alt="" width="400" height="500" loading="lazy">
                    <p class="etiqueta-precio">
                        <span class="etiqueta-precio__monto">${formatearPrecio(producto.precio)}</span>
                        <span class="etiqueta-precio__nota">contado</span>
                    </p>
                </div>
                <h3 class="tarjeta-producto__nombre">
                    <a class="tarjeta-producto__enlace" href="${enlace}" data-id="${id}">${nombre}</a>
                </h3>
                ${precioLista}
                <p class="tarjeta-producto__dato">Talles: ${producto.talles.map(escaparHTML).join(', ')}</p>
                <button class="boton boton--secundario tarjeta-producto__boton" type="button" data-id="${id}">
                    ${variasOpciones ? 'Elegir talle y color' : 'Agregar al carrito'}
                    <span class="visualmente-oculto">: ${nombre}</span>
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

// ficha del producto. los talles se completan según el color elegido (ver carrito.js).
function renderizarDetalleProducto(contenedor, producto) {
    if (!contenedor || !producto) {
        return
    }

    const nombre = escaparHTML(producto.nombre)
    const opcionesColores = producto.colores
        .map((color) => `<option value="${escaparHTML(color)}">${escaparHTML(color)}</option>`)
        .join('')
    const precioLista = producto.precioLista
        ? `<p class="ficha__lista">${formatearPrecio(producto.precioLista)} con tarjeta u otros medios de pago</p>`
        : ''
    const descripcion = producto.descripcion
        ? `<p>${escaparHTML(producto.descripcion)}</p>`
        : ''

    contenedor.innerHTML = `
        <div class="ficha__media">
            <img class="ficha__imagen" src="${escaparHTML(producto.imagen)}" alt="Foto de ${nombre}" width="800" height="1000">
        </div>

        <div class="ficha__datos">
            <p class="ficha__categoria">${escaparHTML(producto.categoria.charAt(0).toUpperCase() + producto.categoria.slice(1))}</p>
            <h1 class="ficha__titulo">${nombre}</h1>

            <div class="ficha__precios">
                <p class="etiqueta-precio etiqueta-precio--grande">
                    <span class="etiqueta-precio__monto">${formatearPrecio(producto.precio)}</span>
                    <span class="etiqueta-precio__nota">en efectivo o transferencia</span>
                </p>
                ${precioLista}
            </div>

            ${descripcion}

            <form class="ficha__formulario" novalidate>
                <input type="hidden" name="id" value="${escaparHTML(producto.id)}">

                <div class="campo">
                    <label class="campo__etiqueta" for="select-color">Color</label>
                    <select class="campo__control" id="select-color" name="color" required>
                        ${opcionesColores}
                    </select>
                </div>

                <div class="campo">
                    <label class="campo__etiqueta" for="select-talle">Talle</label>
                    <select class="campo__control" id="select-talle" name="talle" required aria-describedby="error-compra">
                        <option value="">Elegí un talle</option>
                    </select>
                </div>

                <div class="campo">
                    <label class="campo__etiqueta" for="input-cantidad">Cantidad</label>
                    <input class="campo__control ficha__cantidad" type="number" id="input-cantidad" name="cantidad" value="1" min="1" required inputmode="numeric" aria-describedby="stock-detalle error-compra">
                </div>

                <p class="ficha__stock" id="stock-detalle" aria-live="polite"></p>
                <p class="campo__error" id="error-compra" role="alert"></p>

                <button class="boton boton--primario boton--ancho" type="submit" id="boton-agregar-detalle">Agregar al carrito</button>
            </form>
        </div>
    `

    const rutaProducto = document.getElementById('ruta-producto')
    if (rutaProducto) {
        rutaProducto.textContent = producto.nombre
    }

    document.title = `${producto.nombre} | CBA.URBAN`
}

// selección y carrito -----------------------------------------------------------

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

// unifica líneas repetidas (mismo producto, talle y color) sumando sus cantidades.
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
