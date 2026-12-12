'use strict';

const config = window.propertyConfig;
const storage = window.repairStore;
const byId = id => document.getElementById(id);
const statuses = ['New', 'Contacted', 'Scheduled', 'Completed'];
const categoryName = id => config.services.find(service => service.id === id)?.name || 'General maintenance';
const clock = new Intl.DateTimeFormat('en-JM', { timeZone: 'America/Jamaica', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const stamp = value => clock.format(new Date(value));
const appointmentTime = value => value ? stamp(value + '-05:00') + ' Jamaica time' : '';
const pages = ['home', 'request', 'done', 'team'];
const progress = [...document.querySelectorAll('.progress li')];
const steps = [...document.querySelectorAll('.step')];
const fields = ['category', 'description', 'customer', 'phone', 'location', 'access'];
let records = [];
let ready = false;
let step = 1;
let photo = null;
let photoVersion = 0;
let pendingPhoto = false;
let sending = false;
let selectedRef = '';
let highlightRef = '';
let latestAnimation = '';
let filter = 'All';
let toastTimer;

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function link(href, text, className) {
  const element = node('a', text, className);
  element.href = href;
  return element;
}

function button(text, className) {
  const element = node('button', text, className);
  element.type = 'button';
  return element;
}

function readPhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function showToast(message) {
  const toast = byId('toast');
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add('visible');
  toastTimer = setTimeout(() => {
    toast.classList.remove('visible');
    toast.textContent = '';
  }, 2600);
}

function configure() {
  document.documentElement.style.setProperty('--accent', config.accent);
  document.querySelector('meta[property="og:title"]').content = config.businessName + ' | Repair Request Demo';
  document.title = config.businessName + ' | Repair Request Demo';
  for (const label of document.querySelectorAll('[data-brand]')) label.textContent = config.businessName;
  document.querySelector('.brand').setAttribute('aria-label', config.businessName + ' home');
  if (config.logo) {
    document.querySelector('.brand-symbol').hidden = true;
    const logo = document.querySelector('.brand-logo');
    logo.src = config.logo;
    logo.hidden = false;
  }
  byId('public-areas').append(...config.areas.map(area => node('li', area)));
  byId('areas').append(...config.areas.map(area => new Option(area)));
  const grid = byId('service-grid');
  const jobs = byId('jobs-grid');
  function selectService(service) {
    byId('category').value = service.id;
    showError('category', '');
    setStep(1);
  }
  for (const service of config.services) {
    byId('category').append(new Option(service.name, service.id));
    const card = link('#request', undefined, 'service-card');
    const icon = node('span', undefined, 'service-icon icon-' + service.icon);
    icon.setAttribute('aria-hidden', 'true');
    const arrow = node('span', undefined, 'arrow');
    arrow.setAttribute('aria-hidden', 'true');
    card.append(icon, node('strong', service.name), node('small', service.description), arrow);
    card.dataset.reveal = '';
    card.addEventListener('click', () => selectService(service));
    grid.append(card);
    if (!service.example) continue;
    const example = link('#request', undefined, 'job-card');
    example.dataset.reveal = 'media';
    const image = node('img');
    image.src = service.example.photo;
    image.alt = service.example.alt;
    image.loading = 'lazy';
    image.width = 600;
    image.height = 600;
    const copy = node('span', undefined, 'job-card-copy');
    const next = node('span', undefined, 'arrow');
    next.setAttribute('aria-hidden', 'true');
    copy.append(node('small', service.name), node('strong', service.example.title), next);
    example.append(image, copy);
    example.addEventListener('click', () => selectService(service));
    jobs.append(example);
  }
  jobs.closest('section').hidden = !jobs.children.length;
}

function enableScrollMotion() {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const home = byId('home');
  const progressBar = home.querySelector('.scroll-progress span');
  const observer = new IntersectionObserver((entries, instance) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('revealed');
      instance.unobserve(entry.target);
    }
  }, { threshold: .14, rootMargin: '0px 0px -24px 0px' });
  for (const section of home.querySelectorAll('[data-reveal]')) observer.observe(section);
  home.classList.add('scroll-motion');
  home.addEventListener('focusin', event => {
    const block = event.target.closest('[data-reveal]');
    if (block) block.classList.add('revealed');
  });
  let frame = 0;
  function update() {
    frame = 0;
    if (home.hidden) return;
    const travel = document.documentElement.scrollHeight - window.innerHeight;
    const progress = travel > 0 ? Math.max(0, Math.min(1, window.scrollY / travel)) : 0;
    progressBar.style.transform = 'scaleX(' + progress + ')';
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('hashchange', schedule);
  schedule();
}

function readDraft() {
  return { category: byId('category').value, description: byId('description').value.trim(),
    name: byId('customer').value.trim(), phone: byId('phone').value.trim(),
    location: byId('location').value.trim(), access: byId('access').value.trim(), photo };
}

function showError(id, message) {
  const error = byId(id + '-error');
  error.textContent = message;
  error.hidden = !message;
  if (message) byId(id).setAttribute('aria-invalid', 'true');
  else byId(id).removeAttribute('aria-invalid');
}

function validate(group, draft) {
  const digits = draft.phone.replace(/\D/g, '').length;
  const errors = group === 1
    ? { category: draft.category ? '' : 'Choose a service category.',
        description: draft.description ? '' : 'Describe what needs fixing.' }
    : { customer: draft.name ? '' : 'Enter your name.',
        phone: /^[+\d ().-]+$/.test(draft.phone) && digits >= 7 && digits <= 15 ? '' : 'Enter a phone number with 7 to 15 digits.',
        location: draft.location ? '' : 'Enter the property location or area.' };
  for (const [id, message] of Object.entries(errors)) showError(id, message);
  const first = Object.keys(errors).find(id => errors[id]);
  if (first) byId(first).focus();
  return !first;
}

function updateReview() {
  const draft = readDraft();
  const text = node('div');
  const description = node('p', draft.description, 'preserve');
  text.append(node('strong', categoryName(draft.category)), description);
  const contact = [draft.name, draft.phone, draft.location].filter(Boolean).join(' · ');
  text.append(node('p', contact || 'Contact details will appear here.', 'muted'));
  if (draft.access) text.append(node('p', 'Access: ' + draft.access, 'muted preserve'));
  const children = [text];
  if (photo) {
    const thumb = node('img');
    thumb.src = photo;
    thumb.alt = 'Attached repair photo';
    children.push(thumb);
  } else {
    text.append(node('p', 'No photo attached', 'muted'));
  }
  byId('review-content').replaceChildren(...children);
}

function setStep(number, focus = false) {
  step = number;
  for (const panel of steps) {
    panel.hidden = Number(panel.dataset.step) !== number;
    if (!panel.hidden) {
      panel.classList.remove('enter');
      void panel.offsetWidth;
      panel.classList.add('enter');
    }
  }
  progress.forEach((item, index) => {
    item.classList.toggle('complete', index < number - 1);
    if (index === number - 1) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
  });
  if (step === 2) updateReview();
  if (focus) {
    const heading = byId(number === 1 ? 'job-title' : 'contact-title');
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: 'nearest' });
  }
}

