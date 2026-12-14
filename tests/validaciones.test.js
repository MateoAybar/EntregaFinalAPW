// Tests de validaciones.js: cada validación de los formularios.
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
    validarNombre,
    validarEmail,
    validarTelefono,
    validarDireccion,
    validarCodigoPostal,
    validarMensaje
} from '../recursos/js/validaciones.js'

describe('validaciones', () => {
    test('nombre: obligatorio, mínimo 3 letras y sin números', () => {
        assert.equal(validarNombre('Mateo Aybar'), '')
        assert.equal(validarNombre('José Ñandú'), '')
        assert.notEqual(validarNombre(''), '')
        assert.notEqual(validarNombre('Jo'), '')
        assert.notEqual(validarNombre('Mateo123'), '')
    })

    test('correo electrónico', () => {
        assert.equal(validarEmail('mateo@correo.com'), '')
        assert.notEqual(validarEmail('mateo@correo'), '')
        assert.notEqual(validarEmail('mateo correo.com'), '')
        assert.notEqual(validarEmail(''), '')
    })

    test('teléfono: entre 8 y 15 números, admite espacios y +', () => {
        assert.equal(validarTelefono('351 303 0297'), '')
        assert.equal(validarTelefono('+54 9 351 3030297'), '')
        assert.notEqual(validarTelefono('1234'), '')
        assert.notEqual(validarTelefono('351-abc-0297'), '')
    })

    test('dirección: necesita la altura de la calle', () => {
        assert.equal(validarDireccion('Caseros 100'), '')
        assert.notEqual(validarDireccion('Caseros'), '')
        assert.notEqual(validarDireccion(''), '')
    })

    test('código postal: de 4 a 8 números', () => {
        assert.equal(validarCodigoPostal('5000'), '')
        assert.notEqual(validarCodigoPostal('50'), '')
        assert.notEqual(validarCodigoPostal('X5000'), '')
    })

    test('mensaje: respeta el mínimo y el máximo', () => {
        assert.equal(validarMensaje('Quiero saber talles'), '')
        assert.notEqual(validarMensaje('Hola'), '')
        assert.notEqual(validarMensaje('a'.repeat(501)), '')
    })
})
