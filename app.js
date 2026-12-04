const APP_VERSION = '1.6';
const CONTENT_MANIFEST = 'content-manifest.json';
const DB_NAME = 'persian-course-progress';
const DB_VERSION = 1;
const $app = document.getElementById('app');

let manifest = null, lesson = null, progress = null, currentCards = [], cardIndex = 0, cardBack = false, audio = null, currentView = 'home';

function todayKey() { return new Date().toLocaleDateString('en-CA'); }
function getCardTheme(t) { return t === 'حرف' ? 'theme-letter' : t === 'کلمه' ? 'theme-word' : t === 'دیالوگ' ? 'theme-dialogue' : 'theme-phrase'; }

function openDB() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, DB_VERSION);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('state')) r.result.createObjectStore('state', { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

async function getState() {
  const db = await openDB();
  return new Promise((res, rej) => {
    const r = db.transaction('state', 'readonly').objectStore('state').get('main');
    r.onsuccess = () => res(r.result?.value || { cards: {}, sessions: 0, practiceDays: [], lastSection: null });
    r.onerror = () => rej(r.error);
  });
}

async function saveState() {
  const db = await openDB();
  return new Promise((res, rej) => {
    const tx = db.transaction('state', 'readwrite');
    tx.objectStore('state').put({ id: 'main', value: progress });
    tx.oncomplete = res;
    tx.onerror = () => rej(tx.error);
  });
}

function toast(s) {
  let el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el); }
  el.textContent = s; el.classList.remove('hide');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => el.remove(), 3200);
}

function header() { return '<header class="top"><div class="brand">Персидский язык</div><div class="version">V' + APP_VERSION + '</div></header>'; }
function shell(c) { $app.innerHTML = '<main class="shell">' + header() + c + '<div class="footer">Дополнительная практика к занятиям с преподавателем</div></main>'; }

async function loadLesson() {
  const f = manifest.lessons.find(x => x.id === 'lesson-01');
  lesson = await (await fetch(f.file)).json();
}

function countLearned() { return lesson.cards.filter(c => (progress.cards[c.id]?.visits || 0) >= 3).length; }
function dueCards() { const now = Date.now(); return lesson.cards.filter(c => progress.cards[c.id]?.dueAt <= now); }
function markDay() { const k = todayKey(); if (!progress.practiceDays.includes(k)) { progress.practiceDays.push(k); progress.practiceDays = progress.practiceDays.slice(-365); } }
function cardState(id) { return progress.cards[id] || (progress.cards[id] = { visits: 0, repeats: 0, dueAt: 0, lastSeen: 0 }); }

async function home() {
  currentView = 'home';
  const due = dueCards().length, learned = countLearned(), total = lesson.cards.length;
  const seen = lesson.cards.filter(c => cardState(c.id).visits > 0).length;
  shell([
    '<h1 class="page-title">Добро пожаловать!</h1><p class="sub">Продолжайте знакомиться с персидским языком — шаг за шагом.</p><div id="content-notice"></div>',
    '<div class="section-label">УРОКИ</div>',
    '<button class="item" onclick="openLessonMenu()"><span class="item-main"><span class="item-icon">1</span><span><span class="item-title">Урок 1</span><span class="item-desc">Буквы, слова, фразы и диалог</span></span></span><span class="badge good">Доступен</span><span class="arrow">›</span></button>',
    '<div class="item" style="opacity:.58"><span class="item-main"><span class="item-icon">2</span><span><span class="item-title">Урок 2</span><span class="item-desc">Новые материалы появятся позже</span></span></span><span class="badge soon">Скоро</span></div>',
    '<div class="section-label">ОБУЧЕНИЕ</div>',
    '<button class="item" onclick="openPractice()"><span class="item-main"><span class="item-icon">↻</span><span><span class="item-title">Упражнения и повторение</span><span class="item-desc">Плановые карточки и повторение материала</span></span></span><span class="badge ' + (due ? 'good' : '') + '">' + (due ? due + ' карточек' : 'Открыть') + '</span><span class="arrow">›</span></button>',
    '<button class="item" onclick="openProgress()"><span class="item-main"><span class="item-icon">▥</span><span><span class="item-title">Мой прогресс</span><span class="item-desc">Ваши результаты обучения</span></span></span><span class="arrow">›</span></button>',
    '<div class="section-label">ИНФОРМАЦИЯ</div>',
    '<button class="item" onclick="openSettings()"><span class="item-main"><span class="item-icon">⚙</span><span class="item-title">Настройки</span></span><span class="arrow">›</span></button>',
    '<button class="item" onclick="openAbout()"><span class="item-main"><span class="item-icon">ⓘ</span><span class="item-title">О проекте</span></span><span class="arrow">›</span></button>',
    '<button class="item" onclick="openGuide()"><span class="item-main"><span class="item-icon">?</span><span class="item-title">Как пользоваться приложением</span></span><span class="arrow">›</span></button>',
    '<div class="panel"><div class="list-row"><span>Выучено слов и карточек</span><strong>' + learned + ' / ' + total + '</strong></div><div class="list-row"><span>Просмотрено карточек</span><strong>' + seen + '</strong></div><div class="list-row"><span>Дней обучения</span><strong>' + progress.practiceDays.length + '</strong></div></div>'
  ].join(''));
  checkContentUpdate();
}

