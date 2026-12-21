'use strict';

const $ = id => document.getElementById(id);
const quote = $('quote');
const team = $('team');
const form = $('quote-form');
const panels = [...form.querySelectorAll('[data-step]')];
const progress = [...quote.querySelectorAll('.wizard-progress li')];
const statuses = ['New', 'Contacted', 'Completed'];
const fields = ['service', 'area', 'frequency', 'job-notes', 'customer', 'phone', 'email', 'visit'];
const storageKey = 'icss-plaza-jgm-preview-v1';
const sampleJob = {
  ref: 'JGM-101', service: 'Deep cleaning', area: 'Spanish Town', frequency: 'One-time', 'job-notes': 'Kitchen and two bathrooms.',
  customer: 'Morgan Demo', phone: '876-555-0134', email: 'morgan@example.com', visit: '', status: 'Completed', reminder: ''
};
let step = 1;
let savedRef = '';
let activeRef = '';
let timer;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function readRequests() {
  const result = JSON.parse(localStorage.getItem(storageKey) || 'null');
  return Array.isArray(result) ? result : [sampleJob];
}

function saveRequests(requests) {
  localStorage.setItem(storageKey, JSON.stringify(requests));
}

function enableReveal() {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const targets = document.querySelectorAll('[data-reveal]');
  const observer = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('shown');
      observer.unobserve(entry.target);
    }
  }, { threshold: .15, rootMargin: '0px 0px -18px 0px' });
  document.body.classList.add('motion');
  for (const target of targets) observer.observe(target);
  document.addEventListener('focusin', event => event.target.closest('[data-reveal]')?.classList.add('shown'));
}

function getValues() {
  return Object.fromEntries(fields.map(id => [id, $(id).value.trim()]));
}

function readableDate(date) {
  if (!date) return '';
  return new Intl.DateTimeFormat('en-JM', { dateStyle: 'long', timeZone: 'America/Jamaica' })
    .format(new Date(date + 'T12:00:00-05:00'));
}

function renderSummary(container, job) {
  const entries = [
    ['Service', job.service], ['Area', job.area], ['Frequency', job.frequency],
    ['Name', job.customer], ['Phone', job.phone], ['Email', job.email],
    ['Preferred date', readableDate(job.visit)], ['Job details', job['job-notes']]
  ];
  container.replaceChildren(...entries.filter(([, value]) => value).map(([label, value]) => {
    const item = element('div');
    item.append(element('dt', label), element('dd', value));
    return item;
  }));
}

function showStep(number) {
  step = number;
  for (const panel of panels) {
    panel.hidden = Number(panel.dataset.step) !== step;
    for (const control of panel.querySelectorAll('input,select,textarea')) control.disabled = panel.hidden;
  }
  progress.forEach((item, index) => {
    item.classList.toggle('complete', index < step - 1);
    if (index === step - 1) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
  });
  if (step === 3) renderSummary($('request-summary'), getValues());
  if (quote.open) panels[step - 1].querySelector('h3').focus();
}

function restartQuote() {
  form.reset();
  $('phone').setCustomValidity('');
  $('quote-error').hidden = true;
  form.hidden = false;
  quote.querySelector('.wizard-progress').hidden = false;
  $('success').hidden = true;
  showStep(1);
}

function openQuote(service, frequency) {
  if (!$('success').hidden) restartQuote();
  if (!quote.open) quote.showModal();
  if (service) {
    const changedService = $('service').value !== service;
    $('service').value = service;
    if (frequency || changedService) $('frequency').value = frequency || 'One-time';
    showStep(1);
  }
}

function flash(message) {
  clearTimeout(timer);
  $('toast').hidden = false;
  $('toast').textContent = message;
  timer = setTimeout(() => { $('toast').hidden = true; }, 2100);
}

function saveQuote() {
  try {
    const requests = readRequests();
    const highest = Math.max(101, ...requests.map(job => Number(job.ref.split('-')[1])));
    const job = { ...getValues(), ref: 'JGM-' + (highest + 1), status: 'New', reminder: '' };
    saveRequests([job, ...requests]);
    savedRef = job.ref;
    $('reference').textContent = job.ref;
    quote.querySelector('.wizard-progress').hidden = true;
    form.hidden = true;
    $('success').hidden = false;
    $('success').querySelector('h3').focus();
  } catch {
    $('quote-error').textContent = 'This browser could not save your sample request. Your entries are still here.';
    $('quote-error').hidden = false;
  }
}

