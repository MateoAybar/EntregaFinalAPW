// ----------------------------------------------------------------------
// perfil.js
//
// Qué hace: maneja "Mi cuenta": los datos de envío y los pedidos hechos desde este navegador.
// Dónde se usa: perfil.html.
//
// Cómo funciona:
//   1. Carga los datos guardados en el formulario y los guarda cuando los cambiás.
//   2. Muestra el historial de pedidos que se confirmaron desde el carrito.
//   3. Todo queda en el localStorage del navegador, no en un servidor.
// ----------------------------------------------------------------------
import { escaparHTML, formatearPrecio } from './funciones.js'

const formulario = document.getElementById('form-perfil')
const mensaje = document.getElementById('mensaje-perfil')
const cuerpoHistorial = document.getElementById('historial-pedidos')
const clavePerfil = 'perfilUsuario'

try {
    const datos = JSON.parse(localStorage.getItem(clavePerfil) || 'null')
    if (datos && formulario) {
        Object.entries(datos).forEach(([nombre, valor]) => {
            const campo = formulario.elements.namedItem(nombre)
            if (campo) campo.value = valor
        })
    }
} catch (error) {
    console.error('No se pudo leer el perfil guardado:', error)
}

formulario?.addEventListener('submit', (evento) => {
    evento.preventDefault()
    if (!formulario.reportValidity()) return

    const datos = Object.fromEntries(new FormData(formulario).entries())
    try {
        localStorage.setItem(clavePerfil, JSON.stringify(datos))
        mensaje.textContent = 'Datos guardados en este navegador.'
    } catch (error) {
        mensaje.textContent = 'No se pudieron guardar los datos en este navegador.'
        console.error(error)
    }
})

// Historial de pedidos confirmados desde el carrito.
try {
    const historial = JSON.parse(localStorage.getItem('historialPedidos') || '[]')

    if (cuerpoHistorial && historial.length > 0) {
        cuerpoHistorial.innerHTML = historial.map((pedido) => {
            const fecha = new Date(pedido.fecha).toLocaleDateString('es-AR')
            const detalle = pedido.articulos
                .map((articulo) => `${escaparHTML(articulo.nombre)} (${escaparHTML(articulo.talle)}) × ${articulo.cantidad}`)
                .join('<br>')
            return `
                <tr>
                    <td>${escaparHTML(pedido.numero)}</td>
                    <td>${fecha}</td>
                    <td>${detalle}</td>
                    <td>${formatearPrecio(pedido.total)}</td>
                </tr>
            `
        }).join('')
    }
} catch (error) {
    console.error('No se pudo leer el historial de pedidos:', error)
}
