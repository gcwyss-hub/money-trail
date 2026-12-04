/* Money Trail, part four: Mindset. A 30-day practice for how you feel about money and the rest of life.
   Each morning you read how you choose to feel, what you choose to believe and what you do, as if it is already true.
   Every 2 hours or so you check in on how you felt. A short script helps let a heavy feeling go, and the lessons sit close by.
   The ideas come from a talk on habits of mind, put here in plain words. Everything stays on this phone and nothing is sent anywhere.
   The main script calls window.MoneyTrailMind(api) once and uses what it returns. */
window.MoneyTrailMind = function(A){
'use strict';
var h = A.h, icon = A.icon, card = A.card, state = A.state, today = A.today, addDays = A.addDays, daysBetween = A.daysBetween, toDate = A.toDate, money0 = A.money0;
var ISO = /^\d{4}-\d\d-\d\d$/;
function S(){ return state.settings; }
function blank(){ return {start:'', done:[], area:'money', areas:{}, checks:[], wins:[]}; }
function M(){ var m = S().mind; if (!m || typeof m !== 'object') m = S().mind = blank(); return m; }
function save(msg){ A.saveSettings(); if (msg) A.toast(msg); A.later(); }
function str(v, n){ return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n); }
function copy(o){ return JSON.parse(JSON.stringify(o)); }
function btn(text, fn, cls){ return h('button', {type:'button', class:'btn ' + (cls || 'ghost small'), text:text, onclick:fn}); }
function plainTile(ic){ var t = h('span', {class:'tile sm plain'}); t.append(icon(ic)); return t; }
function dayNo(d){ return Math.floor(toDate(d).getTime() / 864e5 + 0.5); }
function ymdOf(ms){ return A.ymd(new Date(ms)); }
function clock(ms){ return new Date(ms).toLocaleTimeString('en-CA', {hour:'numeric', minute:'2-digit'}); }
function seg(opts, value, fn){ var b = h('div', {class:'segs mini', role:'group'}); b.style.gridTemplateColumns = 'repeat(' + opts.length + ',minmax(0,1fr))'; opts.forEach(function(o){ b.append(h('button', {type:'button', 'aria-pressed':String(o[0] === value), text:o[1], onclick:function(){ fn(o[0]); }})); }); return b; }

