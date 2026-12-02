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
  : k === 'syl' ? 'Appuie, puis lis la syllabe deux fois' : 'Appuie, puis lis la phrase à voix haute';
const HINT = {letter:'Essaie en disant : « la lettre… » puis son nom.', syl:'Lis la syllabe deux fois, bien fort.', sent:'Lis la phrase un peu plus fort.'};
const KINDN = {letter:['lettre','lettres'], syl:['syllabe','syllabes'], sent:['phrase','phrases']};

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
    set: {mode: set.mode === 'parent' ? 'parent' : 'auto', forms: set.forms === 'one' ? 'one' : 'all', rate: rate >= 0.6 && rate <= 1.1 ? rate : 0.85, say: set.say === 'lettre' ? 'lettre' : 'seul'}
  };
}
const prof = () => Store.d.profiles.find(p => p.id === Store.d.cur);
const newProfile = (name, av) => ({id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, av, items: {}, points: 0, since: 0, rewards: 0, stickers: [], gold: 0, done: {}, unlockAll: false, cur: C.STAGES[0].id, set: {mode: 'auto', forms: 'all', rate: 0.85, say: 'seul'}});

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
    const bump = () => { clearTimeout(timer); timer = setTimeout(() => { if (text()) (o.long ? stop() : stopNow()); }, o.long ? 2600 : (o.wait || 1100)); };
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
        rec.onspeechstart = () => { voice = true; };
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

/* ---------- Accueil ---------- */
let addOpen = false, chosenAv = C.AVATARS[0];
function stageLabel(p){ const i = C.STAGES.findIndex(s => s.id === p.cur); return `Étape ${i + 1} · ${C.STAGES[i] ? C.STAGES[i].title : ''}`; }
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
const INFO = new Map(); C.STAGES.forEach((st, i) => st.items.forEach(it => INFO.set(it.id, {it, st, i})));
const kindOf = it => INFO.get(it.id).st.kind;
const K = () => P.cur ? kindOf(P.cur) : P.stage.kind;
function mastered(it){ const r = prof().items[it.id]; return !!r && r.ok >= INFO.get(it.id).st.need && r.last === 1; }
/* à retravailler : au moins une erreur, et pas encore plus de réussites que d'erreurs (ou raté la dernière fois) */
function weak(it, p){ const r = (p || prof()).items[it.id]; return !!r && r.ko > 0 && (r.last === 0 || r.ko >= r.ok); }
function toRevise(p){
  const out = []; INFO.forEach(({it}) => { if (weak(it, p)) out.push(it); });
  const sc = it => { const r = (p || prof()).items[it.id]; return (r.ko - r.ok) * 10 + r.ko; };
  return out.sort((a, b) => sc(b) - sc(a));
}
const REVIEW = {id: 'rev', lvl: 0, kind: 'mix', review: true, title: 'Révision des erreurs', badge: '', need: 1, items: []};
function unlocked(i){ const p = prof(); return i === 0 || p.unlockAll || !!p.done[C.STAGES[i - 1].id] || p.cur === C.STAGES[i].id; }
function renderMap(){
  const p = prof(); if (!p) return show('home');
  $('#m-who').innerHTML = `<span class="av">${esc(p.av)}</span><span>${esc(p.name)}</span>`;
  $('#m-pts').textContent = p.points; $('#m-albn').textContent = p.stickers.length;
  let h = '', lvl = 0;
  const nRev = toRevise(p).length;
  if (nRev) h += `<button class="node rev cur" data-st="rev"><span class="disc" style="background:var(--try)">${nRev}</span>
      <span><span class="nk">Pour progresser</span><span class="nn">Révision des erreurs</span><span class="nc">${nRev} ${nRev > 1 ? 'éléments' : 'élément'} à retravailler</span></span></button>`;
  C.STAGES.forEach((st, i) => {
    if (st.lvl !== lvl) { lvl = st.lvl; h += `<h2 class="lvl"><span>Niveau ${lvl}</span>${lvl === 1 ? 'Lettres et syllabes' : 'Petites phrases'}</h2>`; }
    const open = unlocked(i), m = st.items.filter(it => mastered(it, st)).length, tot = st.items.length, done = !!p.done[st.id];
    h += `<button class="node ${i % 2 ? 'r' : 'l'} ${open ? '' : 'locked'} ${done ? 'done' : ''} ${p.cur === st.id && open && !nRev ? 'cur' : ''}" data-st="${st.id}">
      <span class="disc">${open ? esc(st.badge) : ico('lock')}</span>
      <span><span class="nk">Étape ${i + 1}${done ? ' · réussie' : ''}</span><span class="nn">${esc(st.title)}</span>
      <span class="meter"><i style="width:${Math.round(m / tot * 100)}%"></i></span><span class="nc">${m} / ${tot} ${KINDN[st.kind][1]} acquises</span></span></button>`;
  });
  $('#path').innerHTML = h;
}

