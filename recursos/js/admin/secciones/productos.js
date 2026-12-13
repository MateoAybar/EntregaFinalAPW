import { api, rpc, subirFoto } from '../api.js'
import { h, vaciar, precio, tabla, aviso, error, confirmar, formularioDialogo, abrirDialogo, campo, leerFormulario, mostrarErrores, erroresNativos, insignia } from '../ui.js'
import { cargarCatalogo, invalidarCatalogo, categoriasDe, stockDe, nombreProducto, textoVariante } from '../datos.js'
import { precioListaDesdeContado, margen, costoDe } from '../calculos.js'
import { abrirAjuste } from './stock.js'

const estado = { texto: '', categoria: '', activo: 'activos' }

function filtrar(productos) {
    const texto = estado.texto.toLowerCase()
    return productos.filter((producto) => {
        if (estado.activo === 'activos' && !producto.activo) return false
        if (estado.activo === 'inactivos' && producto.activo) return false
        if (estado.categoria && producto.categoria !== estado.categoria) return false
        if (texto && !`${producto.nombre} ${producto.tipo || ''}`.toLowerCase().includes(texto)) return false
        return true
    })
}

function miniatura(producto) {
    if (!producto.imagen_url) return h('span', { class: 'miniatura-panel miniatura-panel--vacia', 'aria-label': 'Sin foto' }, '—')
    return h('img', { class: 'miniatura-panel', src: producto.imagen_url, alt: '', width: '48', height: '48', loading: 'lazy' })
}

function camposProducto(producto, categorias, esAdmin) {
    const costo = producto ? costoDe(producto) : null
    const campos = [
        { nombre: 'nombre', etiqueta: 'Nombre', requerido: true, valor: producto ? nombreProducto(producto) : '', ancho: 'completo' },
        { nombre: 'categoria', etiqueta: 'Categoría', requerido: true, valor: producto?.categoria || '', lista: 'lista-categorias', ayuda: 'Elegí una existente o escribí una nueva.' },
        { nombre: 'tipo', etiqueta: 'Tipo o línea', valor: producto?.tipo || '', ayuda: 'Opcional. Por ejemplo: luxury, básico.' },
        { nombre: 'precio_contado', etiqueta: 'Precio de contado', tipo: 'number', min: 0, paso: 1, requerido: true, valor: producto?.precio_contado ?? '', ayuda: 'Efectivo o transferencia.' },
        { nombre: 'precio_lista', etiqueta: 'Precio de lista (tarjeta)', tipo: 'number', min: 0, paso: 1, valor: producto?.precio_lista ?? '', ayuda: 'Si lo dejás vacío se calcula: contado + 32 %.' }
    ]
    if (esAdmin) campos.push({ nombre: 'costo', etiqueta: 'Costo', tipo: 'number', min: 0, paso: 1, valor: costo ?? '', ayuda: 'Privado: no se muestra en la tienda.' })
    campos.push(
        { nombre: 'descripcion', etiqueta: 'Descripción', tipo: 'textarea', valor: producto?.descripcion || '', ancho: 'completo' },
        { nombre: 'foto', etiqueta: 'Foto', tipo: 'file', aceptar: 'image/jpeg,image/png,image/webp', ayuda: 'JPG, PNG o WebP de hasta 5 MB. Reemplaza la actual.' },
        { nombre: 'imagen_url', etiqueta: 'O dirección de la foto', tipo: 'url', valor: producto?.imagen_url || '' },
        { nombre: 'activo', etiqueta: 'Visible en la tienda', tipo: 'checkbox', valor: producto ? producto.activo : true, ancho: 'completo', ayuda: 'Además necesita al menos una variante con stock para aparecer.' }
    )
    return campos
}

