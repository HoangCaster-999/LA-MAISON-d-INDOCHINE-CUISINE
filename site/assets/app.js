const nav = document.querySelector('.nav');
const burger = document.querySelector('.nav__burger');
const toTop = document.querySelector('.totop');
const links = [...document.querySelectorAll('.nav__links a')];

const updateChrome = () => {
  nav.classList.toggle('is-stuck', scrollY > 24);
  toTop.classList.toggle('is-visible', scrollY > innerHeight * .7);
};
addEventListener('scroll', updateChrome, { passive: true });
updateChrome();

burger.addEventListener('click', () => {
  const open = nav.classList.toggle('is-open');
  burger.setAttribute('aria-expanded', open);
});
links.forEach(link => link.addEventListener('click', () => {
  nav.classList.remove('is-open');
  burger.setAttribute('aria-expanded', 'false');
}));
toTop.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));

const reveal = new IntersectionObserver(entries => entries.forEach(entry => {
  if (!entry.isIntersecting) return;
  entry.target.classList.add('is-in');
  reveal.unobserve(entry.target);
}), { threshold: .12 });
document.querySelectorAll('.reveal').forEach(el => reveal.observe(el));

const sections = [...document.querySelectorAll('main section[id]')];
const activeSection = new IntersectionObserver(entries => entries.forEach(entry => {
  if (!entry.isIntersecting) return;
  const activeHash = `#${entry.target.id}`;
  links.forEach(link => link.classList.toggle('is-active', link.hash === activeHash));
}), { rootMargin: '-35% 0px -55%' });
sections.forEach(section => activeSection.observe(section));

const menuLinks = [...document.querySelectorAll('.full-menu-nav a')];
const menuScroller = document.querySelector('.full-menu-nav__scroll');
menuScroller?.addEventListener('wheel', event => {
  const delta = event.deltaX || event.deltaY;
  const atStart = menuScroller.scrollLeft <= 0;
  const atEnd = menuScroller.scrollLeft + menuScroller.clientWidth >= menuScroller.scrollWidth - 1;
  if ((delta < 0 && atStart) || (delta > 0 && atEnd)) return;
  event.preventDefault();
  menuScroller.scrollBy({ left: delta, behavior: 'smooth' });
}, { passive: false });
// Nur die Kategorieleiste waagerecht bewegen. scrollIntoView() würde auch die
// Seite selbst scrollen und damit den laufenden Sprung zur angeklickten
// Kategorie abbrechen – die Karte blieb dann an der ersten Kategorie stehen.
const centerNavLink = link => {
  if (!menuScroller || !link) return;
  const item = link.getBoundingClientRect();
  const track = menuScroller.getBoundingClientRect();
  const delta = (item.left + item.width / 2) - (track.left + track.width / 2);
  if (Math.abs(delta) > 1) menuScroller.scrollBy({ left: delta, behavior: 'smooth' });
};

const activeMenuCategory = new IntersectionObserver(entries => entries.forEach(entry => {
  if (!entry.isIntersecting) return;
  const activeLink = menuLinks.find(link => link.hash === `#${entry.target.id}`);
  menuLinks.forEach(link => link.classList.toggle('is-active', link === activeLink));
  centerNavLink(activeLink);
}), { rootMargin: '-25% 0px -65%' });
document.querySelectorAll('.menu-category').forEach(section => activeMenuCategory.observe(section));

// Die Kategorieleiste ist unterschiedlich hoch (einzeilig am Desktop, zweizeilig
// am Handy). Ihre echte Höhe steuert den Absprungpunkt der Kategorie-Anker.
const menuNav = document.querySelector('.full-menu-nav');
const measureMenuNav = () => document.documentElement.style.setProperty(
  '--menu-nav-h', `${Math.round(menuNav.getBoundingClientRect().height)}px`);
if (menuNav) {
  measureMenuNav();
  new ResizeObserver(measureMenuNav).observe(menuNav);
}

