(function(){
'use strict';
const C = window.Core;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ico = (id, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const pick = a => a[Math.floor(Math.random() * a.length)];
const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const PRAISE = ['Bravo !', 'Super !', 'Génial !', 'Bien joué !', 'Excellent !', 'Trop fort !'];
const sayLettre = () => { const p = prof(); return !!p && p.set.say === 'lettre'; };
const PROMPT = k => k === 'letter' ? (sayLettre() ? 'Appuie, puis dis : « la lettre… » et son nom' : 'Appuie, puis dis le nom de la lettre')
  : k === 'syl' ? 'Appuie, puis lis la syllabe deux fois' : k === 'num' ? 'Appuie, puis lis le nombre' : k === 'op' ? 'Appuie, puis dis le résultat' : 'Appuie, puis lis la phrase à voix haute';
const HINT = {letter:'Redis la lettre bien fort. Tu peux aussi dire « la lettre… » puis son nom.', syl:'Lis la syllabe deux fois, bien fort.', sent:'Lis la phrase un peu plus fort.', num:'Essaie en disant : « le nombre… » puis le nombre.', op:'Dis seulement le résultat, bien fort.'};
const ADULT = {letter:'Dis le nom de la lettre', syl:'Lis la syllabe', sent:'Lis la phrase à voix haute', num:'Lis le nombre', op:'Dis le résultat'};
const KINDN = {letter:['lettre','lettres'], syl:['syllabe','syllabes'], sent:['phrase','phrases'], num:['nombre','nombres'], op:['opération','opérations']};

/* ---------- Mémoire locale ---------- */
const Store = {
  k: 'jelis.v1', d: {profiles: [], cur: null},
  load(){
    try {
      const s = localStorage.getItem(this.k); if (!s) return;
      const d = JSON.parse(s);
      if (!d || !Array.isArray(d.profiles)) return;
      const profiles = d.profiles.map(sanitizeProfile).filter(Boolean).slice(0, 20);
      this.d = {profiles, cur: profiles.some(p => p.id === d.cur) ? d.cur : null};
    } catch (e) {}
  },
  save(){ try { localStorage.setItem(this.k, JSON.stringify(this.d)); } catch (e) {} }
};
/* Données relues : on ne fait confiance à rien (autre onglet, autre page du même site, ancienne version) */
const int = (v, max) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= 0 ? Math.min(n, max || 1e7) : 0; };
const STAGE_IDS = C.STAGES.map(s => s.id), STICKER_E = C.STICKERS.map(s => s[0]);
function sanitizeProfile(p){
  if (!p || typeof p !== 'object' || typeof p.id !== 'string' || !/^[a-z0-9]{1,24}$/.test(p.id)) return null;
  const name = String(p.name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 20); if (!name) return null;
  const items = {};
  if (p.items && typeof p.items === 'object') Object.keys(p.items).slice(0, 2000).forEach(k => {
    const r = p.items[k]; if (typeof k === 'string' && k.length < 160 && r && typeof r === 'object') items[k] = {ok: int(r.ok, 1e5), ko: int(r.ko, 1e5), last: r.last === 1 ? 1 : 0}; if (typeof r.h === 'string' && r.h) items[k].h = r.h.replace(/[\u0000-\u001f]/g, '').slice(0, 50);
  });
  const done = {}; STAGE_IDS.forEach(id => { if (p.done && p.done[id] === true) done[id] = true; });
  const set = p.set && typeof p.set === 'object' ? p.set : {};
  const rate = Number(set.rate);
  return {
    id: p.id, name, av: C.AVATARS.includes(p.av) ? p.av : C.AVATARS[0], items,
    points: int(p.points), since: int(p.since, 1000), rewards: int(p.rewards), gold: int(p.gold),
    stickers: Array.isArray(p.stickers) ? STICKER_E.filter(e => p.stickers.includes(e)) : [],
    done, unlockAll: p.unlockAll === true, cur: STAGE_IDS.includes(p.cur) ? p.cur : STAGE_IDS[0],
    set: {mode: set.mode === 'parent' ? 'parent' : 'auto', forms: set.forms === 'one' ? 'one' : 'all', rate: rate >= 0.6 && rate <= 1.1 ? rate : 0.85, say: set.sayManual === true && set.say === 'lettre' ? 'lettre' : 'seul', sayManual: set.sayManual === true, layout: set.layout === 'azerty' ? 'azerty' : 'abc'}, tab: ['lire', 'num', 'calc'].includes(p.tab) ? p.tab : 'lire'
  };
}
const prof = () => Store.d.profiles.find(p => p.id === Store.d.cur);
const newProfile = (name, av) => ({id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, av, items: {}, points: 0, since: 0, rewards: 0, stickers: [], gold: 0, done: {}, unlockAll: false, cur: C.STAGES[0].id, set: {mode: 'auto', forms: 'all', rate: 0.85, say: 'seul', layout: 'abc'}});

/* ---------- Voix ---------- */
const Voice = {
  v: null, ctts: null, tok: 0,
  choose(){
    try {
      const vs = speechSynthesis.getVoices() || [], fr = vs.filter(v => /^fr/i.test(v.lang || '')), isFR = v => /fr[-_]fr/i.test(v.lang);
      this.v = fr.find(v => isFR(v) && /google|amélie|amelie|audrey|thomas|marie|denise|hortense|julie|aurélie/i.test(v.name)) || fr.find(isFR) || fr[0] || null;
    } catch (e) {}
  },
  init(){
    if (!('speechSynthesis' in window)) return;
    this.choose();
    try { speechSynthesis.addEventListener('voiceschanged', () => this.choose()); } catch (e) { speechSynthesis.onvoiceschanged = () => this.choose(); }
  },
  native(){ return 'speechSynthesis' in window && (this.v || !this.ctts); },
  rate(){ return (prof() && prof().set.rate) || 0.85; },
  cancel(){ this.tok++; try { speechSynthesis.cancel(); } catch (e) {} try { this.ctts && this.ctts.stop(); } catch (e) {} },
  speak(text){
    this.cancel();
    const tok = this.tok;
    if ('speechSynthesis' in window && !this.v) this.choose();
    if (this.native()) return new Promise(res => {
      let done = false; const fin = () => { if (!done) { done = true; res(); } };
      try {
        const u = new SpeechSynthesisUtterance(text);
        if (this.v) u.voice = this.v; u.lang = this.v ? this.v.lang : 'fr-FR'; u.rate = this.rate(); u.pitch = 1.05;
        u.onend = fin; u.onerror = fin;
        setTimeout(() => { if (tok !== this.tok) return fin(); try { speechSynthesis.speak(u); } catch (e) { fin(); } }, 40);
      } catch (e) { fin(); }
      setTimeout(fin, 1800 + text.length * 140);
    });
    if (this.ctts) return Promise.resolve(this.ctts.speak(text, {language: 'fr', rate: Math.max(0.7, this.rate())})).catch(() => {});
    return Promise.resolve();
  }
};

/* ---------- Petits sons ---------- */
const Sfx = {
  ctx: null,
  ensure(){ try { if (!this.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) this.ctx = new AC(); } if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); } catch (e) {} },
  tone(f, at, dur, type, vol){
    const c = this.ctx; if (!c) return;
    try {
      const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
      o.type = type || 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.05);
    } catch (e) {}
  },
  ok(){ [[523, 0], [659, .09], [784, .18]].forEach(([f, a]) => this.tone(f, a, .32, 'triangle', .2)); },
  miss(){ this.tone(330, 0, .22, 'sine', .14); this.tone(262, .16, .3, 'sine', .14); },
  pop(){ this.tone(900 + Math.random() * 500, 0, .07, 'square', .07); this.tone(200, 0, .12, 'triangle', .14); },
  fanfare(){ [[523, 0], [659, .12], [784, .24], [1047, .38]].forEach(([f, a]) => this.tone(f, a, .42, 'triangle', .18)); }
};