function openLessonMenu() {
  currentView = 'lessonMenu';
  const icons = ['ا', 'ب', 'م', '↔'];
  const secs = lesson.sections.map((s, i) => '<button class="item" onclick="openSection(\'' + s.id + '\')"><span class="item-main"><span class="item-icon">' + (icons[i] || '•') + '</span><span><span class="item-title">' + s.title + '</span><span class="item-desc">' + lesson.cards.filter(c => s.types.includes(c.type)).length + ' карточек</span></span></span><span class="arrow">›</span></button>').join('');
  shell('<button class="back" onclick="home()">← Главная</button><h1 class="page-title">Урок 1</h1><p class="sub">Выберите раздел. Вы можете проходить их в рекомендуемом порядке или возвращаться к любому разделу.</p>' + secs + '<button class="item" onclick="startLessonReview()"><span class="item-main"><span class="item-icon">↻</span><span><span class="item-title">Повторить весь урок</span><span class="item-desc">Все карточки урока 1</span></span></span><span class="arrow">›</span></button>');
}

function openSection(id) {
  const sec = lesson.sections.find(s => s.id === id);
  currentCards = lesson.cards.filter(c => sec.types.includes(c.type));
  progress.lastSection = id; saveState();
  startCards(currentCards, sec.title + ' · Урок 1', 'section');
}

function startLessonReview() { currentCards = lesson.cards.slice(); startCards(currentCards, 'Повторение урока 1', 'lesson'); }

function startCards(cards, title, source) {
  if (!cards.length) { toast('В этом разделе пока нет карточек.'); return; }
  currentCards = cards; cardIndex = 0; cardBack = false; currentView = 'cards';
  progress.sessions++; markDay(); saveState(); renderCard(title, source);
}

function renderCard(title, source) {
  const c = currentCards[cardIndex], s = cardState(c.id);
  s.visits++; s.lastSeen = Date.now(); s.dueAt = Date.now() + 86400000; saveState(); cardBack = false;
  const audioUrl = 'audio/lesson-01/' + encodeURIComponent(c.audio);
  const theme = getCardTheme(c.type);
  const backFn = source === 'review' ? 'openPractice()' : 'openLessonMenu()';
  const nextTxt = cardIndex === currentCards.length - 1 ? 'Завершить ✓' : 'Далее →';
  const noteHtml = c.note ? '<div class="note">' + c.note + '</div>' : '<div style="height:4px"></div>';
  shell([
    '<button class="back" onclick="' + backFn + '">← Назад</button>',
    '<div style="display:flex;justify-content:space-between;align-items:center"><div class="counter">' + title + '</div><div class="counter"><strong>' + (cardIndex + 1) + '</strong> / ' + currentCards.length + '</div></div>',
    '<div class="flip-scene ' + theme + '" id="flip-scene" onclick="toggleFlip()"><div class="flip-card" id="flashcard">',
    '<div class="card-face card-front"><div class="card-type-pill">' + c.type + '</div><div class="persian" dir="rtl" lang="fa">' + c.fa + '</div><div style="display:flex;flex-direction:column;align-items:center;gap:10px"><button class="sound" id="play-audio">🔊</button><div class="flip-hint">↻ Нажмите на карточку, чтобы перевернуть</div></div></div>',
    '<div class="card-face card-back"><div class="card-type-pill">' + c.type + '</div><div class="persian-mini" dir="rtl" lang="fa">' + c.fa + '</div><div class="pron" lang="ru">' + c.pronunciation + '</div><div class="meaning">' + c.ru + '</div>' + noteHtml + '<div class="flip-hint">↻ Нажмите, чтобы вернуться</div></div>',
    '</div></div>',
    '<div class="btn-row"><button class="btn secondary" onclick="repeatCurrent()">🔊 Повторить звук</button><button class="btn" onclick="nextCard(\'' + source + '\')">' + nextTxt + '</button></div>',
    '<div class="btn-row"><button class="btn ghost" onclick="prevCard(\'' + source + '\')" ' + (cardIndex === 0 ? 'disabled' : '') + '>← Назад</button><button class="btn ghost" onclick="toggleFlip()">↻ Перевернуть</button></div>'
  ].join(''));
  document.getElementById('play-audio').onclick = e => { e.stopPropagation(); playCurrent(audioUrl); };
}

