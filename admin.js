// ---------------------------------------------
// Verificar sesión al cargar la página
// ---------------------------------------------
async function verificarSesion() {
  const { data } = await supabaseClient.auth.getSession();
  if (data.session) {
    mostrarPanel(data.session.user.email);
  }
}
verificarSesion();

// ---------------------------------------------
// Login
// ---------------------------------------------
document.getElementById('loginForm').addEventListener('submit', async function (e) {
  e.preventDefault();

  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const loginError = document.getElementById('loginError');

  const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });

  if (error) {
    loginError.textContent = 'Correo o contraseña incorrectos.';
    loginError.classList.remove('oculto');
    return;
  }

  mostrarPanel(data.user.email);
});

function mostrarPanel(email) {
  document.getElementById('loginBox').classList.add('oculto');
  document.getElementById('panelAdmin').classList.remove('oculto');
  document.getElementById('usuarioActivo').textContent = `Sesión activa: ${email}`;
  cargarRegistros();
  cargarEstadoRegistros();
}

// ---------------------------------------------
// Abrir / cerrar registros de vehículos
// ---------------------------------------------
async function cargarEstadoRegistros() {
  const { data, error } = await supabaseClient
    .from('configuracion')
    .select('registros_abiertos')
    .eq('id', 1)
    .maybeSingle();

  const estadoTexto = document.getElementById('estadoTexto');
  const btn = document.getElementById('btnToggleRegistros');

  if (error || !data) {
    estadoTexto.textContent = 'No se pudo cargar el estado de registros.';
    btn.classList.add('oculto');
    return;
  }

  pintarEstadoRegistros(data.registros_abiertos);
}

function pintarEstadoRegistros(abiertos) {
  const estadoTexto = document.getElementById('estadoTexto');
  const btn = document.getElementById('btnToggleRegistros');

  estadoTexto.innerHTML = abiertos
    ? `Registros de vehículos: <span class="badge-abierto">ABIERTOS</span><span>Cualquiera puede registrar un nuevo vehículo</span>`
    : `Registros de vehículos: <span class="badge-cerrado">CERRADOS</span><span>Nadie puede registrar vehículos nuevos (los ya registrados siguen visibles)</span>`;

  btn.textContent = abiertos ? 'Cerrar registros' : 'Abrir registros';
  btn.style.background = abiertos ? '#e53e3e' : '#38a169';
  btn.dataset.estadoActual = abiertos ? 'true' : 'false';
}

async function alternarRegistros() {
  const btn = document.getElementById('btnToggleRegistros');
  const estadoActual = btn.dataset.estadoActual === 'true';
  const nuevoEstado = !estadoActual;

  btn.disabled = true;
  btn.textContent = 'Guardando...';

  const { error } = await supabaseClient
    .from('configuracion')
    .update({ registros_abiertos: nuevoEstado })
    .eq('id', 1);

  btn.disabled = false;

  if (error) {
    console.error(error);
    alert('No se pudo cambiar el estado. Intenta de nuevo.');
    pintarEstadoRegistros(estadoActual);
    return;
  }

  pintarEstadoRegistros(nuevoEstado);
}

async function cerrarSesion() {
  await supabaseClient.auth.signOut();
  location.reload();
}

// ---------------------------------------------
// Cargar y mostrar todos los registros
// ---------------------------------------------
async function cargarRegistros() {
  const contenedor = document.getElementById('listaAdmin');
  contenedor.innerHTML = '<p>Cargando registros...</p>';

  const { data: autos, error } = await supabaseClient
    .from('autos')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    contenedor.innerHTML = '<p>Error al cargar los registros.</p>';
    console.error(error);
    return;
  }

  if (!autos || autos.length === 0) {
    contenedor.innerHTML = '<p>No hay vehículos registrados todavía.</p>';
    return;
  }

  contenedor.innerHTML = '';
  autos.forEach(auto => {
    const fecha = new Date(auto.created_at).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const card = document.createElement('div');
    card.className = 'admin-card';
    card.innerHTML = `
      <div class="admin-card-top">
        <img src="${auto.imagen_url}" alt="Vehículo" onerror="this.src='https://via.placeholder.com/110x85?text=Auto'">
        <div class="admin-card-encabezado">
          <span class="placa-grande">${auto.placa}</span>
          <span class="fecha-registro">Registrado: ${fecha}</span>
        </div>
      </div>
      <div class="campos">
        <div class="campo-item">
          <label>Nombre del conductor</label>
          <input type="text" data-campo="nombre_conductor" value="${auto.nombre_conductor}">
        </div>
        <div class="campo-item">
          <label>Placa</label>
          <input type="text" data-campo="placa" value="${auto.placa}">
        </div>
        <div class="campo-item">
          <label>Celular</label>
          <input type="text" data-campo="celular" value="${auto.celular}">
        </div>
        <div class="campo-item">
          <label>Barrio</label>
          <input type="text" data-campo="barrio" value="${auto.barrio}">
        </div>
        <div class="campo-item">
          <label>Puestos disponibles (de ${auto.puestos_totales} totales)</label>
          <input type="number" data-campo="puestos_disponibles" value="${auto.puestos_disponibles}" min="0" max="${auto.puestos_totales}">
        </div>
        <div class="campo-item">
          <label>Código de edición</label>
          <input type="text" value="${auto.codigo_edicion}" disabled>
        </div>
      </div>
      <div class="admin-acciones">
        <button class="btn-guardar-fila" onclick="guardarFila('${auto.id}', this)">Guardar cambios</button>
        <button class="btn-eliminar-fila" onclick="eliminarFila('${auto.id}')">Eliminar registro</button>
      </div>
    `;
    contenedor.appendChild(card);
  });
}

// ---------------------------------------------
// Guardar cambios de una fila
// ---------------------------------------------
async function guardarFila(id, boton) {
  const card = boton.closest('.admin-card');
  const inputs = card.querySelectorAll('[data-campo]');
  const cambios = {};
  inputs.forEach(input => {
    const campo = input.dataset.campo;
    cambios[campo] = campo === 'puestos_disponibles' ? parseInt(input.value, 10) : input.value.trim();
  });

  boton.textContent = 'Guardando...';
  boton.disabled = true;

  const { error } = await supabaseClient
    .from('autos')
    .update(cambios)
    .eq('id', id);

  boton.disabled = false;
  boton.textContent = error ? 'Error' : 'Guardado ✓';

  if (!error) {
    setTimeout(() => { boton.textContent = 'Guardar'; }, 1500);
  } else {
    console.error(error);
  }
}

// ---------------------------------------------
// Eliminar un registro
// ---------------------------------------------
async function eliminarFila(id) {
  if (!confirm('¿Seguro que deseas eliminar este registro? Esta acción no se puede deshacer.')) return;

  const { error } = await supabaseClient
    .from('autos')
    .delete()
    .eq('id', id);

  if (error) {
    alert('No se pudo eliminar el registro.');
    console.error(error);
    return;
  }

  cargarRegistros();
}