/* ---------- Écoute : micro du navigateur, dictée Claude, ou adulte ---------- */
const Listen = {
  engine: 'none', claude: null, ses: null,
  SR: window.SpeechRecognition || window.webkitSpeechRecognition || null,
  inFrame: (() => { try { return window.self !== window.top; } catch (e) { return true; } })(),
  ok(){ return this.engine !== 'none'; },
  attachClaude(d){
    this.claude = d;
    d.onPartial(e => { const s = this.ses; if (s && s.kind === 'claude') s.partial((e && e.text) || ''); });
    d.onFinal(e => { const s = this.ses; if (s && s.kind === 'claude') s.final((e && e.text) || ''); });
    d.onState(e => {
      const s = this.ses; if (!s || s.kind !== 'claude' || !e) return;
      if (e.state === 'listening') s.live = true;
      else if (e.state === 'idle' && s.live) s.finish(null);   /* un « idle » d'une écoute précédente est ignoré */
    });
  },
  start(o){
    if (this.ses) this.ses.abort();          /* jamais deux écoutes en même temps */
    const self = this, kind = this.engine;
    let finals = [], partial = '', alts = [], over = false, stopping = false, timer = null, maxT = null, rec = null, voice = false;
    const text = () => finals.concat(partial).join(' ').replace(/\s+/g, ' ').trim();
    const finish = (err, silent) => {
      if (over) return; over = true; clearTimeout(timer); clearTimeout(maxT); if (self.ses === ses) self.ses = null;
      if (silent) return;
      const cands = alts.slice(); if (partial) cands.push(partial); if (finals.length > 1) cands.push(finals.join(' '));
      o.onDone({text: text(), cands, err, voice});
    };
    const stop = () => {
      if (stopping || over) return; stopping = true; clearTimeout(timer);
      if (rec) { try { rec.stop(); } catch (e) { finish(null); } }
      else if (kind === 'claude') { Promise.resolve().then(() => self.claude.stop()).catch(() => {}).then(() => setTimeout(() => finish(null), 1200)); }
      setTimeout(() => finish(null), 2600);
    };
    const stopNow = () => {   /* réponse courte : on juge tout de suite avec ce qui a été entendu */
      if (over) return; clearTimeout(timer);
      if (rec) { try { rec.abort(); } catch (e) {} }
      else if (kind === 'claude') { try { Promise.resolve(self.claude.stop()).catch(() => {}); } catch (e) {} }
      finish(null);
    };
    const abort = () => {
      if (over) return;
      if (rec) { try { rec.abort(); } catch (e) {} }
      else if (kind === 'claude') { try { Promise.resolve(self.claude.stop()).catch(() => {}); } catch (e) {} }
      finish('aborted', !!o.quietAbort);
    };
    const bump = () => { clearTimeout(timer); timer = setTimeout(() => { if (text()) stop(); }, o.long ? 2600 : (o.wait || 1100)); };
    const ses = {
      kind, live: false, stop, stopNow, abort, finish,
      partial(t){ if (over) return; if (t) voice = true; partial = t; o.onLive(text()); if (!over) bump(); },
      final(t){ if (over) return; if (t) { finals.push(t); alts.push(t); } partial = ''; o.onLive(text()); if (over) return; bump(); if (!o.long) stopNow(); }
    };
    this.ses = ses;
    maxT = setTimeout(stop, o.long ? 30000 : 7000);
    if (kind === 'claude') {
      let p; try { p = this.claude.start(); } catch (e) { p = Promise.reject(e); }
      Promise.resolve(p).then(() => { ses.live = true; }, e => {
        const code = (e && (e.code || e.message)) || 'error';
        if (code === 'not_granted') { self.engine = 'none'; finish('blocked'); } else finish(code === 'dismissed' ? 'dismissed' : 'error');
      });
    } else if (kind === 'native') {
      let err = null;
      try {
        rec = new this.SR(); rec.lang = 'fr-FR'; rec.interimResults = true; rec.maxAlternatives = 5; rec.continuous = !!o.long;
        rec.onresult = e => {
          if (over) return;
          let inter = '';
          for (let i = e.resultIndex; i < e.results.length; i++) {
            const r = e.results[i];
            if (r.isFinal) { finals.push(r[0].transcript); for (let k = 0; k < r.length; k++) alts.push(r[k].transcript); }
            else inter += r[0].transcript;
          }
          partial = inter; o.onLive(text()); if (over) return; bump();
          if (!o.long && finals.length) stopNow();
        };
        rec.onspeechstart = rec.onsoundstart = () => { voice = true; };
        rec.onerror = e => {
          err = e.error;
          if (['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported'].includes(err)) { self.engine = self.claude ? 'claude' : 'none'; err = 'blocked'; }
        };
        rec.onend = () => finish(err === 'no-speech' || err === 'aborted' ? null : err);
        rec.start();
      } catch (e) { finish('error'); }
    } else finish('none');
  },
  stop(){ if (this.ses) this.ses.stop(); },
  stopNow(){ if (this.ses) this.ses.stopNow(); },
  abort(){ if (this.ses) this.ses.abort(); }
};
const micMode = () => { const p = prof(); return !!p && p.set.mode !== 'parent' && Listen.ok(); };
function initEngines(){
  if (Listen.SR && !Listen.inFrame) Listen.engine = 'native';
  let tried = false;
  const tryClaude = () => {
    if (tried || !window.claude || typeof window.claude.use !== 'function') return;
    tried = true;
    window.claude.use('dictation').then(d => { if (d) { Listen.attachClaude(d); if (Listen.engine === 'none') Listen.engine = 'claude'; if (P.stage && P.phase === 'ask') renderCtrl(); } }).catch(() => {});
    window.claude.use('tts').then(t => { if (t) Voice.ctts = t; }).catch(() => {});
  };
  tryClaude(); setTimeout(tryClaude, 800); setTimeout(tryClaude, 2500);
}

/* ---------- Calques, confettis, toast ---------- */
const Overlay = {
  el: null,
  open(html, cls){ this.close(); const el = document.createElement('div'); el.className = 'overlay ' + (cls || ''); el.innerHTML = html; document.body.appendChild(el); this.el = el; return el; },
  close(){ if (this.el) { this.el.remove(); this.el = null; } }
};
function confetti(n){
  if (reduced()) return;
  const cols = ['#ffcd3c', '#ff7a33', '#16a35e', '#55c3ff', '#c8326f', '#ffffff'];
  for (let i = 0; i < (n || 60); i++) {
    const s = document.createElement('span'); s.className = 'conf';
    s.style.left = Math.random() * 100 + 'vw'; s.style.background = pick(cols);
    s.style.setProperty('--t', (1.6 + Math.random() * 1.6) + 's'); s.style.setProperty('--x', (Math.random() * 160 - 80) + 'px');
    s.style.animationDelay = Math.random() * .5 + 's';
    document.body.appendChild(s); setTimeout(() => s.remove(), 4000);
  }
}
let toastT = null;
function toast(msg){ const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200); }

/* ---------- Navigation ---------- */
function show(name){
  $$('.screen').forEach(s => s.classList.toggle('on', s.id === 's-' + name));
  window.scrollTo(0, 0);
  if (name !== 'play') { Listen.abort(); Voice.cancel(); P.stage = null; }
  if (name === 'home') renderHome();
  if (name === 'map') renderMap();
  if (name === 'album') renderAlbum();
}

/* ---------- Modèle : chaque élément se travaille dans deux sens ---------- */
const LEVELS = {1: ['Niveau 1', 'Lettres et syllabes'], 2: ['Niveau 2', 'Petites phrases'], 3: ['Niveau 3', 'Les nombres'],
                4: ['Calcul', 'Additions'], 5: ['Calcul', 'Soustractions'], 6: ['Calcul', 'Multiplications'], 7: ['Calcul', 'Divisions']};
const DOMAIN = lvl => lvl <= 2 ? 'lire' : lvl === 3 ? 'num' : 'calc';
const TRACK_END = {lire: 'Tu as réussi toutes les étapes. Tu sais lire !', num: 'Tu connais les nombres jusqu’à 9 999 !', add: 'Tu es un champion des additions !',
                   sub: 'Tu es un champion des soustractions !', mul: 'Tu connais tes tables de multiplication !', div: 'Tu es un champion des divisions !'};
