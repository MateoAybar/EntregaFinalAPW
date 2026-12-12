// carrusel horizontal: las flechas desplazan la lista y se deshabilitan en los extremos.
// en el celular se desliza con el dedo (scroll-snap en CSS).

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
