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

// stock de una combinación color + talle. null significa que no se conoce (datos del JSON local).
function stockDisponible(producto, color, talle) {
    const variante = producto.variantes.find((item) => item.color === color && item.talle === talle)
    if (!variante) return 0
    return variante.stock
}

function renderizarCatalogo(contenedor, productos) {
    if (!contenedor) {
        return
    }

    if (productos.length === 0) {
        contenedor.innerHTML = '<p>No hay productos que coincidan con la búsqueda.</p>'
        return
    }

    let productosHTML = ''

    productos.forEach((producto) => {
        const id = escaparHTML(producto.id)
        const nombre = escaparHTML(producto.nombre)
        const precioLista = producto.precioLista
            ? `<p class="precio-lista">${formatearPrecio(producto.precioLista)} con otros medios de pago</p>`
            : ''

        productosHTML += `
        <article class="articulo-catalogo">
            <img class="imagen-catalogo" src="${escaparHTML(producto.imagen)}" alt="${nombre}" loading="lazy">
            <h4>${nombre}</h4>
            <p class="precio-contado">${formatearPrecio(producto.precio)}</p>
            ${precioLista}
            <p class="talles-catalogo">Talles: ${producto.talles.map(escaparHTML).join(' · ')}</p>
            <a href="producto.html?id=${encodeURIComponent(producto.id)}" class="enlace-ver-producto" data-id="${id}">Ver producto</a>
            <button class="boton-agregar-producto" data-id="${id}">${producto.variantes.length === 1 ? 'Añadir al carro' : 'Elegir talle y color'}</button>
        </article>
        `
    })

    contenedor.innerHTML = productosHTML
}

function filtrarPorTalle(productos, talle) {
    return productos.filter((producto) => {
        return producto.talles.some((item) => String(item).toUpperCase() === String(talle).toUpperCase())
    })
}

function filtrarPorCategoria(productos, categoria) {
    return productos.filter((producto) => {
        return producto.categoria === categoria.toLowerCase()
    })
}

function filtrarPorTexto(productos, texto) {
    const busqueda = texto.trim().toLowerCase()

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

// bucle para renderizar la ficha de detalle de un producto específico.
function renderizarDetalleProducto(contenedor, producto) {
    if (!contenedor || !producto) {
        return
    }

    // los talles se completan según el color elegido (ver carrito.js).
    let opcionesColores = ''
    producto.colores.forEach((color) => {
        opcionesColores += `<option value="${escaparHTML(color)}">${escaparHTML(color)}</option>`
    })

    const nombre = escaparHTML(producto.nombre)
    const precioLista = producto.precioLista
        ? `<p class="precio-lista">${formatearPrecio(producto.precioLista)} con tarjeta u otros medios de pago</p>`
        : ''
    const descripcion = producto.descripcion
        ? `<p class="descripcion">${escaparHTML(producto.descripcion)}</p>`
        : ''

    const detalleHTML = `
        <!-- imagenes -->
        <section class="producto-imagenes">
            <img src="${escaparHTML(producto.imagen)}" alt="${nombre}">
        </section>

        <!-- datos y configuración de compra -->
        <section class="producto-datos">
            <h2>${nombre}</h2>
            <p class="precio">${formatearPrecio(producto.precio)} <span>en efectivo o transferencia</span></p>
            ${precioLista}
            <p id="stock-detalle" aria-live="polite"></p>

            ${descripcion}

            <!-- formulario de compra -->
            <form class="form-compra" action="carrito.html" method="get" novalidate>
                <input type="hidden" name="id" value="${escaparHTML(producto.id)}">

                <label for="select-color">Color:</label>
                <select id="select-color" name="color" required>
                    ${opcionesColores}
                </select>

                <label for="select-talle">Talle:</label>
                <select id="select-talle" name="talle" required>
                    <option value="">Seleccionar talle</option>
                </select>

                <label for="input-cantidad">Cantidad:</label>
                <input type="number" id="input-cantidad" name="cantidad" value="1" min="1" required>

                <p id="error-compra" class="mensaje-error" role="alert"></p>
                <button type="submit" id="boton-agregar-detalle" data-id="${escaparHTML(producto.id)}">Agregar al carrito</button>
            </form>

            <!-- guía de medidas -->
            <section class="guia-medidas">
                <h3>Tabla de Medidas</h3>
                <table>
                    <caption>Medidas en centímetros</caption>
                    <thead>
                        <tr>
                            <th scope="col">Talle</th>
                            <th scope="col">Ancho</th>
                            <th scope="col">Largo</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>S</td>
                            <td>54 cm</td>
                            <td>72 cm</td>
                        </tr>
                        <tr>
                            <td>M</td>
                            <td>56 cm</td>
                            <td>74 cm</td>
                        </tr>
                        <tr>
                            <td>L</td>
                            <td>58 cm</td>
                            <td>76 cm</td>
                        </tr>
                        <tr>
                            <td>XL</td>
                            <td>60 cm</td>
                            <td>78 cm</td>
                        </tr>
                    </tbody>
                </table>
            </section>

            <!-- cálculo de envío -->
            <section class="calculo-envio">
                <h3>Calcular Envío</h3>
                <form class="form-envio" action="#" method="get">
                    <label for="cp-envio">Código Postal:</label>
                    <input type="text" id="cp-envio" name="cp" placeholder="5000">
                    <button type="button">Calcular</button>
                </form>
            </section>
        </section>
    `

    contenedor.innerHTML = detalleHTML

    // actualizar nombre del producto en el breadcrumb y título.
    if (typeof document !== 'undefined') {
        const rutaProducto = document.getElementById('ruta-producto')
        if (rutaProducto) {
            rutaProducto.textContent = producto.nombre
        }

        document.title = `cba.urban - ${producto.nombre}`
        const tituloDetalleH1 = document.getElementById('titulo-detalle-h1')
        if (tituloDetalleH1) {
            tituloDetalleH1.textContent = `Detalle del producto: ${producto.nombre}`
        }
    }
}

function obtenerIdProductoSeleccionado() {
    try {
        const parametros = new URLSearchParams(window.location.search)
        const idParam = parametros.get('id')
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

// funciones para persistencia y lectura del carrito.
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

function normalizarCarrito(carrito) {
    if (!Array.isArray(carrito)) {
        return []
    }

    const carritoNormalizado = []

    carrito.forEach((articulo) => {
        // el formato anterior guardaba solamente el identificador del producto.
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
    renderizarCatalogo,
    renderizarDetalleProducto,
    obtenerIdProductoSeleccionado,
    filtrarPorTalle,
    filtrarPorCategoria,
    filtrarPorPrecio,
    filtrarPorTexto,
    normalizarCarrito,
    obtenerCarrito,
    guardarCarrito,
    vaciarCarrito
}
