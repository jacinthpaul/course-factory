// Course Factory landing page: theme toggle, Windows/macOS install steps, copy buttons.
(function () {
  var root = document.documentElement;
  var KEY = 'cf-landing-theme';

  function current() {
    if (root.dataset.theme) return root.dataset.theme;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.getElementById('theme').addEventListener('click', function () {
    var next = current() === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem(KEY, next); } catch (e) {}
  });

  // Install steps: show Windows or macOS/Linux commands. Default to what the visitor is on.
  var buttons = document.querySelectorAll('.os button');
  function pick(os) {
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.pick === os)); });
    document.querySelectorAll('.pane').forEach(function (p) { p.hidden = p.dataset.os !== os; });
  }
  buttons.forEach(function (b) { b.addEventListener('click', function () { pick(b.dataset.pick); }); });
  var ua = navigator.userAgent || '';
  pick(/Mac|Linux|iPhone|iPad|Android/.test(ua) && !/Windows/.test(ua) ? 'mac' : 'win');

  // Copy buttons on code blocks.
  document.querySelectorAll('pre .copy').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var text = btn.parentElement.querySelector('code').innerText;
      var done = function () { btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = 'Copy'; }, 1500); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () {});
    });
  });
})();
