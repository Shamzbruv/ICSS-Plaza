'use strict';

window.repairStore = (() => {
  const config = window.propertyConfig;
  const storeName = 'requests';
  let connection;
  const ago = minutes => new Date(Date.now() - minutes * 60000).toISOString();

  function samples() {
    const shared = { demo: true, appointment: '', access: '', photo: null };
    const first = { ...shared, ref: 'PM-1047', category: 'plumbing', location: 'Portmore', name: 'Tanya Campbell',
      phone: '876-555-0141', description: 'The kitchen sink drain leaks into the cabinet every time the tap runs.',
      received: ago(36), status: 'New', photo: config.sample.photo, access: 'Please call when you reach the gate.' };
    const second = { ...shared, ref: 'PM-1046', category: 'carpentry', location: 'Kingston', name: 'Andre Williams',
      phone: '876-555-0142', description: 'The back door catches on the frame and won’t close without lifting the handle.',
      received: ago(150), status: 'Contacted' };
    const third = { ...shared, ref: 'PM-1045', category: 'painting', location: 'Spanish Town', name: 'Marcia Brown',
      phone: '876-555-0143', description: 'The spare room needs repainting. There are a few nail holes to patch before painting.',
      received: ago(225), status: 'Scheduled' };
    const fallback = config.services[0]?.id || '';
    const categories = new Set(config.services.map(item => item.id));
    return [first, second, third].map(item => ({
      ...item,
      category: categories.has(item.category) ? item.category : fallback,
      location: config.areas.includes(item.location) ? item.location : (config.areas[0] || item.location),
      timeline: [
        { text: 'Request received', time: item.received },
        ...(item.status === 'New' ? [] : [{ text: 'Status changed to ' + item.status, time: ago(item.status === 'Contacted' ? 95 : 130) }])
      ]
    }));
  }

  function open() {
    if (!connection) connection = new Promise((resolve, reject) => {
      const request = indexedDB.open('icss-property-maintenance-demo', 1);
      request.onupgradeneeded = () => {
        const store = request.result.createObjectStore(storeName, { keyPath: 'ref' });
        for (const item of samples()) store.add(item);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('Local storage is blocked.'));
    });
    return connection;
  }

  async function transact(mode, run) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      let value;
      tx.oncomplete = () => resolve(value);
      tx.onabort = () => reject(tx.error || new Error('Local storage could not be updated.'));
      run(tx.objectStore(storeName), result => { value = result; });
    });
  }

  return {
    list: () => transact('readonly', (store, done) => {
      const all = store.getAll();
      all.onsuccess = () => done(all.result);
    }),
    add: details => transact('readwrite', (store, done) => {
      const keys = store.getAllKeys();
      keys.onsuccess = () => {
        const highest = Math.max(1047, ...keys.result.map(ref => Number(ref.slice(3))));
        const time = new Date().toISOString();
        const record = { ...details, ref: 'PM-' + (highest + 1), received: time, status: 'New',
          demo: false, appointment: '', timeline: [{ text: 'Request received', time }] };
        store.add(record);
        done(record);
      };
    }),
    update: (ref, changes) => transact('readwrite', (store, done) => {
      const lookup = store.get(ref);
      lookup.onsuccess = () => {
        const record = lookup.result;
        if (!record) return;
        const time = new Date().toISOString();
        if (changes.status && record.status !== changes.status) {
          record.status = changes.status;
          if (record.status !== 'Scheduled') record.appointment = '';
          record.timeline.push({ text: 'Status changed to ' + record.status, time });
        }
        if (record.status === 'Scheduled' && 'appointment' in changes && record.appointment !== changes.appointment) {
          record.appointment = changes.appointment;
          record.timeline.push({ text: record.appointment ? 'Appointment set' : 'Appointment time removed', time, appointment: record.appointment });
        }
        store.put(record);
        done(record);
      };
    }),
    reset: () => transact('readwrite', store => {
      store.clear();
      for (const item of samples()) store.add(item);
    })
  };
})();
