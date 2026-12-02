// --- 1. LÓGICA DEL CARRUSEL ---
const track = document.getElementById('carousel-track');
const slides = document.querySelectorAll('.carousel-slide');
let currentSlide = 0;

function updateCarousel() {
    if (!track || slides.length === 0) return;
    track.style.transform = `translateX(-${currentSlide * 100}%)`;
}

document.getElementById('next-slide').addEventListener('click', () => {
    currentSlide = (currentSlide + 1) % slides.length;
    updateCarousel();
});

document.getElementById('prev-slide').addEventListener('click', () => {
    currentSlide = (currentSlide - 1 + slides.length) % slides.length;
    updateCarousel();
});

// --- 2. GENERADOR DE CONTRASEÑAS ---
const passwordOutput = document.getElementById('password-output');
const lengthSlider = document.getElementById('length-slider');
const lengthValue = document.getElementById('length-value');
const strengthBar = document.getElementById('strength-bar');
const strengthText = document.getElementById('strength-text');
const labelInput = document.getElementById('password-label');
const dbRecordsBody = document.getElementById('db-records-body');
const dbStatus = document.getElementById('db-status');

const checkboxes = {
    lowercase: document.getElementById('include-lowercase'),
    uppercase: document.getElementById('include-uppercase'),
    numbers: document.getElementById('include-numbers'),
    symbols: document.getElementById('include-symbols')
};

const CHAR_SETS = {
    lowercase: 'abcdefghijklmnopqrstuvwxyz',
    uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    numbers: '0123456789',
    symbols: '!@#$%^&*()_+-=[]{}|;:,.<>?'
};

function setDbStatus(mensaje, tipo = '') {
    if (!dbStatus) return;
    dbStatus.textContent = mensaje;
    dbStatus.className = `db-status ${tipo}`.trim();
}

function getSecureRandomInt(max) {
    const array = new Uint32Array(1);
    const maxValid = Math.floor(0xFFFFFFFF / max) * max;
    let randomVal;
    do {
        window.crypto.getRandomValues(array);
        randomVal = array[0];
    } while (randomVal >= maxValid);
    return randomVal % max;
}

function generatePassword() {
    const length = parseInt(lengthSlider.value, 10);
    let availableChars = '';
    const guaranteedChars = [];

    Object.keys(checkboxes).forEach(key => {
        if (checkboxes[key].checked) {
            const set = CHAR_SETS[key];
            availableChars += set;
            guaranteedChars.push(set[getSecureRandomInt(set.length)]);
        }
    });

    if (availableChars.length === 0) {
        checkboxes.lowercase.checked = true;
        return generatePassword();
    }

    const passwordChars = [...guaranteedChars];
    for (let i = passwordChars.length; i < length; i++) {
        passwordChars.push(availableChars[getSecureRandomInt(availableChars.length)]);
    }

    for (let i = passwordChars.length - 1; i > 0; i--) {
        const j = getSecureRandomInt(i + 1);
        [passwordChars[i], passwordChars[j]] = [passwordChars[j], passwordChars[i]];
    }

    const finalPassword = passwordChars.join('');
    passwordOutput.value = finalPassword;
    evaluateStrength(finalPassword);
}

function evaluateStrength(password) {
    let score = 0;
    if (password.length >= 10) score++;
    if (password.length >= 14) score++;
    if (/[a-z]/.test(password)) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;

    if (password.length < 10 || score <= 3) {
        strengthText.textContent = 'Débil';
        strengthText.style.color = 'var(--weak)';
        strengthBar.style.width = '33%';
        strengthBar.style.backgroundColor = 'var(--weak)';
    } else if (score <= 5) {
        strengthText.textContent = 'Media';
        strengthText.style.color = 'var(--medium)';
        strengthBar.style.width = '66%';
        strengthBar.style.backgroundColor = 'var(--medium)';
    } else {
        strengthText.textContent = 'Fuerte';
        strengthText.style.color = 'var(--strong)';
        strengthBar.style.width = '100%';
        strengthBar.style.backgroundColor = 'var(--strong)';
    }
}

