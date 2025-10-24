// app.js - versión definitiva: cupón, historial (dinámico), y panel de resolución (solo admin = admin@betpro.com)
(function(){
  const sampleMatches = [
    {id:1, home:'Alianza Lima', away:'Universitario', time:'2025-10-25 18:00', odds:{home:1.75, draw:3.40, away:4.20}, sport:'futbol'},
    {id:2, home:'Sporting Cristal', away:'Melgar', time:'2025-10-26 20:00', odds:{home:1.90, draw:3.10, away:3.60}, sport:'futbol'},
    {id:3, home:'Barcelona', away:'Real Madrid', time:'2025-10-27 16:00', odds:{home:2.60, draw:3.20, away:2.45}, sport:'futbol'},
    {id:4, home:'Argentina', away:'Brazil', time:'2025-11-10 20:45', odds:{home:3.10, draw:3.40, away:2.20}, sport:'futbol'},
    {id:5, home:'Lakers', away:'Warriors', time:'2025-10-30 22:00', odds:{home:1.80, away:2.10}, sport:'baloncesto'}
  ];

  // Helpers DOM & format
  const $ = id => document.getElementById(id);
  const qs = s => document.querySelector(s);
  const qsa = s => Array.from(document.querySelectorAll(s));
  const fmt = n => (typeof n === 'number') ? n.toFixed(2) : n;

  // Keys localStorage
  const usersKey = 'betpro_users_v1';
  const currentUserKey = 'betpro_current_user_v1';
  const couponKey = 'betpro_coupon_v1';
  const betsKey = 'betpro_bets_v1';

  // Storage helpers
  const loadUsers = () => JSON.parse(localStorage.getItem(usersKey) || '{}');
  const saveUsers = u => localStorage.setItem(usersKey, JSON.stringify(u));
  const setCurrentUser = email => localStorage.setItem(currentUserKey, email);
  const getCurrentUser = () => localStorage.getItem(currentUserKey);
  const clearCurrentUser = () => localStorage.removeItem(currentUserKey);

  const loadBets = () => JSON.parse(localStorage.getItem(betsKey) || '[]');
  const saveBets = arr => localStorage.setItem(betsKey, JSON.stringify(arr));

  // simple hash (demo only)
  const hash = s => Array.from(s).reduce((a,c)=>((a<<5)-a+c.charCodeAt(0))|0,0).toString();

  // Toast helper
  const showToast = (txt, ms=2200) => {
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerText = txt;
    document.body.appendChild(t);
    setTimeout(()=> t.remove(), ms);
  };

  // === Cupón (persistente) ===
  let coupon = [];
  function loadCoupon(){ try { coupon = JSON.parse(localStorage.getItem(couponKey) || '[]') } catch(e){ coupon = [] } }
  function saveCoupon(){ localStorage.setItem(couponKey, JSON.stringify(coupon)); renderCoupon(); }

  // === Render partidos ===
  function renderMatches(){
    const el = $('matches');
    if(!el) return;
    el.innerHTML = '';
    sampleMatches.forEach(m => {
      const row = document.createElement('div');
      row.className = 'match';
      row.innerHTML = `
        <div class="match-info">
          <div>
            <div class="team">${m.home} <small class="muted">vs</small> ${m.away}</div>
            <div class="muted small">${m.time}</div>
          </div>
        </div>
        <div class="odds-group">
          ${createOddBtn(m,'home','1')}
          ${m.sport !== 'baloncesto' ? createOddBtn(m,'draw','X') : ''}
          ${createOddBtn(m,'away','2')}
        </div>
      `;
      el.appendChild(row);
    });
    // after injecting, attach no-op (we use delegated listener)
  }

  function createOddBtn(match, market, label){
    const odd = match.odds[market];
    if(!odd) return '';
    return `<button class="add-btn" data-id="${match.id}" data-market="${market}" data-odd="${odd}" title="Añadir ${label}">${label}<br><strong>${fmt(odd)}</strong></button>`;
  }

  // === Cupón render y operaciones ===
  function updateTotals(){
    const combinedEl = $('combined-odds');
    const potentialEl = $('potential-return');
    if(!combinedEl || !potentialEl) return;
    if(coupon.length === 0){
      combinedEl.innerText = '-';
      potentialEl.innerText = '-';
      $('place-bet').disabled = true;
      return;
    }
    const stake = Number($('stake').value) || 0;
    const combined = coupon.reduce((a,c) => a * Number(c.odd), 1);
    const potential = stake * combined;
    combinedEl.innerText = fmt(combined);
    potentialEl.innerText = 'S/. ' + fmt(potential);
    $('place-bet').disabled = false;
  }

  function renderCoupon(){
    const container = $('coupon');
    if(!container) return;
    container.innerHTML = '';
    if(coupon.length === 0){
      container.classList.add('empty');
      container.innerHTML = `<p class="muted">No has añadido partidos — añade desde la lista</p>`;
      updateTotals();
      return;
    }
    container.classList.remove('empty');
    coupon.forEach((c, idx) => {
      const item = document.createElement('div');
      item.className = 'coupon-item';
      item.innerHTML = `
        <div>
          <div style="font-weight:700">${c.home} vs ${c.away}</div>
          <div class="muted small">${c.market.toUpperCase()} — cuota ${fmt(c.odd)}</div>
        </div>
        <div style="display:flex;gap:8px;align-items:center">
          <div class="muted small">(${c.sport || 'dep'})</div>
          <button class="btn btn-ghost remove-btn" data-idx="${idx}" title="Eliminar selección"><i class="fa fa-trash"></i></button>
        </div>
      `;
      container.appendChild(item);
    });
    // attach remove handlers
    qsa('.remove-btn').forEach(b => b.addEventListener('click', e => {
      const idx = Number(b.dataset.idx);
      coupon.splice(idx,1);
      saveCoupon();
      updateBtnStates();
      showToast('Selección eliminada');
    }));
    updateTotals();
    updateBtnStates();
  }

  function addToCoupon(match, market, odd){
    // keep sport info (useful later)
    const existing = coupon.find(c => c.id === match.id);
    if(existing){
      existing.market = market;
      existing.odd = Number(odd);
      existing.sport = match.sport;
    } else {
      coupon.push({
        id: match.id,
        home: match.home,
        away: match.away,
        time: match.time,
        market,
        odd: Number(odd),
        sport: match.sport
      });
    }
    saveCoupon();
    updateBtnStates();
    showToast('Añadido al cupón');
  }

  function updateBtnStates(){
    qsa('.add-btn').forEach(btn => {
      const id = Number(btn.dataset.id);
      const market = btn.dataset.market;
      const isSelected = coupon.find(c => c.id === id && c.market === market);
      btn.classList.toggle('selected', !!isSelected);
      // small a11y hint
      btn.setAttribute('aria-pressed', !!isSelected);
    });
  }

  function clearCoupon(){
    coupon = [];
    saveCoupon();
    updateBtnStates();
    showToast('Cupón limpiado');
  }

  // === Historial de apuestas: renderizado y utilidades ===
  function injectBetsSectionIfMissing(){
    // We'll insert after the aside.coupon-card for minimal layout impact.
    const existing = $('my-bets-container');
    if(existing) return;
    const aside = document.querySelector('.coupon-card');
    if(!aside) return;
    const section = document.createElement('section');
    section.id = 'my-bets-container';
    section.className = 'card mt-4';
    section.style.marginTop = '18px';
    section.innerHTML = `
      <h3 style="margin:0 0 8px 0">Mis Apuestas</h3>
      <div class="bets-tabs" style="display:flex;gap:8px;margin-bottom:8px">
        <button class="btn btn-outline bets-tab active" data-bets-tab="open">Abiertas</button>
        <button class="btn btn-outline bets-tab" data-bets-tab="closed">Resueltas</button>
      </div>
      <div id="bets-open" class="bets-panel"></div>
      <div id="bets-closed" class="bets-panel hidden"></div>
      <div id="admin-controls" class="mt-2"></div>
    `;
    aside.appendChild(section);
    // add minimal styles for bet cards if not present via CSS file:
    const extraCssId = 'betpro-extra-css';
    if(!document.getElementById(extraCssId)){
      const s = document.createElement('style');
      s.id = extraCssId;
      s.innerText = `
        .bets-panel{padding:8px;max-height:300px;overflow:auto}
        .bet-card{background:linear-gradient(90deg, rgba(255,255,255,0.02), rgba(255,255,255,0.01));padding:10px;border-radius:10px;margin-bottom:8px;border:1px solid rgba(255,255,255,0.02)}
        .bet-card .status.win{color:#00d28a;font-weight:700}
        .bet-card .status.lose{color:#ff6b6b;font-weight:700}
        .bets-panel .btn{font-size:13px;padding:6px 10px}
        .bets-panel .muted.small{font-size:12px}
      `;
      document.head.appendChild(s);
    }
  }

  function renderBets(){
    injectBetsSectionIfMissing();
    const openEl = $('bets-open');
    const closedEl = $('bets-closed');
    const bets = loadBets();
    if(!openEl || !closedEl) return;
    openEl.innerHTML = '';
    closedEl.innerHTML = '';
    const open = bets.filter(b => !b.resolved);
    const closed = bets.filter(b => b.resolved);

    if(open.length === 0) openEl.innerHTML = `<p class="muted small">No tienes apuestas abiertas</p>`;
    if(closed.length === 0) closedEl.innerHTML = `<p class="muted small">No tienes apuestas resueltas</p>`;

    open.forEach(b => openEl.appendChild(renderBetCard(b)));
    closed.forEach(b => closedEl.appendChild(renderBetCard(b, true)));

    // admin controls (only visible to admin user)
    renderAdminControlsIfNeeded();
  }

  function renderBetCard(bet, resolved=false){
    const div = document.createElement('div');
    div.className = 'bet-card';
    div.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
        <div>
          <div><strong>${bet.date}</strong> — <small class="muted">${bet.items.length} selecciones</small></div>
          <div class="muted small">Cuota: ${bet.odds} · Stake: S/. ${bet.stake} · Potencial: S/. ${bet.potential}</div>
        </div>
        <div style="text-align:right">
          ${resolved ? `<div class="status ${bet.win ? 'win' : 'lose'}">${bet.win ? 'Ganada' : 'Perdida'}</div>` : ''}
          ${!resolved ? `<div style="margin-top:8px"><button class="btn btn-outline btn-resolve" data-id="${bet.id}" data-action="win">Ganada</button> <button class="btn btn-outline btn-resolve" data-id="${bet.id}" data-action="lose">Perdida</button></div>` : ''}
        </div>
      </div>
      <hr>
      ${bet.items.map(i => `<div class="muted small">${i.home} vs ${i.away} — <strong>${i.market.toUpperCase()}</strong> (${fmt(i.odd)})</div>`).join('')}
    `;
    // Attach handlers later via delegated listener
    return div;
  }

  // Resolve bet by id (win boolean)
  function resolveBet(id, win){
    const bets = loadBets();
    const idx = bets.findIndex(b => b.id === id);
    if(idx === -1) { showToast('Apuesta no encontrada'); return; }
    bets[idx].resolved = true;
    bets[idx].win = !!win;
    saveBets(bets);
    renderBets();
    showToast(`Apuesta marcada como ${win ? 'GANADA' : 'PERDIDA'}`);
  }

  // Admin control render (only admin)
  function renderAdminControlsIfNeeded(){
    const adminDiv = $('admin-controls');
    if(!adminDiv) return;
    const cur = getCurrentUser();
    const isAdmin = cur === 'admin@betpro.com';
    if(!isAdmin){
      adminDiv.innerHTML = '';
      return;
    }
    adminDiv.innerHTML = `<div style="display:flex;gap:8px;align-items:center"><button id="btn-show-open" class="btn btn-outline">Ver abiertas</button><button id="btn-show-all" class="btn btn-outline">Ver todas</button></div>`;
    // attach
    $('#btn-show-open').addEventListener('click', ()=> {
      document.querySelectorAll('.bets-tab').forEach(b=>b.classList.remove('active'));
      document.querySelector('.bets-tab[data-bets-tab="open"]').classList.add('active');
      $('bets-open').classList.remove('hidden'); $('bets-closed').classList.add('hidden');
    });
    $('#btn-show-all').addEventListener('click', ()=> {
      // show both: reveal closed too
      $('bets-open').classList.remove('hidden'); $('bets-closed').classList.remove('hidden');
      document.querySelectorAll('.bets-tab').forEach(b=>b.classList.remove('active'));
    });
  }

  // === UI: modal auth controls & flows ===
  function openAuth(){ $('auth-modal').classList.remove('hidden'); }
  function closeAuth(){ $('auth-modal').classList.add('hidden'); $('auth-feedback').innerText = ''; }
  function feedback(txt){ const el = $('auth-feedback'); if(el) el.innerText = txt; }

  function renderAuthState(){
    const cur = getCurrentUser();
    if(cur){
      $('btn-login').classList.add('hidden');
      document.querySelectorAll('.user-area').forEach(x=>x.classList.remove('hidden'));
      $('user-area').classList.remove('hidden');
      const users = loadUsers();
      $('user-welcome').innerText = `Hola, ${users[cur]?.name || cur}`;
    } else {
      $('btn-login').classList.remove('hidden');
      $('user-area').classList.add('hidden');
    }
    // admin controls re-render
    renderBets();
  }

  // === Eventos globales ===
  document.addEventListener('DOMContentLoaded', () => {
    // ensure there are elements we expect
    renderMatches();
    loadCoupon();
    renderCoupon();
    renderAuthState();
    updateBtnStates();
    renderBets();

    // Delegated click for add-btn
    document.body.addEventListener('click', e => {
      const addBtn = e.target.closest('.add-btn');
      const resolveBtn = e.target.closest('.btn-resolve');
      if(addBtn){
        // add selection
        if(!getCurrentUser()){ openAuth(); feedback('Inicia sesión para añadir al cupón'); return; }
        const id = Number(addBtn.dataset.id);
        const market = addBtn.dataset.market;
        const odd = Number(addBtn.dataset.odd);
        const match = sampleMatches.find(m => m.id === id);
        if(!match) { showToast('Partido no encontrado'); return; }
        addToCoupon(match, market, odd);
        return;
      }
      if(resolveBtn){
        // admin resolving
        if(getCurrentUser() !== 'admin@betpro.com'){ showToast('Solo admin puede resolver apuestas'); return; }
        const id = Number(resolveBtn.dataset.id);
        const action = resolveBtn.dataset.action;
        resolveBet(id, action === 'win');
        return;
      }
    });

    // stake & coupon controls
    const stakeEl = $('stake');
    if(stakeEl) stakeEl.addEventListener('input', updateTotals);
    if($('clear-coupon')) $('clear-coupon').addEventListener('click', clearCoupon);

    if($('place-bet')) $('place-bet').addEventListener('click', () => {
      if(!getCurrentUser()){ openAuth(); feedback('Inicia sesión para apostar'); return; }
      const stake = Number($('stake').value) || 0;
      if(stake <= 0){ showToast('Ingresa un monto válido'); return; }
      if(coupon.length === 0){ showToast('Añade selecciones a tu cupón'); return; }

      const totalOdds = coupon.reduce((acc,c) => acc * Number(c.odd), 1);
      const potential = stake * totalOdds;
      const bet = {
        id: Date.now(),
        date: new Date().toLocaleString(),
        items: coupon.map(i => ({ home:i.home, away:i.away, market:i.market, odd:i.odd, sport:i.sport })),
        odds: fmt(totalOdds),
        stake: fmt(stake),
        potential: fmt(potential),
        resolved: false,
        win: null
      };
      const bets = loadBets();
      bets.push(bet);
      saveBets(bets);
      renderBets();

      // clear coupon
      coupon = [];
      saveCoupon();
      updateBtnStates();
      showToast(`Apuesta registrada. Potencial: S/. ${fmt(potential)}`);
    });

    // modal buttons
    if($('btn-login')) $('btn-login').addEventListener('click', openAuth);
    if($('close-modal')) $('close-modal').addEventListener('click', closeAuth);
    if($('btn-logout')) $('btn-logout').addEventListener('click', () => {
      clearCurrentUser();
      renderAuthState();
      showToast('Sesión cerrada');
    });

    // tabs for login/register panels (existing in index)
    qsa('.tab').forEach(t => t.addEventListener('click', e => {
      qsa('.tab').forEach(x => x.classList.remove('active'));
      e.currentTarget.classList.add('active');
      qsa('.tab-panel').forEach(p => p.classList.add('hidden'));
      const target = $('tab-' + e.currentTarget.dataset.tab);
      if(target) target.classList.remove('hidden');
      feedback('');
    }));

    // register flow
    if($('form-register')) $('form-register').addEventListener('submit', e => {
      e.preventDefault();
      const name = $('reg-name').value.trim();
      const email = $('reg-email').value.trim().toLowerCase();
      const pw = $('reg-password').value;
      if(!name || !email || !pw){ feedback('Completa todos los campos'); return; }
      const users = loadUsers();
      if(users[email]){ feedback('Ese correo ya está registrado'); return; }
      users[email] = { name, passwordHash: hash(pw) };
      saveUsers(users);
      setCurrentUser(email);
      closeAuth();
      renderAuthState();
      showToast('Cuenta creada y sesión iniciada');
    });

    // login flow
    if($('form-login')) $('form-login').addEventListener('submit', e => {
      e.preventDefault();
      const email = $('login-email').value.trim().toLowerCase();
      const pw = $('login-password').value;
      const users = loadUsers();
      if(!users[email] || users[email].passwordHash !== hash(pw)){ feedback('Credenciales incorrectas'); return; }
      setCurrentUser(email);
      closeAuth();
      renderAuthState();
      showToast('Sesión iniciada');
    });

    // bets tabs
    document.addEventListener('click', e => {
      const tab = e.target.closest('[data-bets-tab]');
      if(tab){
        document.querySelectorAll('[data-bets-tab]').forEach(b=>b.classList.remove('active'));
        tab.classList.add('active');
        const open = tab.dataset.betsTab === 'open';
        $('bets-open').classList.toggle('hidden', !open);
        $('bets-closed').classList.toggle('hidden', open);
      }
    });

    // accessibility: close modal with Escape
    document.addEventListener('keydown', e => {
      if(e.key === 'Escape') closeAuth();
    });
  });

  // initial helpers executed early
  function loadCoupon(){ try { coupon = JSON.parse(localStorage.getItem(couponKey) || '[]') } catch(e){ coupon = [] } }
  // expose minimal API (for debugging in console)
  window.betPro = {
    loadCoupon, saveCoupon, loadBets, saveBets, resolveBet
  };
})();