/* ---------- Album ---------- */
function renderAlbum(){
  const p = prof(); if (!p) return show('home');
  $('#a-sub').textContent = `${p.stickers.length} autocollant${p.stickers.length > 1 ? 's' : ''} sur ${C.STICKERS.length}${p.gold ? ` · ${p.gold} médaille${p.gold > 1 ? 's' : ''} d’or` : ''}. Un nouveau toutes les 10 bonnes réponses.`;
  $('#alb').innerHTML = C.STICKERS.map(([e, n]) => p.stickers.includes(e)
    ? `<div class="stk"><span class="e">${e}</span>${esc(n)}</div>` : `<div class="stk no"><span class="e">?</span>à gagner</div>`).join('');
}

/* ---------- Partie ---------- */
const P = {stage: null, queue: [], cur: null, lastId: null, phase: 'ask', form: 'all', readOk: false, miss: null, opts: [], ans: null, busy: false, tries: 0, manual: false};
function openStage(id){
  const p = prof();
  if (id === 'rev') { REVIEW.items = toRevise(p); if (!REVIEW.items.length) { toast('Aucune erreur à revoir pour l’instant.'); return; } }
  else { p.cur = id; Store.save(); }
  P.stage = null; show('play');
  P.stage = id === 'rev' ? REVIEW : C.STAGES.find(s => s.id === id); P.queue = []; P.lastId = null; P.cur = null;
  nextItem();
}
function buildQueue(){
  const st = P.stage, p = prof();
  if (st.review) { P.queue = P.queue.concat(C.shuffle(toRevise(p).map(i => i.id).filter(id => !P.queue.includes(id) && id !== P.lastId)).slice(0, 8)); return; }
  const all = st.items.map(i => i.id), size = st.kind === 'sent' ? 4 : 6;
  const notM = st.items.filter(it => !mastered(it, st)).map(i => i.id).filter(id => !P.queue.includes(id));
  let pool;
  if (notM.length) {
    const seen = C.shuffle(notM.filter(id => p.items[id])), fresh = notM.filter(id => !p.items[id]);
    pool = seen.concat(fresh).slice(0, size);
    if (pool.length < 4) pool = pool.concat(C.shuffle(all.filter(id => !pool.includes(id) && !P.queue.includes(id))).slice(0, 4 - pool.length));
  } else pool = C.shuffle(all.filter(id => !P.queue.includes(id))).slice(0, 8);
  P.queue = P.queue.concat(C.shuffle(pool));
}
function requeue(id){ const i = P.queue.indexOf(id); if (i >= 0) P.queue.splice(i, 1); P.queue.splice(Math.min(2, P.queue.length), 0, id); }
function record(it, good){
  const r = prof().items[it.id] || (prof().items[it.id] = {ok: 0, ko: 0, last: 0});
  if (good) { r.ok++; r.last = 1; } else { r.ko++; r.last = 0; if (P.heardText) r.h = P.heardText; else delete r.h; }
}
async function nextItem(){
  if (P.busy || !P.stage) return; P.busy = true;
  const p = prof(), st = P.stage;
  if (p.since >= 10) await runReward();
  if (!st.review && !p.done[st.id] && st.items.every(it => mastered(it, st))) {
    p.done[st.id] = true; Store.save();
    const go = await stageDone(st);
    if (go) { P.busy = false; openStage(go); return; }
  }
  if (!P.stage) { P.busy = false; return; }
  if (P.queue.length < 2) buildQueue();
  if (st.review && !P.queue.length) { P.busy = false; await reviewDone(); return; }
  let id = P.queue.shift();
  if (id === P.lastId && P.queue.length) { P.queue.splice(1, 0, id); id = P.queue.shift(); }
  P.cur = INFO.get(id).it; P.lastId = id;
  P.phase = 'ask'; P.readOk = false; P.miss = null; P.ans = null; P.tries = 0; P.manual = false; P.heardText = '';
  P.form = p.set.forms === 'one' ? pick(['up', 'low', 'cur']) : 'all';
  P.busy = false;
  renderPlay();
}
function markHTML(m){ return esc(m).replace(/\[([^\]]+)\]/g, '<b class="gr">$1</b>'); }
function cardHTML(it){
  const k = kindOf(it);
  if (k === 'letter') {
    const parts = [['up', it.t.toUpperCase(), 'print'], ['low', it.t, 'print'], ['cur', it.t, 'script']].filter(x => P.form === 'all' || x[0] === P.form);
    return `<div class="glyphs ${P.form === 'all' ? '' : 'solo'}" aria-label="Lettre ${esc(it.t)}">${parts.map(x => `<span class="${x[2]}">${esc(x[1])}</span>`).join('')}</div>`;
  }
  if (k === 'syl') return `<div class="syl"><span class="print">${markHTML(it.m)}</span><span class="script">${esc(it.t)}</span></div>`;
  return `<p class="sent">${it.words.map((w, i) => `<span class="w" data-i="${i}">${esc(w)}</span>`).join(' ')}</p>`;
}
function renderStars(){
  const s = Math.min(10, prof().since);
  $('#stars').innerHTML = Array.from({length: 10}, (_, i) => ico('star', 'fill' + (i < s ? ' on' : ''))).join('');
  $('#stars').setAttribute('aria-label', `${s} sur 10 avant la prochaine surprise`);
}
function renderPlay(){
  const st = P.stage, i = C.STAGES.indexOf(st);
  $('#p-sub').textContent = st.review ? 'Pour progresser' : `Niveau ${st.lvl} · Étape ${i + 1}`;
  $('#p-title').textContent = st.title;
  renderStars();
  const card = $('#card');
  card.className = 'card page ' + K() + (INFO.get(P.cur.id).st.long ? ' long' : '');
  card.innerHTML = cardHTML(P.cur) + `<span class="res">${ico('check')}</span>`;
  setHeard('');
  renderCtrl();
}
function setHeard(t){ $('#heard').textContent = t; }
function paintHits(hits){ $$('#card .w').forEach((el, i) => el.classList.toggle('hit', !!hits[i])); }
function renderCtrl(){
  const box = $('#ctrl'), st = P.stage; if (!st) return;
  const ph = P.phase, mic = micMode() && !P.manual, kd = K(), what = KINDN[kd][0];
  let h = '';
  if (ph === 'ask' || ph === 'listen') {
    if (mic) {
      const lab = ph === 'listen' ? (kd === 'sent' ? 'Je t’écoute… touche le bouton quand tu as fini' : 'Je t’écoute…') : PROMPT(kd);
      h = `<button class="mic ${ph === 'listen' ? 'listen' : ''}" id="b-mic" aria-label="${ph === 'listen' ? 'J’ai fini' : 'Lire à voix haute'}">${ico('mic')}</button><p class="lab">${lab}</p>${ph === 'ask' && P.tries > 0 ? '<button class="link" id="b-manual">Adulte : valider à la main</button>' : ''}`;
    } else {
      h = `<p class="lab">${{letter: 'Dis le nom de la lettre', syl: 'Lis la syllabe', sent: 'Lis la phrase à voix haute'}[kd]}. Un adulte écoute et valide.</p>
        <div class="row"><button class="btn ok" id="b-yes">${ico('check')} Bien lu</button><button class="btn try" id="b-no">${ico('again')} Pas encore</button></div>
        <button class="link" id="b-hear">${ico('spk')} Écouter la bonne lecture</button>`;
    }
  } else if (ph === 'ok') {
    h = `<p class="lab big">${pick(PRAISE)}</p>`;
  } else if (ph === 'ko') {
    h = `<p class="lab">Presque ! Écoute bien, cette ${what} reviendra bientôt.</p>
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
function onMic(){
  if (P.phase === 'listen') { Listen.stop(); return; }
  if (P.phase !== 'ask' || P.busy) return;
  Voice.cancel();
  const st = P.stage, it = P.cur, long = K() === 'sent';
  P.phase = 'listen'; renderCtrl(); setHeard(''); if (long) paintHits([]);
  Listen.start({
    long, wait: K() === 'letter' && sayLettre() ? 1500 : 1100,
    onLive: txt => {
      if (P.cur !== it || P.phase !== 'listen') return;
      setHeard(txt ? `« ${txt} »` : '');
      if (long) { const hits = C.matchSentence(it, txt); paintHits(hits); if (hits.every(Boolean)) Listen.stop(); }
      else if (txt && C.matchItem(it, [txt])) Listen.stopNow();
    },
    onDone: res => { if (P.cur === it) handleHeard(res); }
  });
}
function handleHeard(res){
  if (P.phase !== 'listen') return;
  const st = P.stage, it = P.cur;
  if (!st) return;
  if (res.err === 'aborted') { P.phase = 'ask'; renderCtrl(); setHeard(''); return; }
  if (res.err === 'blocked' || res.err === 'none') {
    P.phase = 'ask'; renderCtrl();
    toast('Le micro n’est pas disponible ici : un adulte peut valider la lecture.'); return;
  }
  if (!res.text && !res.cands.length) {
    P.tries++; P.phase = 'ask';
    if (res.voice && K() === 'letter' && !sayLettre()) { prof().set.say = 'lettre'; Store.save(); }   /* ce navigateur a besoin de « la lettre… » */
    renderCtrl();
    setHeard(res.err === 'network' ? 'Pas de connexion pour écouter. Réessaie dans un instant.'
      : res.err === 'dismissed' ? 'Il faut autoriser le micro pour que je t’écoute.'
      : res.voice ? `Je t’ai entendu, mais je n’ai pas compris. ${HINT[K()]}`
      : 'Je n’ai rien entendu… Appuie sur le micro et lis bien fort !'); return;
  }
  P.heardText = String(res.text || res.cands[0] || '').slice(0, 50);
  setHeard(`J’ai entendu : « ${P.heardText} »`);
  if (K() === 'sent') {
    const hits = C.matchSentence(it, res.text); paintHits(hits);
    hits.filter(Boolean).length >= C.needHits(hits.length) ? good() : bad();
  } else (C.matchItem(it, [res.text].concat(res.cands)) ? good() : bad());
}
function good(){
  const p = prof(), st = P.stage, it = P.cur;
  p.points++; p.since++;
  if (K() === 'sent') P.readOk = true; else record(it, true);
  Store.save(); Sfx.ok(); renderStars();
  const card = $('#card'); card.classList.remove('ko'); card.classList.add('ok');
  P.phase = 'ok'; renderCtrl();
  if (K() === 'sent') { paintHits(it.words.map(() => true)); setTimeout(() => { if (P.stage && P.cur === it && P.phase === 'ok') toQuestion(); }, 900); }
  else setTimeout(() => { if (P.cur === it && P.phase === 'ok') nextItem(); }, 1100);
}
function bad(){
  const st = P.stage, it = P.cur;
  if (K() === 'sent') P.readOk = false; else { record(it, false); requeue(it.id); }
  P.miss = it.id; Store.save(); Sfx.miss();
  $('#card').classList.add('ko'); $('#card .res').innerHTML = ico('again');
  P.phase = 'ko'; renderCtrl();
  setTimeout(() => { if (P.stage && P.cur === it && P.phase === 'ko') sayCorrect(); }, 350);
}
function sayCorrect(){ const it = P.cur; if (!it) return; const k = K(); Voice.speak(k === 'sent' ? it.t : k === 'letter' && sayLettre() ? `La lettre ${it.say}.` : `${it.say}… ${it.say}.`); }
function fixMiss(){
  const it = P.cur; if (P.miss !== it.id) return;
  if (K() !== 'sent') { const r = prof().items[it.id]; if (r) r.ko = Math.max(0, r.ko - 1); const qi = P.queue.indexOf(it.id); if (qi >= 0) P.queue.splice(qi, 1); }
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
  record(it, success); if (!success) requeue(it.id);
  Store.save(); renderStars(); P.phase = 'answered'; renderCtrl();
  if (o.ok) setTimeout(() => { if (P.cur === it && P.phase === 'answered') nextItem(); }, 1700);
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
  const st = P.stage && !P.stage.review && P.stage.kind !== 'sent' ? P.stage : C.STAGES[3];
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
    const i = C.STAGES.indexOf(st), nxt = C.STAGES[i + 1];
    Sfx.fanfare(); confetti(90);
    Voice.speak(`Bravo ${prof().name} ! Tu as réussi l’étape ${i + 1}.`);
    const ov = Overlay.open(`<div class="ov-box"><div class="medal">${ico('star', 'fill')}</div><p class="ov-k">Étape ${i + 1} réussie</p><p class="ov-t">${esc(st.title)}</p>
      <p>${nxt ? `L’étape suivante est ouverte : ${esc(nxt.title)}.` : 'Tu as réussi toutes les étapes. Tu sais lire !'}</p>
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
function itemLabel(it){ const k = kindOf(it); return k === 'letter' ? it.t.toUpperCase() + it.t : k === 'syl' ? it.t : it.words.slice(0, 3).join(' ') + '…'; }
function resultsHTML(p){
  const rev = toRevise(p).length;
  let ok = 0, ko = 0; Object.values(p.items).forEach(r => { ok += r.ok; ko += r.ko; });
  const blocks = C.STAGES.map((st, i) => {
    const seen = st.items.filter(it => p.items[it.id]);
    if (!seen.length) return '';
    const w = seen.filter(it => weak(it, p));
    const order = w.concat(seen.filter(it => !weak(it, p)));
    return `<details ${w.length ? 'open' : ''}><summary>Étape ${i + 1} · ${esc(st.title)}${w.length ? ` · <span class="bad-n">${w.length} à revoir</span>` : ''}</summary><div class="chips">${order.map(it => {
      const r = p.items[it.id], cls = weak(it, p) ? 'bad' : mastered(it) ? 'good' : '';
      return `<span class="chip ${cls}"><b>${esc(itemLabel(it))}</b> ${int(r.ok)} juste${r.ok > 1 ? 's' : ''} · ${int(r.ko)} erreur${r.ko > 1 ? 's' : ''}${cls === 'bad' && r.h ? ` · entendu « ${esc(r.h)} »` : ''}</span>`; }).join('')}</div></details>`;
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
    <div><h3>Qui vérifie la lecture ?</h3><div class="seg" data-k="mode"><button data-v="auto">Le micro</button><button data-v="parent">Un adulte</button></div><p class="note">${status}</p></div>
    <div><h3>Pour les lettres, l’enfant dit</h3><div class="seg" data-k="say"><button data-v="seul">Le nom seul</button><button data-v="lettre">« La lettre… »</button></div><p class="note">Si le navigateur ne comprend pas une lettre dite seule, l’appli passe d’elle-même à « la lettre… » sur cet appareil.</p></div>
    ${resultsHTML(p)}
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
    if (seg) { p.set[seg.dataset.k] = b.dataset.v; Store.save(); sync(); return; }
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
  function close(){ Overlay.close(); if ($('#s-map').classList.contains('on')) renderMap(); if (P.stage && P.phase === 'listen') P.phase = 'ask'; if (P.stage) renderCtrl(); }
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
$('#m-alb').addEventListener('click', () => show('album'));
$('#a-back').addEventListener('click', () => show('map'));
$('#p-back').addEventListener('click', () => show('map'));
$('#path').addEventListener('click', e => {
  const b = e.target.closest('[data-st]'); if (!b) return;
  if (b.dataset.st === 'rev') { openStage('rev'); return; }
  const i = C.STAGES.findIndex(s => s.id === b.dataset.st);
  if (!unlocked(i)) { toast('Réussis d’abord l’étape d’avant pour ouvrir celle-ci.'); return; }
  openStage(b.dataset.st);
});
$('#ctrl').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'b-mic') onMic();
  else if (b.id === 'b-yes' && P.phase === 'ask') { P.phase = 'listen'; good(); }
  else if (b.id === 'b-no' && P.phase === 'ask') { P.phase = 'listen'; P.heardText = ''; bad(); }
  else if (b.id === 'b-hear') sayCorrect();
  else if (b.id === 'b-fix') fixMiss();
  else if (b.id === 'b-manual') { P.manual = true; renderCtrl(); }
  else if (b.id === 'b-q') Voice.speak(P.cur.q);
  else if (b.id === 'b-next') { Voice.cancel(); if (P.phase === 'ko' && K() === 'sent') toQuestion(); else nextItem(); }
  else if (b.classList.contains('opt')) answer(+b.dataset.i);
});
$$('.gear').forEach(holdGate);
document.addEventListener('visibilitychange', () => { if (document.hidden) { Listen.abort(); Voice.cancel(); } });

Store.load(); Voice.init(); initEngines();
if (Store.d.cur && !prof()) Store.d.cur = null;
renderHome();
})();