function setPhoto(image) {
  photo = image;
  const thumb = byId('draft-thumbnail');
  thumb.hidden = !photo;
  if (photo) {
    const img = thumb.querySelector('img');
    img.src = photo;
    thumb.classList.remove('enter');
    void thumb.offsetWidth;
    thumb.classList.add('enter');
  } else thumb.querySelector('img').removeAttribute('src');
  byId('choose-photo').textContent = photo ? 'Replace photo' : 'Choose photo';
  byId('photo-label').textContent = photo ? 'One photo attached' : 'Add a photo to show the issue.';
  byId('remove-photo').hidden = !photo;
  byId('photo-error').hidden = true;
}

function cancelPendingPhoto() {
  ++photoVersion;
  pendingPhoto = false;
  byId('continue').disabled = false;
}

async function choosePhoto(event) {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  cancelPendingPhoto();
  const id = photoVersion;
  byId('photo-error').hidden = true;
  if (file.size > 10 * 1024 * 1024 || (file.type && (!file.type.startsWith('image/') || file.type === 'image/svg+xml'))) {
    reportPhotoError('Choose a photo under 10 MB, such as JPEG or PNG.');
    return;
  }
  pendingPhoto = true;
  byId('continue').disabled = true;
  const probe = new Image();
  try {
    const data = await readPhoto(file);
    if (id !== photoVersion) return;
    probe.src = data;
    await probe.decode();
    if (id === photoVersion) setPhoto(data);
  } catch {
    if (id === photoVersion) reportPhotoError('This photo could not be previewed. Try a JPEG, PNG or WebP.');
  } finally {
    if (id === photoVersion) {
      pendingPhoto = false;
      byId('continue').disabled = false;
    }
  }
}