/* ---------- what is in it ---------- */
var AREAS = [['money', 'Money'], ['work', 'Work'], ['health', 'Health'], ['people', 'People']];
/* Examples to start from. Each line is [what you feel or believe now, its opposite]. Only the opposite is read each morning. */
var START = {
  money:{goal:'',
    feel:[['Frustrated', 'Relaxed'], ['Short of money', 'Abundant'], ['Worried', 'Calm and sure'], ['Behind', 'Proud of what I do each day']],
    bel:[['The less money I have, the less I am worth', 'What I do each day is my success, not my balance'], ['Nobody is backing me', 'The world is on my side and chances keep coming'], ['It never works out for me', 'Every no brings me closer to the next yes']],
    act:['Wake up knowing what today is for', 'Open my numbers here without fear', 'Follow up with every customer I promised', 'Say yes to small deals and small chances', 'Learn one thing that makes me better at selling']},
  work:{goal:'',
    feel:[['Desperate', 'Excited to work'], ['Doubting myself', 'Clear and confident'], ['I will do it later', 'Ready, I do it now']],
    bel:[['The boss or the market is unfair', 'I grow no matter who is around me'], ['I will probably fail, so why try', 'Most tries fail, and going for it is still worth it']],
    act:['Know my top 3 for the day before I start', 'Make the calls I do not feel like making', 'Ask for honest feedback and thank people for it']},
  health:{goal:'',
    feel:[['Tired', 'Full of energy'], ['Restless on my own', 'At ease in my own company']],
    bel:[['I never stick to it', 'I am someone who shows up for my body']],
    act:['Move my body, even for 10 minutes', 'Drink water and eat real food', 'Take some quiet time alone, no phone']},
  people:{goal:'',
    feel:[['Doubting people', 'Trusting'], ['Guilty when they struggle', 'Loving and at peace about them']],
    bel:[['Their struggle is my fault', 'They are on their own path, and I support them']],
    act:['Call someone I love', 'Say yes to plans', 'Forgive one small thing today']}
};
var GOOD = [['calm', 'Calm'], ['excited', 'Excited'], ['grateful', 'Grateful'], ['confident', 'Confident'], ['clear', 'Clear'], ['happy', 'Happy'], ['proud', 'Proud'], ['focused', 'Focused']];
var HARD = [['frustrated', 'Frustrated'], ['worried', 'Worried'], ['doubt', 'Doubting'], ['guilty', 'Guilty'], ['lack', 'Short of money'], ['angry', 'Angry'], ['lazy', 'Putting it off'], ['sad', 'Sad'], ['stressed', 'Stressed'], ['lonely', 'Lonely']];
var FEEL = {}; GOOD.forEach(function(f){ FEEL[f[0]] = {n:f[1], g:true}; }); HARD.forEach(function(f){ FEEL[f[0]] = {n:f[1], g:false}; });
var SHIFT = {
  frustrated:'Frustration is a habit, not a fact. Stand up, breathe out slowly 5 times, then pick one small thing you can finish in 10 minutes.',
  worried:'Worry rehearses the worst. Write down the one next step you control, do it, and trust the rest.',
  doubt:'Doubt now and then is normal. Doubt all day stops you deciding. Make one decision you have been putting off, even a small one.',
  guilty:'Own it, fix what you can, then let it go. Guilt carried for days helps nobody, you included.',
  lack:'Name 3 things you already have. What you do today is your success, not what is in the account.',
  angry:'Move it out of your body first: a fast walk or 20 push-ups. Then decide what you want, not who is wrong.',
  lazy:'Do the smallest first step for 2 minutes. Action brings the feeling, not the other way round.',
  sad:'Be kind to yourself. Call someone you love, or put on a song that lifts you.',
  stressed:'Breathe in for 4 and out for 6, five times. Then write your top 3 and drop the rest for today.',
  lonely:'Reach out to one person now: a text, a call, a quick hello.'
};
var RELEASE = [['guilty', 'this guilt'], ['doubt', 'this doubt'], ['frustrated', 'this frustration'], ['worried', 'this worry'], ['lack', 'this feeling of not enough'], ['angry', 'this anger'], ['sad', 'this sadness']];
var LESSONS = [
  ['Wake up clear', 'Know who you are, what you want and what today is for. Clarity beats busy.'],
  ['Expect to fail, go anyway', 'Most tries will not work. Decide the goal is worth it, then keep going anyway.'],
  ['A feeling is not a pattern', 'Feeling bad once is normal. Feeling it most of the day is a pattern, and patterns shape your results.'],
  ['Useful beats true', 'Do not ask whether a belief is true. Ask whether it helps you take good action today.'],
  ['You are not your balance', 'What you do each day is your success. Collect proof of it daily, even small wins.'],
  ['Not enough makes you small', 'Running on “not enough” makes you act scared and lose more. Notice what is already working.'],
  ['Stop solving, start evolving', 'Real growth is the same problem met with a new reaction. Change you first and the situation follows.'],
  ['Say yes', 'A habit of no blocks good things. Say yes to small chances; the big ones come through the same door.'],
  ['The next level, not the dream number', 'If you make 10, aim for 20, not 1,000. Win this month, then raise it.'],
  ['Act before the proof', 'Behave like it is already true before the evidence shows up. The evidence follows the actions.'],
  ['Guilt for minutes, not months', 'Own the mistake, fix what you can and move on. Carrying it helps nobody.'],
  ['Decide faster', 'Doubt as a habit fogs every choice. Decide, watch what happens, and adjust.'],
  ['Pain is not punishment', 'Hard things done for something you love feel worth it. Choose work you would push through pain for.'],
  ['Small shifts, every day', 'One round moves you a degree. Thirty days of small shifts is a big change.'],
  ['Six focused months', 'People expect too much from one month and too little from a year. Six focused months can change everything.']
];
var QS = [
  'A reporter asks how you sold your best month ever. What did you do in week one?',
  'Why did you call that customer back when everyone else gave up?',
  'You just paid off every card. What changed in how you spend?',
  'What does your morning look like on your best days?',
  'What did you say yes to this year that changed things?',
  'How do you stay calm when a deal falls apart?',
  'You hit your savings goal early. What was the trick?',
  'What would you tell yourself from a year ago?',
  'Why do customers come back to you instead of the next dealer?',
  'What do you do the day after a bad day?',
  'How do you decide what is worth your money?',
  'What did you learn from the last deal you lost?',
  'You doubled your income. What did you stop doing?',
  'Who do you thank for where you are, and why?',
  'What is one habit you would never give up?',
  'How do you handle a no?',
  'What does a great day look like, hour by hour?',
  'Why did you take the risk when others played it safe?',
  'What are you proud of that nobody sees?',
  'What does rich mean to you, other than money?',
  'How do you treat people when you are under pressure?',
  'What is the next level for you, in one sentence?',
  'What did you do today that future you will thank you for?',
  'If you could only work 4 hours a day, what would you keep?',
  'What story about money did you grow up with, and is it useful?',
  'How do you pick yourself up after a slow week?',
  'What was the one call that changed your career?',
  'Why do you keep going when it is hard?',
  'What would you do this week if you knew you could not fail?',
  'What does the best version of you do at 9 pm?'
];