async function guardarProducto(producto, valores, esAdmin) {
    let imagen = valores.imagen_url || null
    if (valores.foto) imagen = await subirFoto(valores.foto, 'productos')
    const cuerpo = {
        nombre: valores.nombre.toUpperCase(),
        categoria: valores.categoria.toLowerCase(),
        tipo: valores.tipo || null,
        descripcion: valores.descripcion || null,
        precio_contado: valores.precio_contado,
        precio_lista: valores.precio_lista ?? precioListaDesdeContado(valores.precio_contado),
        imagen_url: imagen,
        activo: valores.activo
    }
    let id = producto?.id
    if (id) {
        await api(`productos?id=eq.${id}`, { metodo: 'PATCH', cuerpo, prefer: 'return=minimal' })
    } else {
        const [creado] = await api('productos', { metodo: 'POST', cuerpo, prefer: 'return=representation' })
        id = creado.id
    }
    if (esAdmin) {
        if (valores.costo !== null) {
            await api('producto_costos', { metodo: 'POST', cuerpo: { producto_id: id, precio_costo: valores.costo }, prefer: 'resolution=merge-duplicates,return=minimal' })
        } else if (producto && costoDe(producto) !== null) {
            await api(`producto_costos?producto_id=eq.${id}`, { metodo: 'DELETE', prefer: 'return=minimal' })
        }
    }
    return id
}

