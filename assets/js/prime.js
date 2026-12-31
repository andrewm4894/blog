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

(function () {
  // The demo. Without JavaScript every step is shown in order.
  var root = document.getElementById('cells');
  var steps = Array.from(root.querySelectorAll('.cell'));
  var controls = root.querySelector('.cells-controls');
  var count = controls.querySelector('span');
  var current = 0;

  function render() {
    steps.forEach(function (step, i) { step.hidden = i !== current; });
    count.textContent = (current + 1) + ' of ' + steps.length;
    controls.querySelector('[data-go="-1"]').disabled = current === 0;
    controls.querySelector('[data-go="1"]').disabled = current === steps.length - 1;
  }

  controls.addEventListener('click', function (e) {
    var button = e.target.closest('[data-go]');
    if (!button) return;
    current = Math.min(steps.length - 1, Math.max(0, current + Number(button.dataset.go)));
    render();
  });

  controls.hidden = false;
  root.classList.add('is-stepping');
  render();
})();

(function () {
  // The lessons. Without JavaScript both outcomes are shown.
  document.querySelectorAll('.lesson').forEach(function (lesson) {
    var buttons = lesson.querySelector('.lesson-buttons');
    var results = lesson.querySelectorAll('[data-result]');

    function choose(choice) {
      buttons.querySelectorAll('button').forEach(function (button) {
        button.setAttribute('aria-pressed', button.dataset.choice === choice);
      });
      results.forEach(function (result) { result.hidden = result.dataset.result !== choice; });
    }

    buttons.addEventListener('click', function (e) {
      var button = e.target.closest('[data-choice]');
      if (button) choose(button.dataset.choice);
    });

    buttons.hidden = false;
    choose(null);
  });
})();