/* ---------- settings: one exact shape ---------- */
function pairs(l){ return (Array.isArray(l) ? l : []).filter(Array.isArray).map(function(p){ return [str(p[0], 80), str(p[1], 120)]; }).filter(function(p){ return p[1]; }).slice(0, 12); }
function norm(d){
  var m = d.mind; if (!m || typeof m !== 'object') { delete d.mind; return; }
  var o = blank(), cut = Date.now() - 62 * 864e5;
  o.start = ISO.test(m.start) ? m.start : '';
  o.done = Array.isArray(m.done) ? m.done.filter(function(x, i, a){ return ISO.test(x) && a.indexOf(x) === i; }).sort().slice(-400) : [];
  o.area = AREAS.some(function(a){ return a[0] === m.area; }) ? m.area : 'money';
  if (m.areas && typeof m.areas === 'object') AREAS.forEach(function(a){ var x = m.areas[a[0]]; if (!x || typeof x !== 'object') return; o.areas[a[0]] = {goal:str(x.goal, 120), feel:pairs(x.feel), bel:pairs(x.bel), act:(Array.isArray(x.act) ? x.act : []).map(function(s){ return str(s, 120); }).filter(Boolean).slice(0, 12)}; });
  o.checks = Array.isArray(m.checks) ? m.checks.filter(function(c){ return c && typeof c.t === 'number' && c.t > cut && FEEL[c.f]; }).slice(-600).map(function(c){ return {t:c.t, f:c.f}; }) : [];
  o.wins = Array.isArray(m.wins) ? m.wins.filter(function(w){ return w && ISO.test(w.d) && str(w.w, 140); }).slice(-200).map(function(w){ return {d:w.d, w:str(w.w, 140)}; }) : [];
  d.mind = o;
}
function area(k){ var a = M().areas[k]; return a ? copy(a) : copy(START[k]); }

