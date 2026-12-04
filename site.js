/* Money Trail on its own site.
   Stands in for what the Claude page used to give: no account storage (everything stays in this
   browser, so the page saves on the device), and the chat runs on the owner's own Anthropic API key,
   kept only on this device. Also: backup and restore, and the Home Screen colour bar. */
(function(){
  var KEY = 'moneytrail.key', MODEL = 'moneytrail.model', LAST = 'moneytrail.lastBackup', DATA = 'moneytrail.v1';
  function get(k){ try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v){ try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } }

  /* ---------- the chat: the owner's own key ---------- */
  var MODELS = [
    {id:'claude-opus-5-5', name:'Opus 5.5: best answers', note:'Roughly 2 to 5 cents a question.'},
    {id:'claude-haiku-5-5', name:'Haiku 5.5: cheapest', note:'Well under 1 cent a question.'}
  ];
  function model(){ var m = get(MODEL); return MODELS.some(function(x){ return x.id === m; }) ? m : MODELS[0].id; }
  function setModel(id){ return set(MODEL, id); }
  function hasKey(){ return !!get(KEY); }
  function keyEnd(){ var k = get(KEY); return k ? k.slice(-4) : ''; }
  function saveKey(k){ k = String(k || '').trim(); if (!/^sk-ant-[A-Za-z0-9_\-]{20,}$/.test(k)) return false; return set(KEY, k); }
  function removeKey(){ return set(KEY, null); }

  var aiP = null;
  function loadAI(){
    if (!aiP) aiP = new Promise(function(res, rej){
      var s = document.createElement('script'); s.src = 'ai.js?v=1'; s.async = true;
      s.onload = function(){ if (window.MoneyTrailAI) res(window.MoneyTrailAI); else { aiP = null; rej(); } };
      s.onerror = function(){ aiP = null; s.remove(); rej(); };
      document.head.append(s);
    });
    return aiP;
  }
  function fail(code){ var e = new Error(code); e.code = code; return e; }
  function sample(messages, opts){
    var k = get(KEY); if (!k) return Promise.reject(fail('no_key'));
    return loadAI().then(function(ai){ return ai.sample(messages, Object.assign({}, opts, {key:k, model:model()})); }, function(){ throw fail('offline'); });
  }
  sample.limits = function(){ return Promise.resolve({tools:true, images:{maxCount:4}}); };
  /* The page asks for 'db' (none here, so it saves on this device) and 'sample' (the chat). */
  window.claude = {use:function(name){ return Promise.resolve(name === 'sample' ? sample : null); }};

  /* ---------- backup and restore ---------- */
  function stamp(d){ function p(n){ return (n < 10 ? '0' : '') + n; } return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  function count(months){ var n = 0; Object.keys(months || {}).forEach(function(m){ n += Object.keys(months[m] || {}).length; }); return n; }
  function backup(){
    var o = null; try { o = JSON.parse(get(DATA) || 'null'); } catch (e) {}
    if (!o || !o.months) return Promise.resolve('empty');
    var now = new Date(), name = 'money-trail-backup-' + stamp(now) + '.json';
    var text = JSON.stringify({app:'Money Trail', version:1, saved:now.toISOString(), months:o.months, settings:o.settings || null});
    function done(how){ set(LAST, now.toISOString()); return how; }
    function download(){
      var url = URL.createObjectURL(new Blob([text], {type:'application/json'})), a = document.createElement('a');
      a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(url); }, 5000);
      return done('saved');
    }
    var file = null; try { file = new File([text], name, {type:'application/json'}); } catch (e) {}
    if (file && navigator.canShare && navigator.canShare({files:[file]})) {
      return navigator.share({files:[file], title:'Money Trail backup'}).then(function(){ return done('shared'); }, function(e){ return e && e.name === 'AbortError' ? 'cancelled' : download(); });
    }
    return Promise.resolve(download());
  }
  function readBackup(text){
    var o = JSON.parse(text);
    if (!o || typeof o !== 'object' || !o.months || typeof o.months !== 'object' || Array.isArray(o.months)) throw new Error('not a backup');
    return {months:o.months, settings:o.settings && typeof o.settings === 'object' ? o.settings : null, saved:typeof o.saved === 'string' ? o.saved : null, n:count(o.months)};
  }
  function restore(b){ return set(DATA, JSON.stringify({months:b.months, settings:b.settings})); }
  function lastBackup(){ return get(LAST); }

  /* Ask the browser to keep this site's data even when the phone is short on space. */
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function(){}); } catch (e) {}

  /* The phone's top bar follows light and dark. */
  function bar(){
    var m = document.querySelector('meta[name="theme-color"]'); if (!m) return;
    m.setAttribute('content', document.documentElement.getAttribute('data-theme') === 'light' ? '#eef1f6' : '#0a0c10');
  }
  if (window.MutationObserver) new MutationObserver(bar).observe(document.documentElement, {attributes:true, attributeFilter:['data-theme']});
  document.addEventListener('DOMContentLoaded', bar);

  window.MoneyTrailSite = {MODELS:MODELS, model:model, setModel:setModel, hasKey:hasKey, keyEnd:keyEnd, saveKey:saveKey, removeKey:removeKey,
    backup:backup, readBackup:readBackup, restore:restore, lastBackup:lastBackup, count:count};
})();
