(() => {
  "use strict";
  if (window.__yummyRandomFilterSettingsLoaded) return;
  window.__yummyRandomFilterSettingsLoaded = true;
  const STORAGE_KEY = "randomFilterSettings";
  const EXTENSION_STATE_KEY = "yummyRandomFilterEnabled";
  const EXTENSION_STATE_MESSAGE = "yummy-random-filter-extension-state";
  const defaults = { minRating: "", maxRating: "", minRatingCounters: 20, maxRatingCounters: "", fromYear: "", toYear: "", epFrom: "", epTo: "", genres: [], excludeGenres: [], statuses: [], types: [], translates: [], excludedLists: [] };
  let settings = { ...defaults };
  let genreCatalog = null;
  let genreGroups = [];
  let genreRequest = null;
  let openGenrePicker = null;
  let extensionEnabled = true;
  const genreQueries = {};
  const send = () => window.postMessage({ type: "yummy-random-filter-settings", settings }, location.origin);
  const sendExtensionState = () => window.postMessage({ type: EXTENSION_STATE_MESSAGE, enabled: extensionEnabled }, location.origin);
  const esc = (value) => String(value).replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]);
  const readSettings = () => { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); } catch (_) { return {}; } };
  const writeSettings = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  function cycleGenre(href) {
    if (settings.genres.includes(href)) { settings.genres = settings.genres.filter((value) => value !== href); settings.excludeGenres = [...new Set([...settings.excludeGenres, href])]; }
    else if (settings.excludeGenres.includes(href)) settings.excludeGenres = settings.excludeGenres.filter((value) => value !== href);
    else settings.genres = [...new Set([...settings.genres, href])];
    save();
  }

  function panelMarkup() {
    return ['<div class="yrf-section-title">Оценка и выпуск</div><div class="yrf-grid">',
      '<label>Рейтинг от<input data-key="minRating" type="number" min="0" max="10" step="0.1"></label><label>Рейтинг до<input data-key="maxRating" type="number" min="0" max="10" step="0.1"></label>',
      '<label>Оценок от<input data-key="minRatingCounters" type="number" min="0"></label><label>Оценок до<input data-key="maxRatingCounters" type="number" min="0"></label>',
      '<label>Год от<input data-key="fromYear" type="number" min="1900" max="2100"></label><label>Год до<input data-key="toYear" type="number" min="1900" max="2100"></label>',
      '<label>Эпизодов от<input data-key="epFrom" type="number" min="0"></label><label>Эпизодов до<input data-key="epTo" type="number" min="0"></label></div>',
      '<div class="yrf-section-title">Категории</div><div class="yrf-genre-picker" data-genre-picker="genres"></div>',
      '<div class="yrf-disclosures"><details><summary>Статус <span>Не выбрано</span></summary><div class="yrf-choice-list"><label><input data-array="statuses" value="released" type="checkbox"><span>Вышел</span></label><label><input data-array="statuses" value="ongoing" type="checkbox"><span>Онгоинг</span></label><label><input data-array="statuses" value="announcement" type="checkbox"><span>Анонс</span></label></div></details>',
      '<details><summary>Тип <span>Не выбрано</span></summary><div class="yrf-choice-list"><label><input data-array="types" value="tv" type="checkbox"><span>TV</span></label><label><input data-array="types" value="movie" type="checkbox"><span>Фильм</span></label><label><input data-array="types" value="ova" type="checkbox"><span>OVA</span></label><label><input data-array="types" value="ona" type="checkbox"><span>ONA</span></label><label><input data-array="types" value="special" type="checkbox"><span>Спешл</span></label></div></details>',
      '<details><summary>Перевод <span>Не выбрано</span></summary><div class="yrf-choice-list"><label><input data-array="translates" value="dubbing" type="checkbox"><span>Озвучка</span></label><label><input data-array="translates" value="subtitles" type="checkbox"><span>Субтитры</span></label><label><input data-array="translates" value="full" type="checkbox"><span>Полный</span></label></div></details></div>',
      '<div class="yrf-section-title">Просмотр</div><label class="yrf-setting-row"><span>Не показывать просмотренные</span><input data-key="excludeWatched" type="checkbox"></label><div class="yrf-actions"><button type="button" data-action="reset">Сбросить фильтры</button></div>'
    ].join("");
  }
  const listFilters = [
    ["watch_now", "Исключить смотрю", '<path d="M10 14.23c1.17 0 2.17-.41 2.99-1.24A4.08 4.08 0 0014.22 10c0-1.17-.41-2.17-1.23-3A4.07 4.07 0 0010 5.78c-1.17 0-2.17.41-2.99 1.24A4.08 4.08 0 005.78 10c0 1.17.41 2.17 1.23 3A4.07 4.07 0 0010 14.22Zm0-2.07c-.6 0-1.11-.21-1.53-.63A2.09 2.09 0 017.85 10c0-.6.2-1.11.63-1.53.41-.42.92-.63 1.52-.63s1.11.21 1.53.63.62.93.62 1.53-.2 1.11-.63 1.53c-.41.42-.92.63-1.52.63ZM10 17c-2.05 0-3.95-.54-5.7-1.63A11.29 11.29 0 01.24 11.01c-.09-.14-.15-.3-.19-.47a2.52 2.52 0 010-1.07c.04-.17.1-.34.2-.48A11.29 11.29 0 014.3 4.63 10.56 10.56 0 0110 3c2.05 0 3.95.54 5.7 1.63a11.28 11.28 0 014.06 4.36c.09.14.15.3.19.47a2.53 2.53 0 010 1.07c-.04.17-.1.34-.2.48a11.29 11.29 0 01-4.06 4.36A10.56 10.56 0 0110 17Z"/>'],
    ["will", "Исключить в планах", '<path d="M5.3 17.5c-1.5 0-2.7-.5-3.7-1.5A5 5 0 010 12.3C0 11 .3 10 1 9a5 5 0 012.8-2 6.8 6.8 0 012.4-3.2A6.3 6.3 0 0110 2.5c1.7 0 3.2.6 4.4 1.7 1.3 1.2 2 2.7 2.1 4.5 1 .2 1.9.7 2.5 1.5.7.8 1 1.8 1 2.8 0 1.3-.4 2.3-1.3 3.2-.8.9-1.9 1.3-3 1.3H5.2Z"/>'],
    ["watched", "Исключить просмотренное", '<path d="M18.59 1.47a.72.72 0 00-.79.08c-2.65 2.15-4.9 1.12-7.5-.1-2.6-1.2-5.65-2.61-9 .1A.8.8 0 001 2.2v17c0 .2.08.4.22.56.14.15.33.24.53.24s.39-.1.53-.24a.84.84 0 00.22-.57v-4.44c2.52-1.83 4.7-.83 7.2.33 1.53.7 3.17 1.46 4.93 1.46 1.3 0 2.65-.4 4.07-1.56a.8.8 0 00.3-.64V2.2c0-.15-.04-.3-.11-.43a.8.8 0 00-.3-.3Zm-5.97 13.1V9.16C10.85 8.6 9.15 7.56 7.38 7v5.43a6.2 6.2 0 00-4.88.45V7.54A5.55 5.55 0 017.38 7V1.97c.79.28 1.56.6 2.32.98.94.42 1.91.88 2.93 1.16v5.05c1.55.47 3.16.54 4.87-.54v5.3a4.93 4.93 0 01-4.88.65Z"/>'],
    ["lost", "Исключить брошенное", '<path d="m15.75 18.67-2.37-2.34c-.54.18-1.1.32-1.67.42A10.62 10.62 0 014.3 15.29 11.18 11.18 0 01.24 10.94c-.09-.15-.15-.3-.19-.47a2.4 2.4 0 01.02-1.03c.04-.16.1-.32.17-.47.32-.6.69-1.19 1.1-1.73.4-.55.87-1.06 1.38-1.52l-1.5-1.5A1.02 1.02 0 01.9 3.47c0-.28.1-.53.33-.74a1.04 1.04 0 011.51 0l14.52 14.46c.22.21.33.46.33.74 0 .27-.11.52-.33.74a1.04 1.04 0 01-1.51 0ZM10 14.15c.16 0 .33-.02.52-.06.18-.03.36-.07.53-.12L5.96 8.91c-.02.17-.06.35-.1.53a2.2 2.2 0 00-.07.52c0 1.16.4 2.15 1.23 2.97A4.07 4.07 0 0010 14.15ZM10 3a11.12 11.12 0 019.78 5.98c.09.16.15.32.18.47.03.16.04.32.04.5 0 .17-.02.34-.07.5l-.15.48c-.26.5-.56 1-.9 1.47-.33.48-.71.92-1.14 1.32-.22.24-.5.35-.84.34-.35 0-.64-.12-.87-.36L14.3 12a1 1 0 01-.25-.45.82.82 0 010-.51 4.6 4.6 0 00.16-1.07c0-1.17-.4-2.16-1.23-2.97A4.07 4.07 0 009.45 5.8l-.52.1c-.17.05-.33.05-.5.01A.85.85 0 018 5.67l-.52-.52a1.16 1.16 0 01-.33-1.18c.12-.45.4-.72.85-.8.34-.08.67-.12 1-.14l1-.02Zm1.6 5.33c.12.09.21.2.29.32.07.12.13.25.17.4.05.13 0 .23-.13.28a.3.3 0 01-.35-.06l-.9-.92c-.1-.1-.12-.21-.07-.34.06-.12.16-.17.29-.14a2.8 2.8 0 01.7.46Z"/>'],
    ["postpone", "Исключить отложенное", '<path d="M12.57 5.83h.01a.3.3 0 01.2.07.45.45 0 01.17.41.55.55 0 01-.1.22l-2.6 2.68a.44.44 0 01-.11.08l-.14.02a.5.5 0 01-.13-.02.36.36 0 01-.12-.08l-2.6-2.68a.43.43 0 01-.09-.22.36.36 0 01.02-.23.34.34 0 01.15-.18.3.3 0 01.2-.07h5.14Zm.81 1.29h-.01a4.45 4.45 0 001.3-3.1V2.5H5.33v1.52a4.44 4.44 0 001.29 3.1l2.34 2.26a.9.9 0 01.26.62.9.9 0 01-.26.62l-2.34 2.26a4.45 4.45 0 00-1.3 3.1v1.52h.98l3.39-4.83a.4.4 0 01.14-.12.33.33 0 01.17-.04c.06 0 .12.01.17.04.06.03.1.07.14.12l3.38 4.83h.98v-1.52a4.44 4.44 0 00-1.29-3.1l-2.35-2.26a.9.9 0 01-.26-.62c0-.23.1-.46.26-.62l2.35-2.26Zm2.84-3.1c0 .82-.16 1.63-.47 2.38-.3.74-.76 1.4-1.33 1.96L12.72 10l1.69 1.64a6.18 6.18 0 011.8 4.34v1.75c.24.16.44.37.57.62.14.25.21.53.21.82v.41c0 .11-.04.22-.11.3a.4.4 0 01-.28.12H3.39l-.15-.03a.38.38 0 01-.13-.09.46.46 0 01-.11-.3v-.41c.01-.29.07-.58.21-.84.13-.25.33-.45.57-.6v-1.75a6.18 6.18 0 011.8-4.34L7.28 10 5.59 8.36a6.02 6.02 0 01-1.8-4.34V2.27A1.67 1.67 0 013.01.83V.42c0-.11.04-.22.11-.3A.38.38 0 013.4 0h13.21l.15.03c.05.02.09.05.13.09.07.08.11.19.11.3v.41a1.7 1.7 0 01-.78 1.44v1.75Z"/>'],
    ["favourite", "Исключить любимое", '<path d="M18.4 2.8a5.3 5.3 0 0 0-4-1.8 5 5 0 0 0-3.1 1.1c-.5.4-1 .8-1.3 1.3-.4-.5-.8-1-1.3-1.3A5 5 0 0 0 5.6 1a5 5 0 0 0-4 1.8A6.4 6.4 0 0 0 0 7c0 1.7.6 3.3 2 5 1.2 1.4 3 2.9 5 4.6l2.2 2a1.2 1.2 0 0 0 1.6 0l2.3-2c2-1.7 3.7-3.2 5-4.7a7.6 7.6 0 0 0 1.9-5c0-1.6-.6-3.1-1.6-4.2Z"/>']
  ];
  const listRowsMarkup = () => listFilters.map(([value, title, path]) => '<label class="yrf-setting-row"><span class="yrf-list-name"><svg class="yrf-list-icon" viewBox="0 0 20 20" fill="currentColor">' + path + '</svg>' + title + '</span><input data-array="excludedLists" value="' + value + '" type="checkbox"></label>').join("");
  const arrowDownSvg = '<svg class="yrf-select-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M12,16a1,1,0,0,1-.64-.23l-6-5A1,1,0,1,1,6.64,9.23L12,13.71l5.36-4.32a1,1,0,0,1,1.41.15A1,1,0,0,1,18.63,11l-6,4.83A1,1,0,0,1,12,16Z"/></svg>';
  const arrowUpSvg = '<svg class="yrf-select-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M18,15a1,1,0,0,1-.64-.23L12,10.29,6.63,14.61a1,1,0,0,1-1.41-.15,1,1,0,0,1,.15-1.41l6-4.83a1,1,0,0,1,1.27,0l6,5a1,1,0,0,1,.13,1.41A1,1,0,0,1,18,15Z"/></svg>';
  function selectedGenreNames(key) {
    return (settings[key] || []).map((href) => genreCatalog?.find((genre) => genre.href === href)?.title || href);
  }
  function genreChipsMarkup() {
    const selected = (genreCatalog || []).filter((genre) => settings.genres.includes(genre.href) || settings.excludeGenres.includes(genre.href));
    return selected.map((genre) => '<button type="button" class="yrf-chip ' + (settings.genres.includes(genre.href) ? "is-included" : "is-excluded") + '" data-genre-chip="' + esc(genre.href) + '">' + esc(genre.title) + '</button>').join("");
  }
  function optionsMarkup(key) {
    if (!genreCatalog) return '<div class="yrf-genre-loading">Загрузка жанров…</div>';
    const query = (genreQueries[key] || "").trim().toLocaleLowerCase();
    const result = genreCatalog.filter((genre) => !query || [genre.title, genre.href, ...(genre.more_titles || [])].some((value) => value.toLocaleLowerCase().includes(query))).sort((left, right) => left.title.localeCompare(right.title, "ru"));
    if (!result.length) return '<div class="yrf-genre-empty">Ничего не найдено</div>';
    return result.map((genre) => { const mode = settings.genres.includes(genre.href) ? " is-included" : settings.excludeGenres.includes(genre.href) ? " is-excluded" : ""; return '<button type="button" class="yrf-genre-option' + mode + '" data-genre-option="' + key + '" data-genre-value="' + esc(genre.href) + '"><span class="yrf-genre-check"></span><span>' + esc(genre.title) + '</span></button>'; }).join("");
  }
  function renderGenrePicker(key) {
    const root = document.querySelector('[data-genre-picker="' + key + '"]');
    if (!root) return;
    const title = key === "genres" ? "Жанры для включения" : "Исключить жанры";
    const chips = genreChipsMarkup();
    const opened = openGenrePicker === key;
    const clear = chips ? '<button type="button" class="yrf-genre-clear" data-genre-clear aria-label="Очистить жанры">×</button>' : "";
    root.innerHTML = '<span class="yrf-genre-label">Жанры</span><div class="yrf-genre-control' + (opened ? ' is-open' : '') + '" data-genre-open="' + key + '" aria-expanded="' + opened + '"><span class="yrf-search-icon">⌕</span><input type="search" data-genre-search="' + key + '" value="' + esc(genreQueries[key] || "") + '" placeholder="Поиск"' + (opened ? '' : ' readonly') + '><span class="yrf-chips">' + chips + '</span>' + clear + '<span class="yrf-chevron">' + (opened ? '⌃' : '⌄') + '</span></div><div class="yrf-genre-popover"' + (opened ? "" : " hidden") + '><div class="yrf-genre-options">' + optionsMarkup(key) + '</div></div>';
    root.querySelector(".yrf-chevron").innerHTML = opened ? arrowUpSvg : arrowDownSvg;
    root.querySelector(".yrf-genre-label")?.insertAdjacentHTML("afterbegin", document.querySelector("#yummy-random-filter-settings")?.dataset.yrfGenreMask || "");
    root.querySelector("[data-genre-open]").onclick = (event) => { event.stopPropagation(); if (openGenrePicker === key) return; openGenrePicker = key; renderGenrePickers(); loadGenres(); requestAnimationFrame(() => document.querySelector('[data-genre-search="' + key + '"]')?.focus()); };
    bindGenreOptions(root, key);
    bindGenreChips(root, key);
    root.querySelector("[data-genre-clear]")?.addEventListener("click", (event) => { event.stopPropagation(); settings.genres = []; settings.excludeGenres = []; save(); syncGenreSelection(root, key); event.currentTarget.remove(); });
    root.querySelector("[data-genre-search]")?.addEventListener("input", (event) => { genreQueries[key] = event.target.value; root.querySelector(".yrf-genre-options").innerHTML = optionsMarkup(key); bindGenreOptions(root, key); });
  }
  function syncGenreSelection(root, key) {
    root.querySelector(".yrf-chips").innerHTML = genreChipsMarkup();
    root.querySelectorAll("[data-genre-option]").forEach((option) => { const href = option.dataset.genreValue; option.classList.toggle("is-included", settings.genres.includes(href)); option.classList.toggle("is-excluded", settings.excludeGenres.includes(href)); });
    bindGenreChips(root, key);
  }
  function bindGenreOptions(root, key) { root.querySelectorAll("[data-genre-option]").forEach((option) => { option.onclick = (event) => { event.stopPropagation(); cycleGenre(option.dataset.genreValue); syncGenreSelection(root, key); }; }); }
  function bindGenreChips(root, key) { root.querySelectorAll("[data-genre-chip]").forEach((chip) => { chip.onclick = (event) => { event.stopPropagation(); cycleGenre(chip.dataset.genreChip); syncGenreSelection(root, key); }; }); }
  function renderGenrePickers() { renderGenrePicker("genres"); }
  function loadGenres() {
    if (genreCatalog) return Promise.resolve();
    if (!genreRequest) genreRequest = fetch("/api/anime/genres").then((response) => response.ok ? response.json() : Promise.reject()).then((data) => { const payload = data.response || data; genreCatalog = payload.genres || []; genreGroups = payload.groups || []; renderGenrePickers(); }).catch(() => { genreCatalog = []; renderGenrePickers(); });
    return genreRequest;
  }
  function render() {
    const panel = document.querySelector("#yummy-random-filter-settings");
    if (!panel) return;
    panel.innerHTML = panelMarkup();
    const oldListRow = panel.querySelector(".yrf-setting-row");
    oldListRow.previousElementSibling.textContent = "Мои списки";
    oldListRow.outerHTML = listRowsMarkup();
    const defaultsButton = panel.querySelector("[data-action='reset']");
    defaultsButton.textContent = "Настройки по умолчанию";
    defaultsButton.addEventListener("click", (event) => { event.stopPropagation(); resetSettings(); });
    const ranges = panel.querySelector(".yrf-grid");
    ranges.className = "yrf-range-list";
    ranges.innerHTML = '<div class="yrf-range-field"><span>\u0420\u0435\u0439\u0442\u0438\u043d\u0433</span><div><input data-key="minRating" type="number" min="0" max="10" step="0.1" placeholder="\u043e\u0442"><input data-key="maxRating" type="number" min="0" max="10" step="0.1" placeholder="\u0434\u043e"></div></div><div class="yrf-range-field"><span>\u041e\u0446\u0435\u043d\u043a\u0438</span><div><input data-key="minRatingCounters" type="number" min="0" placeholder="\u043e\u0442"><input data-key="maxRatingCounters" type="number" min="0" placeholder="\u0434\u043e"></div></div><div class="yrf-range-field"><span>\u0413\u043e\u0434 \u0432\u044b\u043f\u0443\u0441\u043a\u0430</span><div><input data-key="fromYear" type="number" min="1900" max="2100" placeholder="\u043e\u0442"><input data-key="toYear" type="number" min="1900" max="2100" placeholder="\u0434\u043e"></div></div>';
    panel.querySelector(".yrf-disclosures").innerHTML = '<div class="yrf-type-picker"><span class="yrf-genre-label">\u0422\u0438\u043f \u0430\u043d\u0438\u043c\u0435</span><details><summary><span data-type-summary>\u041d\u0435 \u0432\u044b\u0431\u0440\u0430\u043d\u043e</span></summary><div class="yrf-choice-list"><label><input data-array="types" value="tv" type="checkbox"><span>TV</span></label><label><input data-array="types" value="movie" type="checkbox"><span>\u0424\u0438\u043b\u044c\u043c</span></label><label><input data-array="types" value="ova" type="checkbox"><span>OVA</span></label><label><input data-array="types" value="ona" type="checkbox"><span>ONA</span></label><label><input data-array="types" value="special" type="checkbox"><span>\u0421\u043f\u0435\u0448\u043b</span></label></div></details></div>';
    const typeDetails = panel.querySelector(".yrf-type-picker details");
    typeDetails.querySelector("summary").insertAdjacentHTML("beforeend", arrowDownSvg);
    typeDetails.addEventListener("toggle", () => { typeDetails.querySelector(".yrf-select-arrow").outerHTML = typeDetails.open ? arrowUpSvg : arrowDownSvg; });
    if (!settings.types.length) panel.querySelector("[data-type-summary]").textContent = "Любой";
    panel.querySelector("[data-type-summary]").classList.toggle("has-selection", Boolean(settings.types.length));
    const icons = [
      '<svg class="yrf-label-icon" viewBox="0 0 256 256" fill="currentColor"><path d="M187.2627,231.9834a16.22513,16.22513,0,0,1-8.69825-2.53931l-50.43457-31.95361a.21827.21827,0,0,0-.25976,0L81,227.1853a17.80084,17.80084,0,0,1-20.08008-.63134,18.36991,18.36991,0,0,1-6.999-19.51661l13.51367-53.16a.77184.77184,0,0,0-.20215-.75562L22.00391,115.47791a16.65647,16.65647,0,0,1-5.16407-18.06019A16.36086,16.36086,0,0,1,31.36328,86.0415l59.06445-3.83325a.45615.45615,0,0,0,.33008-.31885l22.0293-55.47424a16.31782,16.31782,0,0,1,30.42578.00037l22.0293,55.47265a.45648.45648,0,0,0,.3291.32007l59.06543,3.83313a16.36115,16.36115,0,0,1,14.52344,11.37634,16.656,16.656,0,0,1-5.16407,18.05994l-45.22754,37.64356a.76927.76927,0,0,0-.20214.75659l14.57129,57.3219a16.6353,16.6353,0,0,1-6.3418,17.67138A16.21482,16.21482,0,0,1,187.2627,231.9834ZM128,181.46558a16.23665,16.23665,0,0,1,8.69238,2.509v.00024l50.43555,31.95386a.579.579,0,0,0,.14551.07373.818.818,0,0,0,.30566-.2666.646.646,0,0,0,.05274-.59424l-14.57227-57.32226a16.812,16.812,0,0,1,5.47363-16.99622l45.22657-37.64294a.64454.64454,0,0,0,.18652-.81043c-.11328-.3468-.23145-.35449-.34668-.36194l-59.06445-3.83325a16.4984,16.4984,0,0,1-14.16407-10.38232L128.3418,32.32043C128.21484,32,128.13379,32,128,32s-.21484,0-.3418.32007L105.62891,87.79346a16.49935,16.49935,0,0,1-14.165,10.3811l-59.06348,3.83325c-.11523.00745-.2334.01514-.34668.36194a.64479.64479,0,0,0,.18652.81055l45.22754,37.64331a16.81409,16.81409,0,0,1,5.47364,16.99512L69.42676,210.97949a2.334,2.334,0,0,0,.88672,2.62232,1.71518,1.71518,0,0,0,2.123.06811l46.8711-29.69507A16.23481,16.23481,0,0,1,128,181.46558Z"/></svg>',
      '<svg class="yrf-label-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2l0 -10"/><path d="M14 9v6"/><path d="M17 9l-2 3l2 3"/><path d="M15 12h-1"/><path d="M7 9.5a.5 .5 0 0 1 .5 -.5h1a1.5 1.5 0 0 1 0 3h-.5h.5a1.5 1.5 0 0 1 0 3h-1a.5 .5 0 0 1 -.5 -.5"/></svg>',
      '<svg class="yrf-label-icon" viewBox="0 0 20 20" fill="currentColor"><path d="M3.5 20c-.7 0-1.3-.3-1.8-.8s-.7-1-.7-1.7V4.7c0-.7.3-1.3.8-1.8s1.1-.7 1.8-.7h1v-1c0-.3.1-.6.4-.8.2-.2.5-.3.8-.3s.6.1.9.3c.2.2.3.5.3.8v1h6.1v-1c0-.3.1-.6.3-.8.2-.2.5-.3.8-.3s.6.1.8.3c.2.2.4.5.4.8v1h1c.7 0 1.3.3 1.8.7.5.5.8 1.1.8 1.8v12.7c0 .7-.3 1.3-.8 1.8s-1.1.8-1.8.8H3.5Zm0-2.5h12.9V8.4H3.5v9Z"/></svg>'
    ];
    const rangeLabels = [...ranges.querySelectorAll(".yrf-range-field>span")];
    rangeLabels[1].textContent = "\u041a\u043e\u043b\u043b\u0438\u0447\u0435\u0441\u0442\u0432\u043e \u043e\u0446\u0435\u043d\u043e\u043a";
    rangeLabels.forEach((label, index) => label.insertAdjacentHTML("afterbegin", icons[index]));
    panel.querySelector(".yrf-genre-label")?.insertAdjacentHTML("afterbegin", '<svg class="yrf-label-icon" viewBox="0 0 20 20" fill="currentColor"><path d="M9.19 2.86v.44c.6-.04.92 0 .96.01a.6.6 0 01.44.34l.85 1.81c.1.03.2.08.28.16a.79.79 0 001.11.01.6.6 0 01.75-.1.6.6 0 01.1.94 1.97 1.97 0 01-1.5.58l1.14 2.44.14.31a3.74 3.74 0 013.77.91.61.61 0 01.04.84.6.6 0 01-.87.03 2.55 2.55 0 00-2.56-.64 7.98 7.98 0 01-.04 3.99l.5.14c.2.05.4.05.59 0A6.73 6.73 0 0020 8.51V2.86a.67.67 0 00-.43-.63c-.82-.3-2.42-.73-4.98-.73-2.56 0-4.15.42-4.97.73a.67.67 0 00-.43.63Zm6.6 2.76a.6.6 0 01.84 0 .78.78 0 001.12 0 .6.6 0 11.84.85 1.97 1.97 0 01-2.8 0 .6.6 0 010-.85ZM12.24 10l-2.4-5.14a.63.63 0 00-.62-.36c-.86.06-2.5.35-4.84 1.46a14.24 14.24 0 00-4.2 2.78.67.67 0 00-.12.75l2.4 5.12a6.75 6.75 0 007.4 3.76c.2-.04.38-.12.53-.25A6.76 6.76 0 0012.24 10Zm-4.83-.38a1.99 1.99 0 012.54-1.2.6.6 0 01.36.77.6.6 0 01-.77.36.78.78 0 00-1 .48.6.6 0 01-.54.39.6.6 0 01-.57-.34.6.6 0 01-.02-.46Zm-2.3 2.02a.78.78 0 00-1.02.48.6.6 0 01-.76.36.6.6 0 01-.36-.77 1.97 1.97 0 012.54-1.2.6.6 0 01.05 1.11.6.6 0 01-.46.02Zm2 3.92c-.44 0-.87-.08-1.27-.22a.6.6 0 01.4-1.13 2.55 2.55 0 003.27-1.54.6.6 0 01.54-.4.6.6 0 01.56.35.6.6 0 01.03.46 3.77 3.77 0 01-3.53 2.48Z"/></svg>');
    panel.querySelector(".yrf-type-picker .yrf-genre-label")?.insertAdjacentHTML("afterbegin", '<svg class="yrf-label-icon" viewBox="0 0 20 20" fill="currentColor"><path d="M7.3 16h5.5c.3 0 .6 0 .8-.3.2-.2.3-.4.3-.7a1.1 1.1 0 00-1.1-1.1H7.3c-.4 0-.6 0-.9.3a1 1 0 00-.3.7c0 .4.1.6.3.8.3.3.5.4.9.4Zm0-3.6h5.4c.4 0 .6 0 .9-.3.2-.2.3-.5.3-.8a1 1 0 00-.3-.8c-.3-.2-.5-.3-.8-.3H7.3c-.4 0-.6.1-.9.3a1 1 0 00-.3.8c0 .3.1.6.3.8.3.2.5.3.9.3ZM4.6 20c-.7 0-1.3-.2-1.8-.7S2 18.2 2 17.5v-15c0-.7.3-1.3.8-1.8S3.9 0 4.6 0h6.5c.4 0 .7 0 1 .2.4.1.6.3.9.5l4.2 4c.3.3.5.6.6 1l.2.9v10.9c0 .7-.3 1.3-.8 1.8s-1.1.7-1.8.7H4.6Zm6-14.2c0 .4.1.7.4 1 .2.2.6.3 1 .3h3.4l-4.8-4.6v3.3Z"/></svg>');
    const genreMask = panel.querySelector(".yrf-type-picker .yrf-genre-label .yrf-label-icon");
    panel.dataset.yrfGenreMask = genreMask?.outerHTML || "";
    genreMask?.remove();
    rangeLabels[0].querySelector(".yrf-label-icon").outerHTML = '<svg class="yrf-label-icon" viewBox="0 0 24 24" fill="currentColor"><path d="M10.79 3.1c.5-1 1.92-1 2.42 0l2.36 4.78 5.27.77c1.1.16 1.55 1.52.75 2.3l-3.82 3.72.9 5.25a1.35 1.35 0 0 1-1.96 1.42L12 18.86l-4.72 2.48a1.35 1.35 0 0 1-1.96-1.42l.9-5.25-3.81-3.72c-.8-.78-.36-2.14.75-2.3l5.27-.77z"/></svg>';
    rangeLabels[1].querySelector(".yrf-label-icon").outerHTML = '<svg class="yrf-label-icon" viewBox="0 0 24 24" fill="currentColor"><path d="M8.75 6.25a3.25 3.25 0 1 1 6.5 0 3.25 3.25 0 0 1-6.5 0M5 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6m14 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6m-9.75 6c-.97 0-1.75.78-1.75 1.75v3.75a4.5 4.5 0 1 0 9 0v-3.75c0-.97-.78-1.75-1.75-1.75zm-2.64.98q-.1.36-.11.77v3.75c0 1.72.8 3.26 2.03 4.27a4.5 4.5 0 0 1-5.76-3.1L2.06 15c-.25-.94.3-1.9 1.24-2.14zm8.86 8.8a5.5 5.5 0 0 0 2.03-4.28v-3.75q0-.4-.11-.77l3.31.89A1.75 1.75 0 0 1 21.94 15l-.71 2.65a4.5 4.5 0 0 1-5.76 3.11"/></svg>';
    panel.querySelectorAll("[data-key]").forEach((input) => { input.type === "checkbox" ? input.checked = Boolean(settings[input.dataset.key]) : input.value = settings[input.dataset.key] || ""; });
    panel.querySelectorAll("[data-array]").forEach((input) => { input.checked = settings[input.dataset.array].includes(input.value); });
    renderGenrePickers();
    loadGenres();
  }
  function save() { writeSettings(); send(); const labels = { tv: "TV", movie: "\u0424\u0438\u043b\u044c\u043c", ova: "OVA", ona: "ONA", special: "\u0421\u043f\u0435\u0448\u043b" }; const summary = document.querySelector("[data-type-summary]"); if (summary) summary.textContent = settings.types.length ? settings.types.map((type) => labels[type]).join(", ") : "\u041d\u0435 \u0432\u044b\u0431\u0440\u0430\u043d\u043e"; }
  function resetSettings() { settings = { ...defaults }; openGenrePicker = null; Object.keys(genreQueries).forEach((key) => delete genreQueries[key]); writeSettings(); send(); render(); }
  function getSettingsDialog() { return [...document.querySelectorAll("[role='dialog']")].find((dialog) => [...dialog.querySelectorAll("h2")].some((heading) => heading.textContent.trim().toLocaleLowerCase() === "общее")) || null; }
  function getSettingsNav(dialog) { const general = [...dialog.querySelectorAll("h2")].find((heading) => heading.textContent.trim().toLocaleLowerCase() === "общее" && heading.parentElement?.parentElement?.classList.contains("ig")); const nav = general?.parentElement?.parentElement || null; if (nav) [...nav.children].filter((item) => item.querySelector(":scope > h2")).forEach((item) => { if (!item.hasAttribute("role")) item.setAttribute("role", "button"); }); return nav; }
  function closePanel(dialog) { dialog?.classList.remove("yrf-custom-open"); document.querySelector("#yummy-random-filter-settings")?.remove(); document.querySelector("#yummy-random-filter-tab")?.classList.remove("il"); }
  function openPanel(dialog) { const host = dialog?.querySelector(".df"); if (!host) return; if (!document.querySelector("#yummy-random-filter-settings")) { const panel = document.createElement("section"); panel.id = "yummy-random-filter-settings"; panel.className = "yrf-panel"; host.append(panel); render(); } dialog.classList.add("yrf-custom-open"); [...getSettingsNav(dialog)?.querySelectorAll(":scope > [role='button']") || []].forEach((item) => item.classList.remove("il")); document.querySelector("#yummy-random-filter-tab")?.classList.add("il"); }
  function ensureRandomTab(dialog) {
    const nav = getSettingsNav(dialog); if (!nav) return;
    let tab = nav.querySelector("#yummy-random-filter-tab");
    if (!tab) { tab = document.createElement("div"); tab.id = "yummy-random-filter-tab"; tab.className = "ij bq yrf-tab"; tab.setAttribute("role", "button"); tab.tabIndex = 0; tab.innerHTML = '<span class="im yrf-tab-icon" aria-hidden="true"><svg viewBox="0 0 256 256" fill="currentColor"><path d="M192,28H64A36,36,0,0,0,28,64V192a36,36,0,0,0,36,36H192a36,36,0,0,0,36-36V64A36,36,0,0,0,192,28Zm12,164a12,12,0,0,1-12,12H64a12,12,0,0,1-12-12V64A12,12,0,0,1,64,52H192a12,12,0,0,1,12,12ZM112,84A16,16,0,1,1,96,68,16,16,0,0,1,112,84Zm64,0a16,16,0,1,1-16-16A16,16,0,0,1,176,84Zm-64,44a16,16,0,1,1-16-16A16,16,0,0,1,112,128Zm64,0a16,16,0,1,1-16-16A16,16,0,0,1,176,128Zm-64,44a16,16,0,1,1-16-16A16,16,0,0,1,112,172Zm64,0a16,16,0,1,1-16-16A16,16,0,0,1,176,172Z"/></svg></span><h2>Случайное</h2>'; const logging = [...nav.querySelectorAll(":scope > [role='button']")].find((item) => item.textContent.trim().toLocaleLowerCase() === "логирование"); (logging || nav.lastElementChild).insertAdjacentElement("afterend", tab); tab.addEventListener("click", (event) => { event.preventDefault(); event.stopPropagation(); openPanel(dialog); }); }
    const nativeGeneral = [...nav.querySelectorAll(":scope > [role='button']")].find((item) => item.textContent.trim().toLocaleLowerCase() === "общее"); if (nativeGeneral) tab.className = [...nativeGeneral.classList].filter((name) => name !== "il").join(" ") + " yrf-tab";
    if (tab.querySelector(".yrf-tab-icon svg")?.getAttribute("viewBox") !== "0 0 16 16") tab.querySelector(".yrf-tab-icon").innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" class="bi bi-dice-5-fill" viewBox="0 0 16 16"><path d="M3 0a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V3a3 3 0 0 0-3-3zm2.5 4a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0m8 0a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0M12 13.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3M5.5 12a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0M8 9.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3"/></svg>';
    [...nav.querySelectorAll(":scope > [role='button']")].filter((item) => item !== tab && !item.dataset.yrfClosesPanel).forEach((item) => { item.dataset.yrfClosesPanel = "true"; item.addEventListener("click", () => closePanel(dialog)); });
  }
  function mount() { document.querySelector("#yummy-random-filter-menu")?.remove(); const dialog = getSettingsDialog(); if (!extensionEnabled) { closePanel(dialog); document.querySelector("#yummy-random-filter-tab")?.remove(); return; } if (dialog) ensureRandomTab(dialog); }
  function setExtensionEnabled(enabled) { extensionEnabled = Boolean(enabled); sendExtensionState(); mount(); }

  document.addEventListener("pointerdown", (event) => { if (!openGenrePicker || event.target.closest(".yrf-genre-picker")) return; openGenrePicker = null; renderGenrePickers(); }, true);
  document.addEventListener("change", (event) => { const input = event.target; if (!(input instanceof HTMLInputElement) || !input.closest("#yummy-random-filter-settings")) return; if (input.dataset.key) settings[input.dataset.key] = input.type === "checkbox" ? input.checked : input.value; if (input.dataset.array) { const values = new Set(settings[input.dataset.array]); input.checked ? values.add(input.value) : values.delete(input.value); settings[input.dataset.array] = [...values]; } if (input.dataset.key || input.dataset.array) save(); });
  document.addEventListener("change", (event) => { const input = event.target; if (input instanceof HTMLInputElement && input.dataset.array === "types" && !settings.types.length) document.querySelector("[data-type-summary]").textContent = "Любой"; });
  document.addEventListener("change", (event) => { const input = event.target; if (input instanceof HTMLInputElement && input.dataset.array === "types") document.querySelector("[data-type-summary]")?.classList.toggle("has-selection", Boolean(settings.types.length)); });
  document.addEventListener("click", (event) => {
    const opener = event.target.closest("[data-genre-open]");
    if (opener) { const key = opener.dataset.genreOpen; openGenrePicker = key; renderGenrePickers(); loadGenres(); requestAnimationFrame(() => document.querySelector('[data-genre-search="' + key + '"]')?.focus()); return; }
    const option = event.target.closest("[data-genre-option]");
    if (option) { const key = option.dataset.genreOption; const values = new Set(settings[key]); values.has(option.dataset.genreValue) ? values.delete(option.dataset.genreValue) : values.add(option.dataset.genreValue); settings[key] = [...values]; save(); renderGenrePickers(); return; }
    if (!event.target.closest(".yrf-genre-picker") && openGenrePicker) { openGenrePicker = null; renderGenrePickers(); }
    if (event.target.closest("#yummy-random-filter-settings [data-action='reset']")) resetSettings();
  });
  settings = { ...defaults, ...readSettings() }; if (settings.excludeWatched && !settings.excludedLists.includes("watched")) settings.excludedLists.push("watched"); delete settings.enabled; delete settings.excludeWatched; delete settings.epFrom; delete settings.epTo; send(); mount(); if (typeof chrome !== "undefined" && chrome.storage?.local) { chrome.storage.local.get(EXTENSION_STATE_KEY, (stored) => setExtensionEnabled(stored[EXTENSION_STATE_KEY] ?? true)); chrome.runtime.onMessage.addListener((message) => { if (message?.type === EXTENSION_STATE_MESSAGE) setExtensionEnabled(message.enabled); }); } else sendExtensionState(); new MutationObserver(mount).observe(document.documentElement, { childList: true, subtree: true }); addEventListener("hashchange", mount);
})();
