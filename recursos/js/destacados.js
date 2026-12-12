// banner de promociones del inicio: pase automático, pausa, indicadores, deslizar y cuenta regresiva.
import { tiempoRestante } from './promos.js'
import { NAVIDAD } from './config.js'

function activarDestacados(seccion) {
    const diapositivas = [...seccion.querySelectorAll('.diapositiva')]
    const indicadores = [...seccion.querySelectorAll('.destacados__indicador')]
    const botonPausa = seccion.querySelector('#boton-pausa')
    const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let actual = 0
    // con movimiento reducido el pase automático arranca en pausa.
    let pausadoPorUsuario = movimientoReducido

    function mostrar(indice) {
        actual = (indice + diapositivas.length) % diapositivas.length

        diapositivas.forEach((diapositiva, posicion) => {
            const activa = posicion === actual
            diapositiva.classList.toggle('diapositiva--activa', activa)
            diapositiva.inert = !activa
        })

        indicadores.forEach((indicador, posicion) => {
            indicador.setAttribute('aria-current', 'false')
            if (posicion === actual) {
                // se reinicia la animación de la barra
                void indicador.offsetWidth
                indicador.setAttribute('aria-current', 'true')
            }
        })
    }

    function actualizarPausa() {
        botonPausa.setAttribute('aria-pressed', String(pausadoPorUsuario))
        botonPausa.querySelector('.visualmente-oculto').textContent = pausadoPorUsuario ? 'Reanudar el pase automático' : 'Pausar el pase automático'
        seccion.classList.toggle('destacados--pausado', pausadoPorUsuario)
    }

    // cuando la barra termina de llenarse, pasa a la siguiente diapositiva.
    indicadores.forEach((indicador, posicion) => {
        indicador.addEventListener('click', () => mostrar(posicion))
        indicador.addEventListener('animationend', (evento) => {
            if (evento.animationName === 'llenar' && posicion === actual && !pausadoPorUsuario) mostrar(actual + 1)
        })
    })

    botonPausa.addEventListener('click', () => {
        pausadoPorUsuario = !pausadoPorUsuario
        actualizarPausa()
    })

    // se pausa mientras el mouse o el foco del teclado están en el banner.
    const pausarTemporal = () => seccion.classList.add('destacados--pausado')
    const reanudarTemporal = () => {
        if (!pausadoPorUsuario) seccion.classList.remove('destacados--pausado')
    }
    seccion.addEventListener('mouseenter', pausarTemporal)
    seccion.addEventListener('mouseleave', reanudarTemporal)
    seccion.addEventListener('focusin', pausarTemporal)
    seccion.addEventListener('focusout', (evento) => {
        if (!seccion.contains(evento.relatedTarget)) reanudarTemporal()
    })

    // deslizar con el dedo para cambiar de diapositiva.
    let inicioX = null
    seccion.addEventListener('pointerdown', (evento) => { inicioX = evento.clientX })
    seccion.addEventListener('pointerup', (evento) => {
        if (inicioX === null) return
        const distancia = evento.clientX - inicioX
        if (Math.abs(distancia) > 60) mostrar(actual + (distancia < 0 ? 1 : -1))
        inicioX = null
    })

    // flechas del teclado cuando el foco está en los controles.
    seccion.querySelector('.destacados__controles').addEventListener('keydown', (evento) => {
        if (evento.key === 'ArrowRight') mostrar(actual + 1)
        if (evento.key === 'ArrowLeft') mostrar(actual - 1)
    })

    actualizarPausa()
    mostrar(0)
}

// cuenta regresiva a Navidad: se actualiza cada minuto y se oculta cuando ya pasó.
function activarCuentaRegresiva() {
    const contenedor = document.getElementById('cuenta-regresiva')
    if (!contenedor) return

    function actualizar() {
        const { dias, horas } = tiempoRestante(NAVIDAD)
        contenedor.hidden = dias === 0 && horas === 0
        document.getElementById('cuenta-dias').textContent = dias
        document.getElementById('cuenta-horas').textContent = horas
    }

    actualizar()
    setInterval(actualizar, 60000)
}

export { activarDestacados, activarCuentaRegresiva }