/* ---------- the 30 days ---------- */
function run(){
  var m = M(), t = today(); if (!m.start) return null;
  var ds = {}, flags = [], got = 0, i, d, streak = 0;
  m.done.forEach(function(x){ ds[x] = 1; });
  for (i = 0; i < 30; i++) { d = addDays(m.start, i); if (ds[d]) got++; flags.push(ds[d] ? (d === t ? 'on now' : 'on') : d > t ? 'ahead' : d === t ? 'now' : ''); }
  d = ds[t] ? t : addDays(t, -1); while (ds[d]) { streak++; d = addDays(d, -1); }
  var n = daysBetween(m.start, t) + 1;
  return {n:n, got:got, flags:flags, streak:streak, over:n > 30, readToday:!!ds[t]};
}
function dots30(flags){ var w = h('span', {class:'mdots', 'aria-hidden':'true'}); flags.forEach(function(f){ w.append(h('i', {class:f || null})); }); return w; }
/* A next step for money: about a fifth more than what came in over the last 30 days. Worked out here, never stored or sent. */
function moneyStep(){
  var since = addDays(today(), -30), n = 0;
  A.real().forEach(function(x){ if (x.f === 'in' && !x.x && !x.pb && x.d >= since) n += x.m != null ? x.m : x.a; });
  if (!(n >= 100)) return '';
  return 'Bring in ' + money0(Math.ceil(n * 1.2 / 100) * 100) + ' in the next 30 days';
}
function checksOn(d){ return M().checks.filter(function(c){ return ymdOf(c.t) === d; }); }
function goodShare(days){
  var since = addDays(today(), -(days - 1)), l = M().checks.filter(function(c){ return ymdOf(c.t) >= since; }); if (!l.length) return null;
  var g = l.filter(function(c){ return FEEL[c.f].g; }).length; return {g:g, n:l.length, pct:Math.round(g / l.length * 100)};
}

/* ---------- the card on Overview ---------- */
function mindCard(){
  if (A.demo() || A.loading()) return null;
  var t = today(), r = run(), L = LESSONS[dayNo(t) % LESSONS.length];
  var c = card('mind', 'Mindset', r && !r.over ? h('span', {text:'Day ' + r.n + ' of 30'}) : null);
  if (!r) {
    c.append(h('p', {class:'mind-lead', text:'30 days to change how you feel about money, and the rest of life.'}),
      h('p', {class:'hint', text:'Each morning, read how you choose to feel, what you believe and what you do, as if it is already true. Check in on how you feel every 2 hours. That is the whole practice.'}),
      thought(L),
      h('div', {class:'btns'}, btn('Start today', morning, 'small'), btn('Check in', checkIn)));
    return wrap(c);
  }
  if (r.over) c.append(h('p', {class:'mind-lead', text:'Your 30 days are done: ' + r.got + ' of 30 mornings.'}), h('p', {class:'hint', text:'Keep what worked. Start another 30 days for the next level, or a new area.'}));
  else c.append(h('div', {class:'mind-run'}, dots30(r.flags), h('span', {class:'hint', text:r.got + ' of 30 mornings' + (r.streak > 1 ? ' · ' + r.streak + ' in a row' : '')})));
  c.append(thought(L));
  var tc = checksOn(t), last = tc[tc.length - 1], line = 'No check-in yet today.', gs = goodShare(7);
  if (last) { var nx = last.t + 2 * 36e5; line = 'Last check-in ' + clock(last.t) + ', ' + FEEL[last.f].n.toLowerCase() + '. ' + (nx > Date.now() ? 'Next around ' + clock(nx) + '.' : 'Time for the next one.'); }
  c.append(h('p', {class:'hint', text:line + (gs && gs.n >= 3 ? ' Last 7 days: ' + gs.pct + '% good.' : '')}));
  c.append(h('div', {class:'btns'},
    r.over ? btn('Start another 30 days', function(){ M().start = ''; save(); morning(); }, 'small') : r.readToday ? h('span', {class:'pill good'}, icon('sun'), 'Read today') : btn('Morning read', morning, 'small'),
    btn('Check in', checkIn), btn('Let it go', function(){ release(); })));
  return wrap(c);
}
function thought(L){ return h('div', {class:'mind-thought'}, h('b', {text:L[0]}), h('span', {text:L[1]}), A.link('More lessons', lessons)); }
function wrap(c){ return h('div', {class:'grid', style:'margin-bottom:14px'}, c); }

