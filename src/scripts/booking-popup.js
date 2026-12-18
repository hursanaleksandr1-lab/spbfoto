/* booking-popup.js — попап брони (Figma: booking-popup).
   Открывают ссылки #booking; закрывают крестик, Esc и щелчок по фону.
   Ссылка с data-booking-room="<зал>" открывает попап этого зала: название
   в заголовке, пилюль нет (Figma: booking-popup--provence). Ссылка без него —
   общий «Book a room» («Забронировать зал»); на странице зала (data-page-room у попапа) её зал
   в пилюлях уже отмечен, если другой не выбирали.
   Пока зал не выбран, всё, кроме пилюль, неактивно. Занятость дней и часов
   условная: данных студии нет. Кнопка включается, когда выбраны зал, дата
   и часы, верны имя, телефон, почта и стоят обе галочки. Отправки нет:
   нажатие сразу показывает экран успеха. Нужен form-check.js. */

(() => {
  const popup = document.querySelector('[data-booking-popup]');
  if (!popup || typeof popup.showModal !== 'function') return;

  const get = (name) => popup.querySelector(`[data-${name}]`);
  const all = (name) => [...popup.querySelectorAll(`[data-${name}]`)];

  const form = get('booking-popup-form');
  const title = document.getElementById('booking-popup-title');
  const body = get('booking-popup-body');
  const viewport = get('booking-popup-viewport');
  const locked = all('booking-popup-locked');
  const dayButtons = all('day');
  const button = get('booking-popup-button');

  // Цены и вместимость — со страниц залов; extra — за лишнего гостя в час,
  // max — больше людей в зал не записать (решение 11 декабря 2026).
  // Русская версия (lang="ru" у страницы): названия, заголовки и цены в рублях
  // с кадров страницы «кириллица» в Figma (решение 18 декабря 2026).
  const RU = document.documentElement.lang.startsWith('ru');
  const ROOMS = RU ? {
    cyclorama: { name: 'Циклорама', title: 'Забронировать Циклораму', seed: 1, price: 1500, included: 8, extra: 100, max: 15 },
    provence: { name: 'Прованс', title: 'Забронировать Прованс', seed: 2, price: 2000, included: 5, extra: 100, max: 10 },
    victorian: { name: 'Викториан', title: 'Забронировать Викториан', seed: 3, price: 2000, included: 6, extra: 100, max: 10 },
    library: { name: 'Библиотека', title: 'Забронировать Библиотеку', seed: 4, price: 2000, included: 6, extra: 100, max: 10 },
  } : {
    cyclorama: { name: 'Cyclorama', title: 'Book the Cyclorama', seed: 1, price: 40, included: 8, extra: 5, max: 15 },
    provence: { name: 'Provence', title: 'Book Provence', seed: 2, price: 50, included: 5, extra: 8, max: 10 },
    victorian: { name: 'Victorian', title: 'Book Victorian', seed: 3, price: 50, included: 6, extra: 8, max: 10 },
    library: { name: 'Library', title: 'Book Library', seed: 4, price: 50, included: 6, extra: 8, max: 10 },
  };

  // Деньги и строки расчёта на языке страницы. После «/» в «₽/час» —
  // невидимая связка (U+2060), чтобы «час» не уезжал на новую строку.
  // В рублях тысячи отделяются неразрывным пробелом, знак после числа: «2 000 ₽».
  const money = (value) => (RU ? `${value.toLocaleString('ru-RU').replace(/\s/g, '\u00A0')}\u00A0₽` : `€${value}`);
  const hoursWord = (n) => {
    if (!RU) return n === 1 ? 'hour' : 'hours';
    const tens = n % 100;
    const ones = n % 10;
    if (tens >= 11 && tens <= 14) return 'часов';
    if (ones === 1) return 'час';
    if (ones >= 2 && ones <= 4) return 'часа';
    return 'часов';
  };
  const TEXT = RU ? {
    note: (room) => `До ${room.included} включено, каждый следующий +${money(room.extra)}/\u2060час, максимум ${room.max}`,
    extra: (count, room) => `Доп. гости, ${count} × ${money(room.extra)}/\u2060час`,
    rental: 'Аренда',
    booked: (name, date, from, to) => `${name}, ${date}, с ${from}:00 до ${to}:00`,
  } : {
    note: (room) => `${room.included} included, extra ${money(room.extra)}/hour, ${room.max} max`,
    extra: (count, room) => `Extra guests, ${count} × ${money(room.extra)}/hour`,
    rental: 'Rental',
    booked: (name, date, from, to) => `${name}, ${date}, ${from}:00 to ${to}:00`,
  };
  const COMMON_TITLE = title.textContent;
  const FIRST_HOUR = 9; // часы начала: 9:00 … 21:00
  const LAST_HOUR = 21;

  // В разметке пять ячеек часа; лента прокручивается, нужны все.
  const strip = get('hour').parentElement;
  while (strip.children.length <= LAST_HOUR - FIRST_HOUR) {
    strip.append(strip.lastElementChild.cloneNode(true));
  }
  const hourButtons = all('hour');
  hourButtons.forEach((node, i) => { node.textContent = `${FIRST_HOUR + i}:00`; });

  const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
  let today = startOfDay(new Date());

  const state = {
    room: null,
    month: new Date(today.getFullYear(), today.getMonth(), 1),
    date: null,
    from: null, // первый и последний выбранный час
    to: null,
    firstHour: 11, // первый видимый час ленты
    guests: 1,
  };

  // ---------- Условная занятость ----------

  const isHourBusy = (date, hour) => {
    const now = new Date();
    if (+date === +startOfDay(now) && hour <= now.getHours()) return true;
    const { seed } = ROOMS[state.room];
    return (seed * 5 + date.getDate() * 3 + date.getMonth() * 2 + hour * 7) % 6 === 0;
  };

  const isDayBusy = (date) => {
    if (date < today) return true;
    if (!state.room) return false;
    const { seed } = ROOMS[state.room];
    if ((seed * 4 + date.getDate() * 5 + date.getMonth()) % 9 === 0) return true;
    for (let hour = FIRST_HOUR; hour <= LAST_HOUR; hour += 1) {
      if (!isHourBusy(date, hour)) return false;
    }
    return true;
  };

  const maxGuests = () => (state.room ? ROOMS[state.room].max : 1);

  const clearHours = () => { state.from = null; state.to = null; };

  // После смены зала выбранное могло оказаться занятым.
  const dropBusy = () => {
    if (!state.date) return;
    if (isDayBusy(state.date)) {
      state.date = null;
      clearHours();
      return;
    }
    if (state.from === null) return;
    for (let hour = state.from; hour <= state.to; hour += 1) {
      if (isHourBusy(state.date, hour)) {
        clearHours();
        return;
      }
    }
  };

  // ---------- Отрисовка ----------

  const LOCALE = RU ? 'ru' : 'en';
  // По-русски месяц в именительном и с заглавной, без «г.»: «Август 2026», как в Figma.
  const monthOnly = new Intl.DateTimeFormat(LOCALE, { month: 'long' });
  const monthName = RU
    ? { format: (date) => { const name = monthOnly.format(date); return `${name[0].toUpperCase()}${name.slice(1)} ${date.getFullYear()}`; } }
    : new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' });
  const fullDate = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const drawCalendar = () => {
    const year = state.month.getFullYear();
    const month = state.month.getMonth();
    get('month').textContent = monthName.format(state.month);
    get('month-prev').disabled = state.month <= today;

    const offset = (state.month.getDay() + 6) % 7; // неделя с понедельника
    const length = new Date(year, month + 1, 0).getDate();
    const cells = Math.ceil((offset + length) / 7) * 7; // только недели месяца
    dayButtons.forEach((node, i) => {
      node.hidden = i >= cells;
      const day = i - offset + 1;
      if (day < 1 || day > length) {
        node.textContent = '';
        node.disabled = true;
        node.removeAttribute('aria-label');
        node.setAttribute('aria-pressed', 'false');
        return;
      }
      const date = new Date(year, month, day);
      node.textContent = day;
      node.disabled = isDayBusy(date);
      node.setAttribute('aria-label', fullDate.format(date));
      node.setAttribute('aria-pressed', String(Boolean(state.date) && +date === +state.date));
    });
  };

  // Сколько часов видно: четыре на планшете и десктопе до 1599, иначе пять.
  const fourHours = window.matchMedia('(min-width: 744px) and (max-width: 1599px)');
  const lastFirstHour = () => LAST_HOUR - (fourHours.matches ? 4 : 5) + 1;

  // То, что зависит от положения ленты: стрелки и края.
  const drawStrip = () => {
    const first = state.firstHour;
    const last = first + (LAST_HOUR - lastFirstHour());
    hourButtons.forEach((node, i) => {
      const hour = FIRST_HOUR + i;
      node.classList.toggle('hour-cell--outside', hour < first || hour > last);
      // Соседи выделения, если его край виден в ленте.
      node.classList.toggle('hour-cell--after', state.to !== null && hour === state.to + 1 && state.to >= first);
      node.classList.toggle('hour-cell--before', state.from !== null && hour === state.from - 1 && state.from <= last);
    });
    get('hours-prev').disabled = first <= FIRST_HOUR;
    get('hours-next').disabled = first >= lastFirstHour();
  };

  const drawHours = () => {
    hourButtons.forEach((node, i) => {
      const hour = FIRST_HOUR + i;
      const picked = state.from !== null && hour >= state.from && hour <= state.to;
      // Без даты часы приглушены; в неактивном попапе (зал не выбран) — нет,
      // как в кадре no-room.
      node.disabled = state.room ? (!state.date || isHourBusy(state.date, hour)) : false;
      node.setAttribute('aria-pressed', String(picked));
      node.classList.toggle('hour-cell--joined-left', picked && hour > state.from);
      node.classList.toggle('hour-cell--joined-right', picked && hour < state.to);
    });
    drawStrip();
  };

  const drawTotal = () => {
    const room = ROOMS[state.room];
    const hours = state.from === null ? 0 : state.to - state.from + 1;
    const extra = room ? Math.max(0, state.guests - room.included) : 0;
    const hasSum = Boolean(room) && hours > 0;

    get('guests').textContent = state.guests;
    get('guests-minus').disabled = state.guests <= 1;
    get('guests-plus').disabled = state.guests >= maxGuests();
    if (room) get('guests-note').textContent = TEXT.note(room);

    form.classList.toggle('booking-popup__form--no-sum', !hasSum);
    get('extra-row').hidden = !(hasSum && extra);
    if (hasSum) {
      const rental = hours * room.price;
      const guests = extra * room.extra * hours;
      get('rental-label').textContent = `${hours} ${hoursWord(hours)} × ${money(room.price)}`;
      get('rental-amount').textContent = money(rental);
      get('extra-label').textContent = TEXT.extra(extra, room);
      get('extra-amount').textContent = money(guests);
      all('total-amount').forEach((node) => { node.textContent = money(rental + guests); });
    } else {
      get('rental-label').textContent = TEXT.rental;
      get('rental-amount').textContent = '—';
      all('total-amount').forEach((node) => { node.textContent = '—'; });
    }
  };

  const isFilled = window.formCheck(form);

  const updateButton = () => {
    button.disabled = !(state.room && state.date && state.from !== null && isFilled());
  };

  // Линии среза.
  const updateCuts = () => {
    if (!popup.open) return;
    const rest = viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop;
    body.classList.toggle('booking-popup__body--cut-top', viewport.scrollTop > 0);
    body.classList.toggle('booking-popup__body--cut-bottom', rest > 1);
  };

  const draw = () => {
    form.classList.toggle('booking-popup__form--inactive', !state.room);
    locked.forEach((node) => { node.inert = !state.room; });
    drawCalendar();
    drawHours();
    drawTotal();
    updateButton();
    updateCuts();
  };

  // ---------- Действия ----------

  const pickRoom = () => {
    const checked = form.querySelector('input[name="room"]:checked');
    const value = checked ? checked.value : null;
    if (value === state.room) return;
    state.room = value;
    state.guests = Math.min(state.guests, maxGuests());
    dropBusy();
    draw();
    showFirstFree();
  };

  form.addEventListener('change', () => { pickRoom(); updateButton(); });
  form.addEventListener('input', updateButton);

  // В месяцах от четырёх до шести недель, и карточка меняет высоту. Верх её
  // стоит на месте, чтобы стрелки не уезжали из-под курсора; сдвигается, только
  // если низ не помещается. На мобильном попап во весь экран.
  const mobile = window.matchMedia('(max-width: 743px)');
  const releaseTop = () => { popup.style.marginBlock = ''; };

  const shiftMonth = (step) => {
    const { top } = popup.getBoundingClientRect();
    state.month = new Date(state.month.getFullYear(), state.month.getMonth() + step, 1);
    drawCalendar();
    if (mobile.matches) return;
    releaseTop();
    const margin = (window.innerHeight - parseFloat(getComputedStyle(popup).maxHeight)) / 2;
    const lowest = window.innerHeight - margin - popup.offsetHeight;
    popup.style.marginBlock = `${Math.min(top, lowest)}px auto`;
  };
  window.addEventListener('resize', releaseTop);
  get('month-prev').addEventListener('click', () => shiftMonth(-1));
  get('month-next').addEventListener('click', () => shiftMonth(1));

  dayButtons.forEach((node) => node.addEventListener('click', () => {
    const date = new Date(state.month.getFullYear(), state.month.getMonth(), Number(node.textContent));
    if (state.date && +date === +state.date) return;
    state.date = date;
    dropBusy();
    draw();
    showFirstFree();
  }));

  // Лента часов. Стрелка ведёт её на час; пока она едет, первый видимый час —
  // тот, куда едет, поэтому частые нажатия складываются.
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let byArrow = false;
  let settleTimer = 0;

  const hourStep = () => hourButtons[1].getBoundingClientRect().left
    - hourButtons[0].getBoundingClientRect().left;

  const placeStrip = (behavior) => {
    strip.scrollTo({ left: (state.firstHour - FIRST_HOUR) * hourStep(), behavior });
  };

  const readStrip = () => {
    const step = hourStep();
    if (!popup.open || !step) return;
    const hour = FIRST_HOUR + Math.round(strip.scrollLeft / step);
    state.firstHour = Math.min(lastFirstHour(), Math.max(FIRST_HOUR, hour));
    drawStrip();
  };

  const settleStrip = () => {
    byArrow = false;
    strip.classList.remove('hours-panel__cells--moving');
    readStrip();
  };

  strip.addEventListener('scroll', () => {
    strip.classList.add('hours-panel__cells--moving');
    if (!byArrow) readStrip();
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settleStrip, 150);
  }, { passive: true });

  // Палец или колесо перехватывают ленту у стрелки.
  ['touchstart', 'wheel'].forEach((type) => {
    strip.addEventListener(type, () => { byArrow = false; }, { passive: true });
  });

  const shiftHours = (step) => {
    const hour = Math.min(lastFirstHour(), Math.max(FIRST_HOUR, state.firstHour + step));
    if (hour === state.firstHour) return;
    state.firstHour = hour;
    byArrow = true;
    clearTimeout(settleTimer);
    settleTimer = setTimeout(settleStrip, 600); // если прокрутка не началась
    drawStrip();
    placeStrip(calm.matches ? 'auto' : 'smooth');
  };
  get('hours-prev').addEventListener('click', () => shiftHours(-1));
  get('hours-next').addEventListener('click', () => shiftHours(1));

  // Лента встаёт на первый свободный час дня (решение 11 декабря 2026). Если
  // часы уже выбраны и остались свободны — стоит, где стояла.
  const showFirstFree = () => {
    if (!state.room || !state.date || state.from !== null) return;
    for (let hour = FIRST_HOUR; hour <= LAST_HOUR; hour += 1) {
      if (!isHourBusy(state.date, hour)) {
        shiftHours(hour - state.firstHour);
        return;
      }
    }
  };

  // При открытии и смене ширины лента встаёт на тот же час.
  const resetStrip = () => {
    state.firstHour = Math.min(state.firstHour, lastFirstHour());
    if (popup.open) placeStrip('instant');
    drawStrip();
  };

  // Соседний час продлевает выбор, крайний выбранный снимается,
  // любой другой начинает выбор заново.
  const pickHour = (hour) => {
    const { from, to } = state;
    if (from !== null && hour === from - 1) state.from = hour;
    else if (from !== null && hour === to + 1) state.to = hour;
    else if (from !== null && from === to && hour === from) clearHours();
    else if (from !== null && from !== to && hour === from) state.from = from + 1;
    else if (from !== null && from !== to && hour === to) state.to = to - 1;
    else { state.from = hour; state.to = hour; }
    draw();
  };
  hourButtons.forEach((node, i) => node.addEventListener('click', () => pickHour(FIRST_HOUR + i)));

  const setGuests = (step) => {
    state.guests = Math.max(1, Math.min(maxGuests(), state.guests + step));
    drawTotal();
    updateCuts();
  };
  get('guests-minus').addEventListener('click', () => setGuests(-1));
  get('guests-plus').addEventListener('click', () => setGuests(1));

  // Кружок наведения: переезжает только с доступного знака на доступный.
  const counter = get('guests-plus').parentElement;
  const placeIndicator = (name, otherName) => {
    const other = get(otherName);
    get(name).addEventListener('pointerenter', (event) => {
      if (get(name).disabled) return;
      const fromOther = !other.disabled && event.relatedTarget instanceof Element
        && other.contains(event.relatedTarget);
      counter.classList.toggle('counter--slide', fromOther);
      counter.classList.toggle('counter--at-plus', name === 'guests-plus');
    });
  };
  placeIndicator('guests-minus', 'guests-plus');
  placeIndicator('guests-plus', 'guests-minus');

  // ---------- Открытие и закрытие ----------

  // Вид попапа: зал задан ссылкой или выбирается пилюлями.
  const setView = (linkRoom) => {
    const own = linkRoom && ROOMS[linkRoom] ? linkRoom : null;
    popup.classList.toggle('booking-popup--room', Boolean(own));
    title.textContent = own ? ROOMS[own].title : COMMON_TITLE;
    const room = own || (state.room ? null : popup.dataset.pageRoom);
    const input = room && form.querySelector(`input[name="room"][value="${room}"]`);
    if (input) input.checked = true;
    pickRoom();
  };

  const open = (linkRoom) => {
    if (popup.open) return;
    if (!success.hidden) resetPopup();
    // Страница под попапом не прокручивается и не дёргается на ширину полосы.
    const bar = window.innerWidth - document.documentElement.clientWidth;
    document.documentElement.classList.add('popup-open');
    document.body.style.paddingRight = bar > 0 ? `${bar}px` : '';
    today = startOfDay(new Date());
    if (state.month < new Date(today.getFullYear(), today.getMonth(), 1)) {
      state.month = new Date(today.getFullYear(), today.getMonth(), 1);
    }
    releaseTop();
    setView(linkRoom);
    popup.showModal();
    viewport.scrollTop = 0;
    resetStrip();
    draw();
  };

  // ---------- Экран успеха ----------

  const success = get('booking-success');
  const successTitle = document.getElementById('booking-success-title');
  const dayMonth = new Intl.DateTimeFormat(RU ? 'ru' : 'en-GB', { day: 'numeric', month: 'long' });

  // Орнаменты — четыре копии углового из подвала.
  const source = document.querySelector('.footer__ornaments .ornament');
  const ornaments = source ? ['lt', 'rt', 'lb', 'rb'].map((corner) => {
    const copy = source.cloneNode(true);
    copy.removeAttribute('data-ornament-draw');
    copy.setAttribute('class', `ornament booking-success__ornament booking-success__ornament--${corner}`);
    copy.setAttribute('aria-hidden', 'true');
    success.prepend(copy);
    return copy;
  }) : [];

  const showSuccess = () => {
    get('booking-success-booked').textContent = TEXT.booked(ROOMS[state.room].name, dayMonth.format(state.date), state.from, state.to + 1);

    const before = popup.getBoundingClientRect();
    releaseTop();
    form.hidden = true;
    success.hidden = false;
    popup.classList.add('booking-popup--success');
    popup.setAttribute('aria-labelledby', 'booking-success-title');
    successTitle.focus({ preventScroll: true });
    if (calm.matches) return;

    // Карточка плавно дорастает до нового размера, содержимое проявляется.
    const after = popup.getBoundingClientRect();
    const shift = (before.top + before.bottom - after.top - after.bottom) / 2;
    const color = getComputedStyle(popup).backgroundColor;
    const timing = { duration: 400, easing: 'ease-out' };
    popup.animate([
      { height: `${before.height}px`, transform: `translateY(${shift}px)`, backgroundColor: getComputedStyle(document.body).getPropertyValue('--color-background-page') },
      { height: `${after.height}px`, transform: 'none', backgroundColor: color },
    ], timing);
    success.animate([{ opacity: 0 }, { opacity: 1 }], timing);
    ornaments.forEach((svg) => svg.classList.add('ornament--drawing'));
  };

  // После закрытия форма пустая, как при первом открытии.
  const resetPopup = () => {
    popup.classList.remove('booking-popup--success');
    popup.setAttribute('aria-labelledby', 'booking-popup-title');
    ornaments.forEach((svg) => svg.classList.remove('ornament--drawing'));
    success.hidden = true;
    form.hidden = false;
    form.reset();
    state.room = null;
    state.date = null;
    clearHours();
    state.month = new Date(today.getFullYear(), today.getMonth(), 1);
    state.firstHour = 11;
    state.guests = 1;
    draw();
  };

  button.addEventListener('click', showSuccess);
  get('booking-success-button').addEventListener('click', () => popup.close());

  popup.addEventListener('close', () => {
    if (!success.hidden) resetPopup();
    document.documentElement.classList.remove('popup-open');
    document.body.style.paddingRight = '';
  });

  document.querySelectorAll('a[href="#booking"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      open(link.dataset.bookingRoom);
    });
  });

  get('booking-popup-close').addEventListener('click', () => popup.close());

  // Щелчок по фону: и нажатие, и отпускание вне карточки, чтобы выделение
  // текста в поле, уведённое за край, попап не закрывало.
  let pressedOutside = false;
  popup.addEventListener('pointerdown', (event) => { pressedOutside = event.target === popup; });
  popup.addEventListener('click', (event) => {
    if (event.target === popup && pressedOutside) popup.close();
  });

  viewport.addEventListener('scroll', updateCuts, { passive: true });
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(updateCuts);
    observer.observe(viewport);
    observer.observe(viewport.lastElementChild);
    new ResizeObserver(resetStrip).observe(strip);
  }

  draw();
})();
