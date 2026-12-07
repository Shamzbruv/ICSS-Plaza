'use strict';

const products = [
  {
    id: 'coffee-jelly', name: 'Sweet & Spicy Gourmet Coffee Jelly', category: 'pantry', label: 'Pantry', price: 1200,
    description: 'Jamaican coffee, tangy sweetness and a Scotch bonnet kick. The Hot jar pictured is 255 g.',
    serving: 'Pair it with brie or aged cheddar, brush it over roast chicken or grilled vegetables, or spread it on toast.',
    retailUrl: 'https://thingsjamaicanshopping.com/camgar-sweet-spicy-gourmet-coffee-jelly/',
    source: 'cm8880qft0007l803il0fadas'
  },
  {
    id: 'coffee-syrup', name: 'Gourmet Coffee Syrup', category: 'pantry', label: 'Pantry', price: 1000,
    description: 'Jamaican Blue Mountain coffee syrup infused with herbs and spices.',
    serving: 'Drizzle it over pancakes or ice cream, or stir it into a latte or a cocktail.',
    retailUrl: 'https://thingsjamaicanshopping.com/camgar-farm-gourmet-coffee-syrup/',
    source: 'cm8880qft0009l803911ee15e'
  },
  {
    id: 'coffee-bags', name: 'Coffee in Tea Bag', category: 'drinks', label: 'Coffee & drinks', price: 1400,
    description: 'Finely ground Jamaican coffee in individual steeping bags.',
    serving: 'Steep a bag in hot water for a quick cup, then add milk or sweetener to taste.',
    source: 'cm8880qft0005l803a1l7iujj'
  },
  {
    id: 'breadfruit-punch', name: 'Coffee Breadfruit Punch', category: 'drinks', label: 'Coffee & drinks', price: 800,
    description: 'A creamy blend of ripe breadfruit, Jamaican coffee and a touch of spice.',
    serving: 'Try it chilled alongside a Coffee Jackass Corn biscuit.',
    source: 'cm8880qgc000dl803kl3ja9nc'
  },
  {
    id: 'jackass-corn', name: 'Coffee Jackass Corn', category: 'snacks', label: 'Snacks', price: 400,
    description: 'A traditional Jamaican jackass corn biscuit with coffee and coconut.',
    serving: 'Enjoy it with a fresh cup of coffee or as an afternoon snack.',
    source: 'cm8880qfs0003l803ayk8o2wr'
  }
];

const byId = id => document.getElementById(id);
const productsById = new Map(products.map(product => [product.id, product]));
const number = new Intl.NumberFormat('en-JM');
const money = amount => 'J$' + number.format(amount);
const productDialog = byId('product-dialog');
const bagDialog = byId('bag-dialog');
const checkout = byId('checkout');
const fulfilment = byId('fulfilment');
const confirmation = byId('confirmation');
const bagSummary = byId('bag-summary');
const storageKey = 'plaza:camgar-farm:bag:v1';
const quantityLimit = 99;
let filter = 'all';
let toastTimer;

function element(tag, { text, className } = {}) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}

function button(text, className, action, label) {
  const el = element('button', { text, className });
  el.type = 'button';
  el.addEventListener('click', action);
  if (label) el.setAttribute('aria-label', label);
  return el;
}

function productImage(product, alt = '', lazy = false) {
  const image = element('img');
  image.src = './' + product.id + '.webp';
  image.alt = alt;
  image.width = 576;
  image.height = 464;
  if (lazy) image.loading = 'lazy';
  return image;
}

function loadBag() {
  try {
    const entries = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    return new Map(entries.filter(entry => Array.isArray(entry) && productsById.has(entry[0]) &&
      Number.isInteger(entry[1]) && entry[1] > 0 && entry[1] <= quantityLimit));
  } catch {
    return new Map();
  }
}

const bag = loadBag();

function saveBag() {
  try {
    localStorage.setItem(storageKey, JSON.stringify([...bag]));
  } catch {
    // The bag is still usable for the current session if storage is disabled.
  }
}

function announce(message) {
  const toast = byId('toast');
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toastTimer = window.setTimeout(() => { toast.textContent = ''; }, 3200);
}

function setQuantity(product, quantity) {
  if (quantity > 0) bag.set(product.id, Math.min(quantity, quantityLimit));
  else bag.delete(product.id);
  saveBag();
  renderBag();
}

