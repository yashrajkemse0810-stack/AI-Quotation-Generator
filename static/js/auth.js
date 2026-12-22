/* QuoteFlow AI — browser-only demo authentication. Replace with real auth API for production. */
(function (window) {
  'use strict';
  var USERS_KEY = 'quoteflow_demo_users_v1';
  var SESSION_KEY = 'quoteflow_demo_session_v1';
  var REMEMBER_KEY = 'quoteflow_demo_remember_v1';

  function read(key, fallback) {
    try { var value = localStorage.getItem(key); return value ? JSON.parse(value) : fallback; }
    catch (_) { return fallback; }
  }
  function write(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
  function getUsers() { var users = read(USERS_KEY, []); return Array.isArray(users) ? users : []; }
  function getSession() { return read(SESSION_KEY, null) || readSessionStorage(); }
  function readSessionStorage() { try { var value = sessionStorage.getItem(SESSION_KEY); return value ? JSON.parse(value) : null; } catch (_) { return null; } }
  function emailValid(value) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value); }
  function showAlert(message, type) {
    var el = document.getElementById('authAlert');
    if (!el) return;
    el.textContent = message;
    el.className = 'auth-alert show ' + (type || 'error');
  }
  function clearAlert() { var el = document.getElementById('authAlert'); if (el) { el.textContent = ''; el.className = 'auth-alert'; } }
  async function digest(value) {
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      var bytes = new TextEncoder().encode(value);
      var hash = await crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(hash)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    }
    // Local preview fallback only. This is not suitable for production authentication.
    return 'demo-' + btoa(unescape(encodeURIComponent(value)));
  }
  function establishSession(user, remember) {
    var session = { id: user.id, name: user.name, email: user.email, company: user.company || '', createdAt: new Date().toISOString() };
    if (remember) { write(SESSION_KEY, session); localStorage.setItem(REMEMBER_KEY, '1'); sessionStorage.removeItem(SESSION_KEY); }
    else { localStorage.removeItem(SESSION_KEY); localStorage.removeItem(REMEMBER_KEY); sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); }
    if (window.QuoteStore && QuoteStore.saveCompanyProfile) {
      QuoteStore.saveCompanyProfile({ userName: user.name, userEmail: user.email, userRole: 'Workspace Owner', name: user.company || QuoteStore.getCompanyProfile().name });
    }
    window.location.href = '/';
  }
  function logout() {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    window.location.href = '/login/';
  }
  function passwordStrength(value) {
    var score = 0;
    if (value.length >= 8) score++;
    if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score++;
    if (/\d/.test(value)) score++;
    if (/[^A-Za-z0-9]/.test(value)) score++;
    var el = document.getElementById('passwordStrength');
    if (el) { el.setAttribute('data-level', String(score)); var small = el.querySelector('small'); if (small) small.textContent = ['Use at least 8 characters', 'Weak password', 'Fair password', 'Good password', 'Strong password'][score]; }
  }
  function initAuthPage() {
    var page = document.body.getAttribute('data-auth-page');
    if (page && getSession()) { window.location.replace('/'); return; }

    document.querySelectorAll('[data-toggle-password]').forEach(function (button) {
      button.addEventListener('click', function () {
        var input = document.getElementById(button.getAttribute('data-toggle-password'));
        if (!input) return;
        var show = input.type === 'password'; input.type = show ? 'text' : 'password';
        button.innerHTML = show ? '<i class="bi bi-eye-slash"></i>' : '<i class="bi bi-eye"></i>';
        button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      });
    });

    var login = document.getElementById('loginForm');
    if (login) login.addEventListener('submit', async function (event) {
      event.preventDefault(); clearAlert();
      var email = document.getElementById('loginEmail').value.trim().toLowerCase();
      var password = document.getElementById('loginPassword').value;
      if (!emailValid(email) || !password) { showAlert('Enter a valid email address and password.'); return; }
      var users = getUsers();
      var hash = await digest(password);
      var user = users.find(function (item) { return item.email === email && item.passwordHash === hash; });
      if (!user) { showAlert('We could not find an account with those details. Check your email and password, or create an account.'); return; }
      establishSession(user, document.getElementById('rememberMe').checked);
    });

    var register = document.getElementById('registerForm');
    if (register) {
      var pass = document.getElementById('registerPassword');
      if (pass) pass.addEventListener('input', function () { passwordStrength(pass.value); });
      register.addEventListener('submit', async function (event) {
        event.preventDefault(); clearAlert();
        var name = document.getElementById('registerName').value.trim();
        var company = document.getElementById('registerCompany').value.trim();
        var email = document.getElementById('registerEmail').value.trim().toLowerCase();
        var password = pass.value;
        var confirm = document.getElementById('registerConfirm').value;
        if (name.length < 2) { showAlert('Enter your full name (at least 2 characters).'); return; }
        if (!emailValid(email)) { showAlert('Enter a valid email address.'); return; }
        if (password.length < 8) { showAlert('Your password must contain at least 8 characters.'); return; }
        if (password !== confirm) { showAlert('The passwords do not match. Please try again.'); return; }
        if (!document.getElementById('acceptTerms').checked) { showAlert('Please confirm the local demo account notice.'); return; }
        var users = getUsers();
        if (users.some(function (item) { return item.email === email; })) { showAlert('An account with this email already exists. Please sign in instead.'); return; }
        var user = { id: 'usr_' + Date.now().toString(36), name: name, company: company, email: email, passwordHash: await digest(password), createdAt: new Date().toISOString() };
        users.push(user);
        try { write(USERS_KEY, users); establishSession(user, true); }
        catch (_) { showAlert('This browser could not save your account. Check available storage and try again.'); }
      });
    }

    var forgot = document.getElementById('forgotPasswordLink');
    if (forgot) forgot.addEventListener('click', function (event) {
      event.preventDefault(); showAlert('Password reset is not available in this frontend-only demo. For this local demo, create a new account with another email if needed.', 'error');
    });
  }

  function initProtectedPage() {
    if (document.body.getAttribute('data-requires-auth') !== 'true') return;
    var session = getSession();
    if (!session) { window.location.replace('/login/'); return; }
    document.querySelectorAll('[data-auth-user-name]').forEach(function (el) { el.textContent = session.name || 'Workspace Owner'; });
    document.querySelectorAll('[data-auth-user-email]').forEach(function (el) { el.textContent = session.email || ''; });
    document.querySelectorAll('[data-auth-logout]').forEach(function (el) { el.addEventListener('click', function (event) { event.preventDefault(); logout(); }); });
    if (window.QuoteStore && QuoteStore.saveCompanyProfile) {
      var profile = QuoteStore.getCompanyProfile();
      if (profile.userName !== session.name || profile.userEmail !== session.email) QuoteStore.saveCompanyProfile({ userName: session.name, userEmail: session.email, userRole: 'Workspace Owner' });
    }
  }

  document.addEventListener('DOMContentLoaded', function () { initAuthPage(); initProtectedPage(); });
  window.QuoteFlowAuth = { logout: logout, getSession: getSession };
})(window);
