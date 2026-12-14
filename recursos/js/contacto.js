// ----------------------------------------------------------------------
// contacto.js
//
// Qué hace: revisa el formulario de contacto antes de enviarlo.
// Dónde se usa: contacto.html.
//
// Cómo funciona:
//   1. Al enviar, revisa todos los campos y muestra los errores al lado de cada uno.
//   2. Si está todo bien, pasa a la página de "consulta enviada".
// ----------------------------------------------------------------------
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

    // Si se borra el formulario, también se borran los mensajes de error.
    formulario.addEventListener('reset', () => {
        formulario.querySelectorAll('.campo__error').forEach((error) => { error.textContent = '' })
        formulario.querySelectorAll('[aria-invalid]').forEach((campo) => campo.removeAttribute('aria-invalid'))
    })
}
