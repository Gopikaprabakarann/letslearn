const loginTab    = document.getElementById('loginTab');
const registerTab = document.getElementById('registerTab');
const loginForm   = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');

function showLogin() {
  loginTab.classList.add('active');
  registerTab.classList.remove('active');
  loginForm.classList.remove('hidden');
  registerForm.classList.add('hidden');
  clearMessages();
}

function showRegister() {
  registerTab.classList.add('active');
  loginTab.classList.remove('active');
  registerForm.classList.remove('hidden');
  loginForm.classList.add('hidden');
  clearMessages();
}

loginTab?.addEventListener('click', showLogin);
registerTab?.addEventListener('click', showRegister);
document.getElementById('switchToRegister')?.addEventListener('click', showRegister);
document.getElementById('switchToLogin')?.addEventListener('click', showLogin);

document.querySelectorAll('.toggle-password').forEach(btn => {
  btn.addEventListener('click', () => {
    const input = btn.previousElementSibling;
    if (input.type === 'password') {
      input.type = 'text';
      btn.textContent = '🙈';
    } else {
      input.type = 'password';
      btn.textContent = '👁️';
    }
  });
});

function showMessage(id, type, text) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.className = `auth-message ${type}`;
}

function clearMessages() {
  document.querySelectorAll('.auth-message').forEach(el => {
    el.className = 'auth-message';
    el.textContent = '';
  });
}

function setLoading(btn, loading) {
  if (loading) {
    btn.classList.add('loading');
    btn.disabled = true;
  } else {
    btn.classList.remove('loading');
    btn.disabled = false;
  }
}

document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearMessages();

  const email    = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const btn      = document.getElementById('loginBtn');

  if (!email || !password) {
    showMessage('loginMsg', 'error', 'Please fill in all fields.');
    return;
  }

  setLoading(btn, true);

  try {
    const res = await fetch('/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await res.json();

    if (data.success) {
      showMessage('loginMsg', 'success', '✓ Login successful! Redirecting...');
      setTimeout(() => window.location.href = '/dashboard', 1000);
    } else {
      showMessage('loginMsg', 'error', data.message || 'Login failed.');
    }
  } catch (err) {
    showMessage('loginMsg', 'error', 'Connection error. Please try again.');
  } finally {
    setLoading(btn, false);
  }
});

document.getElementById('registerForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearMessages();

  const name      = document.getElementById('regName').value.trim();
  const email     = document.getElementById('regEmail').value.trim();
  const password  = document.getElementById('regPassword').value;
  const confirm   = document.getElementById('regConfirm').value;
  const btn       = document.getElementById('registerBtn');

  if (!name || !email || !password || !confirm) {
    showMessage('registerMsg', 'error', 'Please fill in all fields.');
    return;
  }

  if (password.length < 6) {
    showMessage('registerMsg', 'error', 'Password must be at least 6 characters.');
    return;
  }

  if (password !== confirm) {
    showMessage('registerMsg', 'error', 'Passwords do not match.');
    return;
  }

  setLoading(btn, true);

  try {
    const res = await fetch('/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });

    const data = await res.json();

    if (data.success) {
      showMessage('registerMsg', 'success', '✓ Account created! Redirecting...');
      setTimeout(() => window.location.href = '/dashboard', 1000);
    } else {
      showMessage('registerMsg', 'error', data.message || 'Registration failed.');
    }
  } catch (err) {
    showMessage('registerMsg', 'error', 'Connection error. Please try again.');
  } finally {
    setLoading(btn, false);
  }
});

document.querySelectorAll('.form-input').forEach(input => {
  input.addEventListener('blur', () => {
    if (input.value.trim()) {
      input.classList.remove('error');
    }
  });
});