function reportPhotoError(message) {
  const error = byId('photo-error');
  error.textContent = message;
  error.hidden = false;
}

function fillSample() {
  const example = config.sample;
  byId('category').value = config.services.find(service => service.id === example.category)?.id || config.services[0]?.id || '';
  byId('description').value = example.description;
  byId('customer').value = example.name;
  byId('phone').value = example.phone;
  byId('location').value = config.areas.includes(example.location) ? example.location : config.areas[0] || example.location;
  byId('access').value = example.access;
  for (const id of fields.slice(0, -1)) showError(id, '');
  cancelPendingPhoto();
  setPhoto(example.photo);
  showToast('Sample details and photo added');
}

function clearDraft() {
  byId('repair-form').reset();
  for (const id of fields.slice(0, -1)) showError(id, '');
  cancelPendingPhoto();
  setPhoto(null);
  setStep(1);
}

function cacheRecord(record) {
  const index = records.findIndex(item => item.ref === record.ref);
  if (index === -1) records.push(record);
  else records[index] = record;
  records.sort((a, b) => b.received.localeCompare(a.received) || b.ref.localeCompare(a.ref));
}

async function submitRequest(event) {
  event.preventDefault();
  if (sending || pendingPhoto) return;
  const draft = readDraft();
  if (!validate(step, draft)) return;
  if (step === 1) {
    setStep(2, true);
    return;
  }
  const submit = byId('submit');
  const submitError = byId('submit-error');
  submitError.hidden = true;
  sending = true;
  byId('previous').disabled = true;
  submit.disabled = true;
  submit.classList.add('loading');
  const original = [...submit.childNodes];
  submit.replaceChildren(node('span', 'Saving request…'));
  try {
    const [record] = await Promise.all([storage.add(draft), new Promise(resolve => setTimeout(resolve, 240))]);
    cacheRecord(record);
    highlightRef = record.ref;
    clearDraft();
    location.hash = 'done/' + record.ref;
  } catch {
    submitError.textContent = 'This browser could not save the request. Your form is still here. Try again.';
    submitError.hidden = false;
  } finally {
    sending = false;
    byId('previous').disabled = false;
    submit.disabled = false;
    submit.classList.remove('loading');
    submit.replaceChildren(...original);
  }
}

function statusBadge(status) {
  return node('span', status, 'badge badge-' + status.toLowerCase());
}

function renderInbox() {
  const query = byId('search').value.trim().toLowerCase();
  const countByStatus = Object.fromEntries(statuses.map(status => [status, 0]));
  for (const record of records) if (record.status in countByStatus) countByStatus[record.status]++;
  for (const control of byId('status-filters').children) {
    const status = control.dataset.status;
    control.textContent = status + ' ' + (status === 'All' ? records.length : countByStatus[status]);
    control.setAttribute('aria-pressed', String(filter === status));
  }
  const found = records.filter(item => (filter === 'All' || item.status === filter) &&
    (item.name.toLowerCase().includes(query) || item.ref.toLowerCase().includes(query)));
  const list = byId('request-list');
  list.replaceChildren(...found.map(item => {
    const isActive = selectedRef === item.ref;
    const row = link('#team/' + item.ref, undefined, 'inbox-row');
    row.classList.toggle('active', isActive);
    row.classList.toggle('highlight', item.ref === highlightRef);
    if (isActive) row.setAttribute('aria-current', 'true');
    const thumb = node('span', undefined, 'inbox-thumb');
    if (item.photo) {
      const img = node('img');
      img.src = item.photo;
      img.alt = '';
      img.loading = 'lazy';
      thumb.append(img);
    } else thumb.append(node('span', 'PM'));
    const subject = node('span', undefined, 'inbox-subject');
    subject.append(node('strong', categoryName(item.category)), node('span', item.location + ' · ' + item.name),
      node('small', item.ref + ' · ' + stamp(item.received)));
    if (item.demo) subject.append(node('small', 'Sample job', 'data-label'));
    if (item.ref === highlightRef) subject.append(node('small', 'Just submitted', 'new-label'));
    row.append(thumb, subject, statusBadge(item.status));
    return row;
  }));
  byId('inbox-count').textContent = found.length + (found.length === 1 ? ' request' : ' requests');
  if (!found.length) list.append(node('p', ready ? 'No matching requests.' : 'Loading requests…', 'list-empty'));
}

