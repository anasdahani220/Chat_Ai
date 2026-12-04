/* Nova Store Assistant : widget à intégrer sur le site de la boutique.
   Usage : <script src="https://VOTRE-DOMAINE/widget.js" defer></script>
   L'icône et la position (droite, gauche, centre) se règlent dans Administration > Widget. */
(function () {
  if (window.__novaWidget) return
  window.__novaWidget = true

  var script = document.currentScript
  var origin = new URL(script ? script.src : '/widget.js', window.location.href).origin
  var SAND = '#D8CBB3'
  var CHARCOAL = '#1E1E1C'

  var style = document.createElement('style')
  style.textContent =
    '@keyframes nova-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}' +
    '.nova-bubble{position:fixed;bottom:20px;z-index:2147483646;width:60px;height:60px;border-radius:50%;' +
    'border:2px solid ' + SAND + ';background:' + CHARCOAL + ';cursor:pointer;padding:0;overflow:hidden;' +
    'display:flex;align-items:center;justify-content:center;box-shadow:0 8px 24px rgba(0,0,0,.35);' +
    'animation:nova-bob 2.6s ease-in-out infinite}' +
    '.nova-bubble:hover{animation-play-state:paused;filter:brightness(1.15)}' +
    '.nova-frame{position:fixed;bottom:20px;z-index:2147483647;width:400px;height:640px;max-width:calc(100vw - 40px);' +
    'max-height:calc(100vh - 40px);border:1px solid rgba(216,203,179,.35);border-radius:18px;' +
    'box-shadow:0 16px 48px rgba(0,0,0,.45);background:' + CHARCOAL + ';display:none}' +
    '.nova-label{position:fixed;bottom:92px;z-index:2147483646;max-width:240px;padding:8px 12px;border-radius:10px;' +
    'background:' + CHARCOAL + ';color:#fff;font:13px/1.4 system-ui,sans-serif;box-shadow:0 8px 20px rgba(0,0,0,.25);cursor:pointer}' +
    '.nova-bar{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:2147483646;width:440px;max-width:calc(100vw - 32px);' +
    'display:flex;align-items:center;gap:10px;padding:7px 7px 7px 8px;border-radius:999px;background:' + CHARCOAL + ';' +
    'border:1.5px solid ' + SAND + ';box-shadow:0 10px 30px rgba(0,0,0,.35);box-sizing:border-box}' +
    '.nova-bar span{width:36px;height:36px;flex-shrink:0;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center}' +
    '.nova-bar input{flex:1;min-width:0;background:transparent;border:none;outline:none;color:#fff;font:14px system-ui,sans-serif}' +
    '.nova-bar input::placeholder{color:rgba(255,255,255,.55)}' +
    '.nova-bar button{width:36px;height:36px;flex-shrink:0;border-radius:50%;border:none;background:' + SAND + ';color:' + CHARCOAL + ';cursor:pointer;font-size:17px}' +
    '@media (prefers-reduced-motion:reduce){.nova-bubble{animation:none}}'

  var button = document.createElement('button')
  button.className = 'nova-bubble'
  button.setAttribute('aria-label', 'Ouvrir l’assistant')

  var label = document.createElement('div')
  label.className = 'nova-label'

  var frame = document.createElement('iframe')
  frame.className = 'nova-frame'
  frame.title = 'Assistant de la boutique'
  frame.src = origin + '/widget?page=' + encodeURIComponent(window.location.href)

  function place(position) {
    var sides = { left: ['left', '20px'], right: ['right', '20px'], center: ['left', '50%'] }
    var s = sides[position] || sides.right
    ;[button, frame, label].forEach(function (el) {
      el.style.left = el.style.right = ''
      el.style[s[0]] = s[1]
      el.style.marginLeft = ''
      if (position === 'center') { el.style.transform = el === button ? '' : 'translateX(-50%)'; if (el === button) el.style.marginLeft = '-30px' }
    })
  }

  function toggle(open) {
    var show = typeof open === 'boolean' ? open : frame.style.display !== 'block'
    frame.style.display = show ? 'block' : 'none'
    button.style.display = show ? 'none' : 'flex'
    if (bar) bar.style.display = show ? 'none' : 'flex'
    label.style.display = show || !label.textContent ? 'none' : 'block'
  }
  button.onclick = function () { toggle() }
  label.onclick = function () { toggle(true) }
  window.addEventListener('message', function (e) {
    if (e.origin === origin && e.data && e.data.type === 'nova-widget-close') toggle(false)
  })

  var bar = null
  function mountBar(cfg) {
    bar = document.createElement('form')
    bar.className = 'nova-bar'
    bar.innerHTML = '<span></span><input aria-label="Posez votre question"><button type="submit" aria-label="Envoyer">&#8593;</button>'
    bar.querySelector('span').innerHTML = (cfg.icon_html || '').replace('width="28" height="28"', 'width="20" height="20"')
    var input = bar.querySelector('input')
    input.placeholder = cfg.label || 'Posez votre question…'
    bar.onsubmit = function (e) {
      e.preventDefault()
      var q = input.value.trim()
      if (q) frame.src = origin + '/widget?page=' + encodeURIComponent(window.location.href) + '&q=' + encodeURIComponent(q)
      input.value = ''
      toggle(true)
    }
    frame.style.left = '50%'; frame.style.transform = 'translateX(-50%)'
    document.head.appendChild(style)
    document.body.appendChild(frame)
    document.body.appendChild(bar)
  }

  function mount(cfg) {
    if (cfg && cfg.enabled === false) return
    if (cfg && cfg.position === 'center') return mountBar(cfg)
    button.innerHTML = (cfg && cfg.icon_html) || '<img src="' + origin + '/logo.png" alt="" style="width:100%;height:100%">'
    label.textContent = (cfg && cfg.label) || ''
    if (!label.textContent) label.style.display = 'none'
    place(cfg && cfg.position)
    document.head.appendChild(style)
    document.body.appendChild(frame)
    document.body.appendChild(button)
    document.body.appendChild(label)
  }

  function start() {
    fetch(origin + '/api/widget/config')
      .then(function (r) { return r.json() })
      .then(mount)
      .catch(function () { mount(null) })
  }
  if (document.body) start()
  else document.addEventListener('DOMContentLoaded', start)
})()
