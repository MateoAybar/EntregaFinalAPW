// ----------------------------------------------------------------------
// nieve.js
//
// Qué hace: dibuja la nieve que cae sobre el banner de Navidad.
// Dónde se usa: index.html (lo llama inicio.js).
//
// Cómo funciona:
//   1. Dibuja los copos en un canvas.
//   2. Se frena cuando el banner no está en pantalla o la pestaña está oculta, para no gastar batería.
//   3. No se activa si la persona pidió menos movimiento en su sistema.
// ----------------------------------------------------------------------

function activarNieve(canvas) {
    if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const contexto = canvas.getContext('2d')
    let copos = []
    let ancho = 0
    let alto = 0
    let visible = true
    let cuadro = null

    function crearCopo(enCualquierAltura) {
        return {
            x: Math.random() * ancho,
            y: enCualquierAltura ? Math.random() * alto : -10,
            radio: 1 + Math.random() * 2.5,
            velocidad: 0.4 + Math.random() * 1.1,
            oscilacion: Math.random() * Math.PI * 2,
            opacidad: 0.35 + Math.random() * 0.5
        }
    }

    function ajustarTamano() {
        const escala = window.devicePixelRatio || 1
        ancho = canvas.clientWidth
        alto = canvas.clientHeight
        canvas.width = ancho * escala
        canvas.height = alto * escala
        contexto.setTransform(escala, 0, 0, escala, 0, 0)

        // La cantidad de copos depende del tamaño del banner.
        const cantidad = Math.round((ancho * alto) / 9000)
        copos = Array.from({ length: Math.min(cantidad, 160) }, () => crearCopo(true))
    }

    function dibujar() {
        contexto.clearRect(0, 0, ancho, alto)

        copos.forEach((copo, indice) => {
            copo.y += copo.velocidad
            copo.oscilacion += 0.02
            copo.x += Math.sin(copo.oscilacion) * 0.4

            if (copo.y > alto + 10) copos[indice] = crearCopo(false)

            contexto.beginPath()
            contexto.arc(copo.x, copo.y, copo.radio, 0, Math.PI * 2)
            contexto.fillStyle = `rgba(255, 255, 255, ${copo.opacidad})`
            contexto.fill()
        })

        cuadro = requestAnimationFrame(dibujar)
    }

    function arrancar() {
        if (cuadro === null && visible && !document.hidden) cuadro = requestAnimationFrame(dibujar)
    }

    function frenar() {
        cancelAnimationFrame(cuadro)
        cuadro = null
    }

    new ResizeObserver(ajustarTamano).observe(canvas)

    new IntersectionObserver(([entrada]) => {
        visible = entrada.isIntersecting
        visible ? arrancar() : frenar()
    }).observe(canvas)

    document.addEventListener('visibilitychange', () => (document.hidden ? frenar() : arrancar()))

    ajustarTamano()
    arrancar()
}

export { activarNieve }
