const APP_VERSION = '1.1';
const CONTENT_MANIFEST = 'content-manifest.json';
const DB_NAME = 'persian-course-progress';
const DB_VERSION = 1;
const $app = document.getElementById('app');
let manifest = null, lesson = null, progress = null, currentCards = [], cardIndex = 0, cardBack = false, audio = null, currentView = 'home';

const fa = s => s;
const todayKey = () => new Date().toLocaleDateString('en-CA');
const fmt = n => new Intl.NumberFormat('ru-RU').format(n);

function getCardTheme(type) {
  if (type === 'حرف') return 'theme-letter';
  if (type === 'کلمه') return 'theme-word';
  if (type === 'دیالوگ') return 'theme-dialogue';
  return 'theme-phrase';
}

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('state')) db.createObjectStore('state', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getState() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('state', 'readonly');
    const r = tx.objectStore('state').get('main');
    r.onsuccess = () => resolve(r.result?.value || { cards: {}, sessions: 0, practiceDays: [], lastSection: null });
    r.onerror = () => reject(r.error);
  });
}

async function saveState() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('state', 'readwrite');
    tx.objectStore('state').put({ id: 'main', value: progress });
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

function toast(s) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = s;
  el.classList.remove('hide');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.remove(), 3200);
}

function header() {
  return `<header class="top"><div class="brand">Персидский язык</div><div class="version">V${APP_VERSION}</div></header>`;
}

function shell(content) {
  $app.innerHTML = `<main class="shell">${header()}${content}<div class="footer">Дополнительная практика к занятиям с преподавателем</div></main>`;
}

async function loadLesson() {
  const first = manifest.lessons.find(x => x.id === 'lesson-01');
  const res = await fetch(first.file);
  lesson = await res.json();
}

function countLearned() {
  return lesson.cards.filter(c => (progress.cards[c.id]?.visits || 0) >= 3).length;
}

function dueCards() {
  const now = Date.now();
  return lesson.cards.filter(c => {
    const s = progress.cards[c.id];
    return s && s.dueAt <= now;
  });
}

function markDay() {
  const k = todayKey();
  if (!progress.practiceDays.includes(k)) {
    progress.practiceDays.push(k);
    progress.practiceDays = progress.practiceDays.slice(-365);
  }
}

function cardState(id) {
  return progress.cards[id] || (progress.cards[id] = { visits: 0, repeats: 0, dueAt: 0, lastSeen: 0 });
}

async function home() {
  currentView = 'home';
  const due = dueCards().length;
  const learned = countLearned();
  const total = lesson.cards.length;
  shell(`
    <h1 class="page-title">Добро пожаловать!</h1>
    <p class="sub">Продолжайте знакомиться с персидским языком — шаг за шагом.</p>
    <div id="content-notice"></div>
    <div class="section-label">УРОКИ</div>
    <button class="item" onclick="openLessonMenu()">
      <span class="item-main">
        <span class="item-icon">1</span>
        <span>
          <span class="item-title">Урок 1</span>
          <span class="item-desc">Буквы, слова, фразы и диалог</span>
        </span>
      </span>
      <span class="badge good">Доступен</span>
      <span class="arrow">›</span>
    </button>
    <div class="item" style="opacity:.58">
      <span class="item-main">
        <span class="item-icon">2</span>
        <span>
          <span class="item-title">Урок 2</span>
          <span class="item-desc">Новые материалы появятся позже</span>
        </span>
      </span>
      <span class="badge soon">Скоро</span>
    </div>
    <div class="section-label">ОБУЧЕНИЕ</div>
    <button class="item" onclick="openPractice()">
      <span class="item-main">
        <span class="item-icon">↻</span>
        <span>
          <span class="item-title">Упражнения и повторение</span>
          <span class="item-desc">Плановые карточки и повторение материала</span>
        </span>
      </span>
      <span class="badge ${due ? 'good' : ''}">${due ? due + ' карточек' : 'Открыть'}</span>
      <span class="arrow">›</span>
    </button>
    <button class="item" onclick="openProgress()">
      <span class="item-main">
        <span class="item-icon">▥</span>
        <span>
          <span class="item-title">Мой прогресс</span>
          <span class="item-desc">Ваши результаты обучения</span>
        </span>
      </span>
      <span class="arrow">›</span>
    </button>
    <div class="section-label">ИНФОРМАЦИЯ</div>
    <button class="item" onclick="openSettings()">
      <span class="item-main"><span class="item-icon">⚙</span><span class="item-title">Настройки</span></span>
      <span class="arrow">›</span>
    </button>
    <button class="item" onclick="openAbout()">
      <span class="item-main"><span class="item-icon">ⓘ</span><span class="item-title">О проекте</span></span>
      <span class="arrow">›</span>
    </button>
    <button class="item" onclick="openGuide()">
      <span class="item-main"><span class="item-icon">?</span><span class="item-title">Как пользоваться приложением</span></span>
      <span class="arrow">›</span>
    </button>
    <div class="panel">
      <div class="list-row"><span>Выучено слов и карточек</span><strong>${learned} / ${total}</strong></div>
      <div class="list-row"><span>Просмотрено карточек</span><strong>${lesson.cards.filter(c => cardState(c.id).visits > 0).length}</strong></div>
      <div class="list-row"><span>Дней обучения</span><strong>${progress.practiceDays.length}</strong></div>
    </div>
  `);
  checkContentUpdate();
}

