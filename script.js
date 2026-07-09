// ---------------------------------------------
// Imágenes genéricas de respaldo (si no suben foto)
// ---------------------------------------------
const IMAGENES_AUTOS = [
  "https://images.unsplash.com/photo-1502877338535-766e1452684a?w=400&h=300&fit=crop",
  "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?w=400&h=300&fit=crop",
  "https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=400&h=300&fit=crop"
];

// ---------------------------------------------
// Navegación entre secciones + soporte de gesto/botón "atrás"
// ---------------------------------------------
function ocultarTodo() {
  document.getElementById('menu').classList.add('oculto');
  document.getElementById('formulario').classList.add('oculto');
  document.getElementById('autosContainer').classList.add('oculto');
  document.getElementById('actualizarSection').classList.add('oculto');
}

function irASeccion(seccion, guardarHistorial = true) {
  ocultarTodo();

  if (seccion === 'formulario') {
    document.getElementById('formulario').classList.remove('oculto');
    document.getElementById('mensajeExito').classList.add('oculto');
  } else if (seccion === 'autos') {
    document.getElementById('autosContainer').classList.remove('oculto');
    renderAutos();
  } else if (seccion === 'actualizar') {
    document.getElementById('actualizarSection').classList.remove('oculto');
    document.getElementById('edicionPuestos').classList.add('oculto');
    document.getElementById('errorBusqueda').classList.add('oculto');
  } else {
    seccion = 'menu';
    document.getElementById('menu').classList.remove('oculto');
  }

  if (guardarHistorial) {
    history.pushState({ seccion }, '', '#' + seccion);
  }
}

// El botón/gesto de "atrás" del celular navega dentro de la app
window.addEventListener('popstate', (e) => {
  const seccion = (e.state && e.state.seccion) || 'menu';
  irASeccion(seccion, false);
});

// Estado inicial en el historial
history.replaceState({ seccion: 'menu' }, '', '#menu');

// Wrappers usados directamente en el HTML (mantiene los nombres originales)
function volverMenu() { irASeccion('menu'); }
function mostrarFormulario() { irASeccion('formulario'); }
function mostrarActualizar() { irASeccion('actualizar'); }
function mostrarAutos() { irASeccion('autos'); }

// ---------------------------------------------
// Utilidad: generar código de edición aleatorio
// ---------------------------------------------
function generarCodigo() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

// ---------------------------------------------
// Comprimir y convertir la foto a JPEG liviano
// (soluciona fotos pesadas o en formatos raros de celular)
// ---------------------------------------------
function comprimirImagen(file, maxAncho = 1000, calidad = 0.7) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > maxAncho) {
          height = Math.round(height * (maxAncho / width));
          width = maxAncho;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('No se pudo comprimir la imagen'));
        }, 'image/jpeg', calidad);
      };
      img.onerror = () => reject(new Error('No se pudo leer la imagen'));
      img.src = e.target.result;
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
    reader.readAsDataURL(file);
  });
}

// ---------------------------------------------
// Vista previa de la foto subida
// ---------------------------------------------
let archivoFoto = null;

document.getElementById('foto').addEventListener('change', async function (e) {
  const file = e.target.files[0];
  const preview = document.getElementById('previewFoto');

  if (!file) {
    archivoFoto = null;
    preview.classList.add('oculto');
    return;
  }

  try {
    const comprimida = await comprimirImagen(file);
    archivoFoto = comprimida;
    preview.src = URL.createObjectURL(comprimida);
    preview.classList.remove('oculto');
  } catch (err) {
    console.error(err);
    alert('No se pudo procesar esa foto. Intenta con otra imagen.');
    e.target.value = '';
    archivoFoto = null;
    preview.classList.add('oculto');
  }
});