function detailFact(list, label, value) {
  const entry = node('div');
  entry.append(node('dt', label), node('dd', value));
  list.append(entry);
}

async function saveStatus(record, changes, restore) {
  try {
    const updated = await storage.update(record.ref, changes);
    if (!updated) {
      records = await storage.list();
      route(false);
      showToast('This request is no longer available');
      return;
    }
    cacheRecord(updated);
    latestAnimation = updated.ref;
    renderInbox();
    if (selectedRef === updated.ref && location.hash.startsWith('#team/')) {
      renderDetail();
      byId(restore)?.focus({ preventScroll: true });
    }
    showToast('status' in changes ? 'Status updated' : 'Appointment updated');
  } catch {
    if (selectedRef === record.ref) renderDetail();
    showToast('The change could not be saved in this browser');
  }
}

function renderDetail() {
  const detail = byId('detail');
  detail.replaceChildren();
  if (!selectedRef) {
    detail.append(node('p', 'Choose a request to see job details and update its status.', 'detail-empty'));
    return;
  }
  const record = records.find(item => item.ref === selectedRef);
  if (!record) {
    detail.append(link('#team', 'Back to inbox', 'back-link'), node('p', 'This request is no longer available.', 'detail-empty'));
    return;
  }
  const back = link('#team', 'Back to inbox', 'back-link detail-back');
  const header = node('div', undefined, 'detail-heading');
  const title = node('div');
  title.append(node('p', record.ref, 'reference-tag'));
  const heading = node('h2', categoryName(record.category));
  heading.id = 'detail-title';
  heading.tabIndex = -1;
  title.append(heading, node('p', (record.demo ? 'Sample job · ' : '') + 'Received ' + stamp(record.received), 'muted'));
  const badge = statusBadge(record.status);
  const animate = latestAnimation === record.ref;
  if (animate) badge.classList.add('enter');
  header.append(title, badge);
  detail.append(back, header);

  const job = node('section', undefined, 'detail-section');
  job.append(node('h3', 'Job description'), node('p', record.description, 'preserve'));
  if (record.photo) {
    const preview = button(undefined, 'detail-photo');
    preview.setAttribute('aria-label', 'Open full repair photo');
    const img = node('img');
    img.src = record.photo;
    img.alt = 'Photo attached to ' + record.ref;
    preview.append(img, node('span', 'View full photo'));
    preview.addEventListener('click', () => {
      byId('full-photo').src = record.photo;
      byId('photo-dialog').showModal();
    });
    job.append(preview);
  } else job.append(node('p', 'No photo attached', 'muted'));

  const customer = node('section', undefined, 'detail-section');
  customer.append(node('h3', 'Customer & property'));
  const facts = node('dl', undefined, 'facts');
  detailFact(facts, 'Name', record.name);
  detailFact(facts, 'Phone number', record.phone);
  detailFact(facts, 'Property location', record.location);
  detailFact(facts, 'Access instructions', record.access || 'None provided');
  customer.append(facts);

  const workflow = node('section', undefined, 'detail-section workflow');
  const label = node('label', 'Request status', 'field-label');
  label.htmlFor = 'detail-status';
  const select = node('select');
  select.id = 'detail-status';
  select.append(...statuses.map(status => new Option(status, status)));
  select.value = record.status;
  select.addEventListener('change', () => {
    select.disabled = true;
    saveStatus(record, { status: select.value }, 'detail-status');
  });
  workflow.append(label, select);
  if (record.status === 'Scheduled') {
    const form = node('form', undefined, 'schedule');
    const dateLabel = node('label', 'Appointment date and time', 'field-label');
    dateLabel.htmlFor = 'appointment';
    dateLabel.append(node('span', 'Optional · Jamaica time'));
    const input = node('input');
    input.type = 'datetime-local';
    input.id = 'appointment';
    input.value = record.appointment;
    const save = node('button', 'Save appointment', 'button secondary');
    save.id = 'save-appointment';
    save.type = 'submit';
    const arrangement = node('div', undefined, 'schedule-controls');
    arrangement.append(input, save);
    form.append(dateLabel, arrangement);
    if (record.appointment) form.append(node('p', 'Scheduled for ' + appointmentTime(record.appointment), 'muted'));
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (record.appointment === input.value) return;
      save.disabled = true;
      saveStatus(record, { appointment: input.value }, 'save-appointment');
    });
    workflow.append(form);
  }

  const history = node('section', undefined, 'detail-section');
  history.append(node('h3', 'Activity timeline'));
  const timeline = node('ol', undefined, 'timeline');
  for (const [index, entry] of [...record.timeline].reverse().entries()) {
    const event = node('li', undefined, animate && index === 0 ? 'enter' : '');
    event.append(node('strong', entry.text), node('span', entry.appointment ? appointmentTime(entry.appointment) : stamp(entry.time)));
    timeline.append(event);
  }
  history.append(timeline);
  detail.append(job, customer, workflow, history);
  latestAnimation = '';
}

