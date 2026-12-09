'use strict';

const cuts = [
  { id: 'chicken', name: 'Chicken Thighs & Drumsticks', pack: '2 lb pack', price: 1050 },
  { id: 'pork', name: 'Pork Loin Chops', pack: '1 lb pack', price: 950 },
  { id: 'beef', name: 'Beef Stew Cubes', pack: '1 lb pack', price: 1450 },
  { id: 'goat', name: 'Bone-In Goat Shoulder', pack: '1 lb pack', price: 1850 }
];

const byId = id => document.getElementById(id);
const shop = byId('shop');
const order = byId('order');
const products = byId('products');
const orderItems = byId('order-items');
const deliveryForm = byId('delivery-form');
const messageDialog = byId('message-dialog');
const fields = [byId('full-name'), byId('delivery-address'), byId('contact-number')];
const filters = [...document.querySelectorAll('[data-filter]')];
const amounts = new Intl.NumberFormat('en-JM');
const money = value => 'J$' + amounts.format(value);
const basket = new Map();
const quantityLimit = 99;

let filter = 'all';
let reviewing = false;

function node(tag, content, className) {
  const element = document.createElement(tag);
  if (content !== undefined) element.textContent = content;
  if (className) element.className = className;
  return element;
}

function action(cut, delta, content, className) {
  const button = node('button', content, className);
  button.type = 'button';
  button.dataset.delta = delta;
  button.setAttribute('aria-label', (delta === 1 ? 'Add one pack of ' : 'Remove one pack of ') + cut.name);
  if (content === 'Add to basket') button.setAttribute('aria-label', 'Add to basket: ' + cut.name);
  return button;
}

function quantityControl(cut, count) {
  const quantity = node('div', undefined, 'quantity');
  quantity.setAttribute('role', 'group');
  quantity.setAttribute('aria-label', 'Quantity for ' + cut.name);
  const increment = action(cut, 1, '+');
  increment.disabled = count === quantityLimit;
  quantity.append(action(cut, -1, '−'), node('span', String(count)), increment);
  return quantity;
}

function totals() {
  let count = 0;
  let total = 0;
  for (const cut of cuts) {
    const quantity = basket.get(cut.id) || 0;
    count += quantity;
    total += quantity * cut.price;
  }
  return { count, total };
}

function renderCatalogue() {
  const visible = cuts.filter(cut => filter === 'all' || cut.id === filter);
  products.replaceChildren(...visible.map(cut => {
    const card = node('article', undefined, 'product');
    card.dataset.cut = cut.id;
    const photo = node('img');
    photo.src = './' + cut.id + '.webp';
    photo.alt = 'Sample photo of ' + cut.name.toLowerCase();
    photo.width = 600;
    photo.height = 600;
    const info = node('div', undefined, 'product-info');
    const price = node('p', undefined, 'price');
    price.append(node('small', 'Sample'), document.createTextNode(' ' + money(cut.price)));
    const count = basket.get(cut.id);
    const control = count ? quantityControl(cut, count) : action(cut, 1, 'Add to basket', 'button button-burgundy');
    info.append(node('h3', cut.name), node('p', cut.pack, 'pack'), price, control);
    card.append(photo, info);
    return card;
  }));
}

function renderOrder() {
  const selected = cuts.filter(cut => basket.has(cut.id));
  orderItems.replaceChildren(...selected.map(cut => {
    const count = basket.get(cut.id);
    const row = node('div', undefined, 'order-line');
    row.dataset.cut = cut.id;
    const info = node('div');
    info.append(node('strong', cut.name, 'order-line-name'),
      node('span', count + ' × ' + cut.pack + ' · ' + money(cut.price * count), 'order-line-details'));
    row.append(info, quantityControl(cut, count));
    return row;
  }));
  byId('filled-order').hidden = !selected.length;
  byId('empty-order').hidden = Boolean(selected.length);
}

