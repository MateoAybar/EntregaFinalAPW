import { cargarProductos, ordenarTalles } from './productos.js'
import {
    renderizarCatalogo,
    filtrarPorTalle,
    filtrarPorCategoria,
    filtrarPorTexto,
    obtenerCarrito,
    guardarCarrito,
    escaparHTML
} from './funciones.js'

let productosUrban = []
let productosCargados = false

const contenedorProductos = document.getElementById('contenedor-productos')
const dialogo = document.getElementById('dialogo')
const productosSeleccionados = document.getElementById('productos-seleccionados')
const botonFiltrar = document.getElementById('boton-aplicar-filtros')
const botonLimpiar = document.getElementById('boton-limpiar-filtros')
const selectCategoria = document.getElementById('filtro-categoria')
const selectTalle = document.getElementById('filtro-talle')
const buscar = document.getElementById('buscar-nav')

if (contenedorProductos) {
    contenedorProductos.innerHTML = '<p aria-live="polite">Cargando productos...</p>'
}

try {
    productosUrban = await cargarProductos()
    productosCargados = true
} catch (error) {
    console.error(error)
    if (contenedorProductos) {
        contenedorProductos.innerHTML = '<p role="alert">No se pudieron cargar los productos. Intentá recargar la página.</p>'
    }
}

function actualizarContador() {
    if (productosSeleccionados) {
        const cantidad = obtenerCarrito().reduce((total, item) => total + item.cantidad, 0)
        productosSeleccionados.textContent = `(${cantidad})`
    }
}

// arma las opciones de un select a partir de los datos cargados.
function completarOpciones(select, valores) {
    if (!select) return

    const primeraOpcion = select.options[0]
    select.innerHTML = ''
    select.appendChild(primeraOpcion)

    valores.forEach((valor) => {
        const opcion = document.createElement('option')
        opcion.value = valor
        opcion.textContent = valor.charAt(0).toUpperCase() + valor.slice(1)
        select.appendChild(opcion)
    })
}

function actualizarCatalogo() {
    if (!productosCargados) {
        return
    }

    let productosFiltrados = filtrarPorTexto(productosUrban, buscar?.value || '')

    if (selectCategoria && selectCategoria.value !== 'todas') {
        productosFiltrados = filtrarPorCategoria(productosFiltrados, selectCategoria.value)
    }

    if (selectTalle && selectTalle.value !== 'todos') {
        productosFiltrados = filtrarPorTalle(productosFiltrados, selectTalle.value)
    }

    renderizarCatalogo(contenedorProductos, productosFiltrados)
    asignarEventosBotones()
}

// agrega al carrito si el producto tiene una sola variante; si tiene varias, lleva al detalle para elegir.
function asignarEventosBotones() {
    if (!contenedorProductos) return

    contenedorProductos.querySelectorAll('.boton-agregar-producto').forEach((boton) => {
        boton.addEventListener('click', () => {
            const producto = productosUrban.find((item) => item.id === boton.dataset.id)
            if (!producto) return

            if (producto.variantes.length !== 1) {
                localStorage.setItem('productoSeleccionado', producto.id)
                window.location.href = `producto.html?id=${encodeURIComponent(producto.id)}`
                return
            }

            const variante = producto.variantes[0]
            const carrito = obtenerCarrito()
            const enCarrito = carrito
                .filter((item) => item.id === producto.id && item.talle === variante.talle && item.color === variante.color)
                .reduce((total, item) => total + item.cantidad, 0)

            if (variante.stock !== null && enCarrito >= variante.stock) {
                mostrarDialogo('Sin stock suficiente', `Ya tenés en el carrito todas las unidades disponibles de ${producto.nombre}.`)
                return
            }

            carrito.push({ id: producto.id, talle: variante.talle, color: variante.color, cantidad: 1 })
            guardarCarrito(carrito)
            actualizarContador()
            mostrarDialogo('Producto añadido', `Se añadió ${producto.nombre} al carrito de compras.`)
        })
    })

    contenedorProductos.querySelectorAll('.enlace-ver-producto').forEach((enlace) => {
        enlace.addEventListener('click', () => {
            localStorage.setItem('productoSeleccionado', enlace.dataset.id)
        })
    })
}

function mostrarDialogo(titulo, mensaje) {
    if (!dialogo) return
    dialogo.querySelector('h2').textContent = titulo
    dialogo.querySelector('p').innerHTML = escaparHTML(mensaje)
    dialogo.showModal()
}

actualizarContador()

if (productosCargados) {
    const categorias = [...new Set(productosUrban.map((producto) => producto.categoria))].sort()
    const talles = [...new Set(productosUrban.flatMap((producto) => producto.talles))]
    completarOpciones(selectCategoria, categorias)
    completarOpciones(selectTalle, ordenarTalles(talles))

    const parametros = new URLSearchParams(window.location.search)
    if (buscar) buscar.value = parametros.get('q') || ''
    actualizarCatalogo()
}

// eventos de filtrado.
if (botonFiltrar) {
    botonFiltrar.addEventListener('click', actualizarCatalogo)
}

if (selectCategoria) selectCategoria.addEventListener('change', actualizarCatalogo)
if (selectTalle) selectTalle.addEventListener('change', actualizarCatalogo)

if (botonLimpiar) {
    botonLimpiar.addEventListener('click', () => {
        if (selectCategoria) selectCategoria.value = 'todas'
        if (selectTalle) selectTalle.value = 'todos'
        if (buscar) buscar.value = ''
        actualizarCatalogo()
    })
}

if (buscar) {
    buscar.addEventListener('input', actualizarCatalogo)
}