function route(focus = true) {
  let [view, ref = ''] = (location.hash.slice(1) || 'home').split('/');
  if (!pages.includes(view)) view = 'home';
  if (ready && view === 'done' && !records.some(item => item.ref === ref)) view = 'home';
  for (const name of pages) byId(name).hidden = name !== view;
  document.body.dataset.page = view;
  document.querySelector('[data-nav="team"]').classList.toggle('current', view === 'team');
  document.querySelector('[data-nav="customer"]').classList.toggle('current', view === 'request');

  if (view === 'team') {
    selectedRef = ref;
    byId('team').classList.toggle('has-detail', Boolean(ref));
    renderInbox();
    renderDetail();
  } else {
    byId('request-list').replaceChildren();
    byId('detail').replaceChildren();
  }
  if (view === 'done') {
    byId('done-ref').textContent = ref;
    byId('open-submitted').href = '#team/' + ref;
  }
  if (focus) {
    const target = view === 'team' && ref ? byId('detail-title') : document.querySelector('#' + view + ' h1');
    target?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

async function resetDemo() {
  const control = byId('confirm-reset');
  control.disabled = true;
  try {
    await storage.reset();
    records = await storage.list();
    highlightRef = '';
    filter = 'All';
    byId('search').value = '';
    clearDraft();
    byId('reset-dialog').close();
    if (location.hash === '#team') route();
    else location.hash = 'team';
    showToast('Sample data restored');
  } catch {
    showToast('This browser could not reset the demo');
  } finally {
    control.disabled = false;
  }
}

configure();
enableScrollMotion();
for (const id of fields) byId(id).addEventListener('input', () => {
  if (id !== 'access') showError(id, '');
  if (step === 2) updateReview();
});
byId('repair-form').addEventListener('submit', submitRequest);
byId('previous').addEventListener('click', () => setStep(1, true));
byId('sample').addEventListener('click', fillSample);
byId('try-sample-home').addEventListener('click', () => {
  setStep(1);
  fillSample();
});
byId('choose-photo').addEventListener('click', () => byId('photo-file').click());
byId('take-photo').addEventListener('click', () => byId('photo-camera').click());
byId('photo-file').addEventListener('change', choosePhoto);
byId('photo-camera').addEventListener('change', choosePhoto);
byId('remove-photo').addEventListener('click', () => {
  cancelPendingPhoto();
  setPhoto(null);
  byId('choose-photo').focus();
});
for (const status of ['All', ...statuses]) {
  const control = button(status, 'filter');
  control.dataset.status = status;
  control.addEventListener('click', () => {
    filter = status;
    renderInbox();
  });
  byId('status-filters').append(control);
}
byId('search').addEventListener('input', renderInbox);
byId('open-submitted').addEventListener('click', () => {
  highlightRef = byId('done-ref').textContent;
  filter = 'All';
  byId('search').value = '';
});
byId('photo-dialog').addEventListener('close', () => {
  byId('full-photo').removeAttribute('src');
});
byId('reset').addEventListener('click', () => byId('reset-dialog').showModal());
byId('confirm-reset').addEventListener('click', resetDemo);
window.addEventListener('hashchange', () => route());

route(false);
storage.list().then(items => {
  records = items.sort((a, b) => b.received.localeCompare(a.received));
  highlightRef = records.find(item => !item.demo)?.ref || '';
  ready = true;
  route(false);
}).catch(() => {
  ready = true;
  route(false);
  showToast('Local demo storage is unavailable in this browser');
});
