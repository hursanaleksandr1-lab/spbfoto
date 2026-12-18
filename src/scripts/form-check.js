/* form-check.js — проверка полей заявки (сертификаты: checkout, съёмки: booking, попап брони).
   Поле, из которого ушли с неверным значением, получает состояние Error
   с сообщением; пока ошибка видна, она снимается, как только значение стало
   верным (решение 8 декабря 2026). Пустое поле, в которое ничего не вводили,
   ошибкой не считается: по нему только проходят. Отправки нет: нажатие пока
   ничего не делает. Подключается до скрипта страницы. */

window.formCheck = (() => {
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
  // Язык сообщений — по lang страницы (русская версия с 18 декабря 2026).
  const RU = document.documentElement.lang.startsWith('ru');
  const REQUIRED = RU ? 'Обязательное поле' : 'This field is required';
  const rules = {
    email: { check: isEmail, wrong: RU ? 'Введите корректную почту' : 'Enter a valid email' },
    name: { check: (value) => value !== '', wrong: REQUIRED },
    tel: { check: isPhone, wrong: RU ? 'Введите корректный номер телефона' : 'Enter a valid phone number' },
  };

  const showError = (input, message) => {
    const box = input.closest('.input-field');
    const error = box.querySelector('.input-field__error');
    box.classList.toggle('input-field--error', Boolean(message));
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    error.textContent = message || '';
    error.hidden = !message;
  };

  // Правило поля — по его type; у текстового — «не пустое».
  const ruleOf = (input) => rules[input.type] || rules.name;

  const messageFor = (input) => {
    const value = input.value.trim();
    // Необязательное поле (data-optional: комментарий в попапе брони).
    if ('optional' in input.dataset) return '';
    if (ruleOf(input).check(value)) return '';
    return value === '' ? REQUIRED : ruleOf(input).wrong;
  };

  // Вешает проверку на поля формы; возвращает «всё ли заполнено верно
  // и стоят ли все галочки согласия».
  return (form) => {
    const inputs = [...form.querySelectorAll('.input-field__input')];
    const touched = new Set();

    inputs.forEach((input) => {
      input.addEventListener('input', () => {
        touched.add(input);
        // Пока ошибка видна, она пропадает, как только значение верное.
        if (input.getAttribute('aria-invalid') === 'true' && !messageFor(input)) {
          showError(input, '');
        }
      });
      input.addEventListener('blur', () => {
        if (touched.has(input)) showError(input, messageFor(input));
      });
    });

    // Очищенная форма — без ошибок.
    form.addEventListener('reset', () => {
      touched.clear();
      inputs.forEach((input) => { if (!('optional' in input.dataset)) showError(input, ''); });
    });

    // Enter в поле не отправляет форму: отправки пока нет.
    form.addEventListener('submit', (event) => event.preventDefault());

    return () => inputs.every((input) => !messageFor(input))
      && [...form.querySelectorAll('.checkbox')].every((box) => box.checked);
  };
})();
