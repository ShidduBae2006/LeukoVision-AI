(function(){
  const panels=LV.qsa('.auth-panel');
  const tabs=LV.qsa('.tab');
  function show(which){
    tabs.forEach(t=>t.classList.toggle('active',t.dataset.tab===which));
    panels.forEach(p=>p.classList.toggle('active',p.dataset.panel===which));
  }
  tabs.forEach(t=>t.addEventListener('click',()=>show(t.dataset.tab)));
  LV.qsa('[data-switch]').forEach(b=>b.addEventListener('click',()=>show(b.dataset.switch)));

  function setError(input, errorEl, message){
    const wrap=input.closest('.input');
    wrap?.classList.toggle('invalid',Boolean(message));
    if(errorEl) errorEl.textContent=message||'';
    return !message;
  }
  function validEmail(v){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)}
  function goDashboard(name,email){
    sessionStorage.setItem('lvDemoUser',JSON.stringify({name,email}));
    location.href='dashboard.html';
  }
  
  // already signed in -> skip the login screen
  if(document.getElementById('loginForm')){supabaseClient.auth.getSession().then(({data})=>{if(data?.session)location.replace('dashboard.html')}).catch(()=>{})}

  const loginForm = document.getElementById('loginForm');
  loginForm?.addEventListener('submit', async (e) => {e.preventDefault();
    const email = document.getElementById('loginEmail');
    const pass = document.getElementById('loginPassword');
    const emailValue = email.value.trim();
    const ok1 = setError(
      email,
      document.getElementById('loginEmailError'),
      !emailValue
      ? 'Email address is required.'
      :(!validEmail(emailValue) ? 'Enter a valid email address.':'')
    );
    const ok2 = setError(
    pass,
    document.getElementById('loginPasswordError'),
    !pass.value
    ? 'Password is required.'
    : (pass.value.length < 6 ? 'Password must contain at least 6 characters.' : ''));

    if (!ok1 || !ok2) return;
    try {
      const {data,error}=await supabaseClient.auth.signInWithPassword({
        email: emailValue,
        password: pass.value
      });

      if(error){
        LV.toast(error.message);
        return;
      }
      const name = data.user.user_metadata?.name || 'Doctor';
      LV.toast('Login successful! Opening workspace…');
      setTimeout(() => goDashboard(name, emailValue), 350);

    }catch(error){
      LV.toast('Unable to connect. Please check your internet connection.');
      console.error(error);
    }
  });


  const signupForm = document.getElementById('signupForm');
  signupForm?.addEventListener('submit', async (e) => {e.preventDefault();

  const name = document.getElementById('signupName').value.trim();
  const email = document.getElementById('signupEmail').value.trim();
  const password = document.getElementById('signupPassword').value;
  try {
    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: {
      data: { name }
      }
    });
    if (error) throw error;
    if (data.user && data.session) {
      const { error: profileError } = await supabaseClient
        .from('profiles')
        .upsert({
          id: data.user.id,
          name,
          email,
          role: 'doctor'
        });
      if (profileError) throw profileError;
      alert('Account created successfully!');
    } else {
      alert('Account created. Check your email to confirm it, then log in.');
    }
  } catch (error) {
    alert(error.message);
  }
});

  LV.qsa('.eye').forEach(btn=>btn.addEventListener('click',()=>{
    const input=document.getElementById(btn.dataset.target);if(!input)return;
    input.type=input.type==='password'?'text':'password';btn.setAttribute('aria-label',input.type==='password'?'Show password':'Hide password');
  }));
  document.getElementById('forgotBtn')?.addEventListener('click',async()=>{
    const email=document.getElementById('loginEmail');
    const value=email.value.trim();
    if(!validEmail(value)){
      setError(email,document.getElementById('loginEmailError'),'Enter your email address above, then click "Forgot password?".');
      email.focus();return;
    }
    setError(email,document.getElementById('loginEmailError'),'');
    const { error } = await supabaseClient.auth.resetPasswordForEmail(value,{redirectTo:new URL('reset-password.html',location.href).href});
    if(error){LV.toast(error.message||'Could not send the reset email. Please try again.');return;}
    LV.toast('If an account exists for that email, a password reset link has been sent.');
  });
  LV.qsa('.social').forEach(b=>b.addEventListener('click',()=>LV.toast(`${b.dataset.provider} sign-in is not available yet.`)));
  const remembered=localStorage.getItem('lvRememberEmail');
  if(remembered){const email=document.getElementById('loginEmail');if(email)email.value=remembered;}
  document.getElementById('remember')?.addEventListener('change',e=>{if(e.target.checked){const email=document.getElementById('loginEmail');if(email?.value)localStorage.setItem('lvRememberEmail',email.value)}else localStorage.removeItem('lvRememberEmail')});
  document.getElementById('loginEmail')?.addEventListener('blur',()=>{const e=document.getElementById('loginEmail'),msg=e.value.trim()&&!validEmail(e.value.trim())?'Enter a valid email address.':'';setError(e,document.getElementById('loginEmailError'),msg)});
})();
