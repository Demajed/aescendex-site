/* Aescendex member sign-in (Supabase). Needs auth-config.js and supabase-js loaded first. */
{
  const C = window.AX_AUTH;
  const sb = window.supabase.createClient(C.url, C.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  const setCookie = session => {
    if (session && session.access_token) {
      const age = Math.max(60, (session.expires_at ? session.expires_at - Math.floor(Date.now() / 1000) : 3600));
      document.cookie = `ax_at=${session.access_token}; Path=/; Max-Age=${age}; Secure; SameSite=Lax`;
    } else {
      document.cookie = 'ax_at=; Path=/; Max-Age=0; Secure; SameSite=Lax';
    }
  };
  sb.auth.onAuthStateChange((_e, session) => setCookie(session));
  const toEmail = name => {
    const v = name.trim().toLowerCase();
    return v.includes('@') ? v : `${v}@${C.usernameDomain}`;
  };
  window.AX = {
    client: sb,
    async session() { const { data } = await sb.auth.getSession(); setCookie(data.session); return data.session; },
    async signIn(username, password) {
      let email = username.trim().toLowerCase();
      if (!email.includes('@')) {
        try { const { data } = await sb.rpc('email_for_username', { p_username: email }); if (data) email = data; else email = toEmail(email); }
        catch (_) { email = toEmail(email); }
      }
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error; setCookie(data.session);
      try { localStorage.setItem('ax-hd-next', '1'); } catch (_) {}   // dashboard plays the hyperdrive intro after every sign-in
      return data.session;
    },
    async googleReady() {
      try {
        const r = await fetch(C.url + '/auth/v1/settings', { headers: { apikey: C.key } });
        const j = await r.json();
        return !!(j && j.external && j.external.google);
      } catch (_) { return false; }
    },
    async google(next) {
      if (!(await this.googleReady())) throw new Error('google-off');
      const redirectTo = location.origin + '/' + (next ? '?next=' + encodeURIComponent(next) : '');
      try { localStorage.setItem('ax-hd-next', '1'); } catch (_) {}   // intro after Google sign-in too
      const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
      if (error) throw error;
    },
    async me() { const { data, error } = await sb.rpc('my_member'); if (error) throw error; return data || {}; },
    async setUsername(u) { const { data, error } = await sb.rpc('set_my_username', { p_username: u }); if (error) throw error; return data; },
    async setPassword(pw) { const { error } = await sb.auth.updateUser({ password: pw }); if (error) throw error; },
    async claim(kind) { const { data, error } = await sb.rpc('claim_xp', { p_kind: kind }); if (error) throw error; return data; },
    async discordCode() { const { data, error } = await sb.rpc('create_discord_link_code'); if (error) throw error; return data; },
    async quests() { const { data, error } = await sb.rpc('today_quests'); if (error) throw error; return data || []; },
    async claimQuest(id) { const { data, error } = await sb.rpc('claim_quest', { p_id: id }); if (error) throw error; return data; },
    async progress() { const { data, error } = await sb.rpc('my_progress'); if (error) throw error; return data; },
    async signOut() { try { await sb.auth.signOut(); } catch (_) {} setCookie(null); },
  };
}