function updateTeam(nextRef) {
  const list = $('team-requests');
  list.replaceChildren();
  $('team-error').hidden = true;
  $('team-detail').hidden = true;
  $('reminder-output').hidden = true;
  try {
    const requests = readRequests();
    const job = requests.find(item => item.ref === nextRef) || requests[0];
    activeRef = job.ref;
    list.append(...requests.map(item => {
      const button = element('button', '', 'row-button');
      button.type = 'button';
      button.setAttribute('aria-pressed', String(item.ref === activeRef));
      button.append(element('span', item.ref + ' · ' + item.service), element('span', item.status));
      button.addEventListener('click', () => {
        updateTeam(item.ref);
        $('job-status').focus();
      });
      return button;
    }));
    $('team-job-title').textContent = job.ref + ' · ' + job.service;
    $('job-status').value = job.status;
    $('reminder-date').value = job.reminder;
    const completed = job.status === 'Completed';
    $('reminder-field').hidden = !completed;
    $('preview-reminder').hidden = !completed;
    renderSummary($('team-summary'), job);
    $('team-detail').hidden = false;
  } catch {
    $('team-detail').hidden = false;
    $('team-error').textContent = 'This browser could not load saved sample requests.';
    $('team-error').hidden = false;
  }
}

function saveTeamStatus() {
  try {
    const requests = readRequests();
    const job = requests.find(item => item.ref === activeRef);
    const status = $('job-status').value;
    if (!job || !statuses.includes(status)) return;
    job.status = status;
    saveRequests(requests);
    updateTeam(activeRef);
    $('job-status').focus();
    flash('Demo status updated');
  } catch {
    $('team-error').textContent = 'The status could not be saved.';
    $('team-error').hidden = false;
  }
}

function previewReminder() {
  const input = $('reminder-date');
  if (!input.value) {
    input.setCustomValidity('Choose the date for the suggested return visit.');
    input.reportValidity();
    return;
  }
  try {
    const requests = readRequests();
    const job = requests.find(item => item.ref === activeRef);
    if (!job || job.status !== 'Completed') return;
    job.reminder = input.value;
    saveRequests(requests);
    const message = 'Hi ' + job.customer + ', it’s JGM Janitorial Services & Supplies. Your next suggested clean is ' +
      readableDate(job.reminder) + '. Get in touch to arrange the visit or choose a time that works for you.';
    $('reminder-output').replaceChildren(element('strong', 'Sample return-visit reminder'), element('p', message),
      element('p', 'Preview only. No email or message was sent.'));
    $('reminder-output').hidden = false;
  } catch {
    $('team-error').textContent = 'The reminder could not be saved.';
    $('team-error').hidden = false;
  }
}

for (const trigger of document.querySelectorAll('a[href="#quote"], [data-service]')) {
  trigger.addEventListener('click', event => {
    event.preventDefault();
    openQuote(trigger.dataset.service, trigger.dataset.frequency);
  });
}
$('fill-sample').addEventListener('click', () => {
  const example = {
    service: 'Deep cleaning', area: 'Spanish Town', frequency: 'One-time', 'job-notes': 'Two bedrooms, one bathroom and a kitchen. Please pay extra attention to the stovetop.',
    customer: 'Alex Demo', phone: '876-555-0148', email: 'alex@example.com'
  };
  for (const [id, value] of Object.entries(example)) $(id).value = value;
  $('phone').setCustomValidity('');
  $('service').focus();
});
$('phone').addEventListener('input', () => $('phone').setCustomValidity(''));
$('reminder-date').addEventListener('input', () => $('reminder-date').setCustomValidity(''));
form.addEventListener('submit', event => {
  event.preventDefault();
  if (step === 2) {
    const phone = $('phone');
    const value = phone.value.trim();
    if (!/^[+\d ().-]+$/.test(value) || !/^\d{7,15}$/.test(value.replace(/\D/g, ''))) {
      phone.setCustomValidity('Enter a sample phone number with 7 to 15 digits.');
      phone.reportValidity();
      return;
    }
  }
  if (step < 3) showStep(step + 1);
  else saveQuote();
});
for (const control of form.querySelectorAll('[data-back]')) control.addEventListener('click', () => showStep(step - 1));
$('new-quote').addEventListener('click', restartQuote);
$('open-team').addEventListener('click', () => { updateTeam(); team.showModal(); });
$('open-request-team').addEventListener('click', () => { quote.close(); updateTeam(savedRef); team.showModal(); });
$('job-status').addEventListener('change', saveTeamStatus);
$('preview-reminder').addEventListener('click', previewReminder);
showStep(1);
enableReveal();
if (location.hash === '#quote') openQuote();
