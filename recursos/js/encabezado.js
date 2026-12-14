// ----------------------------------------------------------------------
// encabezado.js
//
// Qué hace: hace andar la parte de arriba de la página y el botón de WhatsApp.
// Dónde se usa: todas las páginas.
//
// Cómo funciona:
//   1. Abre y cierra el menú del celular.
//   2. Abre y cierra el buscador.
//   3. Muestra cuántas prendas hay en el carrito.
//   4. Muestra el botón flotante de WhatsApp.
// ----------------------------------------------------------------------
import { obtenerCarrito } from './funciones.js'
import { WHATSAPP_NUMERO } from './config.js'

// Le avisa al CSS que JavaScript está funcionando, así el menú y el buscador se abren con sus botones.
document.documentElement.classList.add('js')

// MENÚ DEL CELULAR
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

// BUSCADOR
const botonBuscar = document.getElementById('boton-buscar')
const panelBusqueda = document.getElementById('panel-busqueda')
const campoBusqueda = document.getElementById('buscar-nav')

function cambiarBuscador(abrir) {
    if (!botonBuscar || !panelBusqueda) return
    panelBusqueda.hidden = !abrir
    botonBuscar.setAttribute('aria-expanded', String(abrir))
    if (abrir) campoBusqueda?.focus()
}

// En el catálogo el buscador queda siempre abierto, porque filtra mientras escribís.
const enCatalogo = document.getElementById('contenedor-productos') !== null
if (panelBusqueda && !enCatalogo) {
    panelBusqueda.hidden = true
    botonBuscar?.setAttribute('aria-expanded', 'false')
}

botonBuscar?.addEventListener('click', () => {
    cambiarBuscador(panelBusqueda.hidden)
})

// Con la tecla Escape se cierra lo que esté abierto.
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

// CONTADOR DEL CARRITO
const contador = document.getElementById('productos-seleccionados')

// Muestra cuántas prendas hay en el carrito. Si saltar es true, el número hace un saltito al cambiar.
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

// Si el carrito cambia en otra pestaña, el contador se actualiza solo.
window.addEventListener('storage', (evento) => {
    if (evento.key === 'carrito') actualizarContador()
})

// Botón flotante de WhatsApp: solo aparece si hay un número cargado en config.js.
const botonWhatsapp = document.getElementById('boton-whatsapp')
if (botonWhatsapp && WHATSAPP_NUMERO) {
    const mensaje = encodeURIComponent('Hola CBA.URBAN, tengo una consulta.')
    botonWhatsapp.href = `https://wa.me/${WHATSAPP_NUMERO}?text=${mensaje}`
    botonWhatsapp.hidden = false
}

export { actualizarContador }
