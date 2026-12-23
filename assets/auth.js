/* UNFOLD. authentication, profile, cloud progress sync & admin CMS bridge (Supabase v2).
   Safely inactive until supabase.url & supabase.anonKey are configured in assets/config.js.
   NEVER put a service_role secret key in frontend code. */
const UNFOLD_AUTH = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cfg = () => (window.UNFOLD_CONFIG && window.UNFOLD_CONFIG.supabase) || { url: '', anonKey: '' };
  const isConfigured = () => Boolean(cfg().url && cfg().anonKey && /^https:\/\//i.test(cfg().url));

  let client = null;
  let user = null;
  let profile = null;
  let listeners = [];
  let initialized = false;

  const notify = () => listeners.forEach(fn => fn({ configured: isConfigured(), user, profile, isAdmin: isAdmin() }));
  const onChange = fn => { listeners.push(fn); return () => { listeners = listeners.filter(x => x !== fn); }; };
  const isAdmin = () => Boolean(profile && profile.role === 'admin');
  const getUser = () => user;
  const getProfile = () => profile;

  function loadSdk() {
    if (window.supabase && window.supabase.createClient) return Promise.resolve(window.supabase);
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
      s.async = true;
      s.onload = () => resolve(window.supabase);
      s.onerror = () => reject(Error('Failed to load Supabase SDK'));
      document.head.appendChild(s);
    });
  }

  async function refreshProfile() {
    if (!client || !user) { profile = null; return null; }
    const { data } = await client.from('profiles').select('id,email,full_name,role').eq('id', user.id).maybeSingle();
    profile = data || { id: user.id, email: user.email, full_name: user.user_metadata?.full_name || user.email, role: 'user' };
    return profile;
  }

  async function init() {
    if (initialized) return { configured: isConfigured(), user, profile };
    initialized = true;
    if (!isConfigured()) { notify(); return { configured: false, user: null, profile: null }; }
    try {
      const sdk = await loadSdk();
      client = sdk.createClient(cfg().url, cfg().anonKey);
      const { data } = await client.auth.getSession();
      user = data?.session?.user || null;
      if (user) await refreshProfile();
      client.auth.onAuthStateChange(async (_evt, session) => {
        user = session?.user || null;
        if (user) await refreshProfile();
        else profile = null;
        notify();
      });
    } catch (e) {
      console.warn('UNFOLD Auth unavailable:', e.message);
      client = null;
    }
    notify();
    return { configured: isConfigured(), user, profile };
  }

  async function signInGoogle() {
    if (!client) throw Error('Supabase is not configured yet. See SUPABASE_SETUP.md.');
    const { error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: location.href.split('#')[0] }
    });
    if (error) throw error;
  }

  async function signInEmail(email, password) {
    if (!client) throw Error('Supabase is not configured yet.');
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  }

  async function signUpEmail(email, password, fullName) {
    if (!client) throw Error('Supabase is not configured yet.');
    const { data, error } = await client.auth.signUp({
      email, password,
      options: { data: { full_name: fullName || '' }, emailRedirectTo: location.href.split('#')[0] }
    });
    if (error) throw error;
    return data;
  }

  async function signOut() {
    if (!client) return;
    await client.auth.signOut();
    user = null; profile = null;
    notify();
  }

  /* ---------- Cloud published cases & perspectives ---------- */
  async function fetchPublished(includeDrafts = false) {
    if (!client) return [];
    let q = client.from('published_cases').select('id,slug,kind,status,payload,published_at,updated_at').order('updated_at', { ascending: false });
    if (!(includeDrafts && isAdmin())) q = q.eq('status', 'published');
    const { data, error } = await q;
    if (error) { console.warn('Could not load cloud cases:', error.message); return []; }
    return data || [];
  }

  async function upsertPublication({ id, slug, kind = 'case', status = 'draft', payload }) {
    if (!client || !isAdmin()) throw Error('Administrator sign-in required to publish to the database.');
    const row = {
      id,
      slug: slug || id,
      kind,
      status,
      payload,
      author_id: user?.id || null,
      published_at: status === 'published' ? new Date().toISOString() : null,
      updated_at: new Date().toISOString()
    };
    const { data, error } = await client.from('published_cases').upsert(row).select().single();
    if (error) throw error;
    return data;
  }

  async function deletePublication(id) {
    if (!client || !isAdmin()) throw Error('Administrator sign-in required.');
    const { error } = await client.from('published_cases').delete().eq('id', id);
    if (error) throw error;
  }

  /* ---------- Per-user progress sync & guest migration ---------- */
  async function pullProgress() {
    if (!client || !user) return null;
    const [pRes, dRes, aRes] = await Promise.all([
      client.from('user_progress').select('*').eq('user_id', user.id),
      client.from('drill_attempts').select('*').eq('user_id', user.id).order('created_at', { ascending: true }),
      client.from('user_activity_days').select('day').eq('user_id', user.id)
    ]);
    const cases = {};
    (pRes.data || []).forEach(r => {
      cases[r.case_id] = {
        answers: r.answers || {},
        numericChecks: r.numeric_checks || {},
        revealed: r.revealed || {},
        assisted: Boolean(r.assisted),
        ratings: r.ratings || {},
        rubric: r.rubric || {},
        score: r.score != null ? Number(r.score) : undefined,
        seconds: r.seconds || 0,
        completed: r.completed_at ? new Date(r.completed_at).getTime() : undefined
      };
    });
    const drills = (dRes.data || []).map(r => ({
      date: new Date(r.created_at).getTime(),
      set: r.set_id,
      score: r.score,
      total: r.total,
      seconds: r.seconds
    }));
    const days = (aRes.data || []).map(r => String(r.day));
    return { cases, drills, days };
  }

  async function pushCaseProgress(caseId, s) {
    if (!client || !user || !s) return;
    const row = {
      user_id: user.id,
      case_id: caseId,
      status: s.completed ? 'done' : 'started',
      answers: s.answers || {},
      numeric_checks: s.numericChecks || {},
      revealed: s.revealed || {},
      assisted: Boolean(s.assisted),
      ratings: s.ratings || {},
      rubric: s.rubric || {},
      score: typeof s.score === 'number' ? s.score : null,
      seconds: Math.max(0, Math.round(s.seconds || 0)),
      completed_at: s.completed ? new Date(s.completed).toISOString() : null,
      updated_at: new Date().toISOString()
    };
    await client.from('user_progress').upsert(row);
  }

  async function pushDrill(d) {
    if (!client || !user) return;
    await client.from('drill_attempts').insert({
      user_id: user.id,
      set_id: d.set,
      score: d.score,
      total: d.total,
      seconds: d.seconds || 0,
      created_at: new Date(d.date || Date.now()).toISOString()
    });
  }

  async function pushDay(day) {
    if (!client || !user) return;
    await client.from('user_activity_days').upsert({ user_id: user.id, day });
  }

  async function migrateGuestProgress(localState) {
    if (!client || !user || !localState) throw Error('Sign in first to migrate guest progress.');
    const entries = Object.entries(localState.cases || {});
    for (const [cid, st] of entries) await pushCaseProgress(cid, st);
    for (const d of (localState.drills || [])) await pushDrill(d);
    for (const day of (localState.days || [])) await pushDay(day);
    return { cases: entries.length, drills: (localState.drills || []).length, days: (localState.days || []).length };
  }

  /* ---------- Reusable Account Modal ---------- */
  function openModal(onSynced) {
    let ov = document.getElementById('unfold-auth-modal');
    if (ov) ov.remove();
    ov = document.createElement('div');
    ov.id = 'unfold-auth-modal';
    ov.className = 'uf-modal-bg';
    const configured = isConfigured();
    ov.innerHTML = `<div class="uf-modal" role="dialog" aria-modal="true" aria-labelledby="auth-modal-h">
      <div class="uf-modal-head"><h2 id="auth-modal-h">${user ? 'Your account' : 'Sign in to UNFOLD'}</h2><button type="button" class="btn small ghost" id="auth-close">Close</button></div>
      ${!configured ? `
        <div class="ed-disclosure" style="margin:0 0 16px"><strong>Authentication not yet configured.</strong> To enable live Google &amp; Email sign-in and cross-device cloud sync, connect a free Supabase project using <code>SUPABASE_SETUP.md</code> and <code>supabase/schema.sql</code>.</div>
        <p class="muted" style="font-size:14px">You can keep browsing all cases, reading Perspectives, solving exercises and saving progress locally in this browser right now.</p>
        <div class="actions"><button type="button" class="btn ghost" id="auth-ok">Continue as guest</button></div>
      ` : user ? `
        <div class="author-note" style="margin-bottom:16px">
          <span class="eyebrow">${isAdmin() ? 'Administrator' : 'Member'}</span>
          <strong>${esc(profile?.full_name || user.email)}</strong>
          <p>${esc(user.email)}</p>
        </div>
        <p class="msg" id="auth-msg" role="status"></p>
        <div class="actions">
          <button type="button" class="btn" id="auth-migrate">Sync guest progress to cloud</button>
          <button type="button" class="btn ghost" id="auth-out">Sign out</button>
        </div>
      ` : `
        <p class="muted" style="font-size:14px;margin-top:0">Optional — sign in to save your case scores, history and streaks across devices. Guests can always browse and practise freely.</p>
        <button type="button" class="btn" id="auth-google" style="width:100%;justify-content:center;margin-bottom:14px">Continue with Google</button>
        <div class="auth-sep"><span>or use email</span></div>
        <form id="auth-form" style="display:flex;flex-direction:column;gap:10px">
          <label class="field"><span>Full name <em style="font-weight:400;color:var(--muted)">for new accounts</em></span><input type="text" id="auth-name" placeholder="Your name"></label>
          <label class="field"><span>Email</span><input type="text" id="auth-email" autocomplete="email" placeholder="you@example.com" required></label>
          <label class="field"><span>Password</span><input type="password" id="auth-pass" autocomplete="current-password" placeholder="At least 6 characters" required></label>
          <div class="actions" style="margin:6px 0 0">
            <button type="submit" class="btn" id="auth-in">Sign in</button>
            <button type="button" class="btn ghost" id="auth-up">Create account</button>
          </div>
        </form>
        <p class="msg" id="auth-msg" role="status"></p>
      `}
    </div>`;
    document.body.appendChild(ov);
    const close = () => ov.remove();
    ov.addEventListener('click', e => { if (e.target === ov) close(); });
    ov.querySelector('#auth-close').onclick = close;
    const ok = ov.querySelector('#auth-ok'); if (ok) ok.onclick = close;
    const msg = t => { const el = ov.querySelector('#auth-msg'); if (el) { el.className = 'msg ok'; el.textContent = t; } };
    const err = t => { const el = ov.querySelector('#auth-msg'); if (el) { el.className = 'msg err'; el.textContent = t; } };
    const g = ov.querySelector('#auth-google');
    if (g) g.onclick = async () => { try { await signInGoogle(); } catch (e) { err(e.message); } };
    const form = ov.querySelector('#auth-form');
    if (form) {
      form.onsubmit = async e => {
        e.preventDefault();
        try {
          await signInEmail(ov.querySelector('#auth-email').value.trim(), ov.querySelector('#auth-pass').value);
          if (onSynced) await onSynced();
          close();
        } catch (ex) { err(ex.message); }
      };
      ov.querySelector('#auth-up').onclick = async () => {
        try {
          await signUpEmail(ov.querySelector('#auth-email').value.trim(), ov.querySelector('#auth-pass').value, ov.querySelector('#auth-name').value.trim());
          msg('Account created. Check your inbox if email confirmation is enabled.');
        } catch (ex) { err(ex.message); }
      };
    }
    const out = ov.querySelector('#auth-out');
    if (out) out.onclick = async () => { await signOut(); close(); };
    const mig = ov.querySelector('#auth-migrate');
    if (mig) mig.onclick = async () => {
      try { if (onSynced) { const r = await onSynced('migrate'); msg(`Synced ${r.cases} cases, ${r.drills} drills and ${r.days} active days.`); } }
      catch (ex) { err(ex.message); }
    };
  }

  return { init, isConfigured, isAdmin, getUser, getProfile, onChange, signInGoogle, signInEmail, signUpEmail, signOut, fetchPublished, upsertPublication, deletePublication, pullProgress, pushCaseProgress, pushDrill, pushDay, migrateGuestProgress, openModal };
})();
