// ----------------------------------------------------------------------
// ofertas.js
//
// Qué hace: arma la página "Precios de contado" con las prendas donde más se ahorra pagando en efectivo.
// Dónde se usa: ofertas.html.
//
// Cómo funciona:
//   1. Calcula cuánto se ahorra en cada prenda.
//   2. Elige la de mayor ahorro de cada categoría.
//   3. Las muestra ordenadas de mayor a menor ahorro.
// ----------------------------------------------------------------------
import { cargarProductos } from './productos.js'
import { renderizarCatalogo } from './funciones.js'
import { conectarGrilla } from './tarjetas.js'

const contenedor = document.getElementById('contenedor-ofertas')

// Cuántos pesos se ahorran pagando de contado en vez del precio de lista.
function calcularAhorro(producto) {
    return producto.precioLista ? producto.precioLista - producto.precio : 0
}

// La prenda con más ahorro de cada categoría, de mayor a menor.
function elegirMayoresAhorros(productos) {
    const mejorPorCategoria = new Map()

    productos.forEach((producto) => {
        const actual = mejorPorCategoria.get(producto.categoria)
        if (!actual || calcularAhorro(producto) > calcularAhorro(actual)) {
            mejorPorCategoria.set(producto.categoria, producto)
        }
    })

    return [...mejorPorCategoria.values()].sort((a, b) => calcularAhorro(b) - calcularAhorro(a))
}

try {
    const productos = await cargarProductos()
    contenedor.classList.add('grilla-productos--animada')
    renderizarCatalogo(contenedor, elegirMayoresAhorros(productos), 'No hay prendas con stock en este momento.')
    conectarGrilla(contenedor, productos)
} catch (error) {
    console.error(error)
    contenedor.innerHTML = '<li class="grilla-productos__aviso" role="alert">No se pudieron cargar las prendas. Recargá la página.</li>'
}
