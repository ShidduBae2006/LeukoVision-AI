/* Password recovery page: opened from the e-mail link sent by supabase.auth.resetPasswordForEmail(). */
(function () {
  const $ = id => document.getElementById(id);
  const show = id => ['resetChecking', 'resetForm', 'resetInvalid'].forEach(p => $(p).classList.toggle('active', p === id));
  let ready = false;

  // Supabase turns the link into a temporary "recovery" session automatically.
  supabaseClient.auth.onAuthStateChange(event => {
    if (event === 'PASSWORD_RECOVERY') { ready = true; show('resetForm'); }
  });
  setTimeout(async () => {
    if (ready) return;
    try {
      const { data } = await supabaseClient.auth.getSession();
      if (data && data.session) { ready = true; show('resetForm'); return; }
    } catch {}
    show('resetInvalid');
  }, 1500);

  function setError(id, msg) {
    $(id).textContent = msg || '';
    $(id).previousElementSibling?.classList.toggle('invalid', Boolean(msg));
    return !msg;
  }

  $('newPasswordForm').addEventListener('submit', async e => {
    e.preventDefault();
    const pw = $('newPassword').value, again = $('confirmPassword').value;
    const ok1 = setError('newPasswordError', pw.length < 6 ? 'Password must be at least 6 characters.' : '');
    const ok2 = setError('confirmPasswordError', pw !== again ? 'Passwords do not match.' : '');
    if (!ok1 || !ok2) return;
    const { error } = await supabaseClient.auth.updateUser({ password: pw });
    if (error) { LV.toast(error.message || 'Could not update the password.'); return; }
    LV.toast('Password updated. Please log in with your new password.');
    try { await supabaseClient.auth.signOut(); } catch {}
    setTimeout(() => location.replace('login.html'), 1500);
  });
})();
