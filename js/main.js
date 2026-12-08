/* ========================================
   Мир автогонок — клиентская логика
   Один скрипт для всех страниц: каждый модуль
   сначала проверяет наличие нужных DOM-элементов.
   ======================================== */

document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initBurger();
  initCountdown();
  initFilters();
  initSearch();
  initSort();
  initForm();
  initModals();
  highlightActiveNav();
});

/* ---------- Переключатель темы ---------- */
function initTheme() {
  const toggle = document.getElementById('theme-toggle');
  let theme = 'dark';

  try {
    theme = localStorage.getItem('theme') || 'dark';
  } catch (e) {
    // localStorage может быть недоступен (приватный режим) — остаёмся на тёмной теме
  }

  applyTheme(theme);

  if (toggle) {
    toggle.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'dark';
      const next = current === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try {
        localStorage.setItem('theme', next);
      } catch (e) {
        // сохранить не удалось — тема сменится только на текущей странице
      }
    });
  }
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const toggle = document.getElementById('theme-toggle');
  if (toggle) {
    toggle.textContent = theme === 'dark' ? '☀️' : '🌙';
    toggle.setAttribute('aria-label', theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему');
  }
}

/* ---------- Бургер-меню ---------- */
function initBurger() {
  const burger = document.getElementById('burger');
  const nav = document.getElementById('nav');
  if (!burger || !nav) return;

  burger.setAttribute('aria-expanded', 'false');

  burger.addEventListener('click', () => {
    const isOpen = nav.classList.toggle('header__nav--open');
    burger.classList.toggle('burger--open', isOpen);
    burger.setAttribute('aria-expanded', String(isOpen));
  });

  nav.querySelectorAll('.header__link').forEach(link => {
    link.addEventListener('click', () => {
      nav.classList.remove('header__nav--open');
      burger.classList.remove('burger--open');
      burger.setAttribute('aria-expanded', 'false');
    });
  });
}

/* ---------- Активный пункт меню ---------- */
function highlightActiveNav() {
  const path = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.header__link').forEach(link => {
    const isActive = link.getAttribute('href') === path;
    link.classList.toggle('header__link--active', isActive);
    if (isActive) link.setAttribute('aria-current', 'page');
  });
}

/* ---------- Таймер обратного отсчёта ---------- */
function initCountdown() {
  const el = document.getElementById('countdown');
  if (!el) return;

  // Гран-при Абу-Даби 2026: старт 6 декабря в 17:00 по местному времени (13:00 UTC, 16:00 MSK)
  const raceDate = Date.parse('2026-12-06T13:00:00Z');

  function item(value, label) {
    return `
      <div class="countdown__item">
        <span class="countdown__value">${value}</span>
        <span class="countdown__label">${label}</span>
      </div>`;
  }

  function update() {
    const diff = raceDate - Date.now();

    if (diff <= 0) {
      el.innerHTML = '<p class="countdown__finished">Сезон 2026 завершён</p>';
      return false;
    }

    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    const secs = Math.floor((diff % 60000) / 1000);
    const pad = n => String(n).padStart(2, '0');

    el.innerHTML =
      item(days, 'Дней') + item(pad(hours), 'Часов') + item(pad(mins), 'Минут') + item(pad(secs), 'Секунд');
    return true;
  }

  if (update()) {
    const timerId = setInterval(() => {
      if (!update()) clearInterval(timerId);
    }, 1000);
  }
}

/* ---------- Сообщение «ничего не найдено» ---------- */
function toggleEmptyMessage(items) {
  const message = document.getElementById('empty-message');
  if (!message) return;
  const hasVisible = Array.from(items).some(item => !item.classList.contains('is-hidden'));
  message.classList.toggle('is-hidden', hasVisible);
}

/* ---------- Фильтры (календарь и новости) ---------- */
function initFilters() {
  const filters = [
    { select: document.getElementById('filter-month'), attr: 'month' },
    { select: document.getElementById('filter-region'), attr: 'region' },
    { select: document.getElementById('filter-champ'), attr: 'champ' },
  ].filter(f => f.select);

  if (filters.length === 0) return;

  const items = document.querySelectorAll('[data-month], [data-region], [data-champ]');

  function applyFilters() {
    items.forEach(item => {
      const matches = filters.every(({ select, attr }) =>
        select.value === 'all' || item.dataset[attr] === select.value
      );
      item.classList.toggle('is-hidden', !matches);
    });
    toggleEmptyMessage(items);
  }

  filters.forEach(({ select }) => select.addEventListener('change', applyFilters));
}