// --- 3. CONEXIÓN CON BASE DE DATOS MYSQL (PHP) ---
function crearCeldaTexto(texto, esCodigo = false, esFuerte = false) {
    const td = document.createElement('td');
    if (esCodigo) {
        const code = document.createElement('code');
        code.textContent = texto;
        td.appendChild(code);
    } else if (esFuerte) {
        const strong = document.createElement('strong');
        strong.textContent = texto;
        td.appendChild(strong);
    } else {
        td.textContent = texto;
    }
    return td;
}

async function cargarRegistrosBD() {
    try {
        const respuesta = await fetch('api_contrasenas.php?accion=listar');
        const datos = await respuesta.json();

        if (!respuesta.ok || !Array.isArray(datos)) {
            throw new Error(datos.mensaje || 'Respuesta no válida del servidor');
        }

        dbRecordsBody.innerHTML = '';

        if (datos.length === 0) {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 7;
            td.style.textAlign = 'center';
            td.textContent = 'No hay registros en la base de datos.';
            tr.appendChild(td);
            dbRecordsBody.appendChild(tr);
            return;
        }

        datos.forEach(item => {
            const tr = document.createElement('tr');

            tr.appendChild(crearCeldaTexto(item.id));
            tr.appendChild(crearCeldaTexto(item.etiqueta));
            tr.appendChild(crearCeldaTexto(item.contrasena_generada, true));
            tr.appendChild(crearCeldaTexto(item.longitud));
            tr.appendChild(crearCeldaTexto(item.nivel_fortaleza, false, true));
            tr.appendChild(crearCeldaTexto(item.fecha_creacion));

            const tdAcciones = document.createElement('td');
            const accionesDiv = document.createElement('div');
            accionesDiv.className = 'action-cell';

            const btnCopiar = document.createElement('button');
            btnCopiar.type = 'button';
            btnCopiar.textContent = 'Copiar';
            btnCopiar.addEventListener('click', () => copiarTexto(item.contrasena_generada));

            const btnEliminar = document.createElement('button');
            btnEliminar.type = 'button';
            btnEliminar.textContent = 'Eliminar';
            btnEliminar.className = 'btn-delete';
            btnEliminar.addEventListener('click', () => eliminarRegistroBD(item.id));

            accionesDiv.appendChild(btnCopiar);
            accionesDiv.appendChild(btnEliminar);
            tdAcciones.appendChild(accionesDiv);
            tr.appendChild(tdAcciones);

            dbRecordsBody.appendChild(tr);
        });

        setDbStatus('Conectado a MySQL (XAMPP).', 'ok');
    } catch (error) {
        dbRecordsBody.innerHTML = '';
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 7;
        td.style.textAlign = 'center';
        td.style.color = '#f59e0b';
        td.textContent = 'Abre este proyecto desde http://localhost/proyecto_contrasenas/ con Apache, MySQL y la base de datos seguridad_web activos.';
        tr.appendChild(td);
        dbRecordsBody.appendChild(tr);
        setDbStatus(`No se pudo cargar desde la base de datos: ${error.message}`, 'error');
    }
}

document.getElementById('save-db-btn').addEventListener('click', async () => {
    const payload = {
        etiqueta: labelInput.value.trim() || 'Cuenta General',
        contrasena: passwordOutput.value,
        longitud: parseInt(lengthSlider.value, 10),
        fortaleza: strengthText.textContent
    };

    try {
        const res = await fetch('api_contrasenas.php?accion=guardar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (res.ok && data.status === 'ok') {
            labelInput.value = '';
            setDbStatus('Contraseña guardada en la base de datos.', 'ok');
            cargarRegistrosBD();
        } else {
            setDbStatus(data.mensaje || 'No se pudo guardar el registro.', 'error');
        }
    } catch (err) {
        setDbStatus('Error de conexión: verifica que Apache y MySQL estén encendidos en XAMPP.', 'error');
    }
});

async function eliminarRegistroBD(id) {
    try {
        const res = await fetch(`api_contrasenas.php?accion=eliminar&id=${encodeURIComponent(id)}`);
        const data = await res.json();
        if (res.ok && data.status === 'ok') {
            setDbStatus('Registro eliminado de la base de datos.', 'ok');
            cargarRegistrosBD();
        } else {
            setDbStatus(data.mensaje || 'No se pudo eliminar el registro.', 'error');
        }
    } catch (err) {
        setDbStatus('Error al conectar con el servidor para eliminar.', 'error');
    }
}