const galleryImages = [...document.querySelectorAll('.gallery img')];
const lightbox = document.querySelector('.lightbox');
const lightboxImage = lightbox.querySelector('img');
let imageIndex = 0;
const showImage = index => {
  imageIndex = (index + galleryImages.length) % galleryImages.length;
  lightboxImage.src = galleryImages[imageIndex].src;
  lightboxImage.alt = galleryImages[imageIndex].alt;
};
galleryImages.forEach((img, index) => img.parentElement.addEventListener('click', () => {
  showImage(index);
  lightbox.classList.add('is-open');
}));
lightbox.querySelector('.lightbox__close').addEventListener('click', () => lightbox.classList.remove('is-open'));
lightbox.querySelector('.lightbox__prev').addEventListener('click', () => showImage(imageIndex - 1));
lightbox.querySelector('.lightbox__next').addEventListener('click', () => showImage(imageIndex + 1));
lightbox.addEventListener('click', event => { if (event.target === lightbox) lightbox.classList.remove('is-open'); });
addEventListener('keydown', event => {
  if (!lightbox.classList.contains('is-open')) return;
  if (event.key === 'Escape') lightbox.classList.remove('is-open');
  if (event.key === 'ArrowLeft') showImage(imageIndex - 1);
  if (event.key === 'ArrowRight') showImage(imageIndex + 1);
});

/* Reservierung, Abhol- und Lieferbestellung per WhatsApp */
const WHATSAPP_NUMBER = '491739268345';
const bookingTabs = [...document.querySelectorAll('.booking__tabs [role="tab"]')];
const bookingForms = [...document.querySelectorAll('.booking-form')];
const bookingMessage = document.querySelector('#booking-message');

const setBookingMode = mode => {
  bookingTabs.forEach(tab => {
    const active = tab.dataset.form === mode;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', active);
  });
  bookingForms.forEach(form => {
    const active = form.dataset.kind === mode;
    form.classList.toggle('is-active', active);
    form.hidden = !active;
  });
  bookingMessage.classList.remove('is-visible');
};

bookingTabs.forEach(tab => tab.addEventListener('click', () => setBookingMode(tab.dataset.form)));
document.querySelectorAll('[data-booking-mode]').forEach(link => link.addEventListener('click', () => {
  setBookingMode(link.dataset.bookingMode);
}));

const today = new Date();
const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
document.querySelectorAll('.booking-form input[type="date"]').forEach(input => {
  input.min = localToday;
  if (!input.value) input.value = localToday;
});

const menuOptions = document.querySelector('#menu-dishes');
const orderForm = document.querySelector('#order-form');
const menuCart = document.querySelector('#menu-cart');
const menuCatalog = new Map();
const priceToCents = price => Math.round(Number(price.replace('.', '').replace(',', '.')) * 100);
const formatEuros = cents => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(cents / 100);
// Der Rabatt gilt nur für Abholung. Lieferung ist kostenlos, aber ohne Rabatt.
const PICKUP_DISCOUNT = 0.1;
const addToCatalog = (label, price) => menuCatalog.set(label, { price, cents: priceToCents(price) });
const isDelivery = () => orderForm.elements.fulfillment.value === 'delivery';

if (typeof MENU !== 'undefined') {
  MENU.flatMap(category => category.groups.flatMap(group => group.items)).forEach(item => {
    const baseLabel = `${item.code ? `${item.code} · ` : ''}${item.name}`;
    if (item.price) addToCatalog(baseLabel, item.price);
    item.variants?.forEach(([variant, price]) => addToCatalog(`${baseLabel} — ${variant}`, price));
  });
}

menuCatalog.forEach(({ price }, label) => {
  const option = document.createElement('option');
  option.value = label;
  option.label = `${price} €`;
  menuOptions?.append(option);
});

let orderRowCount = 1;
const addOrderRow = (label = '', quantity = 1) => {
  orderRowCount += 1;
  const row = document.createElement('div');
  row.className = 'order-row order-row--added';
  row.innerHTML = `<div class="field"><label for="order-item-${orderRowCount}">Gericht / Nummer</label><input id="order-item-${orderRowCount}" name="item" list="menu-dishes" required placeholder="Gericht suchen"></div><div class="field order-row__qty"><label for="order-qty-${orderRowCount}">Anzahl</label><input id="order-qty-${orderRowCount}" name="quantity" type="number" min="1" max="30" inputmode="numeric" value="${quantity}" required></div><button class="order-remove" type="button" aria-label="Gericht entfernen">×</button>`;
  row.querySelector('[name="item"]').value = label;
  row.querySelector('.order-remove').addEventListener('click', () => {
    row.remove();
    updateOrderTotal();
  });
  document.querySelector('#order-rows').append(row);
  return row;
};