const AZERTY = ['azertyuiop', 'qsdfghjklm', 'wxcvbn'];
const INFO = new Map(); C.STAGES.forEach((st, i) => st.items.forEach(it => INFO.set(it.id, {it, st, i})));
const SYLSAY = {}; INFO.forEach(({it, st}) => { if (st.kind === 'syl') SYLSAY[it.t] = it.say; });
const kindOf = it => INFO.get(it.id).st.kind;
const K = () => P.cur ? kindOf(P.cur) : P.stage.kind;
const keyOf = (it, mode) => (mode === 'find' ? 'T:' : '') + it.id;
function fromKey(k){ const f = k.slice(0, 2) === 'T:', inf = INFO.get(f ? k.slice(2) : k); return inf ? {it: inf.it, mode: f ? 'find' : 'read'} : null; }
const canFind = st => st.kind !== 'sent';
const stNum = st => C.STAGES.filter(s => s.track === st.track).indexOf(st) + 1;
const stLabel = st => ({num: 'Nombres, étape ', add: 'Additions, étape ', sub: 'Soustractions, étape ', mul: 'Multiplications, étape ', div: 'Divisions, étape '}[st.track] || 'Étape ') + stNum(st);
function mastered(it, mode){ const r = prof().items[keyOf(it, mode || 'read')]; return !!r && r.ok >= INFO.get(it.id).st.need && r.last === 1; }
/* à retravailler : au moins une erreur, et pas encore plus de réussites que d'erreurs (ou raté la dernière fois) */
function weakKey(k, p){ const r = (p || prof()).items[k]; return !!r && r.ko > 0 && (r.last === 0 || r.ko >= r.ok); }
function toRevise(p){
  p = p || prof();
  const sc = k => { const r = p.items[k]; return (r.ko - r.ok) * 10 + r.ko; };
  return Object.keys(p.items).filter(k => fromKey(k) && weakKey(k, p)).sort((a, b) => sc(b) - sc(a));
}
const REVIEW = {id: 'rev', review: true, kind: 'mix', track: 'rev', title: 'Révision des erreurs', need: 1, items: []};
function stageComplete(st){ return st.items.every(it => mastered(it, 'read')) || (canFind(st) && st.items.every(it => mastered(it, 'find'))); }
function unlocked(i){
  const p = prof(), st = C.STAGES[i];
  if (p.unlockAll || p.cur === st.id) return true;
  for (let j = i - 1; j >= 0; j--) if (C.STAGES[j].track === st.track) return !!p.done[C.STAGES[j].id];
  return true;   /* première étape de sa piste */
}

/* ---------- Accueil ---------- */
let addOpen = false, chosenAv = C.AVATARS[0];
function stageLabel(p){ const st = C.STAGES.find(s => s.id === p.cur) || C.STAGES[0]; return `${stLabel(st)} · ${st.title}`; }
function renderHome(){
  const ps = Store.d.profiles, empty = !ps.length;
  $('#profiles').innerHTML = ps.map(p => `<button class="prof" data-p="${esc(p.id)}"><span class="av">${esc(p.av)}</span><span class="pn">${esc(p.name)}</span><span class="ps">${esc(stageLabel(p))}</span></button>`).join('');
  $('#h-who').textContent = empty ? 'Qui va apprendre à lire ?' : 'Qui joue ?';
  $('#addform').hidden = !(empty || addOpen);
  $('#b-add').hidden = empty || addOpen;
  $('#f-cancel').hidden = empty;
  $('#f-avs').innerHTML = C.AVATARS.map(a => `<button type="button" data-av="${a}" aria-pressed="${a === chosenAv}" aria-label="Animal ${a}">${a}</button>`).join('');
}

