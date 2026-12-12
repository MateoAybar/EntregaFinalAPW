// comportamiento compartido por todas las páginas: menú, buscador, contador del carrito y WhatsApp.
import { obtenerCarrito } from './funciones.js'
import { WHATSAPP_NUMERO } from './config.js'

// avisa al CSS que hay JavaScript: el menú y el buscador se abren con sus botones.
document.documentElement.classList.add('js')

// menú del celular -------------------------------------------------------------------
const botonMenu = document.querySelector('.encabezado__menu-boton')
const menu = document.getElementById('menu-principal')

function cambiarMenu(abrir) {
    if (!botonMenu || !menu) return
    botonMenu.setAttribute('aria-expanded', String(abrir))
    botonMenu.querySelector('.visualmente-oculto').textContent = abrir ? 'Cerrar menú' : 'Abrir menú'
    menu.classList.toggle('encabezado__nav--abierto', abrir)
}

botonMenu?.addEventListener('click', () => {
    cambiarMenu(botonMenu.getAttribute('aria-expanded') !== 'true')
})

// buscador desplegable -------------------------------------------------------------------
const botonBuscar = document.getElementById('boton-buscar')
const panelBusqueda = document.getElementById('panel-busqueda')
const campoBusqueda = document.getElementById('buscar-nav')

function cambiarBuscador(abrir) {
    if (!botonBuscar || !panelBusqueda) return
    panelBusqueda.hidden = !abrir
    botonBuscar.setAttribute('aria-expanded', String(abrir))
    if (abrir) campoBusqueda?.focus()
}

// en el catálogo el buscador queda abierto, porque filtra la grilla mientras se escribe.
const enCatalogo = document.getElementById('contenedor-productos') !== null
if (panelBusqueda && !enCatalogo) {
    panelBusqueda.hidden = true
    botonBuscar?.setAttribute('aria-expanded', 'false')
}

botonBuscar?.addEventListener('click', () => {
    cambiarBuscador(panelBusqueda.hidden)
})

// Escape cierra lo que esté abierto.
document.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Escape') return

    if (botonMenu?.getAttribute('aria-expanded') === 'true') {
        cambiarMenu(false)
        botonMenu.focus()
    } else if (panelBusqueda && !panelBusqueda.hidden && !enCatalogo) {
        cambiarBuscador(false)
        botonBuscar.focus()
    }
})

// contador del carrito -------------------------------------------------------------------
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

// botón flotante de WhatsApp: se muestra solo si hay un número configurado.
const botonWhatsapp = document.getElementById('boton-whatsapp')
if (botonWhatsapp && WHATSAPP_NUMERO) {
    const mensaje = encodeURIComponent('Hola CBA.URBAN, tengo una consulta.')
    botonWhatsapp.href = `https://wa.me/${WHATSAPP_NUMERO}?text=${mensaje}`
    botonWhatsapp.hidden = false
}

export { actualizarContador }