function abrirEditor(producto, productos, contexto, alTerminar) {
    const categorias = categoriasDe(productos)
    const campos = camposProducto(producto, categorias, contexto.esAdmin)
    formularioDialogo({
        titulo: producto ? `Editar: ${nombreProducto(producto)}` : 'Nuevo producto',
        campos,
        ancho: 'ancho',
        textoGuardar: producto ? 'Guardar cambios' : 'Crear producto',
        extra: h('datalist', { id: 'lista-categorias' }, categorias.map((categoria) => h('option', { value: categoria }))),
        validar: (valores) => {
            const errores = {}
            if (valores.nombre.length < 3) errores.nombre = 'El nombre es muy corto.'
            if (valores.precio_lista !== null && valores.precio_lista < valores.precio_contado) errores.precio_lista = 'El precio de lista no puede ser menor al de contado.'
            if (valores.imagen_url && !/^https:\/\//.test(valores.imagen_url)) errores.imagen_url = 'La dirección tiene que empezar con https://'
            return errores
        },
        guardar: async (valores) => {
            const id = await guardarProducto(producto, valores, contexto.esAdmin)
            aviso(producto ? 'Producto actualizado.' : 'Producto creado. Ahora cargale los talles y colores.')
            invalidarCatalogo()
            const actualizados = await cargarCatalogo(true)
            if (!producto) {
                const nuevo = actualizados.find((item) => item.id === id)
                if (nuevo) setTimeout(() => abrirVariantes(nuevo, contexto, alTerminar), 0)
            }
            alTerminar()
        }
    })
}

function abrirVariantes(producto, contexto, alTerminar) {
    const { cuerpo } = abrirDialogo({ titulo: `Talles y colores: ${nombreProducto(producto)}`, ancho: 'ancho', alCerrar: alTerminar })

    async function refrescar() {
        const actualizados = await cargarCatalogo(true)
        const actual = actualizados.find((item) => item.id === producto.id) || producto
        dibujar(actual)
    }

    function dibujar(actual) {
        const campos = [
            { nombre: 'talle', etiqueta: 'Talle', requerido: true, ayuda: 'Por ejemplo: S, M, 40 o Unico.' },
            { nombre: 'color', etiqueta: 'Color', requerido: true, ayuda: 'Por ejemplo: negro o Unico.' },
            { nombre: 'stock', etiqueta: 'Stock inicial', tipo: 'number', min: 0, paso: 1, valor: 0 }
        ]
        const estadoForm = h('p', { class: 'form-panel__estado', role: 'status' })
        const formulario = h('form', { class: 'form-panel form-panel--en-linea', novalidate: true },
            h('div', { class: 'form-panel__grilla form-panel__grilla--tres' }, campos.map((def) => campo(def))),
            estadoForm,
            h('div', { class: 'acciones-form' }, h('button', { type: 'submit', class: 'boton boton--primario' }, 'Agregar variante')))
        formulario.addEventListener('submit', async (evento) => {
            evento.preventDefault()
            const valores = leerFormulario(formulario, campos)
            if (!mostrarErrores(formulario, erroresNativos(formulario))) return
            estadoForm.textContent = 'Guardando…'
            try {
                const [variante] = await api('variantes', {
                    metodo: 'POST',
                    cuerpo: { producto_id: actual.id, talle: valores.talle.toUpperCase(), color: valores.color.toUpperCase(), stock: 0 },
                    prefer: 'return=representation'
                })
                if (valores.stock > 0) await rpc('registrar_movimiento', { p_variante: variante.id, p_tipo: 'entrada', p_cantidad: valores.stock, p_motivo: 'Stock inicial' })
                aviso('Variante agregada.')
                await refrescar()
            } catch (e) {
                estadoForm.textContent = e.message
                error(e)
            }
        })

        vaciar(cuerpo,
            tabla({
                titulo: 'Variantes del producto',
                vacio: 'Este producto todavía no tiene talles ni colores.',
                filas: actual.variantes,
                columnas: [
                    { titulo: 'Talle', valor: (variante) => variante.talle },
                    { titulo: 'Color', valor: (variante) => variante.color },
                    { titulo: 'Stock', clase: 'numero', valor: (variante) => String(variante.stock) },
                    {
                        titulo: 'Acciones',
                        valor: (variante) => h('div', { class: 'acciones-fila' },
                            h('button', { type: 'button', class: 'boton-texto', onclick: () => abrirAjuste(variante, actual, refrescar) }, 'Ajustar stock'),
                            h('button', {
                                type: 'button',
                                class: 'boton-texto boton-texto--peligro',
                                onclick: async () => {
                                    const ok = await confirmar(`¿Borrar la variante ${textoVariante(variante)}? Se borra también su historial de stock.${variante.stock ? ` Tiene ${variante.stock} unidades.` : ''}`, { textoAceptar: 'Borrar', peligro: true })
                                    if (!ok) return
                                    try {
                                        await api(`variantes?id=eq.${variante.id}`, { metodo: 'DELETE', prefer: 'return=minimal' })
                                        aviso('Variante borrada.')
                                        await refrescar()
                                    } catch (e) {
                                        error(e)
                                    }
                                }
                            }, 'Borrar'))
                    }
                ]
            }),
            h('h3', { class: 'subtitulo-panel' }, 'Agregar talle y color'),
            formulario)
    }

    dibujar(producto)
}

async function alternarActivo(producto, alTerminar) {
    try {
        await api(`productos?id=eq.${producto.id}`, { metodo: 'PATCH', cuerpo: { activo: !producto.activo }, prefer: 'return=minimal' })
        aviso(producto.activo ? 'El producto ya no se muestra en la tienda.' : 'El producto vuelve a mostrarse en la tienda.')
        alTerminar()
    } catch (e) {
        error(e)
    }
}

async function borrarProducto(producto, alTerminar) {
    const ok = await confirmar(`¿Borrar ${nombreProducto(producto)} para siempre? Se borran sus variantes y su historial de stock. Las ventas ya registradas se conservan. Si solo querés ocultarlo de la tienda, usá "Ocultar".`, { textoAceptar: 'Borrar producto', peligro: true })
    if (!ok) return
    try {
        await api(`productos?id=eq.${producto.id}`, { metodo: 'DELETE', prefer: 'return=minimal' })
        aviso('Producto borrado.')
        alTerminar()
    } catch (e) {
        error(e)
    }
}

export default {
    id: 'productos',
    titulo: 'Productos',
    icono: '▤',
    async render(contenedor, contexto) {
        let productos = await cargarCatalogo(true)
        const zonaTabla = h('div', {})
        const contador = h('p', { class: 'seccion-panel__contador', role: 'status' })

        const recargar = async () => {
            productos = await cargarCatalogo(true)
            dibujarTabla()
        }

        const columnas = [
            { titulo: 'Foto', valor: miniatura },
            { titulo: 'Producto', valor: (producto) => h('div', {}, h('strong', {}, nombreProducto(producto)), producto.tipo ? h('span', { class: 'texto-suave' }, ` · ${producto.tipo}`) : null) },
            { titulo: 'Categoría', valor: (producto) => producto.categoria },
            { titulo: 'Contado', clase: 'numero', valor: (producto) => precio(producto.precio_contado) },
            { titulo: 'Lista', clase: 'numero', valor: (producto) => precio(producto.precio_lista) }
        ]
        if (contexto.esAdmin) {
            columnas.push(
                { titulo: 'Costo', clase: 'numero', valor: (producto) => precio(costoDe(producto)) },
                {
                    titulo: 'Margen',
                    clase: 'numero',
                    valor: (producto) => {
                        const valor = margen(producto.precio_contado, costoDe(producto))
                        return valor === null ? '—' : `${valor} %`
                    }
                })
        }
        columnas.push(
            { titulo: 'Stock', clase: 'numero', valor: (producto) => String(stockDe(producto)) },
            { titulo: 'Estado', valor: (producto) => insignia(producto.activo ? 'Visible' : 'Oculto', producto.activo ? 'ok' : 'neutra') })
        if (contexto.esAdmin) {
            columnas.push({
                titulo: 'Acciones',
                valor: (producto) => h('div', { class: 'acciones-fila' },
                    h('button', { type: 'button', class: 'boton-texto', onclick: () => abrirEditor(producto, productos, contexto, recargar) }, 'Editar'),
                    h('button', { type: 'button', class: 'boton-texto', onclick: () => abrirVariantes(producto, contexto, recargar) }, 'Talles y colores'),
                    h('button', { type: 'button', class: 'boton-texto', onclick: () => alternarActivo(producto, recargar) }, producto.activo ? 'Ocultar' : 'Mostrar'),
                    h('button', { type: 'button', class: 'boton-texto boton-texto--peligro', onclick: () => borrarProducto(producto, recargar) }, 'Borrar'))
            })
        }

        function dibujarTabla() {
            const filtrados = filtrar(productos)
            contador.textContent = `${filtrados.length} de ${productos.length} productos`
            vaciar(zonaTabla, tabla({ titulo: 'Productos', filas: filtrados, columnas, vacio: 'Ningún producto coincide con los filtros.' }))
        }

        const buscador = h('input', { type: 'search', id: 'filtro-productos-texto', value: estado.texto, placeholder: 'Nombre o tipo' })
        buscador.addEventListener('input', () => { estado.texto = buscador.value.trim(); dibujarTabla() })
        const selectorCategoria = h('select', { id: 'filtro-productos-categoria' },
            h('option', { value: '' }, 'Todas'),
            categoriasDe(productos).map((categoria) => h('option', { value: categoria, selected: estado.categoria === categoria }, categoria)))
        selectorCategoria.addEventListener('change', () => { estado.categoria = selectorCategoria.value; dibujarTabla() })
        const selectorEstado = h('select', { id: 'filtro-productos-estado' },
            [['activos', 'Visibles'], ['inactivos', 'Ocultos'], ['todos', 'Todos']].map(([valor, texto]) => h('option', { value: valor, selected: estado.activo === valor }, texto)))
        selectorEstado.addEventListener('change', () => { estado.activo = selectorEstado.value; dibujarTabla() })

        vaciar(contenedor,
            h('div', { class: 'seccion-panel__cabecera' },
                h('h1', { id: 'titulo-productos', class: 'seccion-panel__titulo' }, 'Productos'),
                contexto.esAdmin ? h('button', { type: 'button', class: 'boton boton--primario', onclick: () => abrirEditor(null, productos, contexto, recargar) }, 'Nuevo producto') : null),
            h('div', { class: 'filtros-panel', role: 'search' },
                h('div', { class: 'campo-panel' }, h('label', { for: 'filtro-productos-texto' }, 'Buscar'), buscador),
                h('div', { class: 'campo-panel' }, h('label', { for: 'filtro-productos-categoria' }, 'Categoría'), selectorCategoria),
                h('div', { class: 'campo-panel' }, h('label', { for: 'filtro-productos-estado' }, 'Mostrar'), selectorEstado)),
            contador,
            zonaTabla)
        dibujarTabla()
    }
}