/* ---------- Carte des étapes ---------- */
function renderMap(){
  const p = prof(); if (!p) return show('home');
  $('#m-who').innerHTML = `<span class="av">${esc(p.av)}</span><span>${esc(p.name)}</span>`;
  $('#m-pts').textContent = p.points; $('#m-albn').textContent = p.stickers.length;
  let h = '', lvl = 0;
  const nRev = toRevise(p).length, tab = p.tab || 'lire';
  $$('#m-tabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === tab)));
  if (nRev) h += `<button class="node rev cur" data-st="rev"><span class="disc" style="background:var(--try)">${nRev}</span>
      <span><span class="nk">Pour progresser</span><span class="nn">Révision des erreurs</span><span class="nc">${nRev} ${nRev > 1 ? 'éléments' : 'élément'} à retravailler</span></span></button>`;
  C.STAGES.forEach((st, i) => {
    if (DOMAIN(st.lvl) !== tab) return;
    if (st.lvl !== lvl) { lvl = st.lvl; h += `<h2 class="lvl"><span>${LEVELS[lvl][0]}</span>${LEVELS[lvl][1]}</h2>`; }
    const open = unlocked(i), tot = st.items.length, done = !!p.done[st.id];
    const meter = (lab, m) => `<span>${lab}</span><span class="meter"><i style="width:${Math.round(m / tot * 100)}%"></i></span><span>${m}/${tot}</span>`;
    const mR = st.items.filter(it => mastered(it, 'read')).length, mF = canFind(st) ? st.items.filter(it => mastered(it, 'find')).length : 0;
    h += `<button class="node ${i % 2 ? 'r' : 'l'} ${open ? '' : 'locked'} ${done ? 'done' : ''} ${p.cur === st.id && open && !nRev ? 'cur' : ''}" data-st="${st.id}">
      <span class="disc">${open ? esc(st.badge) : ico('lock')}</span>
      <span><span class="nk">Étape ${stNum(st)}${done ? ' · réussie' : ''}</span><span class="nn">${esc(st.title)}</span>
      <span class="meters">${st.kind === 'op' ? meter('Calculer', mF) + meter('Dire', mR) : meter('Lire', mR) + (canFind(st) ? meter('Trouver', mF) : '')}</span></span></button>`;
  });
  $('#path').innerHTML = h;
}
function chooseMode(st){
  if (!canFind(st)) { openStage(st.id, 'read'); return; }
  const num = st.kind === 'num', op = st.kind === 'op';
  const read = `<button data-m="read">${ico('mic')}<b>${op ? 'Je dis le résultat' : 'Je lis'}</b><span>${op ? 'Je réponds à voix haute' : num ? 'Je dis le nombre à voix haute' : 'Je lis à voix haute'}</span></button>`;
  const find = `<button data-m="find">${ico(op ? 'pad' : 'spk')}<b>${op ? 'Je calcule' : 'J’écoute et je trouve'}</b><span>${op ? 'Je tape le résultat' : num ? 'J’écris le nombre que j’entends' : 'Je touche ce que j’entends'}</span></button>`;
  const ov = Overlay.open(`<div class="ov-box"><p class="ov-k">${esc(stLabel(st))}</p><p class="ov-t">${esc(st.title)}</p>
    <div class="choose">${op ? find + read : read + find}</div><button class="link" data-m="" style="color:#4a5275">Annuler</button></div>`);
  ov.addEventListener('click', e => {
    const b = e.target.closest('[data-m]'); if (!b && e.target !== ov) return;
    Overlay.close(); if (b && b.dataset.m) openStage(st.id, b.dataset.m);
  });
}

/* ---------- Album ---------- */
function renderAlbum(){
  const p = prof(); if (!p) return show('home');
  $('#a-sub').textContent = `${p.stickers.length} autocollant${p.stickers.length > 1 ? 's' : ''} sur ${C.STICKERS.length}${p.gold ? ` · ${p.gold} médaille${p.gold > 1 ? 's' : ''} d’or` : ''}. Un nouveau toutes les 10 bonnes réponses.`;
  $('#alb').innerHTML = C.STICKERS.map(([e, n]) => p.stickers.includes(e)
    ? `<div class="stk"><span class="e">${e}</span>${esc(n)}</div>` : `<div class="stk no"><span class="e">?</span>à gagner</div>`).join('');
}

/* ---------- Partie ---------- */
const P = {stage: null, mode: 'read', queue: [], key: null, cur: null, cm: 'read', lastKey: null, phase: 'ask', form: 'all', readOk: false, miss: null,
           opts: [], ans: null, busy: false, tries: 0, manual: false, heardText: '', typed: '', pickv: null, choices: null};
function openStage(id, mode){
  const p = prof();
  if (id === 'rev') { REVIEW.items = toRevise(p); if (!REVIEW.items.length) { toast('Aucune erreur à revoir pour l’instant.'); return; } }
  else { p.cur = id; p.tab = DOMAIN(C.STAGES.find(x => x.id === id).lvl); Store.save(); }
  P.stage = null; show('play');
  P.stage = id === 'rev' ? REVIEW : C.STAGES.find(s => s.id === id);
  P.mode = id === 'rev' ? 'mix' : (mode === 'find' && canFind(P.stage) ? 'find' : 'read');
  P.queue = []; P.lastKey = null; P.cur = null;
  nextItem();
}
function buildQueue(){
  const st = P.stage, p = prof();
  if (st.review) { P.queue = P.queue.concat(C.shuffle(toRevise(p).filter(k => !P.queue.includes(k) && k !== P.lastKey)).slice(0, 8)); return; }
  const m = P.mode, keys = st.items.map(it => keyOf(it, m)), size = st.kind === 'sent' ? 4 : 6;
  const notM = st.items.filter(it => !mastered(it, m)).map(it => keyOf(it, m)).filter(k => !P.queue.includes(k));
  let pool;
  if (notM.length) {
    const seen = C.shuffle(notM.filter(k => p.items[k])), fresh = notM.filter(k => !p.items[k]);
    pool = seen.concat(fresh).slice(0, size);
    if (pool.length < 4) pool = pool.concat(C.shuffle(keys.filter(k => !pool.includes(k) && !P.queue.includes(k))).slice(0, 4 - pool.length));
  } else pool = C.shuffle(keys.filter(k => !P.queue.includes(k))).slice(0, 8);
  P.queue = P.queue.concat(C.shuffle(pool));
}
function requeue(k){ const i = P.queue.indexOf(k); if (i >= 0) P.queue.splice(i, 1); P.queue.splice(Math.min(2, P.queue.length), 0, k); }
function record(k, good, note){
  const p = prof(), r = p.items[k] || (p.items[k] = {ok: 0, ko: 0, last: 0});
  if (good) { r.ok++; r.last = 1; } else { r.ko++; r.last = 0; if (note) r.h = String(note).slice(0, 50); else delete r.h; }
}
async function nextItem(){
  if (P.busy || !P.stage) return; P.busy = true;
  const p = prof(), st = P.stage;
  if (p.since >= 10) await runReward();
  if (P.stage && !st.review && !p.done[st.id] && stageComplete(st)) {
    p.done[st.id] = true; Store.save();
    const go = await stageDone(st);
    if (go) { P.busy = false; openStage(go, P.mode); return; }
  }
  if (!P.stage) { P.busy = false; return; }
  if (P.queue.length < 2) buildQueue();
  if (st.review && !P.queue.length) { P.busy = false; await reviewDone(); return; }
  let k = P.queue.shift();
  if (k === P.lastKey && P.queue.length) { P.queue.splice(1, 0, k); k = P.queue.shift(); }
  const f = fromKey(k);
  if (!f) { P.busy = false; return nextItem(); }
  P.key = k; P.cur = f.it; P.cm = f.mode; P.lastKey = k;
  P.phase = 'ask'; P.readOk = false; P.miss = null; P.ans = null; P.tries = 0; P.manual = false;
  P.heardText = ''; P.typed = ''; P.pickv = null; P.choices = null;
  P.form = p.set.forms === 'one' ? pick(['up', 'low', 'cur']) : 'all';
  P.busy = false;
  renderPlay();
  if (P.cm === 'find') setTimeout(() => { if (P.key === k && P.phase === 'ask') sayFind(); }, 350);
}
function markHTML(m){ return esc(m).replace(/\[([^\]]+)\]/g, '<b class="gr">$1</b>'); }
function cardHTML(it){
  const k = kindOf(it);
  if (k === 'letter') {
    const parts = [['up', it.t.toUpperCase(), 'print'], ['low', it.t, 'print'], ['cur', it.t, 'script']].filter(x => P.form === 'all' || x[0] === P.form);
    return `<div class="glyphs ${P.form === 'all' ? '' : 'solo'}" aria-label="Lettre ${esc(it.t)}">${parts.map(x => `<span class="${x[2]}">${esc(x[1])}</span>`).join('')}</div>`;
  }
  if (k === 'syl') return `<div class="syl"><span class="print">${markHTML(it.m)}</span><span class="script">${esc(it.t)}</span></div>`;
  if (k === 'num') return `<div class="num print ${it.n >= 1000 ? 'long4' : ''}">${esc(it.t)}</div>`;
  if (k === 'op') return `<div class="opx print ${it.t.length > 9 ? 'long' : ''}">${esc(it.t)} = <span class="res-n">${P.cm === 'read' && P.phase === 'ask' || P.phase === 'listen' ? '?' : esc(groupDigits(String(it.n)))}</span></div>`;
  return `<p class="sent">${it.words.map((w, i) => `<span class="w" data-i="${i}">${esc(w)}</span>`).join(' ')}</p>`;
}
const groupDigits = s => s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
function findCardHTML(){
  const it = P.cur;
  if (kindOf(it) === 'op') return `<div class="opx print ${it.t.length > 9 ? 'long' : ''}">${esc(it.t)} = <span class="typed-op" id="typed">${P.typed ? esc(groupDigits(P.typed)) : '?'}</span></div>
    <button class="icon-btn spk-op" id="b-say" aria-label="Écouter l’opération">${ico('spk')}</button>`;
  const num = kindOf(it) === 'num';
  return `<div class="find-q"><button class="big-spk" id="b-say" aria-label="Réécouter">${ico('spk')}</button>
    <div class="typed print" id="typed">${num && P.typed ? esc(groupDigits(P.typed)) : '?'}</div></div>`;
}
function renderStars(){
  const s = Math.min(10, prof().since);
  $('#stars').innerHTML = Array.from({length: 10}, (_, i) => ico('star', 'fill' + (i < s ? ' on' : ''))).join('');
  $('#stars').setAttribute('aria-label', `${s} sur 10 avant la prochaine surprise`);
}
function renderPlay(){
  const st = P.stage, it = P.cur, inf = INFO.get(it.id);
  $('#p-sub').textContent = st.review ? 'Pour progresser' : `${st.lvl <= 3 ? LEVELS[st.lvl][0] : LEVELS[st.lvl][1]} · Étape ${stNum(st)}`;
  $('#p-title').textContent = st.title + (!st.review && P.cm === 'find' && st.kind !== 'op' ? ' · j’écoute' : '');
  renderStars();
  const card = $('#card');
  card.className = 'card page ' + K() + (inf.st.long ? ' long' : '') + (P.cm === 'find' ? ' findm' : '');
  card.innerHTML = (P.cm === 'find' ? findCardHTML() : cardHTML(it)) + `<span class="res">${ico('check')}</span>`;
  setHeard('');
  renderCtrl();
}
function setHeard(t){ $('#heard').textContent = t; }
function paintHits(hits){ $$('#card .w').forEach((el, i) => el.classList.toggle('hit', !!hits[i])); }