function openLessonMenu() {
  currentView = 'lessonMenu';
  shell(`
    <button class="back" onclick="home()">← Главная</button>
    <h1 class="page-title">Урок 1</h1>
    <p class="sub">Выберите раздел. Вы можете проходить их в рекомендуемом порядке или возвращаться к любому разделу.</p>
    ${lesson.sections.map((s, i) => `
      <button class="item" onclick="openSection('${s.id}')">
        <span class="item-main">
          <span class="item-icon">${['ا', 'ب', 'م', '↔'][i] || '•'}</span>
          <span>
            <span class="item-title">${s.title}</span>
            <span class="item-desc">${lesson.cards.filter(c => s.types.includes(c.type)).length} карточек</span>
          </span>
        </span>
        <span class="arrow">›</span>
      </button>
    `).join('')}
    <button class="item" onclick="startLessonReview()">
      <span class="item-main">
        <span class="item-icon">↻</span>
        <span>
          <span class="item-title">Повторить весь урок</span>
          <span class="item-desc">Все карточки урока 1</span>
        </span>
      </span>
      <span class="arrow">›</span>
    </button>
  `);
}

function openSection(id) {
  const sec = lesson.sections.find(s => s.id === id);
  currentCards = lesson.cards.filter(c => sec.types.includes(c.type));
  progress.lastSection = id;
  saveState();
  startCards(currentCards, `${sec.title} · Урок 1`, 'section');
}

function startLessonReview() {
  currentCards = [...lesson.cards];
  startCards(currentCards, 'Повторение урока 1', 'lesson');
}

function startCards(cards, title, source) {
  if (!cards.length) {
    toast('В этом разделе пока нет карточек.');
    return;
  }
  currentCards = cards;
  cardIndex = 0;
  cardBack = false;
  currentView = 'cards';
  progress.sessions++;
  markDay();
  saveState();
  renderCard(title, source);
}

function renderCard(title, source) {
  const c = currentCards[cardIndex];
  const s = cardState(c.id);
  s.visits++;
  s.lastSeen = Date.now();
  s.dueAt = Date.now() + 24 * 60 * 60 * 1000;
  saveState();
  cardBack = false;

  const audioUrl = `audio/lesson-01/${encodeURIComponent(c.audio)}`;
  const themeClass = getCardTheme(c.type);

  shell(`
    <button class="back" onclick="${source === 'review' ? 'openPractice()' : 'openLessonMenu()'}">← Назад</button>
    <div style="display:flex;justify-content:space-between;align-items:center">
      <div class="counter">${title}</div>
      <div class="counter"><strong>${cardIndex + 1}</strong> / ${currentCards.length}</div>
    </div>

    <div class="flip-scene ${themeClass}" id="flip-scene" onclick="toggleFlip()">
      <div class="flip-card" id="flashcard">
        
        <!-- روی کارت -->
        <div class="card-face card-front">
          <div class="card-type-pill">${c.type}</div>
          <div class="persian" dir="rtl" lang="fa">${c.fa}</div>
          <div style="display:flex;flex-direction:column;align-items:center;gap:10px">
            <button class="sound" id="play-audio" aria-label="Прослушать" onclick="event.stopPropagation()">🔊</button>
            <div class="flip-hint">↻ Нажмите на карточку, чтобы перевернуть</div>
          </div>
        </div>

        <!-- پشت کارت -->
        <div class="card-face card-back">
          <div class="card-type-pill">${c.type}</div>
          <div class="persian-mini" dir="rtl" lang="fa">${c.fa}</div>
          <div class="pron" lang="ru">${c.pronunciation}</div>
          <div class="meaning">${c.ru}</div>
          ${c.note ? `<div class="note">${c.note}</div>` : '<div style="height:4px"></div>'}
          <div class="flip-hint">↻ Нажмите, чтобы вернуться</div>
        </div>

      </div>
    </div>

    <div class="btn-row">
      <button class="btn secondary" onclick="repeatCurrent()">🔊 Повторить звук</button>