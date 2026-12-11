/* booking-popup.js — попап брони (Figma: booking-popup).
   Открывают ссылки #booking; закрывают крестик, Esc и щелчок по фону.
   Пока зал не выбран, всё, кроме пилюль, неактивно. Занятость дней и часов
   условная: данных студии нет. Кнопка включается, когда выбраны зал, дата
   и часы, верны имя, телефон, почта и стоят обе галочки. Отправки нет:
   нажатие пока ничего не делает. Нужен form-check.js. */

(() => {
  const popup = document.querySelector('[data-booking-popup]');
  if (!popup || typeof popup.showModal !== 'function') return;

  const get = (name) => popup.querySelector(`[data-${name}]`);
  const all = (name) => [...popup.querySelectorAll(`[data-${name}]`)];

  const form = get('booking-popup-form');
  const body = get('booking-popup-body');
  const viewport = get('booking-popup-viewport');
  const locked = all('booking-popup-locked');
  const dayButtons = all('day');
  const button = get('booking-popup-button');

  // Цены и вместимость — со страниц залов.
  const ROOMS = {
    cyclorama: { seed: 1, price: 40, included: 8 },
    provence: { seed: 2, price: 50, included: 5 },
    victorian: { seed: 3, price: 50, included: 6 },
    library: { seed: 4, price: 50, included: 6 },
  };
  const EXTRA_GUEST = 5;
  const FIRST_HOUR = 9; // часы начала: 9:00 … 21:00
  const LAST_HOUR = 21;
  const MAX_GUESTS = 99; // две цифры в счётчике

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

  const monthName = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' });
  const fullDate = new Intl.DateTimeFormat('en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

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
    get('guests-plus').disabled = state.guests >= MAX_GUESTS;
    if (room) get('guests-note').textContent = `Up to ${room.included} included, each extra €${EXTRA_GUEST}/hour`;

    form.classList.toggle('booking-popup__form--no-sum', !hasSum);
    get('extra-row').hidden = !(hasSum && extra);
    if (hasSum) {
      const rental = hours * room.price;
      const guests = extra * EXTRA_GUEST * hours;
      get('rental-label').textContent = `${hours} ${hours === 1 ? 'hour' : 'hours'} × €${room.price}`;
      get('rental-amount').textContent = `€${rental}`;
      get('extra-label').textContent = `Extra guests, ${extra} × €${EXTRA_GUEST}/hour`;
      get('extra-amount').textContent = `€${guests}`;
      all('total-amount').forEach((node) => { node.textContent = `€${rental + guests}`; });
    } else {
      get('rental-label').textContent = 'Rental';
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
    dropBusy();
    draw();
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
    state.guests = Math.min(MAX_GUESTS, Math.max(1, state.guests + step));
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

  const open = () => {
    if (popup.open) return;
    // Страница под попапом не прокручивается и не дёргается на ширину полосы.
    const bar = window.innerWidth - document.documentElement.clientWidth;
    document.documentElement.classList.add('popup-open');
    document.body.style.paddingRight = bar > 0 ? `${bar}px` : '';
    today = startOfDay(new Date());
    if (state.month < new Date(today.getFullYear(), today.getMonth(), 1)) {
      state.month = new Date(today.getFullYear(), today.getMonth(), 1);
    }
    releaseTop();
    popup.showModal();
    viewport.scrollTop = 0;
    resetStrip();
    pickRoom();
    draw();
  };

  popup.addEventListener('close', () => {
    document.documentElement.classList.remove('popup-open');
    document.body.style.paddingRight = '';
  });

  document.querySelectorAll('a[href="#booking"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      open();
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
