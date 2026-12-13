(function () {
  var M = window.MOOD;
  var UI = window.UI;
  var $ = UI.$, $$ = UI.$$, pad = UI.pad;

  /* ---------- Навигация ---------- */
  var nav = UI.initHeader();

  /* ---------- Hero: слайдшоу-триптих ---------- */
  var SLIDE_TIME = 6000;
  var slidesRoot = $('#heroSlides');
  var progress = $('#heroProgress');
  var groups = [];
  for (var i = 0; i + 2 < M.hero.length; i += 3) groups.push(M.hero.slice(i, i + 3));

  groups.forEach(function (group, gi) {
    var slide = document.createElement('div');
    slide.className = 'hero__slide';
    // Адрес фото — в data-src: грузим слайд, только когда он нужен (см. loadSlide)
    slide.innerHTML = group.map(function (item) {
      return '<figure><img data-src="' + M.img(item.photo, 900) + '" alt=""' + M.posAttr(item) + (gi ? '' : ' fetchpriority="high"') + '></figure>';
    }).join('');
    slidesRoot.appendChild(slide);

    var bar = document.createElement('button');
    bar.type = 'button';
    bar.setAttribute('aria-label', 'Слайд ' + (gi + 1));
    bar.addEventListener('click', function () { show(gi); });
    progress.appendChild(bar);
  });
  progress.style.setProperty('--slide-time', SLIDE_TIME + 'ms');
  $('#heroTotal').textContent = pad(groups.length);

  var slides = $$('.hero__slide', slidesRoot);
  var bars = $$('button', progress);
  var current = -1;
  var timer;
  // «Уменьшить движение» в настройках системы — слайды не листаются сами (только по полоскам)
  var heroAutoplay = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Слайды лежат друг на друге, поэтому loading="lazy" не помогает — без этого все кадры грузились бы разом.
  // Ставим src только видимым фото слайда (на телефоне из тройки видно одно).
  function loadSlide(i) {
    $$('img[data-src]', slides[(i + slides.length) % slides.length]).forEach(function (img) {
      if (!img.parentNode.offsetWidth) return;
      img.src = img.getAttribute('data-src');
      img.removeAttribute('data-src');
    });
  }
  function preloadNext() { loadSlide(current + 1); }

  function show(index) {
    current = (index + slides.length) % slides.length;
    loadSlide(current);
    // следующий слайд — заранее, но после загрузки самой страницы
    if (document.readyState === 'complete') preloadNext();
    else window.addEventListener('load', preloadNext, { once: true });
    slides.forEach(function (s, i) { s.classList.toggle('is-active', i === current); });
    bars.forEach(function (b, i) {
      b.classList.remove('is-active');
      b.classList.toggle('is-done', i < current);
    });
    void progress.offsetWidth; // перезапуск анимации полоски
    bars[current].classList.add('is-active');
    $('#heroCurrent').textContent = pad(current + 1);
    clearTimeout(timer);
    if (heroAutoplay) timer = setTimeout(function () { show(current + 1); }, SLIDE_TIME);
  }
  if (slides.length) show(0);

  /* ---------- Об агентстве: фото слайдами каждые 3 секунды ---------- */
  var ABOUT_TIME = 3000;
  var aboutBox = $('#aboutSlides');
  // Первое фото — сразу (лениво), остальные — по очереди, перед показом (data-src)
  aboutBox.innerHTML = M.about.photos.map(function (s, i) {
    return '<img ' + (i ? 'data-src' : 'src') + '="' + M.img(s.photo, 1200) + '" alt="" loading="lazy"' +
      M.posAttr(s) + (i ? '' : ' class="is-active"') + '>';
  }).join('');
  var aboutImgs = $$('img', aboutBox);
  var aboutIndex = 0;
  var aboutTimer = null;

  function aboutLoad(i) {
    var img = aboutImgs[i % aboutImgs.length];
    if (img.hasAttribute('data-src')) {
      img.src = img.getAttribute('data-src');
      img.removeAttribute('data-src');
    }
  }
  function aboutNext() {
    aboutImgs[aboutIndex].classList.remove('is-active');
    aboutIndex = (aboutIndex + 1) % aboutImgs.length;
    aboutLoad(aboutIndex);
    aboutImgs[aboutIndex].classList.add('is-active');
    aboutLoad(aboutIndex + 1); // следующее — заранее
  }
  // Листаем, только пока раздел на экране; при «Уменьшить движение» — не листаем
  if (aboutImgs.length > 1 && heroAutoplay && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting && !aboutTimer) {
        aboutLoad(aboutIndex + 1);
        aboutTimer = setInterval(aboutNext, ABOUT_TIME);
      } else if (!entries[0].isIntersecting && aboutTimer) {
        clearInterval(aboutTimer);
        aboutTimer = null;
      }
    }).observe(aboutBox);
  }
  // Сколько моделей — по спискам в shared/data.js
  $$('[data-about-count]').forEach(function (el) {
    el.textContent = M.albums[el.getAttribute('data-about-count')].models.length;
  });

  /* ---------- Альбомы ---------- */
  M.albumOrder.forEach(function (key) {
    var models = M.albums[key].models;
    $('[data-count="' + key + '"]').textContent = M.countLabel(models.length);
    // на обложку альбома — первые три модели, у которых уже есть фото
    $('[data-stack="' + key + '"]').innerHTML = models.map(function (m) { return M.slides(m)[0]; }).filter(Boolean).slice(0, 3).map(function (s) {
      return '<span class="album__page"><img src="' + M.img(s.photo, 600) + '" alt="" loading="lazy"' + M.posAttr(s) + '></span>';
    }).join('');
  });

  var gallery = $('#gallery');
  var grid = $('#galleryGrid');
  var currentAlbum = null;

  function openAlbum(key, scroll) {
    var album = M.albums[key];
    currentAlbum = key;
    $('#galleryTitle').textContent = album.title;
    grid.innerHTML = album.models.map(function (m, i) { return UI.cardHTML(m, i, key); }).join('');
    $$('[data-tab]').forEach(function (t) { t.setAttribute('aria-selected', String(t.dataset.tab === key)); });
    $$('.album').forEach(function (a) { a.classList.toggle('is-current', a.dataset.album === key); });

    var wasHidden = gallery.hidden;
    gallery.hidden = false;
    if (wasHidden) {
      gallery.classList.remove('is-entering');
      void gallery.offsetWidth;
      gallery.classList.add('is-entering');
    }
    if (scroll) gallery.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  $$('.album').forEach(function (a) {
    a.addEventListener('click', function () { openAlbum(a.dataset.album, true); });
  });
  $$('[data-tab]').forEach(function (t) {
    t.addEventListener('click', function () { openAlbum(t.dataset.tab, false); });
  });
  $$('[data-open-album]').forEach(function (link) {
    link.addEventListener('click', function (e) {
      e.preventDefault();
      nav.closeMenu();
      openAlbum(link.dataset.openAlbum, true);
    });
  });
  $('#galleryClose').addEventListener('click', function () {
    gallery.hidden = true;
    currentAlbum = null;
    $$('.album').forEach(function (a) { a.classList.remove('is-current'); });
    $('#models').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  /* ---------- Возврат со страницы модели в тот же альбом и на то же место ---------- */
  var RETURN_KEY = 'mood:return';

  function saveReturn() {
    try {
      sessionStorage.setItem(RETURN_KEY, JSON.stringify({ album: currentAlbum, scroll: Math.round(window.scrollY) }));
    } catch (e) { /* приватный режим — просто не запоминаем */ }
  }

  function readReturn() {
    try { return JSON.parse(sessionStorage.getItem(RETURN_KEY)); } catch (e) { return null; }
  }

  grid.addEventListener('click', function (e) {
    if (e.target.closest('.card__link')) saveReturn();
  });

  // index.html?album=women — со страницы модели («← Альбом») или из меню на ней;
  // кнопка «Назад» в браузере — восстанавливаем альбом и прокрутку из sessionStorage
  (function restoreAlbum() {
    var albumParam = new URLSearchParams(location.search).get('album');
    var saved = readReturn();
    var navEntry = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
    var isBack = navEntry && navEntry.type === 'back_forward';
    var key = albumParam && M.albums[albumParam] ? albumParam
      : isBack && saved && M.albums[saved.album] ? saved.album : null;
    if (!key) return;

    if (albumParam) history.replaceState(null, '', location.pathname + location.hash);
    openAlbum(key, false);
    var target = saved && saved.album === key ? saved.scroll : null;
    function apply() {
      UI.jump(target !== null ? target : gallery.getBoundingClientRect().top + window.scrollY - 90);
    }
    apply();
    window.addEventListener('load', apply, { once: true });
  })();

  /* ---------- Стать моделью ---------- */
  var castingImg = $('#castingImg');
  castingImg.src = M.img(M.casting.photo, 900);
  castingImg.style.objectPosition = M.casting.pos || '';

  var form = $('#castingForm');

  // Анкета отправляется текстом в наш Telegram (адрес — manager.telegram в shared/data.js)
  function castingText() {
    function val(name) { return form.elements.namedItem(name).value.trim(); }
    var gender = $('[name="gender"]:checked', form).nextElementSibling.textContent;
    var lines = [
      'Здравствуйте! Хочу стать моделью MOOD MODELS.',
      '',
      'Анкета: ' + gender,
      'Имя: ' + val('name'),
      'Город: ' + val('city'),
      'Возраст: ' + val('age'),
      'Рост: ' + val('height') + ' см',
      'Телефон: ' + val('phone')
    ];
    if (val('social')) lines.push('Instagram / Telegram: ' + val('social'));
    lines.push('', 'Фото прикреплю ниже.');
    return lines.join('\n');
  }

  // Что не так с полем: '' — всё в порядке, 'empty' — не заполнено, иначе — текст подсказки
  function fieldProblem(input) {
    if (input.type === 'checkbox') return input.checked ? '' : 'empty';
    var v = input.value.trim();
    if (!v) return input.required ? 'empty' : '';
    if (input.type === 'number') {
      var n = Number(v);
      if (!isFinite(n) || (input.min && n < +input.min) || (input.max && n > +input.max)) return 'от ' + input.min + ' до ' + input.max;
    }
    if (input.type === 'tel' && v.replace(/\D/g, '').length < 7) return 'укажите номер полностью';
    return '';
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var empty = false;
    var hints = [];
    $$('.field input, .check input', form).forEach(function (input) {
      var problem = fieldProblem(input);
      input.closest('.field, .check').classList.toggle('is-invalid', !!problem);
      if (problem === 'empty') empty = true;
      else if (problem) hints.push('«' + $('span', input.closest('.field')).textContent + '» — ' + problem);
    });
    var status = $('.form__status', form);
    if (empty || hints.length) {
      status.className = 'form__status';
      status.textContent = empty ? 'Пожалуйста, заполните обязательные поля.' : 'Проверьте: ' + hints.join('; ') + '.';
      return;
    }
    // Открываем чат с агентством, текст анкеты уже вписан в сообщение.
    // Адрес — telegram.me (как в shared/data.js): t.me у части провайдеров заблокирован (ERR_ADDRESS_INVALID).
    var text = castingText();
    var url = M.manager.telegram + '?text=' + encodeURIComponent(text);
    // Запасной вариант — текст в буфере обмена, если Telegram не подставит его сам
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).catch(function () {});
    var win = window.open(url, '_blank');
    if (win) win.opener = null;
    else location.href = url; // всплывающее окно заблокировано — открываем в этой вкладке

    status.className = 'form__status is-success';
    status.textContent = 'Открываем наш Telegram — отправьте анкету и прикрепите 3 фото. ' +
      'Текст анкеты скопирован: если он не появился в чате, просто вставьте его. ';
    var again = document.createElement('a');
    again.href = url;
    again.target = '_blank';
    again.rel = 'noopener';
    again.className = 'form__status-link';
    again.textContent = 'Telegram не открылся? Нажмите сюда';
    status.appendChild(again);
  });
  form.addEventListener('input', function (e) {
    var box = e.target.closest('.is-invalid');
    if (box) box.classList.remove('is-invalid');
  });

  UI.initYear();
})();