function updateTotals() {
  const { count, total } = totals();
  for (const display of document.querySelectorAll('[data-count]')) display.textContent = count;
  for (const display of document.querySelectorAll('[data-total]')) display.textContent = money(total);
  byId('basket-pack-count').textContent = count + (count === 1 ? ' pack' : ' packs');
  const showBar = count > 0 && !reviewing;
  byId('basket-bar').hidden = !showBar;
  document.body.classList.toggle('has-basket', showBar);
}

function changeQuantity(event) {
  const button = event.target.closest('button[data-delta]');
  if (!button) return;
  const list = event.currentTarget;
  const id = button.closest('[data-cut]').dataset.cut;
  const cut = cuts.find(item => item.id === id);
  const delta = Number(button.dataset.delta);
  const count = Math.min(quantityLimit, (basket.get(id) || 0) + delta);
  if (count > 0) basket.set(id, count);
  else basket.delete(id);

  if (reviewing) renderOrder();
  else renderCatalogue();
  updateTotals();
  const group = list.querySelector('[data-cut="' + id + '"]');
  const nextButton = group?.querySelector('[data-delta="' + delta + '"]:enabled') ||
    group?.querySelector('button:enabled') || list.querySelector('button:enabled');
  (nextButton || byId('review-title')).focus({ preventScroll: true });
  byId('basket-status').textContent = count ? cut.name + ': ' + count + (count === 1 ? ' pack' : ' packs') : cut.name + ' removed.';
}

function showPage(moveFocus = false) {
  reviewing = location.hash === '#order';
  shop.hidden = reviewing;
  order.hidden = !reviewing;
  if (reviewing) renderOrder();
  else renderCatalogue();
  updateTotals();

  if (!moveFocus) return;
  if (reviewing) {
    byId('review-title').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  } else if (location.hash === '#catalogue') {
    byId('catalogue-title').focus({ preventScroll: true });
    byId('catalogue').scrollIntoView();
  } else if (location.hash === '#shop') {
    window.scrollTo(0, 0);
  }
}

function buildMessage(details) {
  const lines = cuts.filter(cut => basket.has(cut.id)).map(cut => {
    const count = basket.get(cut.id);
    return '• ' + count + ' × ' + cut.name + ' (' + cut.pack + ') — ' + money(count * cut.price);
  });
  return [
    'Hello The Meat Shop, I’d like to place a sample delivery order.',
    '',
    'Full name: ' + details[0],
    'Delivery address: ' + details[1],
    'Contact number: ' + details[2],
    '',
    'Order items:',
    ...lines,
    '',
    'Estimated total: ' + money(totals().total) + ' JMD',
    '',
    'Please confirm availability and the final price, including delivery, in WhatsApp.'
  ].join('\n');
}

for (const tab of filters) {
  tab.addEventListener('click', () => {
    filter = tab.dataset.filter;
    for (const item of filters) item.setAttribute('aria-pressed', String(item === tab));
    renderCatalogue();
    const count = products.children.length;
    byId('filter-status').textContent = count + (count === 1 ? ' sample cut' : ' sample cuts') + ' shown';
  });
}
products.addEventListener('click', changeQuantity);
orderItems.addEventListener('click', changeQuantity);
window.addEventListener('hashchange', () => showPage(true));

byId('sample-details').addEventListener('click', () => {
  const values = ['Alex Demo', '12 Sample Lane, May Pen, Clarendon', '876-555-0142'];
  fields.forEach((field, index) => {
    field.value = values[index];
    field.setCustomValidity('');
  });
});
for (const field of fields) field.addEventListener('input', () => field.setCustomValidity(''));
deliveryForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!basket.size) return;
  const details = fields.map(field => field.value.trim());
  if (!details[0]) fields[0].setCustomValidity('Enter a fictional full name.');
  if (!details[1]) fields[1].setCustomValidity('Enter a fictional delivery address.');
  const digits = details[2].replace(/\D/g, '').length;
  if (!/^[+\d ().-]+$/.test(details[2]) || digits < 7 || digits > 15) {
    fields[2].setCustomValidity('Enter a fictional contact number with 7 to 15 digits.');
  }
  if (!deliveryForm.reportValidity()) return;
  byId('message-text').textContent = buildMessage(details);
  messageDialog.showModal();
});

showPage();