/* ---------- sheets ---------- */
function dialog(id, title){
  var dl = h('dialog', {id:id, class:'more-sheet mind-sheet', 'aria-labelledby':id + 'T'}), body = h('div', {class:'sheet-b'});
  function close(){ if (dl.close) dl.close(); else dl.removeAttribute('open'); }
  dl.addEventListener('click', function(ev){ if (ev.target === dl) close(); });
  dl.append(h('div', {class:'sheet'}, h('div', {class:'sheet-h'}, h('h2', {id:id + 'T', text:title}), h('button', {type:'button', class:'iconbtn', 'aria-label':'Close', onclick:close}, icon('close'))), body));
  document.body.append(dl);
  return {el:dl, body:body, close:close, open:function(){ if (dl.showModal) { if (!dl.open) dl.showModal(); } else dl.setAttribute('open', ''); body.scrollTop = 0; }};
}
function block(title, list, empty){ return h('div', {class:'mind-block'}, h('h3', {class:'sub-h', text:title}), list.length ? h('ul', null, list.map(function(s){ return h('li', {text:s}); })) : h('p', {class:'hint', text:empty || 'Nothing here yet. Tap Edit my lists.'})); }

/* The morning read: one area at a time, only the side you chose. */
var mdlg = null;
function morning(){
  if (!mdlg) mdlg = dialog('mindAm', 'Morning read');
  var m = M(), k = m.area, a = area(k), b = mdlg.body, t = today(), r = run(), step = a.goal || (k === 'money' ? moneyStep() : '');
  b.textContent = '';
  b.append(seg(AREAS, k, function(v){ M().area = v; save(); morning(); }),
    h('p', {class:'hint', text:'Read it slowly, as if it is already true. Out loud if you can.'}));
  if (step) b.append(block(a.goal ? 'My next step' : 'My next step (a suggestion)', [step]));
  b.append(block('I feel', a.feel.map(function(p){ return p[1]; })), block('I believe', a.bel.map(function(p){ return p[1]; })), block('I do, as if it is already true', a.act),
    h('div', {class:'insight'}, plainTile('chat'), h('div', null, h('h3', {text:'Today’s question'}), h('p', {text:QS[dayNo(t) % QS.length]}), h('p', {class:'hint', style:'margin-top:4px', text:'Answer it in your head, as if a tough interviewer asked you.'}))),
    h('p', {class:'mind-yes', text:'Today, say yes to the small chances.'}),
    h('div', {class:'btns'}, r && r.readToday ? h('span', {class:'pill good'}, icon('sun'), 'Done for today') : h('button', {type:'button', class:'btn', text:'Done for today', onclick:markRead}), btn('Edit my lists', function(){ edit(k); })));
  mdlg.open();
}
function markRead(){
  var m = M(), t = today();
  if (!m.start || daysBetween(m.start, t) >= 30) m.start = t;
  if (m.done.indexOf(t) < 0) m.done.push(t);
  m.done = m.done.slice(-400);
  var r = run(); save(); mdlg.close();
  A.toast(r.got >= 30 ? 'That is 30 mornings. Well done.' : 'Day ' + r.n + ' done.' + (r.streak > 1 ? ' ' + r.streak + ' in a row.' : '') + ' See you tomorrow.');
}

