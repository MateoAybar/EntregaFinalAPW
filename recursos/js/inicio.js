// página de inicio: arma un carrusel por categoría con los productos de la API.
import { cargarProductos } from './productos.js'
import { crearTarjetaProducto, stockTotal } from './funciones.js'
import { conectarGrilla } from './tarjetas.js'
import { activarCarrusel } from './carrusel.js'
import { activarDestacados, activarCuentaRegresiva } from './destacados.js'
import { activarNieve } from './nieve.js'

const PRODUCTOS_POR_CARRUSEL = 10
const vitrinas = document.querySelectorAll('.vitrina[data-categoria]')
const destacados = document.querySelector('.destacados')

// el banner no depende de los productos: se activa antes de cargarlos.
if (destacados) {
    activarDestacados(destacados)
    activarCuentaRegresiva()
    activarNieve(destacados.querySelector('.nieve'))
}

try {
    const productos = await cargarProductos()

    vitrinas.forEach((vitrina) => {
        const lista = vitrina.querySelector('.carrusel')

        // primero las prendas con más unidades, así hay más talles para elegir.
        const elegidos = productos
            .filter((producto) => producto.categoria === vitrina.dataset.categoria)
            .sort((a, b) => (stockTotal(b) ?? 0) - (stockTotal(a) ?? 0))
            .slice(0, PRODUCTOS_POR_CARRUSEL)

        if (elegidos.length === 0) {
            vitrina.hidden = true
            return
        }

        lista.innerHTML = elegidos.map((producto, indice) => crearTarjetaProducto(producto, indice)).join('')
        lista.classList.add('carrusel--animado')
        conectarGrilla(lista, productos)
        activarCarrusel(vitrina)
    })
} catch (error) {
    console.error(error)
    vitrinas.forEach((vitrina) => {
        vitrina.querySelector('.carrusel').innerHTML = '<li class="grilla-productos__aviso" role="alert">No se pudieron cargar las prendas. Recargá la página.</li>'
    })
}
