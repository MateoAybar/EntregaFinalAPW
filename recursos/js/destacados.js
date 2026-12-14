// ----------------------------------------------------------------------
// destacados.js
//
// Qué hace: hace andar el banner grande de promociones del inicio y la cuenta regresiva a Navidad.
// Dónde se usa: index.html (lo llama inicio.js).
//
// Cómo funciona:
//   1. Cada diapositiva tiene una barrita que se va llenando; cuando se llena, pasa a la siguiente.
//   2. Se puede pausar con el botón, y se pausa solo cuando pasás el mouse o el teclado por encima.
//   3. Se cambia con los puntitos, deslizando con el dedo o con las flechas del teclado.
// ----------------------------------------------------------------------
import { tiempoRestante } from './promos.js'
import { NAVIDAD } from './config.js'

function activarDestacados(seccion) {
    const diapositivas = [...seccion.querySelectorAll('.diapositiva')]
    const indicadores = [...seccion.querySelectorAll('.destacados__indicador')]
    const botonPausa = seccion.querySelector('#boton-pausa')
    const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let actual = 0
    // Si la persona pidió menos movimiento en su sistema, el banner arranca en pausa.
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
                // Reiniciamos la animación de la barrita.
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

    // Cuando la barrita termina de llenarse, pasa a la siguiente diapositiva.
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

    // Se pausa mientras el mouse o el teclado están sobre el banner.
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

    // Deslizar con el dedo para cambiar de diapositiva.
    let inicioX = null
    seccion.addEventListener('pointerdown', (evento) => { inicioX = evento.clientX })
    seccion.addEventListener('pointerup', (evento) => {
        if (inicioX === null) return
        const distancia = evento.clientX - inicioX
        if (Math.abs(distancia) > 60) mostrar(actual + (distancia < 0 ? 1 : -1))
        inicioX = null
    })

    // Flechas del teclado cuando estás parado en los controles.
    seccion.querySelector('.destacados__controles').addEventListener('keydown', (evento) => {
        if (evento.key === 'ArrowRight') mostrar(actual + 1)
        if (evento.key === 'ArrowLeft') mostrar(actual - 1)
    })

    actualizarPausa()
    mostrar(0)
}

// Cuenta regresiva a Navidad: se actualiza cada minuto y desaparece cuando ya pasó.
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