/* ----- Je lis : l'enfant lit, le micro (ou l'adulte) vérifie ----- */
function renderCtrl(){
  if (!P.stage) return;
  if (P.cm === 'find') return renderFindCtrl();
  const box = $('#ctrl'), ph = P.phase, mic = micMode() && !P.manual, kd = K(), what = KINDN[kd][0];
  let h = '';
  if (ph === 'ask' || ph === 'listen') {
    if (mic) {
      const lab = ph === 'listen' ? (kd === 'sent' ? 'Je t’écoute… touche le bouton quand tu as fini' : 'Je t’écoute…') : PROMPT(kd);
      h = `<button class="mic ${ph === 'listen' ? 'listen' : ''}" id="b-mic" aria-label="${ph === 'listen' ? 'J’ai fini' : 'Lire à voix haute'}">${ico('mic')}</button><p class="lab">${lab}</p>${ph === 'ask' && P.tries > 0 ? '<button class="link" id="b-manual">Adulte : valider à la main</button>' : ''}`;
    } else {
      h = `<p class="lab">${ADULT[kd]}. Un adulte écoute et valide.</p>
        <div class="row"><button class="btn ok" id="b-yes">${ico('check')} Bien lu</button><button class="btn try" id="b-no">${ico('again')} Pas encore</button></div>
        <button class="link" id="b-hear">${ico('spk')} Écouter la bonne lecture</button>`;
    }
  } else if (ph === 'ok') {
    h = `<p class="lab big">${pick(PRAISE)}</p>`;
  } else if (ph === 'ko') {
    h = `<p class="lab">Presque ! Écoute bien, ${kd === 'num' ? 'ce' : 'cette'} ${what} reviendra bientôt.</p>
      <div class="row"><button class="btn" id="b-hear">${ico('spk')} Réécouter</button><button class="btn sun" id="b-next">${kd === 'sent' ? 'La question' : 'Suivant'} ${ico('next')}</button></div>
      ${mic ? '<button class="link" id="b-fix">Adulte : c’était bien lu</button>' : ''}`;
  } else if (ph === 'question' || ph === 'answered') {
    const it = P.cur;
    h = `<p class="q">${esc(it.q)} <button class="icon-btn" id="b-q" aria-label="Réécouter la question">${ico('spk')}</button></p>
      <div class="opts">${P.opts.map((o, i) => `<button class="opt ${P.ans != null ? (o.ok ? 'right' : (i === P.ans ? 'wrong' : 'dim')) : ''}" data-i="${i}" ${P.ans != null ? 'disabled' : ''}><span class="em">${o.e}</span><span>${esc(o.t)}</span></button>`).join('')}</div>
      ${ph === 'answered' ? `<button class="btn sun" id="b-next">Suivant ${ico('next')}</button>` : ''}`;
  }
  box.innerHTML = h;
}
const matches = (it, cands) => { const k = kindOf(it); return k === 'num' ? C.matchNumber(it, cands) : k === 'op' ? C.matchOp(it, cands) : C.matchItem(it, cands); };
function onMic(){
  if (P.phase === 'listen') { Listen.stop(); return; }
  if (P.phase !== 'ask' || P.busy || P.cm !== 'read') return;
  Voice.cancel();
  const it = P.cur, long = K() === 'sent';
  P.phase = 'listen'; renderCtrl(); setHeard(''); if (long) paintHits([]);
  Listen.start({
    long, wait: (K() === 'letter' && sayLettre()) || K() === 'num' || K() === 'op' ? 1500 : 1100,
    onLive: txt => {
      if (P.cur !== it || P.phase !== 'listen') return;
      setHeard(txt ? `« ${txt} »` : '');
      if (long) { const hits = C.matchSentence(it, txt); paintHits(hits); if (hits.every(Boolean)) Listen.stop(); }
      else if (txt && matches(it, [txt])) Listen.stopNow();
    },
    onDone: res => { if (P.cur === it) handleHeard(res); }
  });
}
function handleHeard(res){
  if (P.phase !== 'listen' || !P.stage) return;
  const it = P.cur;
  if (res.err === 'aborted') { P.phase = 'ask'; renderCtrl(); setHeard(''); return; }
  if (res.err === 'blocked' || res.err === 'none') {
    P.phase = 'ask'; renderCtrl();
    toast('Le micro n’est pas disponible ici : un adulte peut valider la lecture.'); return;
  }
  if (!res.text && !res.cands.length) {
    P.tries++; P.phase = 'ask';
    renderCtrl();
    setHeard(res.err === 'network' ? 'Pas de connexion pour écouter. Réessaie dans un instant.'
      : res.err === 'dismissed' ? 'Il faut autoriser le micro pour que je t’écoute.'
      : res.voice || K() === 'letter' ? `Je n’ai pas bien compris. ${HINT[K()]}`
      : 'Je n’ai rien entendu… Appuie sur le micro et lis bien fort !'); return;
  }
  P.heardText = String(res.text || res.cands[0] || '').slice(0, 50);
  setHeard(`J’ai entendu : « ${P.heardText} »`);
  if (K() === 'sent') {
    const hits = C.matchSentence(it, res.text); paintHits(hits);
    hits.filter(Boolean).length >= C.needHits(hits.length) ? good() : bad();
  } else (matches(it, [res.text].concat(res.cands)) ? good() : bad());
}
function good(){
  const p = prof(), it = P.cur;
  p.points++; p.since++;
  if (K() === 'sent') P.readOk = true; else record(P.key, true);
  Store.save(); Sfx.ok(); renderStars();
  const card = $('#card'); card.classList.remove('ko'); card.classList.add('ok');
  P.phase = 'ok'; renderCtrl();
  if (K() === 'op') { const r = $('#card .res-n'); if (r) r.textContent = groupDigits(String(it.n)); }
  if (K() === 'sent') { paintHits(it.words.map(() => true)); setTimeout(() => { if (P.stage && P.cur === it && P.phase === 'ok') toQuestion(); }, 900); }
  else setTimeout(() => { if (P.stage && P.cur === it && P.phase === 'ok') nextItem(); }, 1100);
}
function bad(){
  const it = P.cur;
  if (K() === 'sent') P.readOk = false; else { record(P.key, false, P.heardText); requeue(P.key); }
  P.miss = P.key; Store.save(); Sfx.miss();
  $('#card').classList.add('ko'); $('#card .res').innerHTML = ico('again');
  P.phase = 'ko'; renderCtrl();
  if (K() === 'op') { const r = $('#card .res-n'); if (r) r.textContent = groupDigits(String(it.n)); }
  setTimeout(() => { if (P.stage && P.cur === it && P.phase === 'ko') sayCorrect(); }, 350);
}
function sayCorrect(){
  const it = P.cur; if (!it) return; const k = K();
  if (P.cm === 'find') return Voice.speak(targetPhrase());
  Voice.speak(k === 'sent' ? it.t : k === 'num' ? `${it.say}.` : k === 'op' ? `${it.say} égale ${C.numWords(it.n)}.` : k === 'letter' && sayLettre() ? `La lettre ${it.say}.` : `${it.say}… ${it.say}.`);
}
function fixMiss(){
  if (P.miss !== P.key) return;
  if (K() !== 'sent') { const r = prof().items[P.key]; if (r) r.ko = Math.max(0, r.ko - 1); const qi = P.queue.indexOf(P.key); if (qi >= 0) P.queue.splice(qi, 1); }
  P.miss = null; $('#card .res').innerHTML = ico('check'); Voice.cancel(); good();
}
function toQuestion(){
  const it = P.cur;
  P.opts = C.shuffle(it.a.map((a, i) => ({e: a[0], t: a[1], ok: i === 0}))); P.ans = null; P.phase = 'question';
  $('#card').classList.remove('ok', 'ko'); renderCtrl(); Voice.speak(it.q);
}
function answer(i){
  if (P.phase !== 'question') return;
  const p = prof(), it = P.cur, o = P.opts[i]; P.ans = i;
  if (o.ok) { p.points++; p.since++; Sfx.ok(); }
  else { Sfx.miss(); const r = P.opts.find(x => x.ok); setTimeout(() => { if (P.stage && P.cur === it) Voice.speak(`La bonne réponse : ${r.t}.`); }, 300); }
  const success = o.ok && P.readOk;
  record(P.key, success, o.ok ? '' : 'réponse « ' + o.t + ' »'); if (!success) requeue(P.key);
  Store.save(); renderStars(); P.phase = 'answered'; renderCtrl();
  if (o.ok) setTimeout(() => { if (P.stage && P.cur === it && P.phase === 'answered') nextItem(); }, 1700);
}