const orderSummary = () => {
  const summary = [...orderForm.querySelectorAll('.order-row')].reduce((summary, row) => {
    const label = row.querySelector('[name="item"]').value.trim();
    const quantity = Number(row.querySelector('[name="quantity"]').value) || 0;
    if (!label || quantity < 1) return summary;
    const entry = menuCatalog.get(label);
    const cents = (entry?.cents || 0) * quantity;
    summary.count += quantity;
    summary.subtotal += cents;
    return summary;
  }, { count: 0, subtotal: 0 });
  summary.discount = isDelivery() ? 0 : Math.round(summary.subtotal * PICKUP_DISCOUNT);
  summary.total = summary.subtotal - summary.discount;
  return summary;
};

function updateOrderTotal() {
  const { count, subtotal, discount, total } = orderSummary();
  const countLabel = `${count} Artikel`;
  const breakdown = document.querySelector('#order-breakdown');
  breakdown.hidden = discount === 0;
  document.querySelector('#order-subtotal-value').textContent = formatEuros(subtotal);
  document.querySelector('#order-discount-value').textContent = `−${formatEuros(discount)}`;
  document.querySelector('#order-total-count').textContent = countLabel;
  document.querySelector('#order-total-value').textContent = formatEuros(total);
  document.querySelector('#menu-cart-count').textContent = countLabel;
  document.querySelector('#menu-cart-total').textContent = formatEuros(total);
  menuCart.hidden = count === 0;
  document.body.classList.toggle('has-menu-cart', count > 0);
}

const addMenuItem = (label, price) => {
  if (!menuCatalog.has(label)) addToCatalog(label, price);
  const rows = [...orderForm.querySelectorAll('.order-row')];
  const existing = rows.find(row => row.querySelector('[name="item"]').value.trim() === label);
  if (existing) {
    const quantity = existing.querySelector('[name="quantity"]');
    quantity.value = Math.min(30, Number(quantity.value) + 1);
  } else {
    const empty = rows.find(row => !row.querySelector('[name="item"]').value.trim());
    if (empty) empty.querySelector('[name="item"]').value = label;
    else addOrderRow(label);
  }
  updateOrderTotal();
};

document.querySelector('#add-order-item')?.addEventListener('click', () => {
  const row = addOrderRow();
  row.querySelector('[name="item"]').focus();
});

orderForm?.addEventListener('input', updateOrderTotal);

const updateFulfillment = () => {
  const delivery = isDelivery();
  const address = document.querySelector('#order-address');
  address.hidden = !delivery;
  address.disabled = !delivery;
  document.querySelector('#order-date-label').textContent = delivery ? 'Lieferdatum' : 'Abholdatum';
  document.querySelector('#order-time-label').textContent = delivery ? 'Lieferzeit' : 'Abholzeit';
  document.querySelector('#order-delivery-hint').hidden = !delivery;
  document.querySelector('#menu-cart-mode').textContent = `Ihre Bestellung · ${delivery ? 'Lieferung' : 'Abholung'}`;
  updateOrderTotal();
};
orderForm?.querySelectorAll('[name="fulfillment"]').forEach(input => input.addEventListener('change', updateFulfillment));
// Der Browser kann die Auswahl nach einem Neuladen wiederherstellen.
addEventListener('pageshow', updateFulfillment);

document.addEventListener('click', event => {
  const button = event.target.closest('.menu-add');
  if (!button) return;
  addMenuItem(button.dataset.orderLabel, button.dataset.orderPrice);
  button.classList.add('is-added');
  button.textContent = '✓ Hinzugefügt';
  setTimeout(() => {
    button.classList.remove('is-added');
    button.textContent = '+ Bestellen';
  }, 1100);
});