/* Editing the lists: what is true now on the left, what you choose on the right. */
var edlg = null;
function lineList(list, two, l1, l2){
  var rows = h('div', {class:'stack'});
  function row(p){
    var a = two ? h('input', {type:'text', maxlength:'80', value:p[0], placeholder:l1, 'aria-label':l1}) : null;
    var b = h('input', {type:'text', maxlength:'120', value:two ? p[1] : p, placeholder:l2, 'aria-label':l2});
    var r = h('div', {class:two ? 'mind-pair' : 'mind-one'}, a, two ? h('span', {class:'mind-to', 'aria-hidden':'true', text:'→'}) : null, b, h('button', {type:'button', class:'iconbtn sm', 'aria-label':'Remove this line', onclick:function(){ r.remove(); }}, icon('close')));
    r._get = function(){ return two ? [str(a.value, 80), str(b.value, 120)] : str(b.value, 120); };
    rows.append(r);
  }
  list.forEach(row); if (!list.length) row(two ? ['', ''] : '');
  return {el:h('div', {class:'stack'}, rows, h('button', {type:'button', class:'linkbtn', style:'align-self:flex-start', text:'Add a line', onclick:function(){ row(two ? ['', ''] : ''); var i = rows.lastChild.querySelector('input'); if (i) i.focus(); }})),
    get:function(){ return [].map.call(rows.children, function(r){ return r._get(); }).filter(function(p){ return two ? p[1] : p; }).slice(0, 12); }};
}
function edit(k){
  if (!edlg) edlg = dialog('mindEdit', 'My lists');
  var a = area(k), b = edlg.body, name = AREAS.filter(function(x){ return x[0] === k; })[0][1], sug = k === 'money' ? moneyStep() : '';
  var goal = h('input', {type:'text', id:'mindGoal', maxlength:'120', value:a.goal, placeholder:sug ? 'e.g. ' + sug : 'The next level, not the dream number', autocomplete:'off'});
  var feel = lineList(a.feel, true, 'What I feel now', 'What I choose instead'), bel = lineList(a.bel, true, 'What I believe now', 'What I choose to believe'), act = lineList(a.act, false, '', 'What I would do if it were already true');
  b.textContent = '';
  b.append(h('p', {class:'hint', text:name + '. On the left, write what is true for you now. On the right, write its opposite. Only the right side is read each morning.'}),
    A.fieldBox('My next step', goal), h('p', {class:'hint', style:'margin-top:-8px', text:'Pick the next level, not the dream. If you make 10, aim for 20, not 1,000.'}),
    h('h3', {class:'sub-h', text:'Feelings'}), feel.el, h('h3', {class:'sub-h', text:'Beliefs'}), bel.el, h('h3', {class:'sub-h', text:'What I do'}), act.el,
    h('div', {class:'btns'}, h('button', {type:'button', class:'btn', text:'Save', onclick:function(){
      M().areas[k] = {goal:str(goal.value, 120), feel:feel.get(), bel:bel.get(), act:act.get()}; save('Saved. It is in your morning read.'); edlg.close(); if (mdlg && mdlg.el.open) morning(); }}),
      btn('Put back the examples', function(){ delete M().areas[k]; save(); edit(k); })));
  edlg.open();
}

