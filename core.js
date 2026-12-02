var Core = (function(){
'use strict';
/* ---------- Comparaison phonétique (approximative) du français ---------- */
var VOW = 'aeiouyàâäéèêëîïôöûùüə';
var SOFT = 'eiyéèêëə';
function isV(c){ return !!c && VOW.indexOf(c) >= 0; }
var NUM = {'0':'zéro','1':'un','2':'deux','3':'trois','4':'quatre','5':'cinq','6':'six','7':'sept','8':'huit','9':'neuf','10':'dix','11':'onze','12':'douze'};
var KEEP = new Set(['zed','sud','bus','ours','fils','sept','huit','net','ouest','cactus','bonus','tennis','autobus','hélas','oasis','iris','lys','maïs']);
var ER_KEEP = new Set(['mer','fer','ver','hier','cher','fier','amer','hiver','super','enfer','cancer','laser','hamster']);

function clean(t){
  return String(t || '').toLowerCase()
    .replace(/[’‘`´]/g, "'").replace(/'/g, '')
    .replace(/[-–—_]/g, ' ')
    .replace(/[^a-z0-9àâäéèêëîïôöûùüçœæ\s]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
function plain(t){ return clean(t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae'); }

function phonWord(w){
  if (!w) return '';
  if (NUM[w]) return phonWord(NUM[w]);
  w = w.replace(/œ/g, 'oe').replace(/æ/g, 'e');
  if (w.length > 1 && w[0] === 'h') w = w.slice(1);
  if (!KEEP.has(w)) {
    if (/ez$/.test(w)) w = w.slice(0, -2) + 'é';
    else if (w.length > 2 && /est$/.test(w)) w = w.slice(0, -3) + 'è';
    else if (/et$/.test(w)) w = w.slice(0, -2) + 'è';
    else if (/^[a-zç]?es$/.test(w)) w = w.slice(0, -2) + 'é';
    else if (w.length > 3 && /er$/.test(w) && !ER_KEEP.has(w)) w = w.slice(0, -2) + 'é';
    for (var k = 0; k < 3; k++) if (w.length > 1 && /[sxztdpg]$/.test(w)) w = w.slice(0, -1);
  }
  if (w.length > 2 && w[w.length - 1] === 'e') {
    var stem = w.slice(0, -1);
    if (/[aeiouyàâäéèêëîïôöûùü]/.test(stem.replace(/[qg]u/g, ''))) w = stem + 'ə';
  }
  var out = '', i = 0;
  function at(s){ return w.substr(i, s.length) === s; }
  function nx(n){ return w[i + n] || ''; }
  function nasal(len){ var c = w[i + len]; return !c || (!isV(c) && c !== 'n' && c !== 'm'); }
  while (i < w.length) {
    var c = w[i];
    if (at('eau')) { out += 'o'; i += 3; continue; }
    if (at('oeu')) { out += '@'; i += 3; continue; }
    if ((at('ain') || at('ein') || at('aim')) && nasal(3)) { out += '5'; i += 3; continue; }
    if (at('oin') && nasal(3)) { out += 'w5'; i += 3; continue; }
    if (at('oi') || at('oî') || at('oy')) { out += 'wa'; i += 2; continue; }
    if (at('ou') || at('où') || at('oû')) { out += 'u'; i += 2; continue; }
    if (at('au')) { out += 'o'; i += 2; continue; }
    if (at('eu') || at('eû') || at('oe')) { out += '@'; i += 2; continue; }
    if (at('ai') || at('ei') || at('ay') || at('ey') || at('aî')) { out += 'E'; i += 2; continue; }
    if (at('ee')) { out += 'i'; i += 2; continue; }
    if ((at('on') || at('om')) && nasal(2)) { out += '3'; i += 2; continue; }
    if ((at('an') || at('am') || at('en') || at('em')) && nasal(2)) { out += '1'; i += 2; continue; }
    if ((at('in') || at('im') || at('yn') || at('ym') || at('un') || at('um')) && nasal(2)) { out += '5'; i += 2; continue; }
    if (at('ch') || at('sh')) { out += 'S'; i += 2; continue; }
    if (at('ph')) { out += 'f'; i += 2; continue; }
    if (at('th')) { out += 't'; i += 2; continue; }
    if (at('gn')) { out += 'N'; i += 2; continue; }
    if (at('qu')) { out += 'k'; i += 2; continue; }
    if (at('ck')) { out += 'k'; i += 2; continue; }
    if (at('gu') && SOFT.indexOf(nx(2) || '#') >= 0) { out += 'g'; i += 2; continue; }
    if (at('ge') && 'aou'.indexOf(nx(2) || '#') >= 0) { out += 'j'; i += 2; continue; }
    if (at('sc') && SOFT.indexOf(nx(2) || '#') >= 0) { out += 's'; i += 2; continue; }
    if (at('ss')) { out += 's'; i += 2; continue; }
    switch (c) {
      case 'c': out += SOFT.indexOf(nx(1) || '#') >= 0 ? 's' : 'k'; break;
      case 'ç': out += 's'; break;
      case 'g': out += SOFT.indexOf(nx(1) || '#') >= 0 ? 'j' : 'g'; break;
      case 's': out += (isV(w[i - 1]) && isV(nx(1))) ? 'z' : 's'; break;
      case 'x': out += 'ks'; break;
      case 'q': out += 'k'; break;
      case 'h': case 'ə': break;
      case 'a': case 'à': case 'â': case 'ä': out += 'a'; break;
      case 'é': case 'è': case 'ê': case 'ë': out += 'E'; break;
      case 'e': {
        var a = w[i + 1], b = w[i + 2];
        var cons = function(x){ return x && !isV(x); };
        out += (cons(a) && (cons(b) || b === undefined)) ? 'E' : '@'; break;
      }
      case 'i': case 'î': case 'ï': case 'y': out += 'i'; break;
      case 'o': case 'ô': case 'ö': out += 'o'; break;
      case 'u': case 'ù': case 'û': case 'ü': out += 'y'; break;
      default: out += c;
    }
    i++;
  }
  return out.replace(/([^aEio@uy135])\1+/g, '$1');
}
function phonSpan(s){ return clean(s).split(' ').filter(Boolean).map(phonWord).join(''); }

/* ---------- Nombres ---------- */
var NU = ['zéro','un','deux','trois','quatre','cinq','six','sept','huit','neuf','dix','onze','douze','treize','quatorze','quinze','seize'];
var NT = {2:'vingt',3:'trente',4:'quarante',5:'cinquante',6:'soixante'};
function under100(n){
  if (n < 17) return NU[n];
  if (n < 20) return 'dix-' + NU[n - 10];
  var t = Math.floor(n / 10), u = n % 10;
  if (t === 7) return u === 1 ? 'soixante et onze' : 'soixante-' + under100(10 + u);
  if (t === 9) return 'quatre-vingt-' + under100(10 + u);
  if (t === 8) return u === 0 ? 'quatre-vingts' : 'quatre-vingt-' + NU[u];
  return NT[t] + (u === 0 ? '' : u === 1 ? ' et un' : '-' + NU[u]);
}
function under1000(n){
  var h = Math.floor(n / 100), r = n % 100;
  if (!h) return under100(r);
  var hs = h === 1 ? 'cent' : NU[h] + ' cent' + (r === 0 ? 's' : '');
  return r ? hs + ' ' + under100(r) : hs;
}
function numWords(n){
  if (n < 1000) return under1000(n);
  var th = Math.floor(n / 1000), r = n % 1000;
  var ts = th === 1 ? 'mille' : under1000(th).replace(/(cent|vingt)s$/, '$1') + ' mille';
  return r ? ts + ' ' + under1000(r) : ts;
}
function fmtNum(n){ return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
var NW = {zero:0,un:1,une:1,deux:2,trois:3,quatre:4,cinq:5,six:6,sept:7,huit:8,neuf:9,dix:10,onze:11,douze:12,treize:13,quatorze:14,quinze:15,seize:16,vingt:20,trente:30,quarante:40,cinquante:50,soixante:60};
var NHOMO = {vin:'vingt',vain:'vingt',vint:'vingt',vins:'vingt',vingts:'vingt',sans:'cent',sang:'cent',sent:'cent',cents:'cent',san:'cent',mil:'mille',milles:'mille',cette:'sept',set:'sept',dis:'dix',dit:'dix',deu:'deux',oui:'huit',huis:'huit',neufs:'neuf',quatres:'quatre',cis:'six',scie:'six',zeros:'zero'};
function parseNum(text){
  var w = plain(text).split(' ').filter(Boolean).map(function(x){ return NHOMO[x] || x; });
  var total = 0, cur = 0, seen = false, prev = '';
  for (var i = 0; i < w.length; i++) {
    var x = w[i], nx = w[i + 1];
    if (x === 'et') continue;
    if ((x === 'un' || x === 'une') && nx !== undefined && NW[nx] !== undefined) { prev = x; continue; }   /* « un cinq » : article */
    if (x === 'vingt' && prev === 'quatre') { cur = cur - 4 + 80; seen = true; }
    else if (NW[x] !== undefined) { cur += NW[x]; seen = true; }
    else if (x === 'cent') { cur = (cur || 1) * 100; seen = true; }
    else if (x === 'mille') { total += (cur || 1) * 1000; cur = 0; seen = true; }
    prev = x;
  }
  return seen ? total + cur : null;
}
function matchNumber(it, cands){
  for (var n = 0; n < cands.length; n++) {
    var c = clean(cands[n]); if (!c) continue;
    var forms = [c.replace(/(\d)\s(?=\d{3}(\D|$))/g, '$1'), c];
    for (var f = 0; f < 2; f++) {
      var ds = forms[f].match(/\d+/g) || [];
      for (var k = 0; k < ds.length; k++) if (parseInt(ds[k], 10) === it.n) return true;
      if (parseNum(forms[f].replace(/\d+/g, function(d){ return +d <= 9999 ? numWords(+d) : ' '; })) === it.n) return true;
    }
  }
  return false;
}
function mkNum(n){ return {id:'N:' + n, n:n, t:fmtNum(n), say:numWords(n)}; }
function range(a, b){ var r = []; for (var i = a; i <= b; i++) r.push(i); return r; }

/* ---------- Contenu ---------- */
var LETTERS = {a:'a',b:'bé',c:'cé',d:'dé',e:'eu',f:'effe',g:'gé',h:'ache',i:'i',j:'ji',k:'ka',l:'elle',m:'emme',n:'enne',o:'o',p:'pé',q:'ku',r:'erre',s:'esse',t:'té',u:'u',v:'vé',w:'double vé',x:'ixe',y:'i grec',z:'zède'};
var LETTER_ALTS = {
  a:['ah','ha','as','à'], b:['bee','bay','be','bébé'], c:['say','see','cest','ces','ses','sait','c est'], d:['day','dee','des','de'],
  e:['euh','eu','heu','u','hue','laitue','la laitue'],   /* Chrome confond souvent « eu » et « u » */ f:['ef','eff','effe','oeuf','oeufs'], g:['jai','j ai','geai','jay','gay','jet'], h:['hache','ash','ache','hash'],
  i:['y','hi','ee','ie','hie','il','ils','laiterie','la laiterie'], j:['ji','gi','jee','gee','jy','j y'], k:['ka','ca','cas','kah','kha'], l:['el','elle','aile','elles','hell'],
  m:['em','emme','aime','haime','aim'], n:['en','enne','haine','aine'], o:['oh','eau','au','haut','os','ho'], p:['pay','pee','paix','pet','pe'],
  q:['cu','ku','cul','kyu'], r:['air','aire','erre','er','ere','hair'], s:['es','ess','esse'], t:['tay','tee','the','tes'],
  u:['hue','hu','eu','euh','heu','e'],   /* et réciproquement : Chrome entend souvent « eu » pour « u » */ v:['vay','vee','vais','ve'], w:['double v','double ve','doublev','double you','double u'], x:['ix','iks','ixe','eeks','ex'],
  y:['i grec','y grec','igrec','ygrec','why','grec','grecque','i grecque','y grecque','igrecque','laiterie grecque'], z:['zed','zede','zedd','zet','zeta']
};
var SYL_ALTS = {ma:['maman','mama','mamma']};
var SAY = {le:'le',me:'me',re:'reu',se:'se',fe:'feu',ve:'veu',pe:'peu',te:'te',de:'de',be:'beu',ne:'ne',ru:'rue',mu:'mue',ri:'riz',vi:'vie',li:'lit',di:'dit',ni:'nid'};

function setOf(arr){ var s = new Set(); arr.forEach(function(x){ if (x) s.add(x); }); return s; }
function mkLetter(c){
  return {id:'L:' + c, t:c, say:LETTERS[c], keys:setOf([phonSpan(LETTERS[c])]),
          alts:setOf((LETTER_ALTS[c] || []).map(plain))};
}
function mkSyl(m, say, alts){
  var t = m.replace(/[\[\]]/g, ''); say = say || SAY[t] || t;
  return {id:'S:' + t, t:t, m:m, say:say, keys:setOf([phonSpan(t), phonSpan(say)]), alts:setOf((alts || []).concat(SYL_ALTS[t] || []).map(plain))};
}
function mkSent(t, q, a){
  var words = t.split(' ');
  return {id:'P:' + t, t:t, q:q, a:a, words:words,
          wk:words.map(function(w){ var c = clean(w); return {plain:plain(c), key:phonSpan(c)}; })};
}
function cv(cons, vows){ var r = []; cons.split('').forEach(function(c){ vows.forEach(function(v){ r.push(c + v); }); }); return r; }
var V6 = ['a','i','o','u','e','é'];
function syls(list){ return list.map(function(x){ return Array.isArray(x) ? mkSyl(x[0], x[1], x[2]) : mkSyl(x); }); }

var STAGES = [
  {id:'voy', lvl:1, track:'lire', kind:'letter', title:'Les voyelles', badge:'a e i', need:2, items:'aeiouy'.split('').map(mkLetter)},
  {id:'con1', track:'lire', lvl:1, kind:'letter', title:'Premières consonnes', badge:'l m r', need:2, items:'lmnrsfvj'.split('').map(mkLetter)},
  {id:'con2', track:'lire', lvl:1, kind:'letter', title:'Toutes les consonnes', badge:'b d p', need:2, items:'bcdghkpqtwxz'.split('').map(mkLetter)},
  {id:'syl1', track:'lire', lvl:1, kind:'syl', title:'Syllabes simples', badge:'la mi', need:2, items:syls(cv('lmrsfv', V6))},
  {id:'syl2', track:'lire', lvl:1, kind:'syl', title:'Encore des syllabes', badge:'pa to', need:2, items:syls(cv('ptdbn', V6).concat(['ca','co','ga','go']))},
  {id:'sons', track:'lire', lvl:1, kind:'syl', title:'Les sons ou, on, an, in, oi, ch', badge:'ou on', need:2, items:syls([
    ['l[ou]','loup'],['m[ou]','mou'],['f[ou]','fou'],['s[ou]','sous'],['p[ou]','poux'],['r[ou]','roue'],
    ['b[on]','bon'],['s[on]','son'],['t[on]','thon'],['m[on]','mon'],['l[on]','long'],['r[on]','rond'],
    ['l[an]','lent'],['m[an]','ment'],['v[an]','vent'],['d[an]','dent'],['r[an]','rang'],['t[an]','temps'],
    ['l[in]','lin'],['p[in]','pin'],['v[in]','vin'],['f[in]','fin'],['m[in]','main'],['s[in]','sain'],
    ['m[oi]','moi'],['t[oi]','toi'],['r[oi]','roi'],['l[oi]','loi'],['f[oi]','foi'],['n[oi]','noix'],
    ['[ch]a','chat'],['[ch]é','chez'],['[ch]o','chaud'],['[ch]u','chut'],['[ch][ou]','chou'],['[ch][an]','chant']])},
  {id:'dur', track:'lire', lvl:1, kind:'syl', title:'Syllabes difficiles', badge:'bra sel', need:2, items:syls([
    ['bra','bras'],['bri','brie'],'cra','cri',['dra','drap'],'fra',['fri','frit'],['gra','gras'],['gri','gris'],['gro','gros'],
    'pra',['pri','prix'],'tra','tri',['tro','trop'],'bla','blé','cla','fla',['flo','flot'],['gla','glas'],'plu',
    'bal','sac','lac','mur','sel','col','bol','fil','car','tir','sur','bec'])},
  {id:'ph1', track:'lire', lvl:2, kind:'sent', title:'Petites phrases', badge:'Le chat', need:1, items:[
    mkSent('Le chat dort.', 'Qui dort ?', [['🐱','le chat'],['🐶','le chien'],['🐭','la souris']]),
    mkSent('Papa lit un livre.', 'Que fait papa ?', [['📖','il lit'],['🍳','il cuisine'],['😴','il dort']]),
    mkSent('Léo a un vélo rouge.', 'De quelle couleur est le vélo ?', [['🔴','rouge'],['🔵','bleu'],['🟢','vert']]),
    mkSent('La vache mange de l’herbe.', 'Que mange la vache ?', [['🌿','de l’herbe'],['🍕','une pizza'],['🥕','une carotte']]),
    mkSent('Le soleil brille.', 'Qu’est-ce qui brille ?', [['☀️','le soleil'],['🌙','la lune'],['💡','la lampe']]),
    mkSent('Lili mange une pomme.', 'Que mange Lili ?', [['🍎','une pomme'],['🍌','une banane'],['🍐','une poire']]),
    mkSent('Le poisson est dans l’eau.', 'Où est le poisson ?', [['💧','dans l’eau'],['🌳','dans l’arbre'],['🛏️','dans le lit']]),
    mkSent('Maman a un chapeau.', 'Qui a un chapeau ?', [['👩','maman'],['👨','papa'],['👶','le bébé']]),
    mkSent('Le lapin saute.', 'Que fait le lapin ?', [['🐇','il saute'],['🏊','il nage'],['😴','il dort']]),
    mkSent('Il pleut sur la ville.', 'Quel temps fait-il ?', [['🌧️','il pleut'],['☀️','il fait beau'],['❄️','il neige']]),
    mkSent('Tom joue au ballon.', 'À quoi joue Tom ?', [['⚽','au ballon'],['🪁','au cerf-volant'],['🧩','au puzzle']]),
    mkSent('La souris a peur du chat.', 'De qui la souris a-t-elle peur ?', [['🐱','du chat'],['🐶','du chien'],['🐦','de l’oiseau']]),
    mkSent('Le bébé boit du lait.', 'Que boit le bébé ?', [['🥛','du lait'],['🧃','du jus'],['💧','de l’eau']]),
    mkSent('Le train va vite.', 'Qu’est-ce qui va vite ?', [['🚂','le train'],['🐢','la tortue'],['🐌','l’escargot']])]},
  {id:'ph2', track:'lire', lvl:2, kind:'sent', long:true, title:'Phrases plus longues', badge:'Il pleut', need:1, items:[
    mkSent('Lucas met ses bottes car il pleut. Il saute dans les flaques.', 'Pourquoi Lucas met-il ses bottes ?', [['🌧️','parce qu’il pleut'],['☀️','parce qu’il fait chaud'],['🎉','pour aller à une fête']]),
    mkSent('Le chien de Zoé s’appelle Pilou. Il aime courir dans le jardin.', 'Comment s’appelle le chien ?', [['🐶','Pilou'],['👧','Zoé'],['🐕','Médor']]),
    mkSent('Ce matin, Nina prend le bus pour aller à l’école.', 'Comment Nina va-t-elle à l’école ?', [['🚌','en bus'],['🚗','en voiture'],['🚲','à vélo']]),
    mkSent('Le petit oiseau fait son nid en haut de l’arbre.', 'Où est le nid ?', [['🌳','en haut de l’arbre'],['🏠','sur le toit'],['🌷','dans les fleurs']]),
    mkSent('Pour le goûter, Sami mange une tartine de confiture.', 'Que mange Sami au goûter ?', [['🍞','une tartine'],['🍰','un gâteau'],['🍦','une glace']]),
    mkSent('La nuit, la chouette chasse. Le jour, elle dort.', 'Quand la chouette dort-elle ?', [['☀️','le jour'],['🌙','la nuit'],['🌧️','quand il pleut']]),
    mkSent('Mamie fait un gâteau au chocolat pour l’anniversaire de Jules.', 'Pour qui est le gâteau ?', [['🎂','pour Jules'],['👵','pour Mamie'],['🐱','pour le chat']]),
    mkSent('Il fait froid. Emma met son bonnet et ses gants.', 'Pourquoi Emma met-elle son bonnet ?', [['🥶','il fait froid'],['🌞','il fait chaud'],['🎭','c’est carnaval']]),
    mkSent('Le pêcheur est sur son bateau. Il attrape trois poissons.', 'Combien de poissons attrape-t-il ?', [['3️⃣','trois'],['1️⃣','un'],['5️⃣','cinq']]),
    mkSent('Au zoo, Léa voit une girafe. Elle a un très long cou.', 'Quel animal Léa voit-elle ?', [['🦒','une girafe'],['🐘','un éléphant'],['🦁','un lion']]),
    mkSent('Le soir, papa lit une histoire à Hugo avant de dormir.', 'Quand papa lit-il l’histoire ?', [['🌙','le soir'],['🌅','le matin'],['🍽️','à midi']]),
    mkSent('La tortue marche lentement. Le lièvre court très vite.', 'Qui marche lentement ?', [['🐢','la tortue'],['🐇','le lièvre'],['🐎','le cheval']]),
    mkSent('Dans le jardin, il y a des fleurs rouges et un grand arbre.', 'De quelle couleur sont les fleurs ?', [['🔴','rouges'],['🟡','jaunes'],['🔵','bleues']]),
    mkSent('Tim a perdu sa balle. Il la trouve sous le lit.', 'Où est la balle ?', [['🛏️','sous le lit'],['🪑','sur la chaise'],['📦','dans la boîte']])]},
  {id:'n1', track:'num', lvl:3, kind:'num', title:'Les chiffres de 0 à 9', badge:'0 1 2', need:2, items:range(0, 9).map(mkNum)},
  {id:'n2', track:'num', lvl:3, kind:'num', title:'De 10 à 20', badge:'10 15', need:2, items:range(10, 20).map(mkNum)},
  {id:'n3', track:'num', lvl:3, kind:'num', title:'Les dizaines', badge:'20 30', need:2, items:[20,30,40,50,60,70,80,90].map(mkNum)},
  {id:'n4', track:'num', lvl:3, kind:'num', title:'Jusqu’à 99', badge:'25 54', need:2, items:[21,25,32,35,38,43,47,54,56,61,64,69,71,72,77,80,81,84,88,91,93,95,97,99].map(mkNum)},
  {id:'n5', track:'num', lvl:3, kind:'num', title:'Les centaines', badge:'100 342', need:2, items:[100,101,110,200,205,250,300,342,400,480,500,607,700,815,900,999].map(mkNum)},
  {id:'n6', track:'num', lvl:3, kind:'num', title:'Les milliers', badge:'1 000', need:2, items:[1000,1001,1100,1500,2000,2026,3400,4318,5000,6075,7800,8990,9999].map(mkNum)}
];

/* ---------- Correspondance ---------- */
function expand(words){ return words.map(function(x){ return /^[a-z]$/.test(x) ? LETTERS[x] : x; }).join(' '); }
/* « mimi », « loulou », « B B » : la syllabe ou la lettre dite deux fois compte aussi */
function keyOk(it, k){
  if (!k) return false;
  if (it.keys.has(k)) return true;
  var h = k.length / 2;
  return k.length % 2 === 0 && k.slice(0, h) === k.slice(h) && it.keys.has(k.slice(0, h));
}
function matchItem(it, cands){
  for (var n = 0; n < cands.length; n++) {
    var c = clean(cands[n]); if (!c) continue;
    /* « FF », « uu » : la même lettre répétée en un seul mot compte comme cette lettre */
    var w = c.split(' ').map(function(x){ return /^([a-z])\1+$/.test(x) ? x[0] : x; });
    /* réciter l'alphabet ou une longue phrase ne compte pas ; répéter la même lettre, si */
    var singles = {}; w.forEach(function(x){ if (x.length === 1) singles[x] = 1; });
    if (w.length > 6 || Object.keys(singles).length > 2) continue;
    for (var i = 0; i < w.length; i++) for (var L = 1; L <= 3 && i + L <= w.length; L++) {
      var span = w.slice(i, i + L);
      if (it.alts.has(plain(span.join(' ')))) return true;
      if (keyOk(it, span.map(phonWord).join(''))) return true;
      if (keyOk(it, phonSpan(expand(span)))) return true;
    }
  }
  return false;
}
function lev(a, b){
  var m = a.length, n = b.length, d = [], i, j;
  for (i = 0; i <= m; i++) { d[i] = [i]; }
  for (j = 1; j <= n; j++) d[0][j] = j;
  for (i = 1; i <= m; i++) for (j = 1; j <= n; j++)
    d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
  return d[m][n];
}
function similar(a, b){
  if (!b) return false;
  if (a.plain === b.plain || a.key === b.key) return true;
  return Math.max(a.key.length, b.key.length) >= 4 && lev(a.key, b.key) <= 1;
}
function matchSentence(it, text){
  var heard = clean(text).split(' ').filter(Boolean).map(function(w){ return {plain:plain(w), key:phonWord(w)}; });
  var hits = it.wk.map(function(){ return false; }), j = 0;
  it.wk.forEach(function(e, i){
    if (!e.key && !e.plain) { hits[i] = true; return; }
    for (var k = j; k < Math.min(heard.length, j + 4); k++) {
      if (similar(e, heard[k])) { hits[i] = true; j = k + 1; return; }
      var h2 = heard[k + 1];
      if (h2 && similar(e, {plain:heard[k].plain + h2.plain, key:heard[k].key + h2.key})) { hits[i] = true; j = k + 2; return; }
    }
  });
  return hits;
}
function needHits(n){ return n <= 2 ? n : Math.max(2, Math.round(n * 0.7)); }
function shuffle(a){ a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

var STICKERS = [['🦊','le renard'],['🐼','le panda'],['🦁','le lion'],['🐸','la grenouille'],['🐙','la pieuvre'],['🦄','la licorne'],['🐢','la tortue'],['🦉','la chouette'],['🐬','le dauphin'],['🐝','l’abeille'],['🦋','le papillon'],['🐧','le manchot'],['🐨','le koala'],['🦒','la girafe'],['🐘','l’éléphant'],['🦓','le zèbre'],['🐳','la baleine'],['🦔','le hérisson'],['🐿️','l’écureuil'],['🦜','le perroquet'],['🐞','la coccinelle'],['🦩','le flamant rose'],['🐻','l’ours'],['🐰','le lapin'],['🐯','le tigre'],['🦦','la loutre'],['🐌','l’escargot'],['🦀','le crabe'],['🐠','le poisson'],['🦖','le dinosaure']];
var AVATARS = ['🦊','🐼','🐸','🦁','🐰','🐻','🦄','🐯','🐙','🦉'];

return {clean:clean, plain:plain, phonWord:phonWord, phonSpan:phonSpan, LETTERS:LETTERS, STAGES:STAGES, matchItem:matchItem, numWords:numWords, parseNum:parseNum, matchNumber:matchNumber,
        matchSentence:matchSentence, needHits:needHits, shuffle:shuffle, STICKERS:STICKERS, AVATARS:AVATARS};
})();
