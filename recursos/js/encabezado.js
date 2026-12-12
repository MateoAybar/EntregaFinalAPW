// comportamiento compartido por todas las páginas: menú del celular y contador del carrito.
import { obtenerCarrito } from './funciones.js'

// avisa al CSS que hay JavaScript, para ocultar el menú hasta que se abra con el botón.
document.documentElement.classList.add('js')

const botonMenu = document.querySelector('.encabezado__menu-boton')
const menu = document.getElementById('menu-principal')

function cerrarMenu() {
    if (!botonMenu) return
    botonMenu.setAttribute('aria-expanded', 'false')
    botonMenu.querySelector('.visualmente-oculto').textContent = 'Abrir menú'
}

if (botonMenu && menu) {
    botonMenu.addEventListener('click', () => {
        const abierto = botonMenu.getAttribute('aria-expanded') === 'true'
        if (abierto) {
            cerrarMenu()
            return
        }
        botonMenu.setAttribute('aria-expanded', 'true')
        botonMenu.querySelector('.visualmente-oculto').textContent = 'Cerrar menú'
    })

    document.addEventListener('keydown', (evento) => {
        if (evento.key === 'Escape' && botonMenu.getAttribute('aria-expanded') === 'true') {
            cerrarMenu()
            botonMenu.focus()
        }
    })
}

const contador = document.getElementById('productos-seleccionados')

// muestra la cantidad de unidades en el carrito. con saltar=true el número hace una animación corta.
function actualizarContador(saltar = false) {
    if (!contador) return

    const cantidad = obtenerCarrito().reduce((total, item) => total + item.cantidad, 0)
    contador.textContent = cantidad
    contador.hidden = cantidad === 0

    if (saltar) {
        contador.classList.remove('encabezado__contador--salto')
        void contador.offsetWidth
        contador.classList.add('encabezado__contador--salto')
    }
}

actualizarContador()

// si el carrito cambia en otra pestaña, el contador se actualiza solo.
window.addEventListener('storage', (evento) => {
    if (evento.key === 'carrito') actualizarContador()
})

export { actualizarContador }