/* Check in: how the last 2 hours felt, a way to shift a hard feeling, and proof of the day. */
var cdlg = null;
function chipRow(list, fn){ return h('div', {class:'chips mind-chips'}, list.map(function(f){ return h('button', {type:'button', class:'chip', text:f[1], onclick:function(){ fn(f[0]); }}); })); }
function checkIn(){
  if (!cdlg) cdlg = dialog('mindCheck', 'Check in');
  var b = cdlg.body, out = h('div', {class:'stack', 'aria-live':'polite'}), dayBox = h('div', {class:'stack'});
  function pick(f){
    var m = M(); m.checks.push({t:Date.now(), f:f}); m.checks = m.checks.slice(-600); save();
    out.textContent = '';
    if (FEEL[f].g) out.append(h('p', {class:'pput', text:'Good. Notice what made it feel that way, and do more of it.'}));
    else out.append(h('div', {class:'insight'}, plainTile('up'), h('div', null, h('h3', {text:'Shift it'}), h('p', {text:SHIFT[f]}),
      h('div', {class:'btns', style:'margin-top:8px'}, btn('Read my list', function(){ cdlg.close(); morning(); }), RELEASE.some(function(x){ return x[0] === f; }) ? btn('Let it go', function(){ cdlg.close(); release(f); }) : null))));
    drawDay();
  }
  function drawDay(){
    var t = today(), tc = checksOn(t), gs = goodShare(7), wins = M().wins.slice(-4).reverse(), inp = h('input', {type:'text', maxlength:'140', placeholder:'Sold one, got up on time, called back…', 'aria-label':'One thing you did well today', autocomplete:'off'});
    var f = h('form', {class:'owe-add mind-win'}, inp, h('button', {type:'submit', class:'btn ghost small', text:'Add'}));
    f.addEventListener('submit', function(ev){ ev.preventDefault(); var w = str(inp.value, 140); if (!w) return; M().wins.push({d:today(), w:w}); M().wins = M().wins.slice(-200); save('Kept. That is proof.'); drawDay(); });
    dayBox.textContent = '';
    dayBox.append(h('h3', {class:'sub-h', text:'Today'}), tc.length ? h('div', {class:'mind-checks'}, tc.map(function(c){ return h('span', {class:FEEL[c.f].g ? 'g' : 'b', text:clock(c.t) + ' ' + FEEL[c.f].n.toLowerCase()}); })) : h('p', {class:'hint', text:'No check-ins yet today.'}),
      gs && gs.n >= 3 ? h('p', {class:'hint', text:'Last 7 days: ' + gs.pct + '% good, from ' + gs.n + ' check-ins. Over 30 days, aim for mostly good.'}) : null,
      h('h3', {class:'sub-h', text:'Proof of the day'}), h('p', {class:'hint', style:'margin-top:-4px', text:'One thing you did well. Your success is what you do, not your balance.'}), f,
      wins.length ? h('ul', {class:'mind-wins'}, wins.map(function(w){ return h('li', null, h('span', {text:w.w}), h('small', {text:w.d === t ? 'today' : toDate(w.d).toLocaleDateString('en-CA', {month:'short', day:'numeric'})})); })) : null,
      h('p', {class:'hint', text:'Money Trail cannot buzz your phone. For a nudge every 2 hours, set repeating alarms or reminders on your iPhone.'}));
  }
  b.textContent = '';
  b.append(h('p', {class:'mind-lead', text:'How have the last 2 hours felt, mostly?'}),
    h('div', {class:'stack'}, h('span', {class:'hint', text:'Good'}), chipRow(GOOD, pick)), h('div', {class:'stack'}, h('span', {class:'hint', text:'Hard'}), chipRow(HARD, pick)), out, dayBox);
  drawDay(); cdlg.open();
}

/* Let it go: a short script to read, hand on heart. */
var rdlg = null;
function release(f){
  if (!rdlg) rdlg = dialog('mindLet', 'Let it go');
  var pick = RELEASE.filter(function(x){ return x[0] === f; })[0] || RELEASE[0], w = pick[1], b = rdlg.body;
  b.textContent = '';
  b.append(h('p', {class:'hint', text:'Hand on your heart. Think of what is weighing on you, then read each line slowly, out loud if you can.'}),
    h('div', {class:'chips mind-chips'}, RELEASE.map(function(x){ return h('button', {type:'button', class:'chip', 'aria-pressed':String(x[0] === pick[0]), text:FEEL[x[0]].n, onclick:function(){ release(x[0]); }}); })),
    h('ol', {class:'mind-script'}, [
      'I take full responsibility for ' + w + '.',
      'It lives in me. What I make of what happened is up to me.',
      'I am sorry I blamed it on the situation.',
      'I am sorry I stayed stuck in it instead of letting it go.',
      'Please forgive me. Letting it go may not change them, but it will change me.',
      'What can go wrong if I let it go?',
      'Thank you. I give myself permission to grow past ' + w + '.',
      'I have carried it long enough. It is time to grow in every part of my life.',
      'I love the people in my life enough to trust they will find their way.',
      'I am sorry. Please forgive me. Thank you. I love you.'
    ].map(function(l){ return h('li', {text:l}); })),
    h('p', {class:'mind-lead', text:'Now think of it again. How does it feel?'}),
    h('div', {class:'btns'}, btn('Lighter', function(){ rdlg.close(); A.toast('Good. Do it again tomorrow. Each round shifts it a little.'); }, 'small'), btn('About the same', function(){ rdlg.close(); A.toast('That is normal. One round moves it a degree. Five minutes a day for 30 days moves it a lot.'); })));
  rdlg.open();
}