// ---------------------------------------------
// Formulario de registro (INSERT en Supabase)
// ---------------------------------------------
document.getElementById('autoForm').addEventListener('submit', async function (e) {
  e.preventDefault();

  const btnGuardar = document.getElementById('btnGuardar');
  const mensaje = document.getElementById('mensajeExito');

  const nombreConductor = document.getElementById('nombreConductor').value.trim();
  const placa = document.getElementById('placa').value.trim().toUpperCase();
  const celular = document.getElementById('celular').value.trim();
  const barrio = document.getElementById('barrio').value.trim();
  const puestos = parseInt(document.getElementById('puestos').value, 10);

  if (!nombreConductor || !placa || !celular || !barrio || !puestos) return;

  btnGuardar.disabled = true;
  btnGuardar.textContent = 'Guardando...';

  try {
    // Verificar que la placa no esté ya registrada
    const { data: existente, error: errorConsulta } = await supabaseClient
      .from('autos')
      .select('id')
      .eq('placa', placa)
      .maybeSingle();

    if (errorConsulta) throw errorConsulta;

    if (existente) {
      mensaje.innerHTML = '⚠️ Esta placa ya está registrada. Si quieres actualizar tus puestos disponibles, usa la opción "¿Ya registraste tu vehículo?" en el menú principal.';
      mensaje.classList.remove('oculto');
      btnGuardar.disabled = false;
      btnGuardar.textContent = 'Guardar registro';
      return;
    }

    let imagenUrl = null;

    // Si subió foto, se sube al bucket de Supabase Storage (ya comprimida a JPEG)
    if (archivoFoto) {
      const nombreArchivo = `${Date.now()}_${placa}.jpg`;
      const { data: subida, error: errorSubida } = await supabaseClient
        .storage
        .from('fotos-autos')
        .upload(nombreArchivo, archivoFoto, { contentType: 'image/jpeg' });

      if (errorSubida) throw errorSubida;

      const { data: publicUrlData } = supabaseClient
        .storage
        .from('fotos-autos')
        .getPublicUrl(subida.path);

      imagenUrl = publicUrlData.publicUrl;
    } else {
      imagenUrl = IMAGENES_AUTOS[Math.floor(Math.random() * IMAGENES_AUTOS.length)];
    }

    const codigoEdicion = generarCodigo();

    const { error: errorInsert } = await supabaseClient
      .from('autos')
      .insert([{
        nombre_conductor: nombreConductor,
        placa: placa,
        celular: celular,
        barrio: barrio,
        puestos_totales: puestos,
        puestos_disponibles: puestos,
        imagen_url: imagenUrl,
        codigo_edicion: codigoEdicion
      }]);

    if (errorInsert) throw errorInsert;

    this.reset();
    archivoFoto = null;
    document.getElementById('previewFoto').classList.add('oculto');

    mensaje.innerHTML = `
      ✅ Vehículo registrado correctamente.<br>
      Guarda este código para poder actualizar tus puestos disponibles más adelante:
      <div class="codigo-destacado">${codigoEdicion}</div>
    `;
    mensaje.classList.remove('oculto');

  } catch (err) {
    console.error(err);
    mensaje.innerHTML = '❌ Ocurrió un error al registrar. Intenta de nuevo.';
    mensaje.classList.remove('oculto');
  } finally {
    btnGuardar.disabled = false;
    btnGuardar.textContent = 'Guardar registro';
  }
});

// ---------------------------------------------
// Buscar registro propio para actualizar puestos
// ---------------------------------------------
let registroActual = null;
let puestosTemporal = 0;

document.getElementById('buscarForm').addEventListener('submit', async function (e) {
  e.preventDefault();

  const placa = document.getElementById('buscarPlaca').value.trim().toUpperCase();
  const codigo = document.getElementById('buscarCodigo').value.trim().toUpperCase();
  const errorBusqueda = document.getElementById('errorBusqueda');
  const edicionPuestos = document.getElementById('edicionPuestos');

  errorBusqueda.classList.add('oculto');
  edicionPuestos.classList.add('oculto');

  const { data, error } = await supabaseClient
    .from('autos')
    .select('*')
    .eq('placa', placa)
    .eq('codigo_edicion', codigo)
    .maybeSingle();

  if (error || !data) {
    errorBusqueda.textContent = 'No encontramos un registro con esa placa y código. Verifica los datos.';
    errorBusqueda.classList.remove('oculto');
    return;
  }

  registroActual = data;
  puestosTemporal = data.puestos_disponibles;

  document.getElementById('edicionTitulo').textContent = `${data.nombre_conductor} - Placa ${data.placa}`;
  document.getElementById('valorPuestos').textContent = puestosTemporal;
  document.getElementById('mensajeActualizado').classList.add('oculto');
  edicionPuestos.classList.remove('oculto');
});

function cambiarPuestos(delta) {
  if (!registroActual) return;
  const nuevo = puestosTemporal + delta;
  if (nuevo < 0 || nuevo > registroActual.puestos_totales) return;
  puestosTemporal = nuevo;
  document.getElementById('valorPuestos').textContent = puestosTemporal;
}

