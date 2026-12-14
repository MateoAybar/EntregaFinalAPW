// ----------------------------------------------------------------------
// catalogo.js
//
// Qué hace: arma el catálogo con sus filtros y lo actualiza cada vez que cambiás uno.
// Dónde se usa: catalogo.html.
//
// Cómo funciona:
//   1. Trae los productos (de la base o del JSON de respaldo).
//   2. Completa las opciones de categoría y talle con lo que hay en stock.
//   3. Lee los filtros que vienen en la dirección (por ejemplo, ?cat=jeans desde el inicio).
//   4. Cada vez que cambiás un filtro, vuelve a dibujar la grilla sin recargar la página y guarda los filtros en la dirección.
// ----------------------------------------------------------------------
import { cargarProductos, ordenarTalles } from './productos.js'
import {
    renderizarCatalogo,
    filtrarPorTalle,
    filtrarPorCategoria,
    filtrarPorTexto,
    filtrarPorPrecio,
    ordenarProductos,
    formatearPrecio
} from './funciones.js'
import { conectarGrilla } from './tarjetas.js'

let productosUrban = []
let productosCargados = false

const contenedorProductos = document.getElementById('contenedor-productos')
const resumen = document.getElementById('resumen-catalogo')
const panelFiltros = document.getElementById('panel-filtros')
const formFiltros = document.getElementById('form-filtros')
const selectCategoria = document.getElementById('filtro-categoria')
const selectTalle = document.getElementById('filtro-talle')
const rangoPrecio = document.getElementById('filtro-precio')
const valorPrecio = document.getElementById('valor-precio')
const selectOrden = document.getElementById('filtro-orden')
const botonLimpiar = document.getElementById('boton-limpiar-filtros')
const buscar = document.getElementById('buscar-nav')

try {
    productosUrban = await cargarProductos()
    productosCargados = true
} catch (error) {
    console.error(error)
    if (contenedorProductos) {
        contenedorProductos.innerHTML = '<li class="grilla-productos__aviso" role="alert">No se pudieron cargar las prendas. Revisá tu conexión y recargá la página.</li>'
    }
    if (resumen) resumen.textContent = 'No se pudieron cargar las prendas.'
}

// En la computadora el panel de filtros queda siempre abierto.
const pantallaAncha = window.matchMedia('(min-width: 64em)')
function ajustarPanel() {
    if (panelFiltros && pantallaAncha.matches) panelFiltros.open = true
}
pantallaAncha.addEventListener('change', ajustarPanel)
ajustarPanel()

// Llena un select con las opciones que salen de los productos cargados.
function completarOpciones(select, valores) {
    if (!select) return

    const primeraOpcion = select.options[0]
    select.replaceChildren(primeraOpcion)

    valores.forEach((valor) => {
        const opcion = document.createElement('option')
        opcion.value = valor
        opcion.textContent = valor.charAt(0).toUpperCase() + valor.slice(1)
        select.appendChild(opcion)
    })
}

function mostrarPrecioMaximo() {
    if (rangoPrecio && valorPrecio) valorPrecio.textContent = formatearPrecio(rangoPrecio.value)
}

// Guarda los filtros en la dirección (?cat=...&talle=...) para poder compartir la búsqueda o volver atrás.
function guardarFiltrosEnUrl() {
    const parametros = new URLSearchParams()
    if (buscar?.value.trim()) parametros.set('q', buscar.value.trim())
    if (selectCategoria?.value !== 'todas') parametros.set('cat', selectCategoria.value)
    if (selectTalle?.value !== 'todos') parametros.set('talle', selectTalle.value)
    const consulta = parametros.toString()
    history.replaceState(null, '', consulta ? `?${consulta}` : location.pathname)
}

function actualizarCatalogo({ animar = false } = {}) {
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

    if (rangoPrecio) {
        productosFiltrados = filtrarPorPrecio(productosFiltrados, Number(rangoPrecio.value))
    }

    productosFiltrados = ordenarProductos(productosFiltrados, selectOrden?.value)

    contenedorProductos.classList.toggle('grilla-productos--animada', animar)
    renderizarCatalogo(contenedorProductos, productosFiltrados)

    if (resumen) {
        const cantidad = productosFiltrados.length
        resumen.textContent = cantidad === productosUrban.length
            ? `${cantidad} prendas con stock. Los precios son de contado.`
            : `${cantidad} de ${productosUrban.length} prendas coinciden con los filtros.`
    }

    guardarFiltrosEnUrl()
}

if (productosCargados) {
    conectarGrilla(contenedorProductos, productosUrban)

    const categorias = [...new Set(productosUrban.map((producto) => producto.categoria))].sort((a, b) => a.localeCompare(b, 'es'))
    const talles = [...new Set(productosUrban.flatMap((producto) => producto.talles))]
    completarOpciones(selectCategoria, categorias)
    completarOpciones(selectTalle, ordenarTalles(talles))

    // La barra de precio va de 0 hasta el precio más alto del catálogo.
    if (rangoPrecio) {
        const precioMaximo = Math.ceil(Math.max(...productosUrban.map((producto) => producto.precio)) / 1000) * 1000
        rangoPrecio.max = precioMaximo
        rangoPrecio.value = precioMaximo
        mostrarPrecioMaximo()
    }

    // Si la dirección ya trae filtros (por ejemplo, desde las categorías del inicio), los aplicamos.
    const parametros = new URLSearchParams(window.location.search)
    if (buscar) buscar.value = parametros.get('q') || ''
    if (selectCategoria && categorias.includes(parametros.get('cat'))) selectCategoria.value = parametros.get('cat')
    if (selectTalle && talles.includes(parametros.get('talle'))) selectTalle.value = parametros.get('talle')

    actualizarCatalogo({ animar: true })
}

// Cualquier cambio en el formulario de filtros vuelve a dibujar la grilla.
formFiltros?.addEventListener('input', (evento) => {
    if (evento.target === rangoPrecio) mostrarPrecioMaximo()
    actualizarCatalogo()
})

// En el celular, "Ver resultados" cierra el panel y te lleva a la grilla.
formFiltros?.addEventListener('submit', (evento) => {
    evento.preventDefault()
    if (!pantallaAncha.matches) panelFiltros.open = false
    contenedorProductos?.scrollIntoView({ block: 'start' })
})

buscar?.addEventListener('input', () => actualizarCatalogo())

// Como en esta página el buscador ya está a la vista, filtra mientras escribís, sin recargar.
buscar?.form?.addEventListener('submit', (evento) => {
    evento.preventDefault()
    actualizarCatalogo()
    contenedorProductos?.scrollIntoView({ block: 'start' })
})

botonLimpiar?.addEventListener('click', () => {
    formFiltros.reset()
    if (rangoPrecio) rangoPrecio.value = rangoPrecio.max
    if (buscar) buscar.value = ''
    mostrarPrecioMaximo()
    actualizarCatalogo()
})
