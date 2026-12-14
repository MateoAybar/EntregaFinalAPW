// ----------------------------------------------------------------------
// validaciones.js
//
// Qué hace: revisa que los datos de los formularios estén bien (nombre, correo, teléfono, dirección...).
// Dónde se usa: formulario de envío del carrito, contacto y mi cuenta.
//
// Cómo funciona:
//   1. Cada función recibe lo que escribió la persona y devuelve el mensaje de error, o nada si está bien.
//   2. validarFormulario revisa todos los campos juntos al enviar y muestra cada error al lado de su campo.
//   3. validarAlCorregir vuelve a revisar un campo apenas la persona lo arregla.
// ----------------------------------------------------------------------

function validarNombre(valor) {
    const texto = String(valor ?? '').trim()
    if (texto === '') return 'Escribí tu nombre y apellido.'
    if (texto.length < 3) return 'El nombre tiene que tener al menos 3 letras.'
    if (!/^[\p{L}' .-]+$/u.test(texto)) return 'El nombre solo puede tener letras y espacios.'
    return ''
}

function validarEmail(valor) {
    const texto = String(valor ?? '').trim()
    if (texto === '') return 'Escribí tu correo electrónico.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(texto)) return 'Revisá el correo: debe tener la forma nombre@dominio.com.'
    return ''
}

function validarTelefono(valor) {
    const texto = String(valor ?? '').trim()
    const digitos = texto.replace(/\D/g, '')
    if (texto === '') return 'Escribí un teléfono de contacto.'
    if (!/^[0-9 +()-]+$/.test(texto)) return 'El teléfono solo puede tener números, espacios y los signos + ( ) -.'
    if (digitos.length < 8 || digitos.length > 15) return 'El teléfono tiene que tener entre 8 y 15 números.'
    return ''
}

function validarDireccion(valor) {
    const texto = String(valor ?? '').trim()
    if (texto === '') return 'Escribí la dirección de entrega.'
    if (texto.length < 5) return 'La dirección es demasiado corta.'
    if (!/\d/.test(texto)) return 'Agregá la altura de la calle a la dirección.'
    return ''
}

function validarCodigoPostal(valor) {
    const texto = String(valor ?? '').trim()
    if (!/^[0-9]{4,8}$/.test(texto)) return 'El código postal tiene que tener de 4 a 8 números.'
    return ''
}

function validarMensaje(valor, minimo = 10, maximo = 500) {
    const texto = String(valor ?? '').trim()
    if (texto.length < minimo) return `El mensaje tiene que tener al menos ${minimo} caracteres.`
    if (texto.length > maximo) return `El mensaje no puede superar los ${maximo} caracteres.`
    return ''
}

// Revisa todo el formulario. Recibe qué función valida cada campo, muestra los errores al lado
// de cada uno (en el párrafo que indica aria-describedby) y devuelve true si estaba todo bien.
function validarFormulario(formulario, reglas) {
    let primerCampoConError = null

    Object.entries(reglas).forEach(([nombre, validar]) => {
        const campo = formulario.elements.namedItem(nombre)
        if (!campo) return

        const mensaje = validar(campo.value)
        const idError = (campo.getAttribute('aria-describedby') || '').split(' ').find((id) => id.startsWith('error-'))
        const contenedorError = idError ? document.getElementById(idError) : null

        if (contenedorError) contenedorError.textContent = mensaje
        campo.setAttribute('aria-invalid', mensaje ? 'true' : 'false')

        if (mensaje && !primerCampoConError) primerCampoConError = campo
    })

    if (primerCampoConError) primerCampoConError.focus()
    return primerCampoConError === null
}

// Cuando la persona corrige un campo con error, lo vuelve a revisar sin esperar a que envíe.
function validarAlCorregir(formulario, reglas) {
    Object.entries(reglas).forEach(([nombre, validar]) => {
        const campo = formulario.elements.namedItem(nombre)
        if (!campo) return

        campo.addEventListener('input', () => {
            if (campo.getAttribute('aria-invalid') !== 'true') return
            validarFormulario(formulario, { [nombre]: validar })
            campo.focus()
        })
    })
}

export {
    validarNombre,
    validarEmail,
    validarTelefono,
    validarDireccion,
    validarCodigoPostal,
    validarMensaje,
    validarFormulario,
    validarAlCorregir
}
