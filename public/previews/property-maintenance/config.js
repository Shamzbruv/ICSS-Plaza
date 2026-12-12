'use strict';

window.propertyConfig = {
  businessName: 'Property Maintenance',
  logo: '', // Optional path to a replacement logo, relative to this preview.
  accent: '#f1b544',
  services: [
    { id: 'plumbing', name: 'Plumbing', description: 'Leaks, taps and blocked drains', icon: 'drop' },
    { id: 'electrical', name: 'Electrical', description: 'Lights, outlets and switches', icon: 'bolt' },
    { id: 'painting', name: 'Painting', description: 'Walls, trim and touch-ups', icon: 'paint' },
    { id: 'carpentry', name: 'Carpentry', description: 'Doors, cabinets and fittings', icon: 'door' },
    { id: 'general', name: 'General maintenance', description: 'Everyday repairs and upkeep', icon: 'tools' }
  ],
  areas: ['Kingston', 'St Andrew', 'Portmore', 'Spanish Town'],
  sample: {
    category: 'plumbing',
    description: 'The pipe under the kitchen sink is leaking when the tap is on. The base of the cabinet is getting wet.',
    name: 'Alex Morgan',
    phone: '876-555-0148',
    location: 'Portmore',
    access: 'Please call when you arrive at the gate.',
    photo: './sample-repair.webp'
  }
};