/* The lessons, and how the 30 days work. */
var ldlg = null;
function lessons(){
  if (!ldlg) ldlg = dialog('mindLearn', 'What to remember');
  var b = ldlg.body; b.textContent = '';
  b.append(h('div', {class:'mind-lessons'}, LESSONS.map(function(l){ return h('div', {class:'mind-lesson'}, h('b', {text:l[0]}), h('p', {text:l[1]})); })),
    h('h3', {class:'sub-h', text:'The 30 days'}),
    h('ol', {class:'mind-steps'}, ['Pick one area: money, work, health or people.', 'Write the next step you want there. The next level, not the dream number.', 'Write what you feel and believe now, and the opposite of each.', 'Write what you would do every day if it were already true.', 'Each morning, read the opposites and the actions. Tap Done.', 'Every 2 hours, check in on how you felt. If it was hard, shift it.', 'Say yes to the chances that come. You have been rehearsing for them.'].map(function(s){ return h('li', {text:s}); })),
    h('p', {class:'hint', text:'Ideas from a talk on habits of mind, put in plain words. Use what helps and leave the rest.'}),
    h('div', {class:'btns'}, btn('Morning read', function(){ ldlg.close(); morning(); }, 'small')));
  ldlg.open();
}

/* ---------- lines shown around the app ----------
   His own chosen beliefs, feelings, actions and goals from all four areas (or the examples until he edits them),
   plus the lesson titles. Only the side he chose is ever shown, never what it replaces. */
var lastLine = '';
function areaOf(k){ var m = S().mind, a = m && m.areas && m.areas[k]; return a || START[k]; }
function pool(){
  var out = [];
  AREAS.forEach(function(ar){ var x = areaOf(ar[0]);
    if (x.goal) out.push(['My goal', x.goal]);
    (x.bel || []).forEach(function(p){ if (p && p[1]) out.push(['I believe', p[1]]); });
    (x.feel || []).forEach(function(p){ if (p && p[1]) out.push(['I feel', p[1]]); });
    (x.act || []).forEach(function(s){ if (s) out.push(['Today I', s]); }); });
  LESSONS.forEach(function(L){ out.push(['Remember', L[0]]); });
  return out;
}
function line(){ var p = pool(), i = 0, n = 0; if (!p.length) return null; do { i = Math.floor(Math.random() * p.length); } while (p.length > 1 && p[i][1] === lastLine && ++n < 8); lastLine = p[i][1]; return {tag:p[i][0], text:p[i][1], say:sayIt(p[i][0], p[i][1])}; }
/* the same line as one sentence, for the strip and the Saved message */
function sayIt(tag, t){ if (tag === 'I feel') return 'I feel ' + (/^I\b/.test(t) || !/^[A-Z][a-z]/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1)); if (tag === 'My goal') return 'My goal: ' + t; return t; }

return {line:line, norm:norm, card:mindCard, morning:morning, checkIn:checkIn, release:release, lessons:lessons};
};
