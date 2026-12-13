// datos compartidos entre secciones y el selector de producto + variante de ventas y compras.
import { api } from './api.js'
import { h, vaciar, precio, campo } from './ui.js'
import { ordenarTalles, formatearNombre } from '../productos.js'

let catalogo = null

async function cargarCatalogo(forzar = false) {
    if (catalogo && !forzar) return catalogo
    const filas = await api('productos?select=id,nombre,categoria,tipo,descripcion,precio_contado,precio_lista,imagen_url,activo,updated_at,variantes(id,talle,color,stock),producto_costos(precio_costo)&order=nombre.asc')
    catalogo = filas.map((producto) => ({
        ...producto,
        variantes: ordenarVariantes(producto.variantes || [])
    }))
    return catalogo
}

function invalidarCatalogo() {
    catalogo = null
}

function ordenarVariantes(variantes) {
    const orden = ordenarTalles([...new Set(variantes.map((variante) => variante.talle))])
    return [...variantes].sort((a, b) => a.color.localeCompare(b.color, 'es') || orden.indexOf(a.talle) - orden.indexOf(b.talle))
}

function categoriasDe(productos) {
    return [...new Set(productos.map((producto) => producto.categoria).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'))
}

function stockDe(producto) {
    return (producto.variantes || []).reduce((total, variante) => total + (Number(variante.stock) || 0), 0)
}

function nombreProducto(producto) {
    return formatearNombre(producto.nombre)
}

function esUnico(valor) {
    return ['unico', 'único'].includes(String(valor || '').toLowerCase())
}

function textoVariante(variante) {
    const partes = []
    if (variante.talle && !esUnico(variante.talle)) partes.push(`Talle ${variante.talle}`)
    if (variante.color && !esUnico(variante.color)) partes.push(formatearNombre(variante.color))
    return partes.join(' · ') || 'Único'
}

let contadorSelectores = 0

// buscador de producto + elección de talle y color + cantidad. alAgregar({ producto, variante, cantidad, valor }).
// opciones.campoValor: { etiqueta, valorInicial(producto) } para pedir precio o costo por línea.
function selectorVariante({ productos, alAgregar, soloConStock = false, campoValor = null }) {
    contadorSelectores += 1
    const idLista = `lista-productos-${contadorSelectores}`
    const etiquetas = new Map()
    productos.forEach((producto) => {
        let etiqueta = `${nombreProducto(producto)} · ${producto.categoria}`
        if (etiquetas.has(etiqueta)) etiqueta = `${etiqueta} (${producto.id.slice(0, 4)})`
        etiquetas.set(etiqueta, producto)
    })
    const datalist = h('datalist', { id: idLista }, [...etiquetas.keys()].map((etiqueta) => h('option', { value: etiqueta })))
    const bloqueProducto = campo({ nombre: 'buscar_producto', etiqueta: 'Producto', lista: idLista, ayuda: 'Escribí parte del nombre y elegilo de la lista.' })
    const bloqueVariante = campo({ nombre: 'variante', etiqueta: 'Talle y color', tipo: 'select', opciones: [['', 'Primero elegí el producto']] })
    const bloqueCantidad = campo({ nombre: 'cantidad', etiqueta: 'Cantidad', tipo: 'number', min: 1, paso: 1, valor: 1 })
    const bloqueValor = campoValor ? campo({ nombre: 'valor', etiqueta: campoValor.etiqueta, tipo: 'number', min: 0, paso: 1 }) : null
    const inputProducto = bloqueProducto.querySelector('input')
    const selectVariante = bloqueVariante.querySelector('select')
    const inputCantidad = bloqueCantidad.querySelector('input')
    const inputValor = bloqueValor?.querySelector('input')
    const errorTexto = h('p', { class: 'campo-panel__error', role: 'alert' })
    let productoActual = null

    inputProducto.addEventListener('change', () => {
        productoActual = etiquetas.get(inputProducto.value) || null
        const variantes = productoActual ? productoActual.variantes.filter((variante) => !soloConStock || variante.stock > 0) : []
        vaciar(selectVariante, variantes.length
            ? variantes.map((variante) => h('option', { value: variante.id }, `${textoVariante(variante)} — stock ${variante.stock}`))
            : h('option', { value: '' }, productoActual ? 'Sin stock en ninguna variante' : 'Primero elegí el producto'))
        if (inputValor && productoActual) inputValor.value = campoValor.valorInicial(productoActual) ?? ''
        errorTexto.textContent = ''
    })

    const boton = h('button', { type: 'button', class: 'boton boton--secundario selector-variante__agregar' }, 'Agregar')
    boton.addEventListener('click', () => {
        errorTexto.textContent = ''
        const variante = productoActual?.variantes.find((item) => item.id === selectVariante.value)
        const cantidad = Number(inputCantidad.value)
        if (!productoActual) return (errorTexto.textContent = 'Elegí un producto de la lista.')
        if (!variante) return (errorTexto.textContent = 'Elegí el talle y el color.')
        if (!Number.isInteger(cantidad) || cantidad < 1) return (errorTexto.textContent = 'La cantidad tiene que ser un número entero mayor a 0.')
        if (soloConStock && cantidad > variante.stock) return (errorTexto.textContent = `Solo quedan ${variante.stock}.`)
        const valor = inputValor ? Number(inputValor.value) : null
        if (inputValor && (inputValor.value === '' || valor < 0)) return (errorTexto.textContent = `Completá ${campoValor.etiqueta.toLowerCase()}.`)
        alAgregar({ producto: productoActual, variante, cantidad, valor })
        inputProducto.value = ''
        productoActual = null
        vaciar(selectVariante, h('option', { value: '' }, 'Primero elegí el producto'))
        inputCantidad.value = 1
        if (inputValor) inputValor.value = ''
        inputProducto.focus()
    })

    return h('fieldset', { class: 'selector-variante' },
        h('legend', {}, 'Agregar un producto'),
        datalist,
        h('div', { class: 'selector-variante__fila' }, bloqueProducto, bloqueVariante, bloqueCantidad, bloqueValor, boton),
        errorTexto)
}

function resumenLineas(lineas, { columnaValor = 'Precio', alQuitar }) {
    if (!lineas.length) return h('p', { class: 'vacio-panel' }, 'Todavía no agregaste productos.')
    return h('div', { class: 'tabla-panel' },
        h('table', {},
            h('caption', { class: 'visualmente-oculto' }, 'Productos agregados'),
            h('thead', {}, h('tr', {},
                h('th', { scope: 'col' }, 'Producto'),
                h('th', { scope: 'col' }, 'Variante'),
                h('th', { scope: 'col', class: 'numero' }, 'Cant.'),
                h('th', { scope: 'col', class: 'numero' }, columnaValor),
                h('th', { scope: 'col', class: 'numero' }, 'Subtotal'),
                h('th', { scope: 'col' }, h('span', { class: 'visualmente-oculto' }, 'Acciones')))),
            h('tbody', {}, lineas.map((linea, indice) => h('tr', {},
                h('td', {}, linea.nombre),
                h('td', {}, linea.varianteTexto),
                h('td', { class: 'numero' }, linea.cantidad),
                h('td', { class: 'numero' }, precio(linea.precio)),
                h('td', { class: 'numero' }, precio(linea.precio * linea.cantidad)),
                h('td', {}, h('button', { type: 'button', class: 'boton-texto', onclick: () => alQuitar(indice) }, 'Quitar')))))))
}

export { cargarCatalogo, invalidarCatalogo, categoriasDe, stockDe, nombreProducto, textoVariante, selectorVariante, resumenLineas }
