// ----------------------------------------------------------------------
// tarjetas.js
//
// Qué hace: hace andar el botón "Agregar" de las tarjetas de producto.
// Dónde se usa: catálogo, ofertas, inicio y los sugeridos del carrito.
//
// Cómo funciona:
//   1. Hay un solo escuchador por grilla que atiende los clics de todas sus tarjetas, aunque la grilla se vuelva a dibujar.
//   2. Si la prenda tiene un solo talle y color, la agrega directo al carrito.
//   3. Si tiene varios, te lleva a la ficha para que elijas.
// ----------------------------------------------------------------------
import { obtenerCarrito, guardarCarrito } from './funciones.js'
import { actualizarContador } from './encabezado.js'

function mostrarDialogo(titulo, mensaje) {
    const dialogo = document.getElementById('dialogo')
    if (!dialogo) return
    document.getElementById('dialogo-titulo').textContent = titulo
    document.getElementById('dialogo-texto').textContent = mensaje
    dialogo.showModal()
}

// Un solo escuchador por grilla (delegación de eventos), aunque la grilla se vuelva a dibujar.
// alAgregar se llama después de sumar la prenda al carrito.
function conectarGrilla(contenedor, productos, alAgregar = () => {}) {
    if (!contenedor) return

    contenedor.addEventListener('click', (evento) => {
        const enlace = evento.target.closest('.tarjeta-producto__enlace')
        if (enlace) {
            localStorage.setItem('productoSeleccionado', enlace.dataset.id)
            return
        }

        const boton = evento.target.closest('.tarjeta-producto__boton')
        if (!boton) return

        const producto = productos.find((item) => item.id === boton.dataset.id)
        if (!producto) return

        // Si tiene varios talles o colores, se elige en la ficha.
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
            mostrarDialogo('Sin más stock', `Ya tenés en el carrito todas las unidades disponibles de ${producto.nombre}.`)
            return
        }

        carrito.push({ id: producto.id, talle: variante.talle, color: variante.color, cantidad: 1 })
        guardarCarrito(carrito)
        actualizarContador(true)
        mostrarDialogo('Producto agregado', `${producto.nombre}, talle ${variante.talle}, color ${variante.color}.`)
        alAgregar(producto)
    })
}

export { conectarGrilla }