/* ---------- Живой поиск (команды и пилоты) ---------- */
function initSearch() {
  const input = document.getElementById('search-input');
  if (!input) return;

  const cards = document.querySelectorAll('[data-search]');

  input.addEventListener('input', () => {
    const query = input.value.toLowerCase().trim();
    cards.forEach(card => {
      const match = card.dataset.search.toLowerCase().includes(query);
      card.classList.toggle('is-hidden', !match);
    });
    toggleEmptyMessage(cards);
  });
}

/* ---------- Сортировка таблицы чемпионата ---------- */
const sortState = { col: null, asc: true };

function initSort() {
  const table = document.getElementById('standings-table');
  if (!table) return;

  table.querySelectorAll('th[data-col]').forEach(th => {
    const button = th.querySelector('button');
    if (button) {
      button.addEventListener('click', () => sortTable(Number(th.dataset.col), th));
    }
  });
}

function sortTable(colIndex, th) {
  const table = document.getElementById('standings-table');
  if (!table) return;

  const tbody = table.querySelector('tbody');
  const rows = Array.from(tbody.querySelectorAll('tr'));
  const isNumeric = th.dataset.type === 'number';

  // Повторный клик по тому же столбцу меняет направление,
  // новый столбец сортируется в порядке, заданном в data-first
  if (sortState.col === colIndex) {
    sortState.asc = !sortState.asc;
  } else {
    sortState.col = colIndex;
    sortState.asc = th.dataset.first !== 'desc';
  }

  rows.sort((a, b) => {
    const valA = a.cells[colIndex].textContent.trim();
    const valB = b.cells[colIndex].textContent.trim();
    const result = isNumeric
      ? parseFloat(valA) - parseFloat(valB)
      : valA.localeCompare(valB, 'ru');
    return sortState.asc ? result : -result;
  });

  rows.forEach(row => tbody.appendChild(row));

  table.querySelectorAll('th[data-col]').forEach(cell => cell.setAttribute('aria-sort', 'none'));
  th.setAttribute('aria-sort', sortState.asc ? 'ascending' : 'descending');
}

/* ---------- Форма обратной связи ---------- */
function initForm() {
  const form = document.getElementById('contact-form');
  if (!form) return;

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const success = form.querySelector('.form__success');

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let valid = true;

    const name = form.querySelector('#name');
    const email = form.querySelector('#email');
    const message = form.querySelector('#message');

    [name, email, message].forEach(clearError);

    if (name.value.trim().length < 2) {
      showError(name, 'Введите имя (минимум 2 символа)');
      valid = false;
    }

    if (!emailPattern.test(email.value.trim())) {
      showError(email, 'Введите корректный email');
      valid = false;
    }

    if (message.value.trim().length < 10) {
      showError(message, 'Сообщение должно содержать минимум 10 символов');
      valid = false;
    }

    if (valid) {
      success.classList.add('form__success--visible');
      form.reset();
      setTimeout(() => success.classList.remove('form__success--visible'), 4000);
    }
  });
}

function clearError(el) {
  el.classList.remove('form__input--error', 'form__textarea--error');
  el.removeAttribute('aria-invalid');
  const err = el.parentElement.querySelector('.form__error');
  if (err) err.classList.remove('form__error--visible');
}

function showError(el, text) {
  el.classList.add(el.tagName === 'TEXTAREA' ? 'form__textarea--error' : 'form__input--error');
  el.setAttribute('aria-invalid', 'true');
  const err = el.parentElement.querySelector('.form__error');
  if (err) {
    err.textContent = text;
    err.classList.add('form__error--visible');
  }
}

/* ---------- Модальные окна ---------- */
function closeModals() {
  document.querySelectorAll('.modal--open').forEach(modal => modal.classList.remove('modal--open'));
}

function initModals() {
  document.querySelectorAll('[data-modal]').forEach(trigger => {
    trigger.addEventListener('click', () => {
      const modal = document.getElementById(trigger.dataset.modal);
      if (modal) modal.classList.add('modal--open');
    });
  });

  document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => {
      // закрытие по кнопке «×» или по клику на фон оверлея
      if (e.target === modal || e.target.classList.contains('modal__close')) {
        modal.classList.remove('modal--open');
      }
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModals();
  });
}
