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
    label.style.display = show || !label.textContent ? 'none' : 'block'
  }
  button.onclick = function () { toggle() }
  label.onclick = function () { toggle(true) }
  window.addEventListener('message', function (e) {
    if (e.origin === origin && e.data && e.data.type === 'nova-widget-close') toggle(false)
  })

  function mount(cfg) {
    if (cfg && cfg.enabled === false) return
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