async function guardarPuestosActualizados() {
  if (!registroActual) return;

  const { error } = await supabaseClient
    .from('autos')
    .update({ puestos_disponibles: puestosTemporal })
    .eq('id', registroActual.id);

  const mensaje = document.getElementById('mensajeActualizado');

  if (error) {
    console.error(error);
    mensaje.textContent = '❌ No se pudo actualizar. Intenta de nuevo.';
  } else {
    registroActual.puestos_disponibles = puestosTemporal;
    mensaje.textContent = puestosTemporal === 0
      ? '✅ Actualizado. Tu vehículo ahora aparece con CUPO LLENO.'
      : '✅ Puestos actualizados correctamente.';
  }
  mensaje.classList.remove('oculto');
}

// ---------------------------------------------
// Render de tarjetas de autos (SELECT en Supabase)
// ---------------------------------------------
let autosCache = [];

async function renderAutos() {
  const lista = document.getElementById('autosLista');
  const sinAutos = document.getElementById('sinAutos');
  const cargando = document.getElementById('cargando');

  lista.innerHTML = '';
  sinAutos.classList.add('oculto');
  cargando.classList.remove('oculto');

  const { data: autos, error } = await supabaseClient
    .from('autos')
    .select('*')
    .order('created_at', { ascending: false });

  cargando.classList.add('oculto');

  if (error) {
    console.error(error);
    sinAutos.textContent = 'Ocurrió un error al cargar los vehículos.';
    sinAutos.classList.remove('oculto');
    return;
  }

  // Disponibles primero, cupo lleno al final
  autosCache = (autos || []).sort((a, b) => {
    const aLleno = a.puestos_disponibles <= 0 ? 1 : 0;
    const bLleno = b.puestos_disponibles <= 0 ? 1 : 0;
    if (aLleno !== bLleno) return aLleno - bLleno;
    return new Date(b.created_at) - new Date(a.created_at);
  });

  pintarAutos(autosCache);
}

function pintarAutos(autos) {
  const lista = document.getElementById('autosLista');
  const sinAutos = document.getElementById('sinAutos');
  const contador = document.getElementById('contadorGeneral');

  lista.innerHTML = '';

  const totalVehiculos = autosCache.length;
  const totalPuestos = autosCache.reduce((sum, a) => sum + Math.max(a.puestos_disponibles, 0), 0);
  contador.textContent = totalVehiculos > 0
    ? `${totalVehiculos} vehículo(s) registrados · ${totalPuestos} puesto(s) disponibles en total`
    : '';

  if (!autos || autos.length === 0) {
    sinAutos.textContent = autosCache.length === 0
      ? 'Aún no hay vehículos registrados. ¡Vuelve pronto!'
      : 'No hay vehículos en ese barrio.';
    sinAutos.classList.remove('oculto');
    return;
  }

  sinAutos.classList.add('oculto');

  autos.forEach(auto => {
    const lleno = auto.puestos_disponibles <= 0;
    const card = document.createElement('div');
    card.className = 'auto-card';
    card.innerHTML = `
      <img src="${auto.imagen_url}" alt="Vehículo" onerror="this.src='https://via.placeholder.com/250x150?text=Auto'">
      <div class="info">
        <strong>${auto.nombre_conductor}</strong>
        <span>Barrio: ${auto.barrio}</span>
        <span>Placa: ${auto.placa}</span>
        <span>Celular: ${auto.celular}</span>
        ${lleno
          ? `<span class="badge badge-lleno">CUPO LLENO</span>`
          : `<span class="badge badge-disponible">${auto.puestos_disponibles} puesto(s) disponibles</span>`
        }
      </div>
    `;
    lista.appendChild(card);
  });
}

// ---------------------------------------------
// Buscador por barrio (filtra sobre lo ya cargado)
// ---------------------------------------------
document.getElementById('buscarBarrio').addEventListener('input', function () {
  const texto = this.value.trim().toLowerCase();
  if (!texto) {
    pintarAutos(autosCache);
    return;
  }
  const filtrados = autosCache.filter(a => a.barrio.toLowerCase().includes(texto));
  pintarAutos(filtrados);
});

// ---------------------------------------------
// Tiempo real: refresca la lista automáticamente
// cuando alguien registra, actualiza o elimina un auto
// ---------------------------------------------
supabaseClient
  .channel('autos-cambios')
  .on('postgres_changes', { event: '*', schema: 'public', table: 'autos' }, () => {
    const autosContainer = document.getElementById('autosContainer');
    if (!autosContainer.classList.contains('oculto')) {
      renderAutos();
    }
  })
  .subscribe();