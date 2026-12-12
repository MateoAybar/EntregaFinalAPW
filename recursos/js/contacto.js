// formulario de contacto: validación en JavaScript antes de enviar.
import { validarNombre, validarEmail, validarMensaje, validarFormulario, validarAlCorregir } from './validaciones.js'

const formulario = document.getElementById('form-contacto')

const reglas = {
    nombre: validarNombre,
    email: validarEmail,
    comentario: (valor) => validarMensaje(valor, 10, 500)
}

if (formulario) {
    validarAlCorregir(formulario, reglas)

    formulario.addEventListener('submit', (evento) => {
        if (!validarFormulario(formulario, reglas)) {
            evento.preventDefault()
        }
    })

    // al borrar el formulario también se borran los mensajes de error.
    formulario.addEventListener('reset', () => {
        formulario.querySelectorAll('.campo__error').forEach((error) => { error.textContent = '' })
        formulario.querySelectorAll('[aria-invalid]').forEach((campo) => campo.removeAttribute('aria-invalid'))
    })
}