async function copiarTexto(texto) {
    try {
        await navigator.clipboard.writeText(texto);
        setDbStatus('Contraseña copiada al portapapeles.', 'ok');
    } catch {
        setDbStatus('No se pudo copiar automáticamente al portapapeles.', 'error');
    }
}

// --- 4. IMÁGENES EN EVIDENCIAS ---
const EVIDENCIAS_KEY = 'evidencias_imagenes_web';

function leerEvidenciasGuardadas() {
    try {
        return JSON.parse(localStorage.getItem(EVIDENCIAS_KEY)) || {};
    } catch {
        return {};
    }
}

function mostrarImagenEvidencia(id, dataUrl) {
    const img = document.getElementById(`img-${id}`);
    const placeholder = document.getElementById(`placeholder-${id}`);
    if (!img || !placeholder) return;

    if (dataUrl) {
        img.src = dataUrl;
        img.hidden = false;
        placeholder.hidden = true;
    } else {
        img.src = '';
        img.hidden = true;
        placeholder.hidden = false;
    }
}

function inicializarEvidencias() {
    const guardadas = leerEvidenciasGuardadas();
    ['ev1', 'ev2', 'ev3'].forEach(id => {
        if (guardadas[id]) {
            mostrarImagenEvidencia(id, guardadas[id]);
        }

        const input = document.getElementById(`file-${id}`);
        if (input) {
            input.addEventListener('change', (e) => {
                const archivo = e.target.files[0];
                if (!archivo) return;

                const lector = new FileReader();
                lector.onload = () => {
                    const resultado = lector.result;
                    mostrarImagenEvidencia(id, resultado);

                    const actual = leerEvidenciasGuardadas();
                    actual[id] = resultado;
                    try {
                        localStorage.setItem(EVIDENCIAS_KEY, JSON.stringify(actual));
                    } catch {
                        // Si supera el espacio de localStorage, queda visible en la sesión actual
                    }
                };
                lector.readAsDataURL(archivo);
            });
        }
    });

    document.querySelectorAll('.btn-quitar-ev').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = btn.dataset.target;
            const input = document.getElementById(`file-${id}`);
            if (input) input.value = '';
            mostrarImagenEvidencia(id, '');

            const actual = leerEvidenciasGuardadas();
            delete actual[id];
            try {
                localStorage.setItem(EVIDENCIAS_KEY, JSON.stringify(actual));
            } catch {
                // Ignorar si no estaba almacenado
            }
        });
    });
}

// Eventos
lengthSlider.addEventListener('input', () => {
    lengthValue.textContent = lengthSlider.value;
    generatePassword();
});
Object.values(checkboxes).forEach(cb => cb.addEventListener('change', generatePassword));
document.getElementById('regenerate-btn').addEventListener('click', generatePassword);
document.getElementById('copy-btn').addEventListener('click', () => copiarTexto(passwordOutput.value));

generatePassword();
cargarRegistrosBD();
inicializarEvidencias();
// --- 4. VISOR AMPLIADO DE EVIDENCIAS ---
const lightboxModal = document.getElementById('lightbox-modal');
const lightboxImg = document.getElementById('lightbox-img');
const lightboxCaption = document.getElementById('lightbox-caption');
const lightboxClose = document.getElementById('lightbox-close');

function abrirLightbox(imgElement) {
    if (!lightboxModal || !lightboxImg) return;
    const card = imgElement.closest('.evidencia-card');
    const descripcion = card ? card.querySelector('p')?.textContent : '';
    lightboxImg.src = imgElement.src;
    lightboxImg.alt = imgElement.alt;
    if (lightboxCaption) {
        lightboxCaption.textContent = descripcion || imgElement.alt;
    }
    lightboxModal.hidden = false;
}

function cerrarLightbox() {
    if (!lightboxModal || !lightboxImg) return;
    lightboxModal.hidden = true;
    lightboxImg.src = '';
}

document.querySelectorAll('.evidencia-trigger').forEach(img => {
    img.addEventListener('click', () => abrirLightbox(img));
});

if (lightboxClose) {
    lightboxClose.addEventListener('click', cerrarLightbox);
}

if (lightboxModal) {
    lightboxModal.addEventListener('click', (e) => {
        if (e.target === lightboxModal) {
            cerrarLightbox();
        }
    });
}

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && lightboxModal && !lightboxModal.hidden) {
        cerrarLightbox();
    }
});