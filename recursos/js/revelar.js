// ----------------------------------------------------------------------
// revelar.js
//
// Qué hace: hace aparecer con una animación suave los títulos y bloques a medida que bajás por la página.
// Dónde se usa: todas las páginas.
//
// Cómo funciona:
//   1. Busca los elementos marcados con data-revelar.
//   2. Un IntersectionObserver avisa cuándo entran en pantalla, sin tener que revisar el scroll todo el tiempo.
// ----------------------------------------------------------------------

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
