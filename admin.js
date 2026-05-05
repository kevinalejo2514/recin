/* ============================================
   ADMIN.JS - Firebase Integration
   ============================================ */

(function () {
  'use strict';

  const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB

  // ==========================================
  // AUTO-CACHE BUSTER (Fixes "firebase is not defined")
  // ==========================================
  if (typeof firebase === 'undefined') {
    console.warn("Firebase no encontrado. Forzando actualización de la caché...");
    if (!sessionStorage.getItem('firebase_reloaded')) {
      sessionStorage.setItem('firebase_reloaded', 'true');
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then(function(registrations) {
          for(let registration of registrations) {
            registration.unregister();
          }
          window.location.reload(true);
        });
      } else {
        window.location.reload(true);
      }
    } else {
      console.error("Firebase no se pudo cargar. Revisa la conexión a internet.");
    }
    return; // Detener ejecución para evitar errores
  } else {
    sessionStorage.removeItem('firebase_reloaded');
  }

  let isEditMode = false;
  let fileInput = null;
  let currentEditingImg = null;
  let isProcessingLogin = false;

  // ==========================================
  // XSS / INPUT SANITIZATION
  // ==========================================
  function sanitizeHTML(html) {
    const div = document.createElement('div');
    div.innerHTML = html;

    const dangerousTags = ['script', 'iframe', 'object', 'embed', 'form', 'input', 'textarea', 'select', 'button', 'link', 'meta', 'style', 'base', 'applet'];
    dangerousTags.forEach(tag => div.querySelectorAll(tag).forEach(el => el.remove()));

    const dangerousAttrs = ['onclick', 'onerror', 'onload', 'onmouseover', 'onfocus', 'onblur', 'onsubmit', 'onchange', 'oninput', 'onkeydown', 'onkeyup', 'onkeypress', 'onmousedown', 'onmouseup', 'ondblclick', 'oncontextmenu', 'ondrag', 'ondrop', 'onscroll', 'onwheel', 'oncopy', 'oncut', 'onpaste'];
    div.querySelectorAll('*').forEach(el => {
      dangerousAttrs.forEach(attr => el.removeAttribute(attr));
      if (el.hasAttribute('href') && el.getAttribute('href').toLowerCase().trim().startsWith('javascript:')) el.removeAttribute('href');
      if (el.hasAttribute('src') && el.getAttribute('src').toLowerCase().trim().startsWith('javascript:')) el.removeAttribute('src');
    });
    return div.innerHTML;
  }

  function sanitizeText(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // ==========================================
  // TOAST NOTIFICATIONS
  // ==========================================
  function showToast(message, isError = false) {
    let toast = document.querySelector('.admin-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'admin-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.toggle('error', isError);
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3500);
  }

  // ==========================================
  // FIREBASE AUTHENTICATION
  // ==========================================
  try {
    firebase.auth().onAuthStateChanged((user) => {
      if (user) {
        activateAdminMode();
      } else {
        deactivateAdminMode();
      }
    });
  } catch (e) {
    console.error("Firebase Auth Error:", e);
    // Silent fail for end-users if Firebase is blocked or cached out
  }

  function showLoginModal() {
    const overlay = document.getElementById('admin-login-overlay');
    if (overlay) {
      overlay.classList.add('active');
      setTimeout(() => {
        const userField = document.getElementById('admin-user');
        if (userField) userField.focus();
      }, 400);
    }
  }

  function hideLoginModal() {
    const overlay = document.getElementById('admin-login-overlay');
    if (overlay) {
      overlay.classList.remove('active');
      document.getElementById('admin-user').value = '';
      document.getElementById('admin-pass').value = '';
      document.getElementById('login-error').textContent = '';
    }
  }

  function handleLogin() {
    if (isProcessingLogin) return;

    const email = document.getElementById('admin-user').value.trim();
    const pass = document.getElementById('admin-pass').value;
    const errEl = document.getElementById('login-error');

    if (!email || !pass) {
      errEl.textContent = 'Por favor completa todos los campos.';
      return;
    }

    isProcessingLogin = true;
    const loginBtn = document.getElementById('login-submit');
    loginBtn.disabled = true;
    loginBtn.textContent = 'Verificando...';

    // Formatear como email si el usuario solo pone "admin"
    const loginEmail = email.includes('@') ? email : `${email}@elrecinto.com`;

    try {
      firebase.auth().signInWithEmailAndPassword(loginEmail, pass)
        .then(() => {
          hideLoginModal();
          showToast('✅ Sesión iniciada correctamente');
          isProcessingLogin = false;
          loginBtn.disabled = false;
          loginBtn.textContent = 'Iniciar Sesión';
        })
        .catch((error) => {
          console.error("Firebase Login Error:", error);
          errEl.textContent = '❌ ' + (error.message || 'Credenciales incorrectas.');
          const box = document.querySelector('.admin-login-box');
          if (box) {
            box.style.animation = 'shake 0.5s ease';
            setTimeout(() => box.style.animation = '', 500);
          }
          document.getElementById('admin-pass').value = '';
          isProcessingLogin = false;
          loginBtn.disabled = false;
          loginBtn.textContent = 'Iniciar Sesión';
        });
    } catch (e) {
      console.error("Sync Error in handleLogin:", e);
      errEl.textContent = '⚠️ Error interno: ' + e.message;
      isProcessingLogin = false;
      loginBtn.disabled = false;
      loginBtn.textContent = 'Iniciar Sesión';
    }
  }

  // ==========================================
  // ADMIN MODE
  // ==========================================
  function activateAdminMode() {
    document.body.classList.add('admin-mode');
    const adminBar = document.getElementById('admin-bar');
    if (adminBar) adminBar.classList.add('active');
    const header = document.querySelector('header');
    if (header) header.style.top = '60px';
  }

  function deactivateAdminMode() {
    document.body.classList.remove('admin-mode', 'edit-mode');
    isEditMode = false;
    const adminBar = document.getElementById('admin-bar');
    if (adminBar) adminBar.classList.remove('active');
    const header = document.querySelector('header');
    if (header) header.style.top = '0';
    disableEditing();
  }

  // ==========================================
  // EDIT MODE
  // ==========================================
  function enableEditing() {
    console.log("Activando modo edición...");
    if (!firebase.auth().currentUser) {
      showToast('⚠️ Sesión expirada. Inicia sesión de nuevo.', true);
      return;
    }
    isEditMode = true;
    document.body.classList.add('edit-mode');

    document.querySelectorAll('[data-editable]').forEach(el => {
      el.setAttribute('contenteditable', 'true');
      el.addEventListener('paste', handleSafePaste);
    });

    const saveBtn   = document.getElementById('admin-save-btn');
    const cancelBtn = document.getElementById('admin-cancel-btn');
    const editBtn   = document.getElementById('admin-edit-btn');
    
    if (saveBtn)   saveBtn.style.display   = 'inline-block';
    if (cancelBtn) cancelBtn.style.display = 'inline-block';
    if (editBtn)   editBtn.style.display   = 'none';

    showToast('📝 Modo edición activado — edita y presiona Guardar');
  }

  function handleSafePaste(e) {
    e.preventDefault();
    const text = (e.clipboardData || window.clipboardData).getData('text/plain');
    document.execCommand('insertHTML', false, sanitizeText(text));
  }

  function disableEditing() {
    isEditMode = false;
    document.body.classList.remove('edit-mode');
    document.querySelectorAll('[data-editable]').forEach(el => {
      el.removeAttribute('contenteditable');
      el.removeEventListener('paste', handleSafePaste);
    });

    const saveBtn   = document.getElementById('admin-save-btn');
    const cancelBtn = document.getElementById('admin-cancel-btn');
    const editBtn   = document.getElementById('admin-edit-btn');
    
    if (saveBtn)   saveBtn.style.display   = 'none';
    if (cancelBtn) cancelBtn.style.display = 'none';
    if (editBtn)   editBtn.style.display   = 'inline-block';
  }

  async function saveContent() {
    console.log("Iniciando guardado...");
    if (!firebase.auth().currentUser) {
      showToast('⚠️ Debes iniciar sesión primero.', true);
      return;
    }

    const saveBtn = document.getElementById('admin-save-btn');
    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = '⏳ Guardando...'; }

    try {
      const data = { texts: [], images: [], savedAt: Date.now() };

      document.querySelectorAll('[data-editable]').forEach(el => {
        data.texts.push({ id: el.getAttribute('data-editable'), content: sanitizeHTML(el.innerHTML) });
      });

      document.querySelectorAll('[data-editable-img]').forEach(el => {
        data.images.push({ id: el.getAttribute('data-editable-img'), src: el.src });
      });

      // Usamos .update() para mayor velocidad
      await firebase.database().ref('recinto_content').update({
        texts: data.texts,
        images: data.images,
        savedAt: data.savedAt
      });

      console.log("Guardado exitoso en Firebase");
      disableEditing();
      showToast('✅ ¡Editado con éxito!');
    } catch (error) {
      console.error('Error crítico al guardar:', error);
      alert('❌ ERROR AL GUARDAR:\n' + error.message + '\n\nVerifica las reglas de Firebase y tu conexión.');
      showToast('❌ Error al guardar: ' + error.message, true);
    } finally {
      if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = '💾 Guardar'; }
    }
  }

  function restoreOriginal() {
    if (!firebase.auth().currentUser) return;
    if (confirm('¿Restaurar todo al estado original? Se borrarán tus cambios.')) {
      firebase.database().ref('recinto_content').remove()
        .then(() => location.reload())
        .catch(err => alert("Error al restaurar: " + err.message));
    }
  }

  // ==========================================
  // IMAGE EDITING
  // ==========================================
  function setupImageEditing() {
    fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = ALLOWED_IMAGE_TYPES.map(t => t.replace('image/', '.')).join(',');
    fileInput.style.display = 'none';
    document.body.appendChild(fileInput);

    fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file || !currentEditingImg) return;
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) { showToast('❌ Formato inválido.', true); return; }
      if (file.size > MAX_IMAGE_SIZE) { showToast('❌ Máximo 5MB.', true); return; }

      const reader = new FileReader();
      reader.onload = (ev) => {
        if (typeof ev.target.result === 'string') {
          currentEditingImg.src = ev.target.result;
          showToast('🖼️ Imagen cargada (dale a Guardar)');
        }
      };
      reader.readAsDataURL(file);
      fileInput.value = '';
    });

    document.addEventListener('click', (e) => {
      if (!isEditMode) return;
      const img = e.target.closest('[data-editable-img]');
      if (img) {
        e.preventDefault(); e.stopPropagation();
        currentEditingImg = img;
        fileInput.click();
      }
    });
  }

  // ==========================================
  // INIT
  // ==========================================
  function init() {
    console.log("Panel Admin inicializado.");
    
    document.getElementById('admin-login-trigger')?.addEventListener('click', (e) => {
      e.preventDefault();
      if (typeof firebase !== 'undefined' && firebase.auth().currentUser) {
        activateAdminMode();
      } else {
        showLoginModal();
      }
    });

    document.getElementById('login-submit')?.addEventListener('click', (e) => { e.preventDefault(); handleLogin(); });
    document.getElementById('admin-pass')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') handleLogin(); });
    document.getElementById('login-close')?.addEventListener('click', hideLoginModal);

    const loginOverlay = document.getElementById('admin-login-overlay');
    if (loginOverlay) loginOverlay.addEventListener('click', (e) => { if (e.target === loginOverlay) hideLoginModal(); });

    // Botones del panel (usando IDs)
    document.getElementById('admin-edit-btn')?.addEventListener('click', enableEditing);
    document.getElementById('admin-save-btn')?.addEventListener('click', saveContent);
    document.getElementById('admin-cancel-btn')?.addEventListener('click', () => location.reload());
    document.getElementById('admin-restore-btn')?.addEventListener('click', restoreOriginal);
    document.getElementById('admin-logout-btn')?.addEventListener('click', () =>
      firebase.auth().signOut().then(() => {
          showToast('👋 Sesión cerrada');
          location.reload();
      })
    );

    setupImageEditing();

    // LIVE URL MODAL
    const liveModalBtn = document.getElementById('admin-live-btn');
    const liveOverlay  = document.getElementById('live-url-overlay');
    const liveInput    = document.getElementById('live-url-input');

    liveModalBtn?.addEventListener('click', () => {
      if (!liveOverlay || !liveInput) return;
      liveInput.value = '';
      liveOverlay.classList.add('active');
      liveInput.focus();
      try {
        firebase.database().ref('recinto_content/liveUrl').once('value').then(snapshot => {
          if (snapshot.exists()) liveInput.value = snapshot.val() || '';
        }).catch(err => console.warn("Firebase Live URL Load Error:", err));
      } catch(e) {}
    });

    document.getElementById('btn-cancel-live-url')?.addEventListener('click', () => {
      if (liveOverlay) liveOverlay.classList.remove('active');
    });

    if (liveOverlay) {
      liveOverlay.addEventListener('click', (e) => {
        if (e.target === liveOverlay) liveOverlay.classList.remove('active');
      });
    }

    document.getElementById('btn-save-live-url')?.addEventListener('click', () => {
      if (!firebase.auth().currentUser) { alert("Inicia sesión primero"); return; }
      const urlValue = liveInput.value.trim();
      firebase.database().ref('recinto_content/liveUrl').set(urlValue)
        .then(() => {
          if (liveOverlay) liveOverlay.classList.remove('active');
          showToast('📡 URL guardada');
        })
        .catch(err => alert('Error al guardar URL: ' + err.message));
    });
  }

  // Ejecución definitiva de init
  if (document.readyState === 'interactive' || document.readyState === 'complete') {
    init();
  } else {
    document.addEventListener('DOMContentLoaded', init);
  }

  const style = document.createElement('style');
  style.textContent = '@keyframes shake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-10px)}40%,80%{transform:translateX(10px)}}';
  document.head.appendChild(style);

})();
