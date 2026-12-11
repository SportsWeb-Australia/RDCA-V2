/* RDCA website chat bubble. Loaded on every page by pwa.js. Vanilla JS in a shadow root, so the site's CSS and the
   bubble's CSS can't affect each other. Everything is rendered as text (textContent); links are built element by
   element, and only https links and the site's own paths become links. Answers come from /api/chat (chat/handler.js).
   Turn it off for the whole site: set window.RDCA_CHAT_OFF = true before pwa.js, or remove the loader in pwa.js. */
(function () {
  if (window.RDCA_CHAT_OFF || document.getElementById('rdca-chat-host')) return;
  var ENDPOINT = '/api/chat';
  var NAME = 'Ask RDCA';
  // "How to use" guide on the SportsWeb site, shared by every club's chat. Planned: https://sportsweb.com.au/resources/chat-assistant
  // Leave empty until that page is live, so no one gets a dead link.
  var HELP_URL = '';
  var GREETING = "Hi! I'm the RDCA website assistant. Ask me about fixtures, ladders, clubs and grounds, registering, umpiring, events and documents. If I can't answer, I'll point you to the right person.";
  var SUGGEST = ['Who is Croydon Ranges 1st XI playing next?', 'A Grade ladder', 'Where does Montrose play?', 'How do I become an umpire?'];
  var SUGGEST_SITE_ONLY = ['Where does Montrose play?', 'How do I become an umpire?', 'When is the awards night?', 'How do I register to play?'];

  var host = document.createElement('div');
  host.id = 'rdca-chat-host';
  document.body.appendChild(host);
  var root = host.attachShadow({ mode: 'open' });
  var css = document.createElement('style');
  css.textContent = [
    ':host{all:initial}',
    '*{box-sizing:border-box;font-family:"DM Sans",system-ui,-apple-system,sans-serif}',
    '.bubble{position:fixed;right:20px;bottom:20px;z-index:1300;display:flex;align-items:center;gap:9px;padding:7px 18px 7px 8px;border:0;border-radius:999px;background:#0d1f3c;color:#fff;font:700 15px/1.2 inherit;box-shadow:0 8px 22px rgba(13,31,60,.35);cursor:pointer}',
    '.bubble:hover{background:#cc2222}',
    '.bubble img{width:34px;height:34px;border-radius:50%;background:#fff;object-fit:contain;padding:2px}',
    '.panel{position:fixed;right:20px;bottom:20px;z-index:1301;width:min(400px,calc(100vw - 32px));height:min(660px,calc(100dvh - 32px));display:flex;flex-direction:column;background:#fff;color:#14181c;border-radius:16px;overflow:hidden;box-shadow:0 14px 44px rgba(13,31,60,.4)}',
    '.head{display:flex;align-items:center;gap:12px;padding:14px 14px 14px 16px;background:#0d1f3c;color:#fff;border-bottom:3px solid #cc2222}',
    '.head img{width:42px;height:42px;border-radius:50%;background:#fff;object-fit:contain;padding:3px}',
    '.title{flex:1;min-width:0;display:flex;flex-direction:column}',
    '.title strong{font:400 22px/1 "Bebas Neue",Impact,sans-serif;letter-spacing:.6px}',
    '.title span{font-size:12px;opacity:.8}',
    '.x{background:transparent;border:0;color:#fff;font-size:20px;padding:6px 9px;border-radius:8px;cursor:pointer}',
    '.x:hover{background:rgba(255,255,255,.14)}',
    '.log{flex:1;overflow-y:auto;padding:16px 14px 8px;display:flex;flex-direction:column;gap:10px;background:#f0f2f5}',
    '.msg{max-width:92%;padding:11px 14px;border-radius:16px;font-size:14.5px;line-height:1.45;overflow-wrap:anywhere}',
    '.bot{align-self:flex-start;background:#fff;border:1px solid #e1e5ec}',
    '.me{align-self:flex-end;background:#0d1f3c;color:#fff}',
    '.welfare{background:#fff3dc;border-color:#f0c36d}',
    '.msg p{margin:0 0 6px}',
    '.src{font-size:12px;color:#5a6880}',
    '.grp+.grp{margin-top:8px}',
    '.grp strong{display:block;font-size:12.5px;margin-bottom:3px;color:#0d1f3c}',
    '.grp ul{margin:0;padding-left:17px}',
    '.grp li+li{margin-top:3px}',
    '.links{display:flex;flex-wrap:wrap;gap:6px 12px;margin-top:8px;font-size:13px}',
    'a{color:#cc2222;font-weight:700}',
    '.opts,.suggest{display:flex;flex-wrap:wrap;gap:7px;margin-top:8px}',
    '.suggest{flex-direction:column;align-items:flex-end;padding:4px 14px 10px;margin:0;background:#f0f2f5}',
    '.opts button,.suggest button{border:1.5px solid #d3d9e3;background:#fff;color:#0d1f3c;border-radius:999px;padding:8px 14px;font:600 14px/1.2 inherit;cursor:pointer;text-align:right}',
    '.opts button:hover,.suggest button:hover{border-color:#cc2222}',
    '.typing{letter-spacing:3px;color:#5a6880}',
    '.note{margin:0;padding:5px 14px;font-size:11.5px;color:#5a6880;text-align:center;background:#fff}',
    '.note a{color:inherit;font-weight:400}',
    'form{display:flex;align-items:center;gap:8px;margin:0 12px 12px;padding:5px 5px 5px 15px;border:2px solid #0d1f3c;border-radius:999px;background:#fff}',
    'form:focus-within{border-color:#cc2222}',
    'input{flex:1;min-width:0;border:0;outline:0;font:16px/1.3 inherit;padding:8px 0;background:transparent;color:#14181c}',
    'form button{width:40px;height:40px;border-radius:50%;border:0;background:#cc2222;color:#fff;font-size:18px;cursor:pointer}',
    'form button:disabled{background:#e3e6eb;color:#9aa3b2;cursor:default}',
    'form .mic{background:transparent;color:#0d1f3c;display:flex;align-items:center;justify-content:center}',
    'form .mic:hover{background:#f0f2f5}',
    'form .mic svg{width:21px;height:21px}',
    'form .mic[aria-pressed="true"]{background:#cc2222;color:#fff;animation:pulse 1.4s ease-out infinite}',
    '@keyframes pulse{0%{box-shadow:0 0 0 0 rgba(204,34,34,.5)}100%{box-shadow:0 0 0 12px rgba(204,34,34,0)}}',
    '@media (prefers-reduced-motion:reduce){form .mic[aria-pressed="true"]{animation:none}}',
    ':focus-visible{outline:2px solid #1a73e8;outline-offset:2px}',
    '.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}',
    '[hidden]{display:none!important}',
    '@media (max-width:480px){.panel{right:0;bottom:0;width:100vw;height:100dvh;border-radius:0}}',
  ].join('\n');
  root.appendChild(css);

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    for (var k in attrs || {}) { if (k === 'text') n.textContent = attrs[k]; else if (k === 'class') n.className = attrs[k]; else n.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function linkEl(label, href) {
    var ext = /^https:\/\//.test(href);
    var a = el('a', { href: href, text: label });
    if (ext) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    return a;
  }
  // A quoted line: https links and emails inside it become links; everything else stays text.
  function lineEl(text) {
    var li = el('li');
    String(text).split(/(https:\/\/[^\s)]+|[\w.+-]+@[\w-]+\.[\w.-]*\w)/g).forEach(function (p) {
      if (/^https:\/\//.test(p)) { var u = p.replace(/[.,;]+$/, ''); var label; try { label = new URL(u).hostname.replace(/^www\./, '') + (/\.pdf$/i.test(u) ? ' (PDF)' : ''); } catch (e) { label = 'Link'; } li.appendChild(linkEl(label, u)); }
      else if (/^[\w.+-]+@[\w-]+\./.test(p)) li.appendChild(linkEl(p, 'mailto:' + p));
      else if (p) li.appendChild(document.createTextNode(p));
    });
    return li;
  }

  var bubble = el('button', { class: 'bubble', type: 'button', 'aria-haspopup': 'dialog' }, [el('img', { src: '/rdca-logo.png', alt: '' }), el('span', { text: NAME })]);
  var panel = el('section', { class: 'panel', role: 'dialog', 'aria-label': NAME, hidden: '' });
  var closeBtn = el('button', { class: 'x', type: 'button', 'aria-label': 'Close chat', text: '✕' });
  var greet = el('div', { class: 'msg bot', text: GREETING });
  var log = el('div', { class: 'log', role: 'log', 'aria-live': 'polite' }, [greet]);
  var suggest = el('div', { class: 'suggest', 'aria-label': 'Suggested questions' });
  var input = el('input', { id: 'q', maxlength: '400', placeholder: 'Ask a question', autocomplete: 'off' });
  var send = el('button', { type: 'submit', 'aria-label': 'Send', text: '↑', disabled: '' });
  var form = el('form', {}, [el('label', { for: 'q', class: 'sr', text: 'Your question' }), input, send]);
  // Voice: the browser's own speech recognition (Chrome, Edge, Safari). The button only appears where it exists.
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var mic = null;
  if (SR) {
    mic = el('button', { type: 'button', class: 'mic', 'aria-label': 'Ask by voice', 'aria-pressed': 'false', title: 'Ask by voice' });
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2'); svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('aria-hidden', 'true');
    ['M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z', 'M5 10a7 7 0 0 0 14 0', 'M12 17v4', 'M8 21h8'].forEach(function (d) {
      var path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('d', d); svg.appendChild(path);
    });
    mic.appendChild(svg);
    form.insertBefore(mic, send);
  }
  var note = el('p', { class: 'note' }, [document.createTextNode("Automated answers from the RDCA website and PlayHQ. Don't type personal details. "), linkEl('Privacy', '/privacy-policy'),
    /^https:\/\//.test(HELP_URL) ? document.createTextNode(' · ') : null, /^https:\/\//.test(HELP_URL) ? linkEl('How to use', HELP_URL) : null]);
  panel.append(el('header', { class: 'head' }, [el('img', { src: '/rdca-logo.png', alt: '' }), el('div', { class: 'title' }, [el('strong', { text: NAME }), el('span', { text: 'Answers from the RDCA website' })]), closeBtn]), log, suggest, note, form);
  root.append(bubble, panel);

  // Keep the site's back-to-top button (pwa.js, #rdcaToTop) clear of the bubble: stack it above with a clear gap,
  // measured from the bubble's real height, and re-applied if the button is added later or the window resizes.
  var GAP = 16;
  function liftToTop() {
    var t = document.getElementById('rdcaToTop');
    if (!t || bubble.hidden) return !!t;
    var r = bubble.getBoundingClientRect(), base = window.innerHeight - r.bottom;
    if (r.height) t.style.bottom = Math.round(base + r.height + GAP) + 'px';
    return true;
  }
  if (!liftToTop()) {
    var mo = new MutationObserver(function () { if (liftToTop()) mo.disconnect(); });
    mo.observe(document.body, { childList: true });
    setTimeout(function () { mo.disconnect(); }, 15000);
  }
  window.addEventListener('resize', liftToTop);

  var busy = false, asked = false, meta = null;
  function setSuggestions(list) {
    suggest.textContent = '';
    list.forEach(function (s) { var b = el('button', { type: 'button', text: s }); b.addEventListener('click', function () { ask(s); }); suggest.appendChild(b); });
  }
  function open() {
    panel.hidden = false; bubble.hidden = true; input.focus();
    if (!meta) {
      meta = {};
      fetch(ENDPOINT).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        meta = d || {};
        if (d && d.fixtures && d.fixtures.as_of) {
          greet.textContent = GREETING + ' Fixtures, results and ladders come from PlayHQ.';
          if (!asked) setSuggestions(SUGGEST);
        } else if (!asked) setSuggestions(SUGGEST_SITE_ONLY);
      }).catch(function () { if (!asked) setSuggestions(SUGGEST_SITE_ONLY); });
    }
  }
  function close() { stopListening(); panel.hidden = true; bubble.hidden = false; bubble.focus(); }
  bubble.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) close(); });
  input.addEventListener('input', function () { send.disabled = !input.value.trim() || busy; });
  form.addEventListener('submit', function (e) { e.preventDefault(); ask(input.value); });

  function render(r) {
    var m = el('div', { class: 'msg bot' + (r.kind === 'welfare' ? ' welfare' : '') });
    if (r.text) m.appendChild(el('p', { class: r.source === 'fixtures' ? 'src' : '', text: r.text }));
    (r.groups || []).forEach(function (g) {
      var ul = el('ul'); (g.lines || []).forEach(function (l) { ul.appendChild(lineEl(l)); });
      m.appendChild(el('div', { class: 'grp' }, [g.title && (r.groups.length > 1 || r.source === 'fixtures') ? el('strong', { text: g.title }) : null, ul]));
    });
    if (r.options && r.options.length) {
      var o = el('div', { class: 'opts' });
      r.options.forEach(function (op) { var b = el('button', { type: 'button', text: op.label }); b.addEventListener('click', function () { ask(op.question, op.label); }); o.appendChild(b); });
      m.appendChild(o);
    }
    var links = el('div', { class: 'links' });
    (r.links || []).forEach(function (l) {
      if (l.path && /^[\w\-/?=&.]+$/.test(l.path)) links.appendChild(linkEl(l.label, '/' + l.path.replace(/^\//, '')));
      else if (l.url && /^https:\/\//.test(l.url)) links.appendChild(linkEl(l.label, l.url));
    });
    if (r.email && r.kind !== 'welfare') links.appendChild(linkEl('Email ' + r.email, 'mailto:' + r.email));
    if (links.childNodes.length) m.appendChild(links);
    return m;
  }

  // ---- voice input. Speech becomes text in the browser; only that text is sent to /api/chat, like a typed question.
  var rec = null, listening = false, toldVoice = false;
  function botSay(text) { log.appendChild(el('div', { class: 'msg bot', text: text })); log.scrollTop = log.scrollHeight; }
  function setListening(on) {
    listening = on;
    if (!mic) return;
    mic.setAttribute('aria-pressed', on ? 'true' : 'false');
    mic.setAttribute('aria-label', on ? 'Stop listening' : 'Ask by voice'); mic.title = on ? 'Stop listening' : 'Ask by voice';
    input.placeholder = on ? 'Listening…' : 'Ask a question';
  }
  function stopListening() { if (rec && listening) { try { rec.abort(); } catch (e) {} } setListening(false); }
  function startListening() {
    if (busy) return;
    if (!toldVoice) {
      toldVoice = true;
      botSay("Listening. Your browser turns your voice into text, and may send the audio to its maker (such as Google in Chrome or Apple in Safari) to do that. RDCA only receives the text.");
    }
    rec = new SR();
    rec.lang = 'en-AU'; rec.interimResults = true; rec.maxAlternatives = 1; rec.continuous = false;
    var finalText = '';
    rec.onresult = function (e) {
      var interim = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript; else interim += e.results[i][0].transcript;
      }
      input.value = (finalText + interim).trim(); send.disabled = !input.value.trim() || busy;
    };
    rec.onerror = function (e) {
      setListening(false);
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') botSay("I can't use the microphone because access was blocked. You can type your question instead.");
      else if (e.error === 'no-speech') botSay("I didn't catch that. Tap the microphone and try again, or type your question.");
      else if (e.error !== 'aborted') botSay('Voice isn\'t working right now. Please type your question.');
    };
    rec.onend = function () {
      var said = finalText.trim();
      setListening(false);
      if (said) ask(said);
    };
    try { rec.start(); setListening(true); } catch (e) { setListening(false); }
  }
  if (mic) mic.addEventListener('click', function () { if (listening) { try { rec.stop(); } catch (e) {} } else startListening(); });

  function ask(question, shown) {
    var q = String(question || '').trim();
    if (!q || busy) return;
    asked = true; suggest.textContent = '';
    input.value = ''; send.disabled = true; busy = true;
    log.appendChild(el('div', { class: 'msg me', text: shown || q }));
    var typing = el('div', { class: 'msg bot typing', 'aria-label': 'Looking that up', text: '…' });
    log.appendChild(typing); log.scrollTop = log.scrollHeight;
    fetch(ENDPOINT, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question: q.slice(0, 400) }) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (r) { typing.replaceWith(render(r)); })
      .catch(function () { typing.replaceWith(el('div', { class: 'msg bot', text: "Sorry, I can't answer right now. Please email jmackinnon@cricketvictoria.com.au, or try again in a minute." })); })
      .then(function () { busy = false; send.disabled = !input.value.trim(); log.scrollTop = log.scrollHeight; });
  }
})();
