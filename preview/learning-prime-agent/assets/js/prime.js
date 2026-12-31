(function () {
  // Tabs. The open tab lives in the URL hash, so each one can be linked to.
  var bar = document.querySelector('.tabs');
  var tabs = Array.from(bar.querySelectorAll('[role="tab"]'));

  function fromHash() {
    var name = location.hash.slice(1);
    return tabs.find(function (tab) { return tab.dataset.tab === name; });
  }

  function show(tab) {
    tabs.forEach(function (other) {
      var open = other === tab;
      other.setAttribute('aria-selected', open);
      other.tabIndex = open ? 0 : -1;
      document.getElementById(other.getAttribute('aria-controls')).hidden = !open;
    });
  }

  function open(name) {
    var tab = tabs.find(function (t) { return t.dataset.tab === name; });
    if (tab.getAttribute('aria-selected') !== 'true') history.pushState(null, '', '#' + name);
    show(tab);
    return tab;
  }

  bar.addEventListener('click', function (e) {
    var tab = e.target.closest('[role="tab"]');
    if (tab) open(tab.dataset.tab);
  });

  bar.addEventListener('keydown', function (e) {
    var move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!move) return;
    e.preventDefault();
    var i = (tabs.indexOf(document.activeElement) + move + tabs.length) % tabs.length;
    open(tabs[i].dataset.tab).focus();
  });

  document.querySelectorAll('.tab-next').forEach(function (next) {
    next.hidden = false;
    next.addEventListener('click', function (e) {
      if (!e.target.dataset.tab) return;
      open(e.target.dataset.tab).focus({ preventScroll: true });
      bar.scrollIntoView();
    });
  });

  window.addEventListener('popstate', function () { show(fromHash() || tabs[0]); });

  bar.hidden = false;
  show(fromHash() || tabs[0]);
  if (fromHash()) bar.scrollIntoView();
})();