function addToBag(product, quantity) {
  const current = bag.get(product.id) ?? 0;
  const added = Math.min(quantity, quantityLimit - current);
  if (added) setQuantity(product, current + added);
  return added;
}

function addItem(product, quantity) {
  const added = addToBag(product, quantity);
  if (productDialog.open) productDialog.close();
  announce(added ? added + ' × ' + product.name + ' added to your bag.' : 'Your bag already has the maximum quantity for this product.');
}

function renderProducts() {
  const sort = byId('shop-sort').value;
  const visible = products.filter(product => filter === 'all' || product.category === filter);
  if (sort === 'low') visible.sort((a, b) => a.price - b.price);
  if (sort === 'high') visible.sort((a, b) => b.price - a.price);
  const cards = visible.map(product => {
    const card = element('article', { className: 'card' });
    const photo = button('', 'card-photo', () => openProduct(product), 'View ' + product.name);
    photo.append(productImage(product, '', true));
    const body = element('div', { className: 'card-body' });
    const heading = element('h3');
    heading.append(button(product.name, '', () => openProduct(product)));
    const bottom = element('div', { className: 'card-bottom' });
    bottom.append(element('p', { className: 'card-price', text: money(product.price) }),
      button('Add to bag', 'card-add', () => addItem(product, 1), 'Add ' + product.name + ' to bag'));
    body.append(element('p', { className: 'product-type', text: product.label }), heading,
      element('p', { className: 'card-description', text: product.description }), bottom);
    card.append(photo, body);
    return card;
  });
  byId('products').replaceChildren(...cards);
  byId('shop-count').textContent = visible.length + (visible.length === 1 ? ' product' : ' products');
}

function updateProductLink(id) {
  const url = new URL(location.href);
  if (id) url.searchParams.set('product', id);
  else url.searchParams.delete('product');
  // Keep query links usable in the hosted demo and when opened as a local file.
  try {
    history.replaceState(null, '', url);
  } catch {
    // Some browsers restrict history writes for local files.
  }
}

function openProduct(product) {
  const title = element('h2', { text: product.name });
  title.id = 'detail-title';
  const copy = element('div', { className: 'detail-content' });
  const form = element('form', { className: 'detail-actions' });
  const quantityLabel = element('label', { text: 'Quantity', className: 'quantity' });
  const quantity = element('input');
  quantity.type = 'number';
  quantity.min = '1';
  quantity.max = String(quantityLimit);
  quantity.step = '1';
  quantity.value = '1';
  quantity.required = true;
  quantityLabel.append(quantity);
  const submit = element('button', { text: 'Add to bag', className: 'button button-dark' });
  submit.type = 'submit';
  form.append(quantityLabel, submit);
  form.addEventListener('submit', event => {
    event.preventDefault();
    addItem(product, quantity.valueAsNumber);
  });
  const links = element('div', { className: 'detail-links' });
  const source = element('a', { text: 'View on Camgar’s Take App', className: 'text-link' });
  source.href = 'https://take.app/camgarfarm/p/' + product.source;
  source.target = '_blank';
  source.rel = 'noopener';
  links.append(source);
  if (product.retailUrl) {
    const retailer = element('a', { text: 'View at Things Jamaican', className: 'text-link' });
    retailer.href = product.retailUrl;
    retailer.target = '_blank';
    retailer.rel = 'noopener';
    links.append(retailer);
  }
  copy.append(element('p', { text: product.label, className: 'product-type' }), title,
    element('p', { text: money(product.price), className: 'card-price' }),
    element('p', { text: product.description }),
    element('p', { text: product.serving, className: 'serving-tip' }), form, links);
  byId('detail').replaceChildren(productImage(product, product.name), copy);
  updateProductLink(product.id);
  if (!productDialog.open) productDialog.showModal();
}

function bagTotals() {
  let count = 0;
  let subtotal = 0;
  for (const [id, quantity] of bag) {
    count += quantity;
    subtotal += productsById.get(id).price * quantity;
  }
  return { count, subtotal };
}