function toggleFlip() { const c = document.getElementById('flashcard'); if (c) { cardBack = !cardBack; c.classList.toggle('is-flipped', cardBack); } }
function showAnswer() { const c = document.getElementById('flashcard'); if (c && !cardBack) { cardBack = true; c.classList.add('is-flipped'); } }

function playCurrent(url) {
  if (audio) { audio.pause(); audio = null; }
  audio = new Audio(url);
  const b = document.getElementById('play-audio'); if (b) b.textContent = '…';
  audio.onended = () => { if (b) b.textContent = '🔊'; showAnswer(); };
  audio.onerror = () => { if (b) b.textContent = '🔊'; toast('Не удалось воспроизвести аудио.'); };
  audio.play().catch(() => { if (b) b.textContent = '🔊'; toast('Нажмите на значок ещё раз.'); });
}

function repeatCurrent() { cardState(currentCards[cardIndex].id).repeats++; saveState(); document.getElementById('play-audio')?.click(); }
function nextCard(src) { if (audio) { audio.pause(); audio = null; } if (cardIndex < currentCards.length - 1) { cardIndex++; renderCard(src === 'review' ? 'Повторение' : 'Карточки', src); } else { markDay(); saveState(); showCompletion(src); } }
function prevCard(src) { if (cardIndex > 0) { cardIndex--; renderCard('Карточки', src); } }

function showCompletion(src) {
  currentView = 'complete';
  shell('<div class="panel" style="text-align:center;padding:28px 18px"><div style="font-size:40px">🌱</div><h1 class="page-title">Отличная работа!</h1><p class="sub">Вы завершили эту серию карточек.</p><button class="btn" onclick="' + (src === 'review' ? 'openPractice()' : 'openLessonMenu()') + '">Продолжить</button><div style="height:8px"></div><button class="btn ghost" onclick="home()">На главную</button></div>');
}

function startPracticeByIds(enc) { const ids = JSON.parse(decodeURIComponent(enc)); startCards(ids.map(id => lesson.cards.find(c => c.id === id)).filter(Boolean), 'Повторение на сегодня', 'review'); }
function startPracticeByTypes(enc, t) { const types = JSON.parse(decodeURIComponent(enc)); startCards(lesson.cards.filter(c => types.includes(c.type)), t, 'review'); }
function startPracticeAll() { startCards(lesson.cards.slice(), 'Повторение всего урока', 'review'); }

