// página de precios de contado: muestra las prendas con mayor ahorro en pesos frente al precio de lista.
import { cargarProductos } from './productos.js'
import { renderizarCatalogo } from './funciones.js'
import { conectarGrilla } from './tarjetas.js'

const contenedor = document.getElementById('contenedor-ofertas')

// ahorro en pesos de pagar de contado en lugar del precio de lista.
function calcularAhorro(producto) {
    return producto.precioLista ? producto.precioLista - producto.precio : 0
}

// la prenda con mayor ahorro de cada categoría, ordenadas de mayor a menor ahorro.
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
