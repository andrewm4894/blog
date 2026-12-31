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
    if (e.target.closest && e.target.closest('#nudge')) return;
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

(function () {
  // A copy of the rules in DeepSeek Harness's repeat-tool-reminder plugin,
  // with the settings from its base bundle.
  var THRESHOLDS = [3, 5, 8];
  var EXCLUDE = ['todo_write', 'team_task_update', 'update_goal'];
  var RESTART_AFTER = ['wait_agent', 'job_output', 'ask_user_question'];

  var GENTLE = 'You are repeating the exact same tool call with identical arguments. ' +
    'Carefully analyze the previous result before calling again: if the task is ' +
    'not complete, try a different approach or different arguments instead of ' +
    'repeating the call.';

  function detailed(tool, count, args) {
    return 'Repeated tool call detected:\n' +
      '- tool: ' + tool + '\n' +
      '- consecutive_calls: ' + count + '\n' +
      '- arguments: ' + args + '\n' +
      'The repeated calls are not making progress. Do not call this tool with ' +
      'these exact arguments again. Inspect the latest result and choose a ' +
      'different action, different arguments, or finish the task if enough ' +
      'evidence has been gathered.';
  }

  var root = document.getElementById('nudge');
  var log = root.querySelector('.nudge-log');
  var list = log.querySelector('ol');
  var empty = log.querySelector('.nudge-empty');
  var state = root.querySelector('.nudge-state');
  var chain = null;
  var timer = null;

  function add(kind, text, note) {
    var item = document.createElement('li');
    item.className = 'is-' + kind;
    var main = document.createElement(kind === 'call' ? 'code' : 'span');
    main.textContent = text;
    item.appendChild(main);
    if (note) {
      var small = document.createElement('small');
      small.textContent = note;
      item.appendChild(small);
    }
    list.appendChild(item);
    empty.hidden = true;
    log.scrollTop = log.scrollHeight;
  }

  function showState() {
    if (!chain) {
      state.textContent = 'Nothing is being counted.';
      return;
    }
    var next = THRESHOLDS.find(function (n) { return n > chain.count; });
    state.textContent = chain.label + ' × ' + chain.count + '. ' +
      (next ? 'Next reminder at ' + next + '.' : 'No more reminders for this call.');
  }

  function call(tool, args, label) {
    if (RESTART_AFTER.includes(tool)) {
      chain = null;
      add('call', label, 'resets the count');
    } else if (EXCLUDE.includes(tool)) {
      add('call', label, 'ignored');
    } else {
      var key = JSON.stringify([tool, args]);
      chain = { key: key, label: label, count: chain && chain.key === key ? chain.count + 1 : 1 };
      add('call', label, 'count ' + chain.count);
      if (THRESHOLDS.includes(chain.count)) {
        add('reminder', chain.count === THRESHOLDS[0] ? GENTLE : detailed(tool, chain.count, args), 'Reminder from the plugin');
      }
    }
    showState();
  }

  function press(button) {
    if (button.hasAttribute('data-user')) {
      chain = null;
      add('user', 'New user message', 'resets the count');
      showState();
    } else {
      call(button.dataset.tool, button.dataset.args, button.textContent);
    }
  }

  function clear() {
    clearInterval(timer);
    chain = null;
    list.textContent = '';
    empty.hidden = false;
    showState();
  }

  var tools = Array.from(root.querySelectorAll('[data-tool]'));
  var RUNS = {
    stuck: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    todos: [0, 2, 0, 2, 0],
    near: [0, 1, 0, 1, 0, 1, 0, 1]
  };

  function play(name) {
    clear();
    var steps = RUNS[name].slice();
    press(tools[steps.shift()]);
    timer = setInterval(function () {
      press(tools[steps.shift()]);
      if (!steps.length) clearInterval(timer);
    }, 600);
  }

  root.addEventListener('click', function (e) {
    var button = e.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-clear')) return clear();
    if (button.dataset.play) return play(button.dataset.play);
    clearInterval(timer);
    press(button);
  });

  root.hidden = false;
  showState();
})();
