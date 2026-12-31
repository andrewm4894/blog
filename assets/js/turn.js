(function () {
  var root = document.getElementById('turn');
  var stops = Array.from(root.querySelectorAll('.stop'));
  var events = Array.from(root.querySelectorAll('.turn-log li'));
  var controls = root.querySelector('.turn-controls');
  var count = root.querySelector('.turn-count');
  var back = root.querySelector('[data-go="-1"]');
  var next = root.querySelector('[data-go="1"]');
  var modelView = document.getElementById('model-view');

  // The step lives in the URL hash so a step can be linked to.
  function fromHash() {
    var n = parseInt(location.hash.replace('#step-', ''), 10);
    return n >= 1 && n <= stops.length ? n - 1 : 0;
  }

  var current = fromHash();

  function render() {
    var from = Number(stops[current].dataset.from);
    var to = Number(stops[current].dataset.to);
    stops.forEach(function (stop, i) { stop.hidden = i !== current; });
    events.forEach(function (event, i) {
      event.classList.toggle('is-future', i > to);
      event.classList.toggle('is-new', i >= from && i <= to);
    });
    count.textContent = (current + 1) + ' of ' + stops.length;
    back.disabled = current === 0;
    next.disabled = current === stops.length - 1;
  }

  function go(delta) {
    var target = current + delta;
    if (target < 0 || target >= stops.length) return;
    current = target;
    history.replaceState(null, '', '#step-' + (current + 1));
    render();
  }

  controls.addEventListener('click', function (e) {
    var button = e.target.closest('[data-go]');
    if (button) go(Number(button.dataset.go));
  });

  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key === 'ArrowRight') go(1);
    if (e.key === 'ArrowLeft') go(-1);
  });

  modelView.addEventListener('change', function () {
    root.classList.toggle('model-only', modelView.checked);
  });

  window.addEventListener('hashchange', function () {
    current = fromHash();
    render();
  });

  controls.hidden = false;
  modelView.closest('label').hidden = false;
  root.classList.add('is-stepping');
  render();
})();
