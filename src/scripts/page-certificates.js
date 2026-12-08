/* page-certificates.js — блок заказа сертификата (Figma: checkout).
   При загрузке номинал не выбран, строки цены нет, кнопка неактивна
   (решение 8 сентября, подтверждено 8 декабря 2026). Выбор пилюли
   показывает строку «<Съёмка> session gift card: <цена>». Кнопка
   включается, только когда выбран номинал, в полях почта, имя и телефон
   и стоит галочка согласия (решение 8 декабря 2026). Поле, из которого
   ушли с неверным значением, получает состояние Error с сообщением; пока
   ошибка видна, она снимается, как только значение стало верным
   (решение 8 декабря 2026). Пустое поле, в которое ничего не вводили,
   ошибкой не считается: по нему только проходят. Карточка номинала
   в блоке select подставляет свой номинал и ведёт к блоку. Отправки нет:
   нажатие пока ничего не делает (решение 8 декабря 2026). */

(() => {
  const form = document.querySelector('[data-checkout]');
  if (!form) return;

  const price = form.querySelector('[data-checkout-price]');
  const button = form.querySelector('[data-checkout-button]');
  const { email, name, phone, consent } = form.elements;

  // Почта: имя@домен.зона, без пробелов; зона — от двух букв.
  const isEmail = (value) => /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[a-z]{2,}$/i.test(value);

  // Телефон: только цифры, пробелы, скобки, дефисы и «+» в начале;
  // от 7 до 15 цифр (международный формат E.164 — не больше 15).
  const isPhone = (value) => {
    if (!/^\+?[\d\s()-]+$/.test(value)) return false;
    const digits = value.replace(/\D/g, '').length;
    return digits >= 7 && digits <= 15;
  };

  // Сообщения: пустое — как в ките (Input Field, Error); неверная почта
  // и телефон — свои строки (черновик, в ките их нет).
  const fields = [
    { input: email, check: isEmail, wrong: 'Enter a valid email' },
    { input: name, check: (value) => value !== '', wrong: 'This field is required' },
    { input: phone, check: isPhone, wrong: 'Enter a valid phone number' },
  ];
  const touched = new Set();

  const showError = (field, message) => {
    const box = field.input.closest('.input-field');
    const error = box.querySelector('.input-field__error');
    box.classList.toggle('input-field--error', Boolean(message));
    field.input.setAttribute('aria-invalid', message ? 'true' : 'false');
    error.textContent = message || '';
    error.hidden = !message;
  };

  const messageFor = (field) => {
    const value = field.input.value.trim();
    if (field.check(value)) return '';
    return value === '' ? 'This field is required' : field.wrong;
  };

  fields.forEach((field) => {
    field.input.addEventListener('input', () => {
      touched.add(field.input);
      // Пока ошибка видна, она пропадает, как только значение верное.
      if (field.input.getAttribute('aria-invalid') === 'true' && !messageFor(field)) {
        showError(field, '');
      }
    });
    field.input.addEventListener('blur', () => {
      if (!touched.has(field.input)) return;
      showError(field, messageFor(field));
    });
  });

  const update = () => {
    const checked = form.querySelector('input[name="nominal"]:checked');
    if (checked) {
      const label = checked.closest('label').textContent.trim();
      price.textContent = `${label} session gift card: ${checked.dataset.price}`;
      price.hidden = false;
    }
    button.disabled = !(
      checked
      && isEmail(email.value.trim())
      && name.value.trim() !== ''
      && isPhone(phone.value.trim())
      && consent.checked
    );
  };

  form.addEventListener('input', update);
  form.addEventListener('change', update);

  // Браузер может вернуть выбор и поля при «Назад» — учесть их сразу.
  update();

  document.querySelectorAll('[data-nominal]').forEach((card) => {
    card.addEventListener('click', () => {
      const radio = form.querySelector(`input[name="nominal"][value="${card.dataset.nominal}"]`);
      if (!radio || radio.checked) return;
      radio.checked = true;
      update();
    });
  });

  // Enter в поле не отправляет форму: отправки пока нет.
  form.addEventListener('submit', (event) => event.preventDefault());
})();
