// ----------------------------------------------------------------------
// carrusel.js
//
// Qué hace: hace andar los carruseles de productos del inicio.
// Dónde se usa: index.html (lo llama inicio.js).
//
// Cómo funciona:
//   1. Las flechas mueven la fila de productos y se apagan cuando llegás a una punta.
//   2. En el celular se pasa con el dedo (eso lo resuelve el CSS).
// ----------------------------------------------------------------------

function activarCarrusel(seccion) {
    const lista = seccion.querySelector('.carrusel')
    const botones = seccion.querySelectorAll('.carrusel__boton')
    if (!lista) return

    function actualizarBotones() {
        const alInicio = lista.scrollLeft <= 4
        const alFinal = lista.scrollLeft + lista.clientWidth >= lista.scrollWidth - 4
        botones.forEach((boton) => {
            boton.disabled = boton.dataset.direccion === '-1' ? alInicio : alFinal
        })
    }

    botones.forEach((boton) => {
        boton.addEventListener('click', () => {
            const paso = lista.clientWidth * 0.85 * Number(boton.dataset.direccion)
            lista.scrollBy({ left: paso, behavior: 'smooth' })
        })
    })

    lista.addEventListener('scroll', actualizarBotones, { passive: true })
    window.addEventListener('resize', actualizarBotones)
    actualizarBotones()
}

export { activarCarrusel }
