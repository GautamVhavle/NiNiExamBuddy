// server/ai/game-template.ts, renders a complete, offline single-file HTML game
// from a model-generated GamePlan. The shell (layout, animations, help overlay,
// feedback, scoring and accessibility) is fixed and trustworthy; the model only
// supplies concept-specific content, scenarios and feedback as structured JSON.
import type { GamePlan } from '../../shared/schemas.ts'
import type { StudioFormFactor } from '../../shared/types.ts'

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function serializePlan(plan: GamePlan): string {
  return JSON.stringify(plan)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

const THEME_CSS = `
body[data-theme='stadium']{--bg:#0f6b3f;--bg-2:#0a4d2e;--card:#fff8e7;--card-2:#ffedc9;--ink:#14231a;--muted:#54655a;--accent:#ff8a1f;--accent-ink:#2a1400;--accent-2:#ffd23f;--good:#1f9d55;--good-ink:#ffffff;--bad:#d93a3a;--bad-ink:#ffffff;--line:#14231a;--chip:#ffe7c2;--shadow:#07180f}
body[data-theme='space']{--bg:#0b1233;--bg-2:#1a1650;--card:#f4f1ff;--card-2:#e3dcff;--ink:#17122b;--muted:#5c5680;--accent:#ffcb3d;--accent-ink:#231a00;--accent-2:#ff5c8a;--good:#1f9d55;--good-ink:#ffffff;--bad:#e5484d;--bad-ink:#ffffff;--line:#17122b;--chip:#e3dcff;--shadow:#03051a}
body[data-theme='ocean']{--bg:#063b52;--bg-2:#0a5c73;--card:#f2fbff;--card-2:#d8f2f7;--ink:#082a38;--muted:#486775;--accent:#ff8a3d;--accent-ink:#2c1200;--accent-2:#38c9c2;--good:#168a5c;--good-ink:#ffffff;--bad:#d64545;--bad-ink:#ffffff;--line:#082a38;--chip:#d8f2f7;--shadow:#02202d}
body[data-theme='candy']{--bg:#ffe3f1;--bg-2:#f3d6ff;--card:#ffffff;--card-2:#fff0f8;--ink:#33214a;--muted:#77658d;--accent:#ff5fa2;--accent-ink:#2d0014;--accent-2:#7b61ff;--good:#1f9d55;--good-ink:#ffffff;--bad:#d93a3a;--bad-ink:#ffffff;--line:#33214a;--chip:#ffe0f0;--shadow:#33214a}
body[data-theme='forest']{--bg:#173b2c;--bg-2:#24563f;--card:#f7f4e8;--card-2:#ece7d2;--ink:#1d2b21;--muted:#647166;--accent:#e0a526;--accent-ink:#241a00;--accent-2:#7bc47f;--good:#2c8a57;--good-ink:#ffffff;--bad:#c94a3d;--bad-ink:#ffffff;--line:#1d2b21;--chip:#ece7d2;--shadow:#0a1b13}
body[data-theme='comic']{--bg:#f9d84a;--bg-2:#ffb703;--card:#fffdf5;--card-2:#fff2c2;--ink:#101010;--muted:#55503f;--accent:#e63946;--accent-ink:#ffffff;--accent-2:#2a78d6;--good:#1f9d55;--good-ink:#ffffff;--bad:#c1121f;--bad-ink:#ffffff;--line:#101010;--chip:#fff2c2;--shadow:#101010}
`

const STYLE_CSS = `
*{box-sizing:border-box}
html,body{margin:0;padding:0;min-height:100%}
body{min-height:100dvh;background:var(--bg);background-image:radial-gradient(circle at 12% 8%,var(--bg-2) 0,transparent 42%),radial-gradient(circle at 88% 92%,var(--bg-2) 0,transparent 40%),linear-gradient(160deg,var(--bg) 0%,var(--bg) 45%,var(--bg-2) 100%);color:var(--ink);font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;-webkit-font-smoothing:antialiased;overflow-x:hidden}
body.modal-open{overflow:hidden}
button{font:inherit;color:inherit;cursor:pointer}
button:focus-visible{outline:3px solid var(--accent-2);outline-offset:2px}
.app{width:100%;max-width:860px;margin:0 auto;min-height:100dvh;display:flex;flex-direction:column;gap:10px;padding:max(10px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom))}
.hud{flex:0 0 auto;display:flex;flex-direction:column;gap:8px;background:var(--card);color:var(--ink);border:2px solid var(--line);border-radius:14px;padding:8px 10px;box-shadow:3px 3px 0 var(--shadow)}
.hud-top{display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0}
.brand{display:flex;align-items:center;gap:6px;min-width:0;flex:1 1 auto}
.brand-emoji{font-size:20px;line-height:1;flex:0 0 auto}
.brand-name{font-family:ui-rounded,'Arial Rounded MT Bold','Trebuchet MS',system-ui,sans-serif;font-weight:800;font-size:clamp(13px,2vw,16px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.hud-actions{display:flex;align-items:center;gap:4px;flex:0 0 auto}
.icon-btn{min-height:44px;min-width:44px;display:inline-flex;align-items:center;justify-content:center;gap:4px;border:2px solid var(--line);border-radius:10px;background:var(--card);padding:0 8px;font-size:13px;font-weight:700;box-shadow:2px 2px 0 var(--shadow);transition:transform .12s ease,box-shadow .12s ease}
.icon-btn:active{transform:translate(2px,2px);box-shadow:0 0 0 var(--shadow)}
.icon-btn .btn-label{display:none}
@media (min-width:560px){.icon-btn{padding:0 10px}.icon-btn .btn-label{display:inline}}
.progress-row{display:flex;align-items:center;gap:8px;min-width:0}
.round-label{font-size:12px;font-weight:700;color:var(--muted);white-space:nowrap;flex:0 0 auto}
.progress{flex:1 1 auto;min-width:0;height:12px;border:2px solid var(--line);border-radius:999px;background:var(--card-2);overflow:hidden}
.progress-fill{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--accent),var(--accent-2));transition:width .35s ease}
.score-pill{flex:0 0 auto;border:2px solid var(--line);border-radius:999px;background:var(--accent-2);color:var(--accent-ink);padding:2px 8px;font-size:12px;font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap}
.screen-wrap{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}
.screen{animation:rise .28s ease both;display:flex;flex-direction:column;gap:12px;flex:1 1 auto;min-height:0}
.paper{background:var(--card);color:var(--ink);border:2px solid var(--line);border-radius:18px;box-shadow:5px 5px 0 var(--shadow);padding:clamp(14px,3vw,24px)}
.hero{display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px}
.scene-big{font-size:clamp(46px,11vw,78px);line-height:1;animation:float 3.2s ease-in-out infinite;filter:drop-shadow(0 4px 0 rgba(0,0,0,.15))}
.coach{display:inline-flex;align-items:center;gap:6px;border:2px solid var(--line);border-radius:999px;background:var(--card-2);padding:4px 10px;font-size:13px;font-weight:700}
.kicker{font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
h1{font-family:ui-rounded,'Arial Rounded MT Bold','Trebuchet MS',system-ui,sans-serif;font-size:clamp(24px,5.4vw,40px);line-height:1.05;margin:0;text-wrap:balance}
.subtitle{font-size:clamp(14px,2vw,17px);line-height:1.45;color:var(--muted);margin:0;max-width:60ch}
.hook{border-left:5px solid var(--accent);background:var(--card-2);border-radius:10px;padding:8px 10px;font-size:14px;line-height:1.45;font-weight:600;text-align:left;width:100%;max-width:60ch}
.formula-chip{display:inline-flex;align-items:center;gap:6px;border:2px dashed var(--line);border-radius:10px;background:var(--card-2);padding:6px 10px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px;font-weight:700;max-width:100%;overflow-wrap:anywhere;text-align:left}
.actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;width:100%}
.btn{min-height:48px;display:inline-flex;align-items:center;justify-content:center;gap:8px;border:2px solid var(--line);border-radius:12px;padding:10px 16px;font-weight:800;font-size:clamp(14px,2vw,16px);background:var(--card);color:var(--ink);box-shadow:3px 3px 0 var(--shadow);transition:transform .12s ease,box-shadow .12s ease,filter .12s ease;text-align:center}
.btn:active:not(:disabled){transform:translate(2px,2px);box-shadow:1px 1px 0 var(--shadow)}
.btn:disabled{opacity:.65;cursor:not-allowed}
.btn-primary{background:var(--accent);color:var(--accent-ink);flex:1 1 180px}
.btn-secondary{background:var(--card-2);color:var(--ink);flex:0 1 auto}
.btn-ghost{background:transparent;box-shadow:none;border-style:dashed}
.play-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:space-between}
.streak-badge{display:inline-flex;align-items:center;gap:4px;border:2px solid var(--line);border-radius:999px;background:var(--card-2);padding:3px 9px;font-size:12px;font-weight:800}
.play-card{display:flex;flex-direction:column;gap:12px;position:relative}
.play-card.shake{animation:shake .36s ease}
.play-scene{display:flex;align-items:center;gap:10px;min-width:0}
.play-scene-emoji{font-size:clamp(36px,8vw,54px);line-height:1;animation:float 3.2s ease-in-out infinite;flex:0 0 auto}
.prompt{font-family:ui-rounded,'Arial Rounded MT Bold','Trebuchet MS',system-ui,sans-serif;font-size:clamp(18px,2.8vw,24px);line-height:1.25;margin:0;font-weight:800;overflow-wrap:anywhere}
.options{display:flex;flex-direction:column;gap:8px}
.option{width:100%;min-height:52px;display:flex;align-items:center;gap:10px;border:2px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);padding:10px 12px;text-align:left;font-size:clamp(14px,2vw,16px);font-weight:700;line-height:1.3;box-shadow:3px 3px 0 var(--shadow);transition:transform .12s ease,background .15s ease,box-shadow .12s ease}
.option:active:not(:disabled){transform:translate(2px,2px);box-shadow:1px 1px 0 var(--shadow)}
.option .opt-key{flex:0 0 auto;width:26px;height:26px;display:inline-flex;align-items:center;justify-content:center;border:2px solid var(--line);border-radius:8px;background:var(--card-2);font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;font-weight:800}
.option .opt-text{min-width:0;flex:1 1 auto;overflow-wrap:anywhere}
.option.correct{background:var(--good);color:var(--good-ink);animation:pop .3s ease}
.option.correct .opt-key{border-color:var(--good-ink);background:rgba(255,255,255,.22);color:var(--good-ink)}
.option.wrong{background:var(--bad);color:var(--bad-ink);animation:shake .36s ease}
.option.wrong .opt-key{border-color:var(--bad-ink);background:rgba(255,255,255,.22);color:var(--bad-ink)}
.option:disabled{cursor:default}
.feedback{display:flex;flex-direction:column;gap:6px;border:2px solid var(--line);border-radius:12px;padding:10px 12px;background:var(--card-2);animation:rise .2s ease both}
.feedback.good{border-left:6px solid var(--good)}
.feedback.bad{border-left:6px solid var(--bad)}
.feedback-title{font-family:ui-rounded,'Arial Rounded MT Bold','Trebuchet MS',system-ui,sans-serif;font-weight:800;font-size:15px;margin:0}
.feedback-text{font-size:14px;line-height:1.45;margin:0;overflow-wrap:anywhere;white-space:pre-wrap}
.hint-box{border:2px dashed var(--line);border-radius:10px;background:var(--card-2);padding:8px 10px;font-size:14px;line-height:1.4;font-weight:600}
.hint-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.hint-btn{min-height:44px;border:2px dashed var(--line);border-radius:10px;background:transparent;padding:0 12px;font-weight:700;font-size:13px;box-shadow:none;display:inline-flex;align-items:center;gap:6px}
.hint-used{font-size:12px;color:var(--muted);font-weight:600}
.end-card{display:flex;flex-direction:column;align-items:center;text-align:center;gap:12px}
.end-emoji{font-size:clamp(52px,12vw,84px);line-height:1;animation:float 3s ease-in-out infinite}
.stats{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;width:100%}
.stat{flex:1 1 110px;min-width:0;border:2px solid var(--line);border-radius:12px;background:var(--card-2);padding:8px 10px;text-align:center}
.stat b{display:block;font-size:20px;line-height:1.1;font-variant-numeric:tabular-nums}
.stat span{font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
.recap{width:100%;border:2px dashed var(--line);border-radius:12px;background:var(--card-2);padding:10px 12px;text-align:left;font-size:14px;line-height:1.45}
.recap ul{margin:4px 0 0;padding-left:18px}
.recap li{margin:2px 0}
.overlay{position:fixed;inset:0;z-index:50;background:rgba(8,12,20,.6);display:flex;align-items:center;justify-content:center;padding:max(10px,env(safe-area-inset-top)) 10px max(10px,env(safe-area-inset-bottom))}
.overlay[hidden]{display:none}
.modal{width:100%;max-width:620px;max-height:88dvh;overflow:auto;background:var(--card);color:var(--ink);border:2px solid var(--line);border-radius:18px;box-shadow:5px 5px 0 var(--shadow);padding:16px;display:flex;flex-direction:column;gap:10px;animation:rise .22s ease both}
.modal-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.modal-title{font-family:ui-rounded,'Arial Rounded MT Bold','Trebuchet MS',system-ui,sans-serif;font-weight:800;font-size:clamp(19px,3.2vw,24px);margin:0;line-height:1.15}
.modal-body{display:flex;flex-direction:column;gap:10px;font-size:14px;line-height:1.5;min-width:0}
.modal-body p{margin:0;overflow-wrap:anywhere;white-space:pre-wrap}
.modal-body ol,.modal-body ul{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:4px}
.modal-body li{overflow-wrap:anywhere}
.modal-close{min-height:44px;min-width:44px;border:2px solid var(--line);border-radius:10px;background:var(--card-2);padding:0 12px;font-weight:800;font-size:13px;display:inline-flex;align-items:center;justify-content:center;gap:6px}
.callout{border-left:5px solid var(--accent);border-radius:10px;background:var(--card-2);padding:8px 10px;font-weight:600}
.formula-box{border:2px dashed var(--line);border-radius:10px;background:var(--card-2);padding:8px 10px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px;font-weight:700;overflow-wrap:anywhere}
.fx{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:40}
.confetti{position:absolute;width:9px;height:14px;border-radius:2px;background:var(--accent);animation:confetti .85s ease-out forwards}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
@keyframes rise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
@keyframes float{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-6px) rotate(2deg)}}
@keyframes pop{0%{transform:scale(1)}45%{transform:scale(1.04)}100%{transform:scale(1)}}
@keyframes shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-5px)}40%{transform:translateX(5px)}60%{transform:translateX(-3px)}80%{transform:translateX(3px)}}
@keyframes confetti{0%{opacity:1;transform:translate(0,0) rotate(0deg)}100%{opacity:0;transform:translate(var(--dx),var(--dy)) rotate(var(--rot))}}
@media (min-width:700px){
  .app{padding-top:max(18px,env(safe-area-inset-top));padding-bottom:max(18px,env(safe-area-inset-bottom))}
  body[data-target='desktop'] .app{max-width:920px}
  body[data-target='desktop'] .paper{padding:26px}
  .options{gap:10px}
}
@media (prefers-reduced-motion:reduce){
  *,*::before,*::after{animation-duration:.001ms!important;animation-iteration-count:1!important;transition-duration:.001ms!important}
}
`

const APP_JS = `
(function () {
  var dataEl = document.getElementById('nini-game-data')
  var cfg
  try { cfg = JSON.parse(dataEl.textContent || '{}') } catch (error) { cfg = null }
  if (!cfg || !cfg.rounds || !cfg.rounds.length) {
    document.body.innerHTML = '<p style="padding:24px;font-family:system-ui">Game load nahi hua.</p>'
    return
  }
  var screenEl = document.getElementById('screen')
  var liveEl = document.getElementById('live')
  var fxEl = document.getElementById('fx')
  var overlayEl = document.getElementById('overlay')
  var overlayTitle = document.getElementById('overlay-title')
  var overlayBody = document.getElementById('overlay-body')
  var overlayClose = document.getElementById('overlay-close')
  var progressFill = document.getElementById('progress-fill')
  var progressBar = document.getElementById('progress-bar')
  var roundLabel = document.getElementById('round-label')
  var scoreLabel = document.getElementById('score-pill')
  var soundBtn = document.getElementById('btn-sound')
  var helpBtn = document.getElementById('btn-help')
  var conceptBtn = document.getElementById('btn-concept')
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  var totalRounds = cfg.rounds.length
  var lastFocus = null
  var helpShown = false
  var audioCtx = null
  var state = { screen: 'start', round: 0, score: 0, streak: 0, firstTry: 0, solved: false, wrong: {}, hintUsed: false, sound: true }

  function el(tag, className, text) {
    var node = document.createElement(tag)
    if (className) node.className = className
    if (text !== undefined && text !== null) node.textContent = text
    return node
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild) }
  function announce(text) { liveEl.textContent = text }
  function setProgress(ratio) {
    var pct = Math.max(0, Math.min(100, Math.round(ratio * 100)))
    progressFill.style.width = pct + '%'
    progressBar.setAttribute('aria-valuenow', String(pct))
  }
  function updateHud() {
    if (state.screen === 'play') {
      roundLabel.textContent = 'Round ' + (state.round + 1) + '/' + totalRounds
      setProgress(state.round / totalRounds)
    } else if (state.screen === 'end') {
      roundLabel.textContent = 'Complete'
      setProgress(1)
    } else {
      roundLabel.textContent = 'Ready'
      setProgress(0)
    }
    scoreLabel.textContent = state.score + ' pts'
  }
  function beep(freq, duration, type, delay, volume) {
    if (!state.sound) return
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext
      if (!Ctx) return
      if (!audioCtx) audioCtx = new Ctx()
      var start = audioCtx.currentTime + (delay || 0)
      var osc = audioCtx.createOscillator()
      var gain = audioCtx.createGain()
      osc.type = type || 'sine'
      osc.frequency.setValueAtTime(freq, start)
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(volume || 0.08, start + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
      osc.connect(gain)
      gain.connect(audioCtx.destination)
      osc.start(start)
      osc.stop(start + duration + 0.03)
    } catch (error) { /* audio is optional */ }
  }
  function burst(x, y, count) {
    if (reduced) return
    var colors = ['var(--accent)', 'var(--accent-2)', 'var(--good)', '#ffffff']
    var total = count || 16
    for (var i = 0; i < total; i += 1) {
      var bit = el('span', 'confetti')
      bit.style.left = (x || window.innerWidth / 2) + 'px'
      bit.style.top = (y || window.innerHeight / 2) + 'px'
      bit.style.background = colors[i % colors.length]
      var angle = (Math.PI * 2 * i) / total + Math.random() * 0.7
      var dist = 55 + Math.random() * 90
      bit.style.setProperty('--dx', Math.cos(angle) * dist + 'px')
      bit.style.setProperty('--dy', Math.sin(angle) * dist + 30 + 'px')
      bit.style.setProperty('--rot', Math.round(Math.random() * 540 - 270) + 'deg')
      fxEl.appendChild(bit)
      window.setTimeout(function (node) { return function () { if (node.parentNode) node.parentNode.removeChild(node) } }(bit), 950)
    }
  }
  function trapFocus(event) {
    if (overlayEl.hidden || event.key !== 'Tab') return
    var focusable = overlayEl.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
    if (!focusable.length) return
    var first = focusable[0]
    var last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
  }
  function closeOverlay() {
    overlayEl.hidden = true
    document.body.classList.remove('modal-open')
    var appEl = document.querySelector('.app')
    if (appEl) appEl.removeAttribute('inert')
    if (lastFocus && typeof lastFocus.focus === 'function') {
      try { lastFocus.focus() } catch (error) { /* ignore */ }
    }
    lastFocus = null
  }
  function openOverlay(kind, trigger, moveFocus) {
    var appEl = document.querySelector('.app')
    if (appEl) appEl.setAttribute('inert', '')
    clear(overlayBody)
    lastFocus = trigger || document.activeElement
    if (kind === 'help') {
      overlayTitle.textContent = 'Kaise khelna hai'
      var intro = el('p', '', 'Har round mein ek situation aayega. Sahi option tap karo aur concept ko khel ke samjho.')
      overlayBody.appendChild(intro)
      var steps = el('ol')
      for (var i = 0; i < cfg.howToPlay.length; i += 1) steps.appendChild(el('li', '', cfg.howToPlay[i]))
      overlayBody.appendChild(steps)
      var rules = el('p', 'callout', 'Score: pehli baar sahi jawab pe 10 points aur streak bonus. Galat option tap kiya toh wahi round mein dobara try kar sakte ho, par first-try points nahi milenge. Hint button madad karega.')
      overlayBody.appendChild(rules)
      var controls = el('p', '', 'Controls: option buttons tap karo, ya keyboard se Tab aur Enter/Space use karo. Escape se yeh panel band hota hai. Sound ko upar speaker button se on/off kar sakte ho.')
      overlayBody.appendChild(controls)
      overlayClose.textContent = 'Samajh gaya'
    } else {
      overlayTitle.textContent = cfg.topic + ' samjho'
      var coach = el('p', 'callout', cfg.coachEmoji + ' ' + cfg.coachName + ': ' + cfg.battleCry)
      overlayBody.appendChild(coach)
      if (cfg.hook) overlayBody.appendChild(el('p', '', cfg.hook))
      overlayBody.appendChild(el('p', '', cfg.explanation))
      if (cfg.formula) {
        var formulaBox = el('div', 'formula-box', 'Formula: ' + cfg.formula)
        overlayBody.appendChild(formulaBox)
      }
      if (cfg.traps && cfg.traps.length) {
        overlayBody.appendChild(el('p', 'callout', 'Exam traps'))
        var trapsList = el('ul')
        for (var j = 0; j < cfg.traps.length; j += 1) trapsList.appendChild(el('li', '', cfg.traps[j]))
        overlayBody.appendChild(trapsList)
      }
      overlayClose.textContent = 'Band karo'
    }
    overlayEl.hidden = false
    document.body.classList.add('modal-open')
    if (moveFocus !== false) {
      try { overlayClose.focus() } catch (error) { /* sandboxed iframes may block programmatic focus */ }
    }
  }
  function renderStart() {
    clear(screenEl)
    var screen = el('section', 'screen')
    var paper = el('div', 'paper hero')
    var coach = el('div', 'coach')
    coach.appendChild(el('span', '', cfg.coachEmoji))
    coach.appendChild(el('span', '', cfg.coachName))
    paper.appendChild(coach)
    paper.appendChild(el('div', 'scene-big', cfg.sceneEmoji || '🎮'))
    paper.appendChild(el('p', 'kicker', cfg.topic))
    paper.appendChild(el('h1', '', cfg.title))
    paper.appendChild(el('p', 'subtitle', cfg.battleCry))
    paper.appendChild(el('p', 'hook', cfg.hook))
    if (cfg.formula) paper.appendChild(el('div', 'formula-chip', '⚡ ' + cfg.formula))
    var actions = el('div', 'actions')
    var startBtn = el('button', 'btn btn-primary', 'Khel shuru karo 🚀')
    startBtn.type = 'button'
    startBtn.id = 'btn-start'
    startBtn.addEventListener('click', function () {
      state.screen = 'play'; state.round = 0; state.score = 0; state.streak = 0; state.firstTry = 0; state.solved = false; state.wrong = {}; state.hintUsed = false
      render()
    })
    actions.appendChild(startBtn)
    var help = el('button', 'btn btn-secondary', 'How to play')
    help.type = 'button'
    help.addEventListener('click', function (event) { openOverlay('help', event.currentTarget) })
    actions.appendChild(help)
    var concept = el('button', 'btn btn-secondary', 'Concept samjho')
    concept.type = 'button'
    concept.addEventListener('click', function (event) { openOverlay('concept', event.currentTarget) })
    actions.appendChild(concept)
    paper.appendChild(actions)
    paper.appendChild(el('p', 'kicker', totalRounds + ' rounds · ek chhota game, poora concept'))
    screen.appendChild(paper)
    screenEl.appendChild(screen)
    updateHud()
    announce(cfg.title + '. Khel shuru karo.')
  }
  function showFeedback(good, title, body, round, nextAction) {
    var existing = document.getElementById('feedback-box')
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing)
    var box = el('div', 'feedback ' + (good ? 'good' : 'bad'))
    box.id = 'feedback-box'
    box.setAttribute('role', 'status')
    box.appendChild(el('p', 'feedback-title', title))
    box.appendChild(el('p', 'feedback-text', body))
    if (good) box.appendChild(el('p', 'feedback-text', 'Rule: ' + round.explanation))
    var row = el('div', 'actions')
    if (good) {
      var nextBtn = el('button', 'btn btn-primary', state.round + 1 >= totalRounds ? 'Result dekho 🏁' : 'Agle round pe jao →')
      nextBtn.type = 'button'
      nextBtn.addEventListener('click', function () {
        if (state.round + 1 >= totalRounds) { state.screen = 'end'; render() }
        else { state.round += 1; state.solved = false; state.hintUsed = false; render() }
      })
      row.appendChild(nextBtn)
    } else {
      var retry = el('p', 'feedback-text', 'Dobara socho aur baaki option try karo.')
      row.appendChild(retry)
    }
    box.appendChild(row)
    var host = document.querySelector('.play-card')
    if (host) host.appendChild(box)
    var boxRect = box.getBoundingClientRect()
    var viewportH = window.innerHeight || document.documentElement.clientHeight || 0
    if (boxRect.top < 0 || boxRect.bottom > viewportH) {
      try {
        box.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduced ? 'auto' : 'smooth' })
      } catch (error) {
        box.scrollIntoView(false)
      }
    }
    if (good) {
      var btn = document.getElementById('feedback-box')
      var next = btn ? btn.querySelector('button') : null
      if (next) { try { next.focus({ preventScroll: true }) } catch (error) { next.focus() } }
    } else {
      var options = document.querySelectorAll('.option:not(:disabled)')
      if (options.length) { try { options[0].focus({ preventScroll: true }) } catch (error) { options[0].focus() } }
    }
    announce(title + ' ' + body)
  }
  function chooseOption(index, button) {
    if (state.solved) return
    var round = cfg.rounds[state.round]
    var chosen = round.options[index]
    var correct = index === round.correctIndex
    var card = document.querySelector('.play-card')
    if (correct) {
      state.solved = true
      var first = !state.wrong[state.round]
      if (first) {
        state.firstTry += 1
        state.score += 10 + Math.min(state.streak, 5)
        state.streak += 1
      } else {
        state.score += 4
        state.streak = 0
      }
      var all = document.querySelectorAll('.option')
      for (var i = 0; i < all.length; i += 1) all[i].disabled = true
      button.classList.add('correct')
      var rect = button.getBoundingClientRect()
      burst(rect.left + rect.width / 2, rect.top + Math.min(rect.height / 2, 40), first ? 18 : 10)
      beep(660, 0.12, 'sine', 0, 0.08)
      beep(880, 0.16, 'sine', 0.09, 0.08)
      var title = first ? 'Sahi jawab! 🎉' : 'Sahi jawab! 👍'
      var body = chosen.feedback || round.explanation
      updateHud()
      showFeedback(true, title, body, round)
    } else {
      state.wrong[state.round] = true
      state.streak = 0
      button.classList.add('wrong')
      button.disabled = true
      if (card) {
        card.classList.remove('shake')
        void card.offsetWidth
        card.classList.add('shake')
      }
      beep(180, 0.18, 'sawtooth', 0, 0.06)
      var wrongTitle = 'Abhi galat hai 🙈'
      var wrongBody = chosen.feedback || 'Yeh option is situation mein theek nahi hai. Rule dobara padho aur phir try karo.'
      updateHud()
      showFeedback(false, wrongTitle, wrongBody, round)
    }
  }
  function renderPlay() {
    clear(screenEl)
    var round = cfg.rounds[state.round]
    var screen = el('section', 'screen')
    var paper = el('div', 'paper play-card')
    var head = el('div', 'play-head')
    var coach = el('div', 'coach')
    coach.appendChild(el('span', '', cfg.coachEmoji))
    coach.appendChild(el('span', '', cfg.coachName))
    head.appendChild(coach)
    if (state.streak > 0) head.appendChild(el('div', 'streak-badge', '🔥 Streak ' + state.streak))
    paper.appendChild(head)
    var sceneRow = el('div', 'play-scene')
    sceneRow.appendChild(el('span', 'play-scene-emoji', round.scene || cfg.sceneEmoji || '🎯'))
    paper.appendChild(sceneRow)
    paper.appendChild(el('p', 'prompt', round.prompt))
    var options = el('div', 'options')
    var keys = ['A', 'B', 'C', 'D']
    for (var i = 0; i < round.options.length; i += 1) {
      var opt = round.options[i]
      var btn = el('button', 'option')
      btn.type = 'button'
      btn.setAttribute('data-index', String(i))
      btn.appendChild(el('span', 'opt-key', keys[i] || String(i + 1)))
      btn.appendChild(el('span', 'opt-text', opt.text))
      ;(function (idx, node) {
        node.addEventListener('click', function () { chooseOption(idx, node) })
      })(i, btn)
      options.appendChild(btn)
    }
    paper.appendChild(options)
    var hintRow = el('div', 'hint-row')
    var hintBtn = el('button', 'hint-btn', '💡 Hint chahiye?')
    hintBtn.type = 'button'
    hintBtn.addEventListener('click', function () {
      state.hintUsed = true
      var box = document.getElementById('hint-box')
      if (box) box.hidden = !box.hidden
      else {
        var hint = el('div', 'hint-box')
        hint.id = 'hint-box'
        hint.textContent = 'Hint: ' + round.hint
        hintRow.parentNode.insertBefore(hint, hintRow.nextSibling)
      }
      announce('Hint: ' + round.hint)
    })
    hintRow.appendChild(hintBtn)
    hintRow.appendChild(el('span', 'hint-used', 'Galat pe bhi seekho, phir try karo'))
    paper.appendChild(hintRow)
    screen.appendChild(paper)
    screenEl.appendChild(screen)
    updateHud()
    announce('Round ' + (state.round + 1) + ' of ' + totalRounds + '. ' + round.prompt)
  }
  function renderEnd() {
    clear(screenEl)
    var win = state.firstTry >= Math.ceil(totalRounds * 0.6)
    var screen = el('section', 'screen')
    var paper = el('div', 'paper end-card')
    paper.appendChild(el('div', 'coach', (win ? '🏆 ' : '💪 ') + cfg.coachName))
    paper.appendChild(el('div', 'end-emoji', win ? '🏆' : '🌱'))
    paper.appendChild(el('p', 'kicker', win ? 'Mission complete' : 'Practice round'))
    paper.appendChild(el('h1', '', win ? 'Shabaash! Concept clear 🎉' : 'Thoda aur practice chahiye'))
    paper.appendChild(el('p', 'subtitle', win ? cfg.winMessage : cfg.loseMessage))
    var stats = el('div', 'stats')
    var accuracy = Math.round((state.firstTry / totalRounds) * 100)
    var items = [['🌟', state.score + ' pts', 'Score'], ['✅', state.firstTry + '/' + totalRounds, 'First try'], ['🎯', accuracy + '%', 'Accuracy']]
    for (var i = 0; i < items.length; i += 1) {
      var stat = el('div', 'stat')
      stat.appendChild(el('b', '', items[i][0] + ' ' + items[i][1]))
      stat.appendChild(el('span', '', items[i][2]))
      stats.appendChild(stat)
    }
    paper.appendChild(stats)
    var recap = el('div', 'recap')
    recap.appendChild(el('strong', '', 'Yaad rakh:'))
    recap.appendChild(el('p', '', cfg.hook))
    if (cfg.traps && cfg.traps.length) {
      var list = el('ul')
      for (var j = 0; j < cfg.traps.length; j += 1) list.appendChild(el('li', '', cfg.traps[j]))
      recap.appendChild(list)
    }
    paper.appendChild(recap)
    var actions = el('div', 'actions')
    var replay = el('button', 'btn btn-primary', 'Replay 🔁')
    replay.type = 'button'
    replay.addEventListener('click', function () {
      state.screen = 'play'; state.round = 0; state.score = 0; state.streak = 0; state.firstTry = 0; state.solved = false; state.wrong = {}; state.hintUsed = false
      render()
    })
    actions.appendChild(replay)
    var concept = el('button', 'btn btn-secondary', 'Concept samjho')
    concept.type = 'button'
    concept.addEventListener('click', function (event) { openOverlay('concept', event.currentTarget) })
    actions.appendChild(concept)
    var help = el('button', 'btn btn-secondary', 'How to play')
    help.type = 'button'
    help.addEventListener('click', function (event) { openOverlay('help', event.currentTarget) })
    actions.appendChild(help)
    paper.appendChild(actions)
    screen.appendChild(paper)
    screenEl.appendChild(screen)
    updateHud()
    if (win) {
      burst(window.innerWidth / 2, window.innerHeight / 3, 26)
      beep(523, 0.14, 'sine', 0, 0.07)
      beep(659, 0.14, 'sine', 0.12, 0.07)
      beep(784, 0.22, 'sine', 0.24, 0.07)
    } else {
      beep(330, 0.18, 'triangle', 0, 0.06)
    }
    announce(win ? 'Shabaash, game complete.' : 'Game complete, thoda aur practice karo.')
  }
  function render() {
    if (state.screen === 'start') renderStart()
    else if (state.screen === 'play') renderPlay()
    else renderEnd()
    updateHud()
  }
  soundBtn.addEventListener('click', function () {
    state.sound = !state.sound
    soundBtn.setAttribute('aria-pressed', state.sound ? 'true' : 'false')
    soundBtn.textContent = state.sound ? '🔊' : '🔇'
    announce(state.sound ? 'Sound on' : 'Sound off')
  })
  helpBtn.addEventListener('click', function (event) { openOverlay('help', event.currentTarget) })
  conceptBtn.addEventListener('click', function (event) { openOverlay('concept', event.currentTarget) })
  overlayClose.addEventListener('click', closeOverlay)
  overlayEl.addEventListener('click', function (event) { if (event.target === overlayEl) closeOverlay() })
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !overlayEl.hidden) { event.preventDefault(); closeOverlay(); return }
    trapFocus(event)
  })
  render()
  if (!helpShown) {
    helpShown = true
    window.setTimeout(function () { openOverlay('help', document.getElementById('btn-start'), false) }, 250)
  }
})()
`

export function renderGameHtml(plan: GamePlan, device: StudioFormFactor): string {
  const title = escapeHtml(plan.title)
  const config = serializePlan(plan)
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light">
<title>${title}</title>
<style>${THEME_CSS}${STYLE_CSS}</style>
</head>
<body data-theme="${plan.theme}" data-target="${device}">
<div class="app">
  <header class="hud">
    <div class="hud-top">
      <span class="brand"><span class="brand-emoji" aria-hidden="true">${escapeHtml(plan.sceneEmoji || '🎮')}</span><span class="brand-name">${title}</span></span>
      <div class="hud-actions">
        <button type="button" id="btn-help" class="icon-btn" aria-label="How to play"><span aria-hidden="true">❓</span><span class="btn-label">How to play</span></button>
        <button type="button" id="btn-concept" class="icon-btn" aria-label="Concept samjho"><span aria-hidden="true">📘</span><span class="btn-label">Concept</span></button>
        <button type="button" id="btn-sound" class="icon-btn" aria-label="Sound on ya off karo" aria-pressed="true"><span aria-hidden="true">🔊</span></button>
      </div>
    </div>
    <div class="progress-row">
      <span id="round-label" class="round-label">Ready</span>
      <div id="progress-bar" class="progress" role="progressbar" aria-label="Game progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span id="progress-fill" class="progress-fill"></span></div>
      <span id="score-pill" class="score-pill">0 pts</span>
    </div>
  </header>
  <main id="screen" class="screen-wrap"></main>
</div>
<div id="overlay" class="overlay" hidden>
  <div class="modal" role="dialog" aria-modal="true" aria-labelledby="overlay-title">
    <div class="modal-head">
      <h2 id="overlay-title" class="modal-title"></h2>
      <button type="button" id="overlay-close" class="modal-close" aria-label="Panel band karo">Band karo</button>
    </div>
    <div id="overlay-body" class="modal-body"></div>
  </div>
</div>
<div id="fx" class="fx" aria-hidden="true"></div>
<div id="live" class="sr-only" aria-live="polite"></div>
<script id="nini-game-data" type="application/json">${config}</script>
<script>${APP_JS}</script>
</body>
</html>`
}

export function extractGamePlan(html: string): GamePlan | null {
  const match = html.match(
    /<script id="nini-game-data" type="application\/json">([\s\S]*?)<\/script>/,
  )
  if (!match?.[1]) return null
  try {
    const parsed: unknown = JSON.parse(match[1])
    return parsed as GamePlan
  } catch {
    return null
  }
}
