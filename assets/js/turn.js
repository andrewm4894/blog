(function () {
  // Tabs. The open tab lives in the URL hash, so each one can be linked to.
  // A #step-3 link opens the tab with the step-through in it.
  var bar = document.querySelector('.tabs');
  var tabs = Array.from(bar.querySelectorAll('[role="tab"]'));

  function fromHash() {
    var name = location.hash.startsWith('#step-') ? 'one-turn' : location.hash.slice(1);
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
    if (e.defaultPrevented || root.closest('[hidden]')) return;
    if (e.key === 'ArrowRight') go(1);
    if (e.key === 'ArrowLeft') go(-1);
  });

  modelView.addEventListener('change', function () {
    root.classList.toggle('model-only', modelView.checked);
  });

  window.addEventListener('hashchange', function () {
    if (!location.hash.startsWith('#step-')) return;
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

(function () {
  // Real dependencies between a few of the harness's plugins. A plugin runs
  // when it is switched on and every service it needs has a running provider.
  var root = document.getElementById('plugs');
  var result = root.querySelector('.plugs-result');
  var plugins = Array.from(root.querySelectorAll('li')).map(function (li) {
    return {
      id: li.dataset.plugin,
      provides: li.dataset.provides,
      needs: li.dataset.needs ? li.dataset.needs.split(' ') : [],
      li: li,
      box: li.querySelector('input'),
      state: li.querySelector('.plugs-state')
    };
  });

  function render() {
    var running = plugins.filter(function (p) { return p.box.checked; });
    function missing(p) {
      return p.needs.filter(function (service) {
        return !running.some(function (other) { return other.provides === service; });
      });
    }
    for (var before = -1; before !== running.length;) {
      before = running.length;
      running = running.filter(function (p) { return !missing(p).length; });
    }

    plugins.forEach(function (p) {
      var on = running.includes(p);
      p.li.className = on ? 'is-running' : p.box.checked ? 'is-waiting' : 'is-off';
      p.state.textContent = on ? 'running' : p.box.checked ? 'waiting for ' + missing(p).join(', ') : 'off';
    });

    function isRunning(id) {
      return running.some(function (p) { return p.id === id; });
    }
    if (!isRunning('agent-loop')) result.textContent = 'No agent loop, so no turns can run.';
    else if (!isRunning('tool-bash')) result.textContent = 'Turns still run, but the model can\'t use the shell.';
    else if (!isRunning('repeat-tool-reminder')) result.textContent = 'Turns run as before, but nothing points out repeated calls.';
    else result.textContent = 'Turns run normally.';
  }

  root.addEventListener('change', render);
  plugins.forEach(function (p) { p.box.hidden = false; });
  root.querySelector('.plugs-hint').hidden = false;
  render();
})();

(function () {
  // Compaction with the plugin's default trigger. Message and summary sizes are made up.
  var WINDOW = 1000000;
  var TRIGGER = Math.floor(Math.min(WINDOW * 0.9, WINDOW - 32768));
  var FIXED = 30000;
  var WORK = 145000;
  var CHECKPOINT = 40000;

  var root = document.getElementById('fill');
  var status = root.querySelector('.fill-status');
  var bars = {
    model: root.querySelector('.fill-model .fill-parts'),
    log: root.querySelector('.fill-log .fill-parts')
  };
  var model, log;

  function total(parts) {
    return parts.reduce(function (sum, part) { return sum + part.size; }, 0);
  }

  function draw(name, parts, scale) {
    bars[name].textContent = '';
    parts.forEach(function (part) {
      var block = document.createElement('i');
      block.className = 'is-' + part.kind;
      block.style.width = part.size / scale * 100 + '%';
      bars[name].appendChild(block);
    });
    root.querySelector('[data-size="' + name + '"]').textContent = total(parts).toLocaleString('en') + ' tokens';
  }

  function render(text) {
    status.textContent = text;
    draw('model', model, WINDOW);
    draw('log', log, Math.max(WINDOW, total(log)));
    root.querySelector('[data-fill="compact"]').disabled = !model.some(function (p) { return p.kind === 'history'; });
  }

  function compact() {
    var checkpoint = { kind: 'checkpoint', size: CHECKPOINT };
    model = [model[0], checkpoint];
    log.push(checkpoint);
  }

  var actions = {
    work: function () {
      var full = total(model) >= TRIGGER;
      if (full) compact();
      var part = { kind: 'history', size: WORK };
      model.push(part);
      log.push(part);
      if (full) render('Compacted before the next step, then carried on.');
      else if (total(model) >= TRIGGER) render('Past the limit. It will compact before the next step.');
      else render('There is still room.');
    },
    compact: function () {
      compact();
      render('Compacted because you asked.');
    },
    reset: function () {
      model = [{ kind: 'fixed', size: FIXED }];
      log = model.slice();
      render('A new session. Do some work to fill it up.');
    }
  };

  root.addEventListener('click', function (e) {
    var button = e.target.closest('[data-fill]');
    if (button) actions[button.dataset.fill]();
  });

  root.querySelector('.fill-limit').style.left = TRIGGER / WINDOW * 100 + '%';
  root.hidden = false;
  actions.reset();
})();
