/* page-certificates.js — блок заказа сертификата (Figma: checkout).
   При загрузке номинал не выбран, строки цены нет, кнопка неактивна
   (решение 8 сентября, подтверждено 8 декабря 2026). Выбор пилюли
   показывает строку «<Съёмка> session gift card: <цена>». Кнопка
   включается, только когда выбран номинал, в полях почта, имя и телефон
   и стоит галочка согласия (решение 8 декабря 2026); проверка полей —
   form-check.js. Карточка номинала в блоке select подставляет свой номинал
   и ведёт к блоку. Отправки нет: нажатие пока ничего не делает. */

(() => {
  const form = document.querySelector('[data-checkout]');
  if (!form) return;

  const price = form.querySelector('[data-checkout-price]');
  const button = form.querySelector('[data-checkout-button]');

  const isReady = window.formCheck(form);

  const update = () => {
    const checked = form.querySelector('input[name="nominal"]:checked');
    if (checked) {
      const label = checked.closest('label').textContent.trim();
      price.textContent = `${label} session gift card: ${checked.dataset.price}`;
      price.hidden = false;
    }
    button.disabled = !(checked && isReady());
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
})();
