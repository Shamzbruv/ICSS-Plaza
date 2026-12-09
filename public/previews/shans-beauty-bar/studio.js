'use strict';

const catalog = {
  lashes: {
    label: 'Lashes',
    services: [
      { id: 'classic-lashes', name: 'Classic lash set', description: 'A soft, defined everyday look.', minutes: 90, price: 5500 },
      { id: 'hybrid-lashes', name: 'Hybrid lash set', description: 'A mix of classic lashes and light volume.', minutes: 120, price: 7000 },
      { id: 'volume-lashes', name: 'Volume lash set', description: 'A fuller, fluffier finish.', minutes: 135, price: 8500 }
    ]
  },
  brows: {
    label: 'Brows',
    services: [
      { id: 'brow-shape', name: 'Brow shaping', description: 'Shape and tidy your natural brows.', minutes: 20, price: 1800 },
      { id: 'brow-tint', name: 'Brow shape & tint', description: 'A clean shape with added definition.', minutes: 35, price: 3000 },
      { id: 'brow-lamination', name: 'Brow lamination', description: 'A brushed-up shape with a fuller look.', minutes: 50, price: 5500 }
    ]
  },
  hair: {
    label: 'Hair',
    services: [
      { id: 'wash-style', name: 'Wash & style', description: 'Cleanse, blow-dry and style.', minutes: 75, price: 4500 },
      { id: 'silk-press', name: 'Silk press', description: 'A sleek finish with movement.', minutes: 105, price: 6500 },
      { id: 'body-waves', name: 'Body-wave styling', description: 'Loose, glossy waves.', minutes: 60, price: 5000 }
    ]
  },
  nails: {
    label: 'Nails',
    services: [
      { id: 'gel-manicure', name: 'Gel manicure', description: 'Nail prep and a glossy gel finish.', minutes: 45, price: 3500 },
      { id: 'acrylic-full-set', name: 'Acrylic full set', description: 'Custom length with a polished finish.', minutes: 90, price: 6500 },
      { id: 'gel-pedicure', name: 'Gel pedicure', description: 'Foot care with long-wear gel polish.', minutes: 60, price: 4500 }
    ]
  }
};

const byId = id => document.getElementById(id);
const menu = byId('service-list');
const selector = byId('book-service');
const form = byId('booking-form');
const confirmButton = byId('confirm-booking');
const stages = [...document.querySelectorAll('.booking-step')];
const progress = [...document.querySelectorAll('.steps li')];
const categories = [...document.querySelectorAll('[data-category]')];
const prices = new Intl.NumberFormat('en-JM');
const money = amount => 'J$' + prices.format(amount);
const services = new Map(Object.values(catalog).flatMap(category => category.services.map(service => [service.id, service])));
const jamaica = { timeZone: 'America/Jamaica' };
const weekday = new Intl.DateTimeFormat('en-JM', { ...jamaica, weekday: 'short' });
const shortDate = new Intl.DateTimeFormat('en-JM', { ...jamaica, month: 'short', day: 'numeric' });
const fullDate = new Intl.DateTimeFormat('en-JM', { ...jamaica, weekday: 'long', month: 'long', day: 'numeric' });
const sampleDays = [
  ['10:00 AM', '12:30 PM', '3:00 PM'],
  ['9:30 AM', '11:00 AM', '2:00 PM'],
  ['10:30 AM', '1:00 PM', '3:30 PM']
].map((times, index) => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + index + 1);
  return { date, times };
});

let step = 1;
let service;
let dayIndex = 0;
let selectedTime = '';

function node(tag, value, className) {
  const item = document.createElement(tag);
  if (value !== undefined) item.textContent = value;
  if (className) item.className = className;
  return item;
}

function renderServices(key) {
  const category = catalog[key];
  for (const tab of categories) tab.setAttribute('aria-pressed', String(tab.dataset.category === key));
  menu.replaceChildren(...category.services.map(item => {
    const row = node('article', undefined, 'service-row');
    const info = node('div');
    info.append(node('h3', item.name), node('p', item.description), node('span', item.minutes + ' min', 'duration'));
    const action = node('div', undefined, 'service-action');
    const book = node('button', 'Book', 'button button-outline');
    book.type = 'button';
    book.setAttribute('aria-label', 'Book ' + item.name);
    const arrow = node('span', undefined, 'arrow');
    arrow.setAttribute('aria-hidden', 'true');
    book.append(arrow);
    book.addEventListener('click', () => {
      setService(item.id);
      history.replaceState(null, '', '#book');
      showStep(2);
      byId('book').scrollIntoView();
    });
    action.append(node('strong', money(item.price)), book);
    row.append(info, action);
    return row;
  }));
  byId('service-status').textContent = category.services.length + ' sample services in ' + category.label;
}

