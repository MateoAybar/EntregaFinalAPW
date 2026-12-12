// muestra con una animación los elementos marcados con data-revelar cuando entran en pantalla.
// usa IntersectionObserver para no escuchar el scroll en cada movimiento.

const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches

function revelar(elementos) {
    if (movimientoReducido || !('IntersectionObserver' in window)) {
        elementos.forEach((elemento) => elemento.classList.add('es-visible'))
        return
    }

    const observador = new IntersectionObserver((entradas) => {
        entradas.forEach((entrada) => {
            if (entrada.isIntersecting) {
                entrada.target.classList.add('es-visible')
                observador.unobserve(entrada.target)
            }
        })
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.15 })

    elementos.forEach((elemento) => observador.observe(elemento))
}

revelar(document.querySelectorAll('[data-revelar]'))

export { revelar }