const value = (form, name) => form.elements[name].value.trim();
const dateLabel = date => new Intl.DateTimeFormat('de-DE', { dateStyle: 'long' }).format(new Date(`${date}T12:00:00`));
// Gesetzliche Feiertage in Hamburg; die beweglichen richten sich nach Ostersonntag.
const easterSunday = year => {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return Date.UTC(year, Math.floor(n / 31) - 1, (n % 31) + 1);
};
const isHoliday = date => {
  if (['01-01', '05-01', '10-03', '10-31', '12-25', '12-26'].includes(date.slice(5))) return true;
  const offset = (Date.parse(date) - easterSunday(Number(date.slice(0, 4)))) / 86400000;
  return [-2, 1, 39, 50].includes(offset); // Karfreitag, Ostermontag, Himmelfahrt, Pfingstmontag
};
const opensAtNoon = date => [0, 6].includes(new Date(`${date}T12:00:00`).getDay()) || isHoliday(date);
const isWithinOpeningHours = (date, time) => {
  const minutes = time.split(':').reduce((hours, part) => hours * 60 + Number(part));
  return minutes >= (opensAtNoon(date) ? 720 : 990) && minutes <= 1320;
};

bookingForms.forEach(form => form.addEventListener('submit', event => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const date = value(form, 'date');
  if (!isWithinOpeningHours(date, value(form, 'time'))) {
    bookingMessage.textContent = opensAtNoon(date)
      ? 'Bitte wählen Sie eine Uhrzeit zwischen 12:00 und 22:00 Uhr.'
      : 'Bitte wählen Sie eine Uhrzeit zwischen 16:30 und 22:00 Uhr.';
    bookingMessage.classList.add('is-visible');
    return;
  }

  const common = [`Name: ${value(form, 'name')}`, `Telefon: ${value(form, 'phone')}`];
  let lines;
  if (form.dataset.kind === 'reservation') {
    lines = [
      'Guten Tag, ich möchte einen Tisch reservieren:', '',
      ...common,
      `Datum: ${dateLabel(value(form, 'date'))}`,
      `Uhrzeit: ${value(form, 'time')} Uhr`,
      `Personen: ${value(form, 'guests')}`,
      value(form, 'note') ? `Wünsche: ${value(form, 'note')}` : null
    ];
  } else {
    const delivery = isDelivery();
    const { subtotal, discount, total } = orderSummary();
    const items = [...form.querySelectorAll('.order-row')].map(row => {
      const dish = row.querySelector('[name="item"]').value.trim();
      const quantity = row.querySelector('[name="quantity"]').value;
      const entry = menuCatalog.get(dish);
      return `• ${quantity}× ${dish}${entry ? ` — ${formatEuros(entry.cents * Number(quantity))}` : ''}`;
    });
    lines = [
      `Guten Tag, ich möchte ${delivery ? 'eine Lieferung' : 'zur Abholung'} bestellen:`, '',
      ...common,
      `${delivery ? 'Lieferung' : 'Abholung'}: ${dateLabel(value(form, 'date'))}, ${value(form, 'time')} Uhr`,
      delivery ? `Lieferadresse: ${value(form, 'street')}, ${value(form, 'zip')} ${value(form, 'city')}` : null, '',
      'Bestellung:', ...items, '',
      discount ? `*Zwischensumme:* ${formatEuros(subtotal)}` : null,
      discount ? `*10 % Abholrabatt:* −${formatEuros(discount)}` : null,
      subtotal ? `*Gesamtsumme: ${formatEuros(total)}*${delivery ? ' (Lieferung kostenlos)' : ''}` : null,
      value(form, 'note') ? `Hinweise: ${value(form, 'note')}` : null
    ];
  }

  const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.filter(line => line !== null).join('\n'))}`;
  window.open(url, '_blank', 'noopener');
  bookingMessage.textContent = 'WhatsApp wurde geöffnet. Bitte senden Sie dort die vorbereitete Nachricht ab.';
  bookingMessage.classList.add('is-visible');
}));
