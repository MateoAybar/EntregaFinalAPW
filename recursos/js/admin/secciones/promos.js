import { api } from '../api.js'
import { h, vaciar, fecha, tabla, aviso, error, confirmar, formularioDialogo, insignia } from '../ui.js'
import { cargarCatalogo, categoriasDe } from '../datos.js'

const TIPOS = {
    carteras: 'Promo carteras (2 o más)',
    porcentaje: 'Porcentaje de descuento',
    monto_fijo: 'Monto fijo de descuento'
}

function describirValor(promo) {
    if (promo.tipo === 'monto_fijo') return `$ ${Number(promo.valor).toLocaleString('es-AR')}`
    return `${promo.valor} %`
}

function vigente(promo, hoy) {
    if (!promo.activa) return false
    if (promo.desde && hoy < promo.desde) return false
    if (promo.hasta && hoy > promo.hasta) return false
    return true
}

function editarPromo(promo, categorias, alTerminar) {
    formularioDialogo({
        titulo: promo ? `Editar: ${promo.nombre}` : 'Nueva promoción',
        campos: [
            { nombre: 'nombre', etiqueta: 'Nombre', requerido: true, valor: promo?.nombre || '', ancho: 'completo' },
            { nombre: 'tipo', etiqueta: 'Tipo', tipo: 'select', valor: promo?.tipo || 'porcentaje', opciones: Object.entries(TIPOS) },
            { nombre: 'valor', etiqueta: 'Valor', tipo: 'number', min: 0, paso: 'any', requerido: true, valor: promo?.valor ?? '', ayuda: 'Porcentaje o monto, según el tipo.' },
            { nombre: 'categoria', etiqueta: 'Categoría', tipo: 'select', valor: promo?.categoria || '', opciones: [['', 'Todas'], ...categorias.map((categoria) => [categoria, categoria])] },
            { nombre: 'desde', etiqueta: 'Desde', tipo: 'date', valor: promo?.desde || '' },
            { nombre: 'hasta', etiqueta: 'Hasta', tipo: 'date', valor: promo?.hasta || '' },
            { nombre: 'descripcion', etiqueta: 'Descripción', tipo: 'textarea', ancho: 'completo', valor: promo?.descripcion || '' },
            { nombre: 'activa', etiqueta: 'Activa', tipo: 'checkbox', valor: promo ? promo.activa : true, ancho: 'completo' }
        ],
        validar: (valores) => {
            const errores = {}
            if (valores.tipo !== 'monto_fijo' && valores.valor > 100) errores.valor = 'Un porcentaje no puede pasar de 100.'
            if (valores.desde && valores.hasta && valores.hasta < valores.desde) errores.hasta = 'La fecha de fin es anterior a la de inicio.'
            return errores
        },
        guardar: async (valores) => {
            const cuerpo = {
                ...valores,
                categoria: valores.categoria || null,
                desde: valores.desde || null,
                hasta: valores.hasta || null,
                descripcion: valores.descripcion || null
            }
            if (promo) await api(`promociones?id=eq.${promo.id}`, { metodo: 'PATCH', cuerpo, prefer: 'return=minimal' })
            else await api('promociones', { metodo: 'POST', cuerpo, prefer: 'return=minimal' })
            aviso('Promoción guardada.')
            await alTerminar()
        }
    })
}

export default {
    id: 'promos',
    titulo: 'Promociones',
    icono: '%',
    soloAdmin: true,
    async render(contenedor) {
        const zonaTabla = h('div', {})
        const categorias = categoriasDe(await cargarCatalogo())
        const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Cordoba' }).format(new Date())

        async function cargar() {
            const promos = await api('promociones?select=*&order=activa.desc,created_at.desc')
            vaciar(zonaTabla, tabla({
                titulo: 'Promociones',
                vacio: 'No hay promociones cargadas.',
                filas: promos,
                columnas: [
                    { titulo: 'Promoción', valor: (promo) => h('div', {}, h('strong', {}, promo.nombre), promo.descripcion ? h('p', { class: 'texto-suave' }, promo.descripcion) : null) },
                    { titulo: 'Tipo', valor: (promo) => TIPOS[promo.tipo] },
                    { titulo: 'Valor', clase: 'numero', valor: describirValor },
                    { titulo: 'Categoría', valor: (promo) => promo.categoria || 'Todas' },
                    { titulo: 'Vigencia', valor: (promo) => (promo.desde || promo.hasta ? `${promo.desde ? fecha(promo.desde) : 'Ya'} → ${promo.hasta ? fecha(promo.hasta) : 'sin fin'}` : 'Sin fecha') },
                    { titulo: 'Estado', valor: (promo) => (vigente(promo, hoy) ? insignia('Vigente', 'ok') : insignia(promo.activa ? 'Fuera de fecha' : 'Pausada', 'neutra')) },
                    {
                        titulo: 'Acciones',
                        valor: (promo) => h('div', { class: 'acciones-fila' },
                            h('button', { type: 'button', class: 'boton-texto', onclick: () => editarPromo(promo, categorias, cargar) }, 'Editar'),
                            h('button', {
                                type: 'button',
                                class: 'boton-texto boton-texto--peligro',
                                onclick: async () => {
                                    if (!await confirmar(`¿Borrar la promoción "${promo.nombre}"?`, { textoAceptar: 'Borrar', peligro: true })) return
                                    try {
                                        await api(`promociones?id=eq.${promo.id}`, { metodo: 'DELETE', prefer: 'return=minimal' })
                                        aviso('Promoción borrada.')
                                        await cargar()
                                    } catch (e) {
                                        error(e)
                                    }
                                }
                            }, 'Borrar'))
                    }
                ]
            }))
        }

        vaciar(contenedor,
            h('div', { class: 'seccion-panel__cabecera' },
                h('h1', { id: 'titulo-promos', class: 'seccion-panel__titulo' }, 'Promociones'),
                h('button', { type: 'button', class: 'boton boton--primario', onclick: () => editarPromo(null, categorias, cargar) }, 'Nueva promoción')),
            h('p', { class: 'seccion-panel__bajada' }, 'Al registrar una venta en el panel, la promo carteras activa se aplica sola y respeta su fecha de fin. La tienda web, por ahora, sigue mostrando las promos de Navidad escritas en su código.'),
            zonaTabla)
        await cargar()
    }
}