function setService(id) {
  const next = services.get(id);
  if (service !== next) {
    dayIndex = 0;
    selectedTime = '';
  }
  service = next;
  selector.value = service?.id ?? '';
  const selection = byId('service-selection');
  selection.hidden = !service;
  if (service) showServiceInfo(selection);
}

function showServiceInfo(selection) {
  selection.replaceChildren(node('strong', service.name), node('span', service.minutes + ' min · ' + money(service.price)));
}

function choice(name, id, value, selected, primary, secondary) {
  const wrapper = node('div', undefined, 'choice');
  const input = node('input');
  input.type = 'radio';
  input.name = name;
  input.id = id;
  input.value = value;
  input.checked = selected;
  const label = node('label');
  label.htmlFor = id;
  label.append(node('span', primary));
  if (secondary) label.append(node('small', secondary));
  wrapper.append(input, label);
  return wrapper;
}

function renderDates() {
  byId('sample-dates').replaceChildren(...sampleDays.map(({ date }, index) =>
    choice('sample-date', 'date-' + index, String(index), dayIndex === index, weekday.format(date), shortDate.format(date))
  ));
}

function renderTimes() {
  byId('sample-times').replaceChildren(...sampleDays[dayIndex].times.map((time, index) =>
    choice('sample-time', 'time-' + index, time, selectedTime === time, time)
  ));
  confirmButton.disabled = !selectedTime;
}

function showStep(number) {
  step = number;
  form.hidden = number === 3;
  for (const stage of stages) stage.hidden = Number(stage.dataset.step) !== number;
  progress.forEach((item, index) => {
    item.classList.toggle('complete', index + 1 < number);
    if (index + 1 === number) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
  });
  if (number === 2) {
    showServiceInfo(byId('time-selection'));
    renderDates();
    renderTimes();
  }
  stages[number - 1].querySelector('h3').focus({ preventScroll: true });
}

function confirmBooking() {
  const summary = byId('booking-summary');
  const values = [
    ['Service', service.name],
    ['Sample date', fullDate.format(sampleDays[dayIndex].date)],
    ['Sample time', selectedTime + ' Jamaica time'],
    ['Sample price', money(service.price)]
  ];
  summary.replaceChildren(...values.map(([label, value]) => {
    const line = node('div');
    line.append(node('dt', label), node('dd', value));
    return line;
  }));
  showStep(3);
}

for (const entry of Object.values(catalog)) {
  const group = node('optgroup');
  group.label = entry.label;
  for (const item of entry.services) group.append(new Option(item.name, item.id));
  selector.append(group);
}
for (const tab of categories) tab.addEventListener('click', () => renderServices(tab.dataset.category));
selector.addEventListener('change', () => setService(selector.value));
byId('sample-dates').addEventListener('change', event => {
  dayIndex = Number(event.target.value);
  selectedTime = '';
  renderTimes();
});
byId('sample-times').addEventListener('change', event => {
  selectedTime = event.target.value;
  confirmButton.disabled = !selectedTime;
});
form.addEventListener('submit', event => {
  event.preventDefault();
  if (!service) return;
  if (step === 1) showStep(2);
  else if (step === 2 && sampleDays[dayIndex].times.includes(selectedTime)) confirmBooking();
});
byId('back-to-service').addEventListener('click', () => showStep(1));
byId('start-over').addEventListener('click', () => {
  setService('');
  showStep(1);
});

const photoDialog = byId('photo-dialog');
for (const picture of document.querySelectorAll('[data-image]')) {
  picture.addEventListener('click', () => {
    const thumb = picture.querySelector('img');
    const large = byId('photo-large');
    large.src = thumb.src;
    large.alt = thumb.alt;
    byId('photo-title').textContent = picture.dataset.title;
    photoDialog.showModal();
  });
}

renderServices('lashes');
