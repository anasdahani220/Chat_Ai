/* Nova Store Assistant : widget à intégrer sur le site de la boutique.
   Usage : <script src="https://VOTRE-DOMAINE/widget.js" defer></script> */
(function () {
  if (window.__novaWidget) return
  window.__novaWidget = true

  var script = document.currentScript
  var origin = new URL(script ? script.src : '/widget.js', window.location.href).origin
  var SAND = '#D8CBB3'
  var CHARCOAL = '#1E1E1C'

  var button = document.createElement('button')
  button.setAttribute('aria-label', 'Ouvrir l’assistant')
  button.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:2147483646;width:60px;height:60px;border-radius:50%;' +
    'border:2px solid ' + SAND + ';background:' + CHARCOAL + ';cursor:pointer;padding:0;overflow:hidden;' +
    'box-shadow:0 8px 24px rgba(0,0,0,0.35);transition:transform .2s'
  button.innerHTML = '<img src="' + origin + '/logo.png" alt="" style="width:100%;height:100%;display:block">'
  button.onmouseenter = function () { button.style.transform = 'scale(1.06)' }
  button.onmouseleave = function () { button.style.transform = 'scale(1)' }

  var frame = document.createElement('iframe')
  frame.title = 'Assistant de la boutique'
  frame.src = origin + '/widget?page=' + encodeURIComponent(window.location.href)
  frame.style.cssText = 'position:fixed;right:20px;bottom:92px;z-index:2147483647;width:380px;height:580px;' +
    'max-width:calc(100vw - 40px);max-height:calc(100vh - 120px);border:1px solid rgba(216,203,179,0.35);' +
    'border-radius:18px;box-shadow:0 16px 48px rgba(0,0,0,0.45);background:' + CHARCOAL + ';display:none'

  function toggle(open) {
    var show = typeof open === 'boolean' ? open : frame.style.display === 'none'
    frame.style.display = show ? 'block' : 'none'
  }
  button.onclick = function () { toggle() }
  window.addEventListener('message', function (e) {
    if (e.origin === origin && e.data && e.data.type === 'nova-widget-close') toggle(false)
  })

  function mount() {
    document.body.appendChild(frame)
    document.body.appendChild(button)
  }
  if (document.body) mount()
  else document.addEventListener('DOMContentLoaded', mount)
})()
