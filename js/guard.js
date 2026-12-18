/* Redirect to login.html when there is no Supabase session. Load right after supabase.js. */
(function () {
  const root = document.documentElement;
  root.style.visibility = 'hidden';
  const toLogin = () => location.replace('login.html');
  (async () => {
    try {
      const { data: { session } } = await supabaseClient.auth.getSession();
      if (!session) return toLogin();
      root.style.visibility = '';
      supabaseClient.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') toLogin(); });
    } catch (e) {
      console.error('Auth check failed:', e);
      toLogin();
    }
  })();
})();