/* ----- J'écoute et je trouve : l'appli dit, l'enfant touche ou tape ----- */
function targetPhrase(){
  const it = P.cur, k = kindOf(it);
  return k === 'letter' ? `La lettre ${it.say}.` : k === 'op' ? `${it.say} égale ${C.numWords(it.n)}.` : `${it.say}.`;
}
function sayFind(){
  const it = P.cur; if (!it) return; const k = kindOf(it);
  Voice.speak(k === 'letter' ? `Trouve la lettre… ${it.say}.` : k === 'syl' ? `Trouve… ${it.say}.` : k === 'op' ? `Combien font ${it.say} ?` : `Écris ${it.n < 10 ? 'le chiffre' : 'le nombre'}… ${it.say}.`);
}
function nameOf(v){
  const k = K();
  if (k === 'letter') return 'la lettre ' + (C.LETTERS[v] || v);
  if (k === 'syl') return SYLSAY[v] || v;
  return /^\d+$/.test(v) ? C.numWords(+v) : v;   /* nombres et résultats */
}
function findChoices(){
  if (P.choices) return P.choices;
  const it = P.cur, k = kindOf(it), st = INFO.get(it.id).st;
  if (k === 'letter') P.choices = st.id === 'voy' ? {type: 'letters', list: 'aeiouy'.split('')} : {type: 'letters', list: prof().set.layout === 'azerty' ? null : 'abcdefghijklmnopqrstuvwxyz'.split('')};
  else if (k === 'syl') {
    const others = st.items.filter(x => x !== it);
    const near = C.shuffle(others.filter(x => x.t[0] === it.t[0] || x.t.slice(-1) === it.t.slice(-1)));
    const d = near.slice(0, 3);
    C.shuffle(others).forEach(x => { if (d.length < 3 && !d.includes(x)) d.push(x); });
    P.choices = {type: 'syl', list: C.shuffle([it].concat(d)).map(x => x.t)};
  } else P.choices = {type: 'pad'};
  return P.choices;
}
const isNumeric = it => ['num', 'op'].includes(kindOf(it));
const isRight = v => isNumeric(P.cur) ? String(v) === String(P.cur.n) : v === P.cur.t;
function tileState(v){ if (P.phase === 'ask') return ''; return isRight(v) ? 'right' : v === P.pickv ? 'wrong' : 'dim'; }
function tileLetter(l){
  const f = P.form, inner = f === 'up' ? esc(l.toUpperCase()) : (f === 'low' || f === 'cur') ? esc(l) : `${esc(l.toUpperCase())}<span class="tl">${esc(l)}</span>`;
  return `<button class="tile ${f === 'cur' ? 'script' : ''} ${tileState(l)}" data-v="${l}" aria-label="Lettre ${l}">${inner}</button>`;
}
function renderFindCtrl(){
  const box = $('#ctrl'), ch = findChoices(), k = K();
  let h = P.phase === 'ok' ? `<p class="lab big">${pick(PRAISE)}</p>` : P.phase === 'ko' ? ''
    : `<p class="lab">${k === 'op' ? 'Calcule, tape le résultat, puis appuie sur la coche' : k === 'num' ? 'Écris le nombre que tu entends' : k === 'syl' ? 'Touche la syllabe que tu entends' : 'Touche la lettre que tu entends'}</p>`;
  if (ch.type === 'letters') {
    h += ch.list ? `<div class="tiles ${ch.list.length <= 6 ? 'vow' : ''}">${ch.list.map(tileLetter).join('')}</div>`
      : `<div class="kb">${AZERTY.map(r => `<div class="r">${r.split('').map(tileLetter).join('')}</div>`).join('')}</div>`;
  } else if (ch.type === 'syl') {
    h += `<div class="tiles syl4">${ch.list.map(t => `<button class="tile ${tileState(t)}" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>`;
  } else {
    h += `<div class="pad">${['1','2','3','4','5','6','7','8','9','del','0','ok'].map(x => x === 'del' ? `<button class="tile" data-k="del" aria-label="Effacer">${ico('del')}</button>`
      : x === 'ok' ? `<button class="tile ok" data-k="ok" aria-label="Valider">${ico('check')}</button>` : `<button class="tile" data-k="${x}">${x}</button>`).join('')}</div>`;
  }
  if (P.phase === 'ko') h += `<p class="lab">${k === 'op' ? `Ce n’est pas ça : ${esc(P.cur.t)} = ${esc(groupDigits(String(P.cur.n)))}. Ça reviendra bientôt.` : 'Ce n’est pas ça. Écoute bien, ça reviendra bientôt.'}</p><div class="row"><button class="btn" id="b-hear">${ico('spk')} Réécouter</button><button class="btn sun" id="b-next">Suivant ${ico('next')}</button></div>`;
  box.innerHTML = h;
  if (P.phase !== 'ask') $$('#ctrl .tile').forEach(b => { b.disabled = true; });
}
function answerFind(v){
  if (P.phase !== 'ask' || P.cm !== 'find' || P.busy) return;
  const it = P.cur, ok = isRight(v), k = P.key, p = prof();
  P.pickv = v; Voice.cancel();
  record(k, ok, ok ? '' : (K() === 'letter' ? v.toUpperCase() + v : v));
  const card = $('#card');
  card.classList.remove('findm');
  card.innerHTML = cardHTML(it) + `<span class="res">${ico(ok ? 'check' : 'again')}</span>`;
  if (ok) {
    p.points++; p.since++; Store.save(); Sfx.ok(); renderStars();
    card.classList.add('ok'); P.phase = 'ok'; renderCtrl();
    setTimeout(() => { if (P.stage && P.key === k && P.phase === 'ok') nextItem(); }, 1300);
  } else {
    requeue(k); Store.save(); Sfx.miss();
    card.classList.add('ko'); P.phase = 'ko'; renderCtrl();
    setTimeout(() => { if (P.stage && P.key === k && P.phase === 'ko') Voice.speak(`Ça, c’est ${nameOf(v)}. Il fallait : ${targetPhrase()}`); }, 300);
  }
}
function padKey(x){
  if (P.phase !== 'ask' || P.cm !== 'find' || !isNumeric(P.cur)) return;
  const target = String(P.cur.n), op = K() === 'op';
  if (x === 'del') P.typed = P.typed.slice(0, -1);
  else if (x === 'ok') { if (P.typed) answerFind(P.typed.replace(/^0+(?=\d)/, '')); return; }
  else if (P.typed.length < (op ? 6 : target.length)) P.typed += x;
  const t = $('#typed'); if (t) t.textContent = P.typed ? groupDigits(P.typed) : '?';
  if (!op && P.typed.length >= target.length) setTimeout(() => answerFind(P.typed.replace(/^0+(?=\d)/, '')), 250);   /* calcul : l'enfant valide lui-même */
}

/* ---------- Récompenses ---------- */
async function runReward(){
  const p = prof(); p.since = Math.max(0, p.since - 10);
  const left = C.STICKERS.filter(s => !p.stickers.includes(s[0]));
  let st;
  if (left.length) { st = {e: left[0][0], n: left[0][1]}; p.stickers.push(st.e); } else { p.gold = (p.gold || 0) + 1; st = {e: '🏅', n: 'une médaille d’or'}; }
  const kind = ['fire', 'balloons', 'memory'][p.rewards % 3]; p.rewards++;
  Store.save(); Voice.cancel(); Listen.abort();
  if (kind === 'fire') await gameFire(); else if (kind === 'balloons') await gameBalloons(); else await gameMemory();
  await reveal(st);
  renderStars();
}
function gameFire(){
  return new Promise(res => {
    Voice.speak('Dix bonnes réponses ! Touche le ciel pour lancer des feux d’artifice !');
    const ov = Overlay.open(`<canvas class="fx"></canvas><div class="ov-head">Dix bonnes réponses !<small>Touche le ciel pour lancer des feux d’artifice</small></div><div class="ov-foot"><button class="btn sun" id="fx-go" hidden>Voir ma surprise ${ico('next')}</button></div>`, 'night');
    const cv = $('canvas', ov), ctx = cv.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1), parts = [];
    let run = true;
    const size = () => { cv.width = cv.clientWidth * dpr; cv.height = cv.clientHeight * dpr; };
    size(); const ro = new ResizeObserver(size); ro.observe(cv);
    const burst = (x, y) => {
      const hue = Math.random() * 360, n = reduced() ? 24 : 70;
      for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = (1.5 + Math.random() * 4) * dpr; parts.push({x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, c: `hsl(${hue + Math.random() * 50},95%,${60 + Math.random() * 15}%)`}); }
      Sfx.pop();
    };
    cv.addEventListener('pointerdown', e => { const r = cv.getBoundingClientRect(); burst((e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr); });
    let auto = 0;
    const iv = setInterval(() => { burst(cv.width * (.2 + Math.random() * .6), cv.height * (.18 + Math.random() * .35)); if (++auto > 6) clearInterval(iv); }, 450);
    const frame = () => {
      if (!run) return;
      ctx.fillStyle = 'rgba(10,18,54,.24)'; ctx.fillRect(0, 0, cv.width, cv.height);
      for (let i = parts.length - 1; i >= 0; i--) {
        const q = parts[i]; q.x += q.vx; q.y += q.vy; q.vy += 0.05 * dpr; q.vx *= .99; q.life -= .011;
        if (q.life <= 0) { parts.splice(i, 1); continue; }
        ctx.globalAlpha = Math.max(0, q.life); ctx.fillStyle = q.c; ctx.beginPath(); ctx.arc(q.x, q.y, 2.6 * dpr, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1; requestAnimationFrame(frame);
    };
    frame();
    setTimeout(() => { const b = $('#fx-go', ov); if (b) b.hidden = false; }, 3200);
    $('#fx-go', ov).addEventListener('click', () => { run = false; clearInterval(iv); ro.disconnect(); Overlay.close(); res(); });
  });
}
function balloonLabels(){
  const st = P.stage && !P.stage.review && !['sent', 'op'].includes(P.stage.kind) ? P.stage : C.STAGES.find(s => s.id === (P.stage && P.stage.kind === 'op' ? 'n2' : 'syl1'));
  return C.shuffle(st.items).slice(0, 8);
}
function gameBalloons(){
  return new Promise(res => {
    Voice.speak('Bravo ! Éclate tous les ballons !');
    const items = balloonLabels(), N = items.length;
    const ov = Overlay.open(`<div class="ov-head">Éclate les ballons !<small id="bl-n">0 sur ${N}</small></div><div class="bal-field" style="position:absolute;inset:0;overflow:hidden"></div>`, 'sky');
    const field = $('.bal-field', ov); let n = 0;
    items.forEach((it, i) => {
      const b = document.createElement('button'); b.className = 'bal';
      const d = 6 + Math.random() * 3;
      b.style.left = `calc(${(i / N) * 88 + 2}% )`;
      b.style.setProperty('--d', d + 's'); b.style.setProperty('--dl', (-Math.random() * d * .55) + 's');
      b.setAttribute('aria-label', 'Ballon ' + it.t);
      b.innerHTML = `<span class="bb" style="--h:${(i * 47 + 10) % 360}">${esc(it.t)}</span>`;
      b.addEventListener('click', () => {
        if (b.classList.contains('pop')) return;
        b.classList.add('pop'); Sfx.pop(); Voice.speak(it.say); n++; $('#bl-n', ov).textContent = `${n} sur ${N}`;
        if (n === N) setTimeout(() => { Overlay.close(); res(); }, 900);
      });
      field.appendChild(b);
    });
  });
}
function gameMemory(){
  return new Promise(res => {
    Voice.speak('Bravo ! Retrouve les paires !');
    const three = C.shuffle(C.STICKERS).slice(0, 3).map(s => s[0]), cards = C.shuffle(three.concat(three));
    const ov = Overlay.open(`<div class="ov-box" style="background:transparent;color:#fff"><p class="ov-t">Retrouve les paires !</p><div class="mem-grid">${cards.map((e, i) => `<button class="mem" data-i="${i}" aria-label="Carte ${i + 1}"><span class="f">${e}</span><span class="b">${ico('star', 'fill')}</span></button>`).join('')}</div></div>`);
    let open = [], found = 0, lock = false;
    ov.addEventListener('click', ev => {
      const b = ev.target.closest('.mem'); if (!b || lock || b.classList.contains('open')) return;
      b.classList.add('open'); open.push(b); Sfx.pop();
      if (open.length < 2) return;
      const [x, y] = open; open = [];
      if (cards[x.dataset.i] === cards[y.dataset.i]) {
        x.classList.add('done'); y.classList.add('done'); found++; Sfx.ok();
        if (found === 3) setTimeout(() => { Sfx.fanfare(); Overlay.close(); res(); }, 900);
      } else { lock = true; setTimeout(() => { x.classList.remove('open'); y.classList.remove('open'); lock = false; }, 850); }
    });
  });
}
function reveal(st){
  return new Promise(res => {
    Sfx.fanfare(); confetti(70);
    Voice.speak(`Bravo ${prof().name} ! Tu gagnes ${st.n} !`);
    const ov = Overlay.open(`<div class="ov-box"><p class="ov-k">Nouvel autocollant</p><div class="big-sticker">${st.e}</div><p class="ov-t">${esc(st.n)}</p><p>Il rejoint ton album.</p><button class="btn sun" id="rv-go">Continuer ${ico('next')}</button></div>`);
    $('#rv-go', ov).addEventListener('click', () => { Overlay.close(); res(); });
  });
}
function reviewDone(){
  return new Promise(res => {
    Sfx.fanfare(); confetti(80);
    Voice.speak(`Bravo ${prof().name} ! Tu as corrigé toutes tes erreurs.`);
    const ov = Overlay.open(`<div class="ov-box"><div class="medal">${ico('star', 'fill')}</div><p class="ov-k">Révision terminée</p><p class="ov-t">Plus d’erreurs à revoir !</p><button class="btn sun" id="rd-go">Retour aux étapes ${ico('next')}</button></div>`);
    $('#rd-go', ov).addEventListener('click', () => { Overlay.close(); show('map'); res(); });
  });
}
function stageDone(st){
  return new Promise(res => {
    const i = C.STAGES.indexOf(st), nxt = C.STAGES.slice(i + 1).find(s => s.track === st.track);
    Sfx.fanfare(); confetti(90);
    Voice.speak(`Bravo ${prof().name} ! Tu as réussi l’étape ${stNum(st)}.`);
    const ov = Overlay.open(`<div class="ov-box"><div class="medal">${ico('star', 'fill')}</div><p class="ov-k">${esc(stLabel(st))} réussie</p><p class="ov-t">${esc(st.title)}</p>
      <p>${nxt ? `L’étape suivante est ouverte : ${esc(nxt.title)}.` : TRACK_END[st.track] || 'Bravo !'}</p>
      <div class="row">${nxt ? `<button class="btn sun" data-go="${nxt.id}">Étape suivante ${ico('next')}</button>` : ''}<button class="btn ink" data-go="">Continuer ici</button></div></div>`);
    ov.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (!b) return; Overlay.close(); res(b.dataset.go || null); });
  });
}

/* ---------- Espace parents ---------- */
function holdGate(btn){
  let t = null;
  const cancel = () => { if (t) { clearTimeout(t); t = null; } btn.classList.remove('holding'); };
  btn.addEventListener('pointerdown', e => { e.preventDefault(); btn.classList.add('holding'); t = setTimeout(() => { t = null; btn.classList.remove('holding'); openParents(); }, 1200); });
  btn.addEventListener('pointerup', () => { if (t) { cancel(); toast('Espace parents : garde le doigt appuyé sur le bouton.'); } });
  btn.addEventListener('pointerleave', cancel); btn.addEventListener('pointercancel', cancel);
  btn.addEventListener('contextmenu', e => e.preventDefault());
  btn.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openParents(); } });
}
function itemLabel(it){ const k = kindOf(it); return k === 'letter' ? it.t.toUpperCase() + it.t : k === 'sent' ? it.words.slice(0, 3).join(' ') + '…' : it.t; }
function chip(it, m, p){
  const k = keyOf(it, m), r = p.items[k], bad = weakKey(k, p), cls = bad ? 'bad' : mastered(it, m) ? 'good' : '';
  const note = bad && r.h ? ` · ${m === 'find' ? (kindOf(it) === 'op' ? 'a répondu' : 'a choisi') : 'entendu'} « ${esc(r.h)} »` : '';
  return `<span class="chip ${cls}"><b>${esc(itemLabel(it))}</b> ${int(r.ok)} juste${r.ok > 1 ? 's' : ''} · ${int(r.ko)} erreur${r.ko > 1 ? 's' : ''}${note}</span>`;
}
function resultsHTML(p){
  const rev = toRevise(p).length;
  let ok = 0, ko = 0; Object.values(p.items).forEach(r => { ok += r.ok; ko += r.ko; });
  const blocks = C.STAGES.map(st => {
    let nw = 0;
    const rows = ['read', 'find'].map(m => {
      const seen = st.items.filter(it => p.items[keyOf(it, m)]);
      if (!seen.length) return '';
      const w = seen.filter(it => weakKey(keyOf(it, m), p)); nw += w.length;
      const order = w.concat(seen.filter(it => !w.includes(it)));
      return `<p class="mode-l">${st.kind === 'op' ? (m === 'read' ? 'Je dis le résultat' : 'Je calcule') : m === 'read' ? 'Je lis' : 'J’écoute et je trouve'}</p><div class="chips">${order.map(it => chip(it, m, p)).join('')}</div>`;
    }).join('');
    if (!rows) return '';
    return `<details ${nw ? 'open' : ''}><summary>${esc(stLabel(st))} · ${esc(st.title)}${nw ? ` · <span class="bad-n">${nw} à revoir</span>` : ''}</summary>${rows}</details>`;
  }).join('');
  return `<div><h3>Résultats</h3><p class="note" style="margin-top:0">${ok} réponse${ok > 1 ? 's' : ''} juste${ok > 1 ? 's' : ''} · ${ko} erreur${ko > 1 ? 's' : ''} · <b>${rev}</b> élément${rev > 1 ? 's' : ''} à retravailler</p>
    ${rev ? `<button class="btn sun" id="pp-rev" style="margin:10px 0 4px">Lancer la révision des erreurs (${rev})</button>` : ''}
    ${blocks || '<p class="note">Pas encore de réponses enregistrées.</p>'}
    <p class="note"><span class="chip bad">orange</span> à retravailler · <span class="chip good">vert</span> acquis</p></div>`;
}
function openParents(){
  const p = prof(); if (!p) return;
  Listen.abort(); Voice.cancel();
  const done = C.STAGES.filter(s => p.done[s.id]).length;
  const status = Listen.ok()
    ? 'Micro disponible ici : l’appli écoute et corrige toute seule. Si elle se trompe, un lien « c’était bien lu » permet de corriger.'
    : 'Le micro n’est pas disponible dans ce navigateur ou cette fenêtre : un adulte valide la lecture. L’écoute automatique marche dans Chrome (ordinateur, Android) et dans Safari sur iPad ou iPhone, avec la dictée activée dans les réglages.';
  const ov = Overlay.open(`<div class="panel" role="dialog" aria-label="Espace parents">
    <h2>Espace parents · ${esc(p.name)}</h2>
    <div class="stats"><div><b>${int(p.points)}</b><span>bonnes réponses</span></div><div><b>${p.stickers.length}</b><span>autocollants</span></div><div><b>${done} / ${C.STAGES.length}</b><span>étapes réussies</span></div></div>
    ${resultsHTML(p)}
    <div><h3>Qui vérifie la lecture ?</h3><div class="seg" data-k="mode"><button data-v="auto">Le micro</button><button data-v="parent">Un adulte</button></div><p class="note">${status}</p></div>
    <div><h3>Pour les lettres, l’enfant dit</h3><div class="seg" data-k="say"><button data-v="seul">Le nom seul</button><button data-v="lettre">« La lettre… »</button></div><p class="note">Par défaut, l’enfant dit seulement la lettre. « La lettre… » aide la reconnaissance vocale si elle comprend mal ; les deux sont toujours acceptés.</p></div>
    <div><h3>Pour trouver une lettre, l’alphabet est rangé</h3><div class="seg" data-k="layout"><button data-v="abc">De A à Z</button><button data-v="azerty">Comme un clavier</button></div><p class="note">Avec un clavier branché, l’enfant peut aussi taper la lettre ou le nombre.</p></div>
    <div><h3>Les lettres s’affichent</h3><div class="seg" data-k="forms"><button data-v="all">Les 3 écritures</button><button data-v="one">Une au hasard</button></div><p class="note">« Une au hasard » montre seulement la capitale, la minuscule ou la cursive : plus difficile.</p></div>
    <div><h3>Vitesse de la voix</h3><div class="rng"><input type="range" id="pp-rate" min="0.6" max="1.1" step="0.05" value="${Number(p.set.rate) || 0.85}" aria-label="Vitesse de la voix"><button class="btn line" id="pp-test">${ico('spk')} Tester</button></div></div>
    <div><h3>Étapes</h3><label class="chk"><input type="checkbox" id="pp-all" ${p.unlockAll ? 'checked' : ''}> Ouvrir toutes les étapes</label><p class="note">Utile si l’enfant connaît déjà ses lettres.</p></div>
    <div class="row" style="justify-content:flex-start"><button class="btn warn" id="pp-reset">Remettre à zéro</button><button class="btn warn" id="pp-del">Supprimer ce profil</button></div>
    <p class="note">La progression (prénom et réussites) reste sur cet appareil, dans ce navigateur : rien n’est envoyé ailleurs par l’appli. Pour transcrire la voix, le navigateur peut envoyer l’enregistrement à son propre service (Google pour Chrome, Apple pour Safari).</p>
    <button class="btn ink" id="pp-close">Fermer</button></div>`);
  const sync = () => $$('.seg', ov).forEach(s => $$('button', s).forEach(b => b.setAttribute('aria-pressed', String(p.set[s.dataset.k] === b.dataset.v))));
  sync();
  let armR = false, armD = false;
  ov.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (e.target === ov) { close(); return; }
    if (!b) return;
    const seg = b.closest('.seg');
    if (seg) { p.set[seg.dataset.k] = b.dataset.v; if (seg.dataset.k === 'say') p.set.sayManual = true; Store.save(); sync(); return; }
    if (b.id === 'pp-test') { Sfx.ensure(); Voice.speak('Bonjour ! Je lis : bé, a, ba.'); }
    if (b.id === 'pp-close') close();
    if (b.id === 'pp-rev') { Overlay.close(); openStage('rev'); return; }
    if (b.id === 'pp-reset') {
      if (!armR) { armR = true; b.textContent = 'Confirmer la remise à zéro'; return; }
      Object.assign(p, {items: {}, points: 0, since: 0, rewards: 0, stickers: [], gold: 0, done: {}, cur: C.STAGES[0].id}); Store.save(); Overlay.close(); show('map'); toast('Progression remise à zéro.');
    }
    if (b.id === 'pp-del') {
      if (!armD) { armD = true; b.textContent = `Confirmer : supprimer ${p.name}`; return; }
      Store.d.profiles = Store.d.profiles.filter(x => x.id !== p.id); Store.d.cur = null; Store.save(); Overlay.close(); show('home');
    }
  });
  $('#pp-rate', ov).addEventListener('input', e => { p.set.rate = +e.target.value; Store.save(); });
  $('#pp-all', ov).addEventListener('change', e => { p.unlockAll = e.target.checked; Store.save(); });
  function close(){
    Overlay.close();
    if ($('#s-map').classList.contains('on')) renderMap();
    if (P.stage && P.phase === 'listen') P.phase = 'ask';
    if (P.stage) { P.choices = null; renderCtrl(); }
  }
}

/* ---------- Événements ---------- */
let warmed = false;
document.addEventListener('pointerdown', () => {
  Sfx.ensure();
  if (!warmed && 'speechSynthesis' in window) { warmed = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) {} }
}, true);
$('#profiles').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; Store.d.cur = b.dataset.p; Store.save(); show('map'); });
$('#b-add').addEventListener('click', () => { addOpen = true; renderHome(); $('#f-name').focus(); });
$('#f-cancel').addEventListener('click', () => { addOpen = false; renderHome(); });
$('#f-avs').addEventListener('click', e => { const b = e.target.closest('[data-av]'); if (!b) return; chosenAv = b.dataset.av; $$('#f-avs button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
$('#addform').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('#f-name').value.trim();
  if (!name) { $('#f-name').focus(); toast('Écris d’abord le prénom.'); return; }
  const p = newProfile(name, chosenAv); Store.d.profiles.push(p); Store.d.cur = p.id; Store.save();
  $('#f-name').value = ''; addOpen = false;
  Voice.speak(`Bonjour ${name} ! On commence par les voyelles.`);
  show('map');
});
$('#m-who').addEventListener('click', () => show('home'));
$('#m-tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; prof().tab = b.dataset.tab; Store.save(); renderMap(); });
$('#m-alb').addEventListener('click', () => show('album'));
$('#a-back').addEventListener('click', () => show('map'));
$('#p-back').addEventListener('click', () => show('map'));
$('#path').addEventListener('click', e => {
  const b = e.target.closest('[data-st]'); if (!b) return;
  if (b.dataset.st === 'rev') { openStage('rev'); return; }
  const i = C.STAGES.findIndex(s => s.id === b.dataset.st);
  if (!unlocked(i)) { toast('Réussis d’abord l’étape d’avant pour ouvrir celle-ci.'); return; }
  chooseMode(C.STAGES[i]);
});
$('#card').addEventListener('click', e => { if (e.target.closest('#b-say')) sayFind(); });
$('#ctrl').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.id === 'b-mic') onMic();
  else if (b.id === 'b-yes' && P.phase === 'ask') { P.phase = 'listen'; good(); }
  else if (b.id === 'b-no' && P.phase === 'ask') { P.phase = 'listen'; P.heardText = ''; bad(); }
  else if (b.id === 'b-hear') sayCorrect();
  else if (b.id === 'b-fix') fixMiss();
  else if (b.id === 'b-manual') { P.manual = true; renderCtrl(); }
  else if (b.id === 'b-q') Voice.speak(P.cur.q);
  else if (b.id === 'b-next') { Voice.cancel(); if (P.phase === 'ko' && P.cm === 'read' && K() === 'sent') toQuestion(); else nextItem(); }
  else if (b.classList.contains('opt')) answer(+b.dataset.i);
  else if (b.dataset.v !== undefined) answerFind(b.dataset.v);
  else if (b.dataset.k !== undefined) padKey(b.dataset.k);
});
document.addEventListener('keydown', e => {
  if (!P.stage || P.cm !== 'find' || P.phase !== 'ask' || Overlay.el || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target && /^(input|textarea)$/i.test(e.target.tagName)) return;
  const k = K(), key = (e.key || '').toLowerCase();
  if (k === 'letter' && /^[a-z]$/.test(key)) { e.preventDefault(); answerFind(key); }
  else if (k === 'num' || k === 'op') {
    if (/^[0-9]$/.test(key)) { e.preventDefault(); padKey(key); }
    else if (key === 'backspace') { e.preventDefault(); padKey('del'); }
    else if (key === 'enter') { e.preventDefault(); padKey('ok'); }
  }
});
$$('.gear').forEach(holdGate);
document.addEventListener('visibilitychange', () => { if (document.hidden) { Listen.abort(); Voice.cancel(); } });

Store.load(); Voice.init(); initEngines();
if (Store.d.cur && !prof()) Store.d.cur = null;
renderHome();
})();