function openPractice() {
  currentView = 'practice';
  const due = dueCards(), seen = lesson.cards.filter(c => cardState(c.id).visits > 0), dueIds = encodeURIComponent(JSON.stringify(due.map(c => c.id)));
  const rep = lesson.cards.reduce((a, c) => a + (progress.cards[c.id]?.repeats || 0), 0);
  const secs = lesson.sections.map(s => '<button class="item" onclick="startPracticeByTypes(\'' + encodeURIComponent(JSON.stringify(s.types)) + '\',\'' + s.title + '\')"><span class="item-main"><span class="item-icon">↻</span><span class="item-title">' + s.title + '</span></span><span class="arrow">›</span></button>').join('');
  shell('<button class="back" onclick="home()">← Главная</button><h1 class="page-title">Упражнения и повторение</h1><div class="panel"><div class="list-row"><span>Запланировано к повторению</span><strong>' + due.length + '</strong></div><div class="list-row"><span>Просмотренные карточки</span><strong>' + seen.length + '</strong></div><div class="list-row"><span>Выполнено повторений</span><strong>' + rep + '</strong></div><button class="btn" style="width:100%;margin-top:14px" onclick="startPracticeByIds(\'' + dueIds + '\')" ' + (due.length ? '' : 'disabled') + '>Начать повторение</button></div><div class="section-label">ВЫБРАТЬ МАТЕРИАЛ</div>' + secs + '<button class="item" onclick="startPracticeAll()"><span class="item-main"><span class="item-icon">▦</span><span class="item-title">Повторить весь урок</span></span><span class="arrow">›</span></button>');
}

function openProgress() {
  currentView = 'progress';
  const learned = countLearned(), seen = lesson.cards.filter(c => cardState(c.id).visits > 0).length, rep = lesson.cards.reduce((a, c) => a + (progress.cards[c.id]?.repeats || 0), 0), pct = Math.round(learned / lesson.cards.length * 100);
  shell('<button class="back" onclick="home()">← Главная</button><h1 class="page-title">Мой прогресс</h1><div class="panel"><div style="display:flex;justify-content:space-between"><strong>Урок 1</strong><strong>' + pct + '%</strong></div><div class="progress-track" style="margin:12px 0"><div class="progress-fill" style="width:' + pct + '%"></div></div></div><div class="stats"><div class="stat"><strong>' + learned + '</strong><span>Закреплено</span></div><div class="stat"><strong>' + seen + '</strong><span>Просмотрено</span></div><div class="stat"><strong>' + rep + '</strong><span>Повторений</span></div><div class="stat"><strong>' + progress.practiceDays.length + '</strong><span>Дней практики</span></div></div>');
}

function triggerBackupRestore() { document.getElementById('backup-file')?.click(); }
function openSettings() {
  currentView = 'settings';
  shell('<button class="back" onclick="home()">← Главная</button><h1 class="page-title">Настройки</h1><button class="item" onclick="exportBackup()"><span class="item-main"><span class="item-icon">⇩</span><span><span class="item-title">Создать резервную копию</span></span></span><span class="arrow">›</span></button><button class="item" onclick="triggerBackupRestore()"><span class="item-main"><span class="item-icon">⇧</span><span><span class="item-title">Восстановить данные</span></span></span><span class="arrow">›</span></button><input id="backup-file" class="file-input" type="file" accept="application/json,.json" onchange="importBackup(event)"><div class="panel"><div class="small muted">Версия приложения</div><strong>V' + APP_VERSION + '</strong></div>');
}

async function exportBackup() {
  const blob = new Blob([JSON.stringify({ format: 'persian-course-backup', backupVersion: 1, createdAt: new Date().toISOString(), contentVersion: manifest.contentVersion, progress }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'persian-course-backup-' + todayKey() + '.json'; a.click(); toast('Резервная копия создана.');
}

async function importBackup(e) {
  const f = e.target.files?.[0]; if (!f) return;
  try { const d = JSON.parse(await f.text()); if (d.format !== 'persian-course-backup') throw 1; progress = d.progress; await saveState(); toast('Данные восстановлены.'); openSettings(); } catch { toast('Ошибка файла.'); } finally { e.target.value = ''; }
}

function openAbout() { currentView = 'about'; shell('<button class="back" onclick="home()">← Главная</button><h1 class="page-title">О проекте</h1><div class="panel"><p>Дополнительный инструмент для изучения персидского языка.</p></div>'); }
function openGuide() { currentView = 'guide'; shell('<button class="back" onclick="home()">← Главная</button><h1 class="page-title">Как пользоваться</h1><div class="panel"><p>Нажмите на 🔊 для звука или на карточку, чтобы перевернуть её на 3D-сторону.</p></div>'); }
async function checkContentUpdate() {}

async function init() {
  try { progress = await getState(); manifest = await (await fetch(CONTENT_MANIFEST)).json(); await loadLesson(); home(); }
  catch (e) { $app.innerHTML = '<main class="shell"><h1>Ошибка загрузки</h1></main>'; }
}

init();