function renderBag() {
  const { count, subtotal } = bagTotals();
  byId('bag-count').textContent = count;
  const lines = [...bag].map(([id, quantity]) => {
    const product = productsById.get(id);
    const line = element('div', { className: 'bag-line' });
    const description = element('div');
    const controls = element('div', { className: 'line-controls' });
    controls.append(
      button('−', '', () => changeBagQuantity(product, quantity - 1, 'decrease'), 'Decrease quantity for ' + product.name),
      element('span', { text: quantity }),
      button('+', '', () => changeBagQuantity(product, quantity + 1, 'increase'), 'Increase quantity for ' + product.name),
      button('Remove', 'remove', () => changeBagQuantity(product, 0), 'Remove ' + product.name)
    );
    controls.children[0].dataset.control = 'decrease';
    controls.children[2].dataset.control = 'increase';
    controls.children[2].disabled = quantity >= quantityLimit;
    line.dataset.product = id;
    description.append(element('strong', { text: product.name }), controls);
    line.append(productImage(product), description, element('strong', { text: money(product.price * quantity) }));
    return line;
  });
  byId('bag-lines').replaceChildren(...(count ? lines : [element('p', { text: 'Your bag is empty.' })]));
  byId('subtotal').textContent = money(subtotal);
  return count;
}

function changeBagQuantity(product, quantity, control) {
  setQuantity(product, quantity);
  bagSummary.hidden = !bag.size;
  const line = byId('bag-lines').querySelector('[data-product="' + product.id + '"]');
  const next = control && line?.querySelector('[data-control="' + control + '"]:enabled');
  (next || line?.querySelector('button') || byId('bag-lines').querySelector('button') || bagDialog.querySelector('.dialog-close button')).focus();
}

function showBag() {
  const count = renderBag();
  byId('bag-title').textContent = 'Your bag';
  byId('bag-lines').hidden = false;
  bagSummary.hidden = !count;
  checkout.hidden = true;
  confirmation.hidden = true;
}

byId('open-bag').addEventListener('click', () => {
  showBag();
  bagDialog.showModal();
});

byId('start-checkout').addEventListener('click', () => {
  if (!bag.size) return;
  byId('bag-title').textContent = 'Preview checkout';
  bagSummary.hidden = true;
  for (const control of byId('bag-lines').querySelectorAll('button')) control.disabled = true;
  checkout.reset();
  byId('fulfilment-note').textContent = '';
  checkout.hidden = false;
  fulfilment.focus();
});

fulfilment.addEventListener('change', () => {
  const subtotal = 'Product subtotal ' + money(bagTotals().subtotal) + '. ';
  byId('fulfilment-note').textContent = fulfilment.value === 'Delivery'
    ? subtotal + 'Delivery charges would be confirmed by Camgar Farm.'
    : subtotal + 'Pickup arrangements would be confirmed by Camgar Farm.';
});

byId('back-to-bag').addEventListener('click', () => {
  showBag();
  byId('start-checkout').focus();
});

checkout.addEventListener('submit', event => {
  event.preventDefault();
  const { count, subtotal } = bagTotals();
  if (!count || !['Pickup', 'Delivery'].includes(fulfilment.value)) return;
  const summary = fulfilment.value + ' · ' + count + (count === 1 ? ' item' : ' items') + ' · ' + money(subtotal) + ' product subtotal.';
  bag.clear();
  saveBag();
  renderBag();
  checkout.hidden = true;
  byId('bag-lines').hidden = true;
  byId('bag-title').textContent = 'Thank you';
  confirmation.replaceChildren(
    element('h3', { text: 'Sample order complete' }),
    element('p', { text: summary }),
    button('Continue shopping', 'button button-dark', () => bagDialog.close())
  );
  confirmation.hidden = false;
  confirmation.focus();
});

for (const choice of document.querySelectorAll('[data-filter]')) {
  choice.addEventListener('click', () => {
    filter = choice.dataset.filter;
    for (const other of document.querySelectorAll('[data-filter]')) {
      other.setAttribute('aria-pressed', String(other === choice));
    }
    renderProducts();
  });
}
byId('shop-sort').addEventListener('change', renderProducts);
document.querySelector('[data-view="coffee-jelly"]').addEventListener('click', () => openProduct(productsById.get('coffee-jelly')));
productDialog.addEventListener('close', () => updateProductLink());

renderProducts();
renderBag();
const requested = productsById.get(new URLSearchParams(location.search).get('product'));
if (requested) openProduct(requested);
