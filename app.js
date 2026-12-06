 (() => {

  'use strict';

  const DATA = window.SIMULACROS_DATA;

  const root = document.getElementById('app');

  const KEYS = {
    history: 'ics-simulacros-history-v1',
    session: 'ics-simulacros-session-v1',
    settings: 'ics-simulacros-settings-v1'
  };

  const letters = ['A', 'B', 'C', 'D'];

  let screen = 'home';

  let lastResult = null;

  let deferredInstall = null;

  const read = (key, fallback) => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  };

  const write = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  };

  const esc = value =>
    String(value ?? '').replace(
      /[&<>'"]/g,
      c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;'
      }[c])
    );

  const shuffle = array => {
    const a = [...array];

    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }

    return a;
  };

  const getExam = id => DATA.exams.find(e => e.id === Number(id));

  const session = () => read(KEYS.session, null);

  const history = () => read(KEYS.history, {});

  const settings = () => ({
    shuffleQuestions: false,
    ...read(KEYS.settings, {})
  });

  const saveSession = s => write(KEYS.session, s);

  const clearSession = () => localStorage.removeItem(KEYS.session);

  function toast(message) {

    document.querySelector('.toast')?.remove();

    const el = document.createElement('div');

    el.className = 'toast';

    el.textContent = message;

    document.body.appendChild(el);

    setTimeout(() => el.remove(), 2600);

  }

  function hero() {

    const h = history();

    const attempts = Object.values(h).reduce(
      (n, x) => n + (x.attempts || 0),
      0
    );

    const completed = Object.values(h).filter(x => x.attempts).length;

    return `<header class="hero">

      <div class="partner-logos" aria-label="Entitats col·laboradores">

        <div class="logo-slot logo-slot-left">
          <img
            class="partner-logo forum-logo"
            src="assets/logo-forum-format.jpg"
            alt="Forum Format"
            width="300"
            height="171"
          >
        </div>

        <div class="logo-slot logo-slot-right">
          <img
            class="partner-logo ugt-logo"
            src="assets/logo-ugt.png"
            alt="Serveis Públics UGT"
            width="417"
            height="111"
          >
        </div>

      </div>

      <div class="brand">

        <div class="brand-mark" aria-hidden="true">✓</div>

        <div>
          <h1>Simulacres ICS</h1>
          <p>Practica, corregeix i repassa des del mòbil</p>
        </div>

      </div>

      <div class="hero-stats">

        <div class="stat">
          <strong>${DATA.examCount}</strong>
          <span>simulacres</span>
        </div>

        <div class="stat">
          <strong>${DATA.questionCount.toLocaleString('ca-ES')}</strong>
          <span>preguntes</span>
        </div>

        <div class="stat">
          <strong>${attempts}</strong>
          <span>intents</span>
        </div>

      </div>

      ${
        completed
          ? `<p style="margin-top:12px;font-size:.78rem">
              Has completat ${completed} de ${DATA.examCount} simulacres.
            </p>`
          : ''
      }

    </header>`;

  }

  function examCard(exam, h, s) {

    const rec = h[exam.id] || {};

    const resumable =
      s &&
      s.examId === exam.id &&
      s.mode === 'full';

    const progress = resumable
      ? Math.round(((s.current || 0) / s.queue.length) * 100)
      : 0;

    const wrong = (rec.wrongIds || []).length;

    return `<article class="exam-card" data-exam="${exam.id}">

      <div class="exam-top">

        <div class="exam-num">

          <div class="num">
            ${String(exam.id).padStart(2, '0')}
          </div>

          <div>
            <h3>${esc(exam.title)}</h3>

            <div class="meta">
              ${exam.questions.length} preguntes · aprovat: ${exam.passPercentage}%
            </div>
          </div>

        </div>

        ${
          rec.attempts
            ? `<span class="badge done">Millor resultat: ${rec.best}%</span>`
            : '<span class="badge">Nou</span>'
        }

      </div>

      ${
        resumable
          ? `<div
              class="progress-track"
              aria-label="Progrés ${progress}%"
            >
              <div
                class="progress-fill"
                style="width:${progress}%"
              ></div>
            </div>

            <div class="meta" style="margin-bottom:9px">
              Pregunta ${Math.min(s.current + 1, s.queue.length)}
              de ${s.queue.length}
            </div>`
          : ''
      }

      <div class="card-actions">

        ${
          resumable
            ? `<button
                class="btn btn-primary"
                onclick="App.resume()"
              >
                Continuar
              </button>

              <button
                class="btn btn-outline"
                onclick="App.restart(${exam.id})"
              >
                Reiniciar
              </button>`
            : `<button
                class="btn btn-primary"
                onclick="App.start(${exam.id})"
              >
                Començar
              </button>`
        }

        ${
          wrong
            ? `<button
                class="btn btn-soft"
                onclick="App.review(${exam.id})"
              >
                Repassar ${wrong} errors
              </button>`
            : ''
        }

      </div>

    </article>`;

  }

  function renderHome(filter = '') {

    screen = 'home';

    const h = history();

    const s = session();

    const cfg = settings();

    const filtered = DATA.exams.filter(
      e =>
        e.title.toLowerCase().includes(filter.toLowerCase()) ||
        String(e.id).includes(filter)
    );

    root.innerHTML = `<main class="shell">

      ${hero()}

      <div class="toolbar">

        <input
          id="examSearch"
          class="search"
          type="search"
          placeholder="Cercar un simulacre…"
          value="${esc(filter)}"
          aria-label="Cercar un simulacre"
        >

        <button
          id="installBtn"
          class="btn btn-outline"
          style="${deferredInstall ? '' : 'display:none'}"
          onclick="App.install()"
        >
          Instal·lar
        </button>

      </div>

      <div class="section-title">

        <h2>Tots els simulacres</h2>

        <span>${filtered.length} disponibles</span>

      </div>

      <section class="exam-list">

        ${
          filtered.length
            ? filtered.map(e => examCard(e, h, s)).join('')
            : '<div class="empty">No s’ha trobat cap simulacre.</div>'
        }

      </section>

      <section class="settings">

        <h2>Configuració</h2>

        <label class="switch-row">

          <span>Barrejar l’ordre de les preguntes en començar</span>

          <span class="switch">

            <input
              id="shuffleSetting"
              type="checkbox"
              ${cfg.shuffleQuestions ? 'checked' : ''}
            >

            <span class="slider"></span>

          </span>

        </label>

      </section>

      <p class="footer-note">
        El progrés i els resultats es desen en aquest dispositiu.
        Les preguntes, les respostes, les justificacions i les referències
        estan disponibles sense connexió en la versió instal·lada.
      </p>

    </main>`;

    document
      .getElementById('examSearch')
      ?.addEventListener(
        'input',
        e => renderHome(e.target.value)
      );

    document
      .getElementById('shuffleSetting')
      ?.addEventListener(
        'change',
        e => {
          write(
            KEYS.settings,
            {
              ...settings(),
              shuffleQuestions: e.target.checked
            }
          );

          toast('Configuració desada');
        }
      );

  }

  function newSession(exam, mode = 'full') {

    const cfg = settings();

    let queue = exam.questions.map((_, i) => i);

    if (mode === 'review') {

      const wrong = new Set(
        history()[exam.id]?.wrongIds || []
      );

      queue = queue.filter(
        i => wrong.has(exam.questions[i].id)
      );

    } else if (cfg.shuffleQuestions) {

      queue = shuffle(queue);

    }

    const optionOrders = {};

    queue.forEach(i => {
      optionOrders[exam.questions[i].id] = shuffle([0, 1, 2, 3]);
    });

    return {
      examId: exam.id,
      mode,
      queue,
      optionOrders,
      current: 0,
      answers: {},
      checked: {},
      startedAt: new Date().toISOString()
    };

  }

  function start(id, mode = 'full') {

    const exam = getExam(id);

    if (!exam) return;

    const s = newSession(exam, mode);

    if (!s.queue.length) {
      toast('No hi ha preguntes errònies pendents de repassar.');
      return;
    }

    saveSession(s);

    screen = 'quiz';

    renderQuiz();

  }

  function resume() {

    if (!session()) return renderHome();

    screen = 'quiz';

    renderQuiz();

  }

  function renderQuiz() {

    const s = session();

    if (!s) return renderHome();

    const exam = getExam(s.examId);

    if (!exam || !s.queue.length) return renderHome();

    const qIndex = s.queue[s.current];

    const q = exam.questions[qIndex];

    const qid = q.id;

    const selected = s.answers[qid];

    const checked = Boolean(s.checked[qid]);

    const isCorrect =
      checked &&
      selected === q.answer;

    const order =
      s.optionOrders[qid] ||
      [0, 1, 2, 3];

    const options = order.map((orig, display) => {

      let cls = 'option';

      if (selected === orig) {
        cls += ' selected';
      }

      if (checked && orig === q.answer) {
        cls += ' correct';
      } else if (checked && selected === orig) {
        cls += ' wrong';
      }

      return `<button
        class="${cls}"
        ${checked ? 'disabled' : ''}
        onclick="App.choose(${orig})"
      >
        <span class="letter">${letters[display]}</span>
        <span>${esc(q.options[orig])}</span>
      </button>`;

    }).join('');

    const feedback = checked
      ? `<section class="feedback ${isCorrect ? 'good' : 'bad'}">

          <div class="feedback-title">

            <span aria-hidden="true">
              ${isCorrect ? '✓' : '✕'}
            </span>

            ${
              isCorrect
                ? 'Resposta correcta'
                : 'Resposta incorrecta'
            }

          </div>

          ${
            !isCorrect
              ? `<p>
                  <strong>Resposta correcta:</strong>
                  ${esc(q.options[q.answer])}
                </p>`
              : ''
          }

          <p>
            <strong>Justificació literal:</strong>
            ${esc(q.justification)}
          </p>

          <p class="reference">
            <strong>Referència:</strong>
            ${esc(q.reference)}
          </p>

        </section>`
      : '';

    const pct = Math.round(
      ((s.current + 1) / s.queue.length) * 100
    );

    root.innerHTML = `<main class="shell">

      <header class="topbar">

        <div class="topbar-row">

          <button
            class="btn btn-ghost"
            onclick="App.home()"
          >
            ← Sortir
          </button>

          <div class="topbar-title">
            ${esc(exam.title)}
            ${s.mode === 'review' ? ' · Repàs' : ''}
          </div>

          <div class="counter">
            ${s.current + 1}/${s.queue.length}
          </div>

        </div>

        <div class="quiz-progress">
          <div style="width:${pct}%"></div>
        </div>

      </header>

      <article class="question-card">

        <div class="eyebrow">
          Pregunta ${s.current + 1}
        </div>

        <h2>${esc(q.q)}</h2>

        <div class="options">
          ${options}
        </div>

        ${feedback}

      </article>

      <div class="quiz-actions">

        ${
          !checked
            ? `<button
                class="btn btn-primary wide"
                ${selected === undefined ? 'disabled' : ''}
                onclick="App.check()"
              >
                Comprovar la resposta
              </button>`
            : `<button
                class="btn btn-primary wide"
                onclick="App.next()"
              >
                ${
                  s.current === s.queue.length - 1
                    ? 'Veure el resultat'
                    : 'Pregunta següent'
                }
              </button>`
        }

      </div>

      <p class="hint">
        El teu progrés es desa automàticament.
      </p>

    </main>`;

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });

  }

  function choose(originalIndex) {

    const s = session();

    if (!s) return;

    const exam = getExam(s.examId);

    const q = exam.questions[s.queue[s.current]];

    if (s.checked[q.id]) return;

    s.answers[q.id] = Number(originalIndex);

    saveSession(s);

    renderQuiz();

  }

  function check() {

    const s = session();

    if (!s) return;

    const exam = getExam(s.examId);

    const q = exam.questions[s.queue[s.current]];

    if (s.answers[q.id] === undefined) return;

    s.checked[q.id] = true;

    saveSession(s);

    renderQuiz();

  }

  function next() {

    const s = session();

    if (!s) return;

    if (s.current < s.queue.length - 1) {

      s.current++;

      saveSession(s);

      renderQuiz();

    } else {

      finish();

    }

  }

  function calculate(s) {

    const exam = getExam(s.examId);

    let correct = 0;

    const wrongIds = [];

    s.queue.forEach(i => {

      const q = exam.questions[i];

      if (s.answers[q.id] === q.answer) {
        correct++;
      } else {
        wrongIds.push(q.id);
      }

    });

    return {
      correct,
      wrong: s.queue.length - correct,
      total: s.queue.length,
      pct: Math.round(correct / s.queue.length * 100),
      wrongIds
    };

  }

  function finish() {

    const s = session();

    if (!s) return renderHome();

    const exam = getExam(s.examId);

    const result = calculate(s);

    const h = history();

    const previous = h[exam.id] || {
      attempts: 0,
      best: 0,
      wrongIds: []
    };

    if (s.mode === 'full') {

      h[exam.id] = {
        attempts: previous.attempts + 1,
        best: Math.max(previous.best || 0, result.pct),
        last: result.pct,
        wrongIds: result.wrongIds,
        completedAt: new Date().toISOString()
      };

    } else {

      h[exam.id] = {
        ...previous,
        wrongIds: result.wrongIds,
        lastReviewAt: new Date().toISOString()
      };

    }

    write(KEYS.history, h);

    clearSession();

    lastResult = {
      ...result,
      examId: exam.id,
      mode: s.mode,
      pass: result.pct >= exam.passPercentage
    };

    screen = 'result';

    renderResult();

  }

  function renderResult() {

    if (!lastResult) return renderHome();

    const r = lastResult;

    const exam = getExam(r.examId);

    const label = r.pass
      ? 'Simulacre superat!'
      : 'Continua practicant';

    root.innerHTML = `<main class="shell">

      <section class="result-card">

        <div class="result-icon ${r.pass ? '' : 'fail'}">
          ${r.pass ? '🏆' : '📚'}
        </div>

        <h1>${label}</h1>

        <p class="result-sub">

          ${esc(exam.title)}

          ${
            r.mode === 'review'
              ? ' · Repàs dels errors'
              : ''
          }

        </p>

        <div
          class="score-ring"
          style="--score:${r.pct * 3.6}deg"
        >

          <div class="score-inner">

            <div>
              <strong>${r.pct}%</strong>
              <span>resultat</span>
            </div>

          </div>

        </div>

        <div class="result-grid">

          <div>
            <strong>${r.correct}</strong>
            <span>encerts</span>
          </div>

          <div>
            <strong>${r.wrong}</strong>
            <span>errors</span>
          </div>

          <div>
            <strong>${r.total}</strong>
            <span>total</span>
          </div>

        </div>

        <div class="result-actions">

          ${
            r.wrong
              ? `<button
                  class="btn btn-soft wide"
                  onclick="App.review(${exam.id})"
                >
                  Repassar ${r.wrong} preguntes errònies
                </button>`
              : ''
          }

          <button
            class="btn btn-primary wide"
            onclick="App.start(${exam.id})"
          >
            Repetir el simulacre
          </button>

          <button
            class="btn btn-outline wide"
            onclick="App.home()"
          >
            Tornar a tots els simulacres
          </button>

        </div>

      </section>

    </main>`;

  }

  function restart(id) {

    if (
      confirm(
        'Vols esborrar el progrés actual i tornar a començar?'
      )
    ) {
      start(id, 'full');
    }

  }

  function home() {

    renderHome();

  }

  function review(id) {

    start(id, 'review');

  }

  function changeSetting(name, value) {

    write(
      KEYS.settings,
      {
        ...settings(),
        [name]: value
      }
    );

  }

  async function install() {

    if (!deferredInstall) return;

    deferredInstall.prompt();

    await deferredInstall.userChoice;

    deferredInstall = null;

    renderHome();

  }

  window.addEventListener(
    'beforeinstallprompt',
    e => {

      e.preventDefault();

      deferredInstall = e;

      if (screen === 'home') {
        renderHome();
      }

    }
  );

  window.addEventListener(
    'appinstalled',
    () => {

      deferredInstall = null;

      toast('Aplicació instal·lada');

    }
  );

  if (
    'serviceWorker' in navigator &&
    location.protocol !== 'file:'
  ) {

    window.addEventListener(
      'load',
      () =>
        navigator.serviceWorker
          .register('./sw.js')
          .catch(() => {})
    );

  }

  window.App = {
    start,
    resume,
    choose,
    check,
    next,
    restart,
    home,
    review,
    install,
    changeSetting
  };

  renderHome();

})();
   
    
  
