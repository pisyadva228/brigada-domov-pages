(() => {
  'use strict';
  const API_URL = 'https://brigada-leads-2026.decentleaf1.chatgpt.site/api/leads';
  const config = JSON.parse(document.getElementById('house-config').textContent);
  const form = document.getElementById('house-request');
  const section = document.getElementById('request-form');
  const status = document.getElementById('request-status');
  const submit = document.getElementById('request-submit');
  const areaNumber = document.getElementById('request-area');
  const areaRange = document.getElementById('request-area-range');
  const money = new Intl.NumberFormat('ru-RU');
  const groups = { floors: config.floors, material: config.materials, roof: config.roofs, foundation: config.foundations, readiness: config.readiness };
  const trackEvent = name => { void name; /* Яндекс Метрика: ym(НОМЕР_СЧЁТЧИКА, 'reachGoal', name) */ };

  function applySavedHouse() {
    let house;
    try { house = JSON.parse(localStorage.getItem('brigada-house-v1') || 'null'); } catch { return; }
    if (!house || typeof house !== 'object') return;
    if (Number.isInteger(house.area) && house.area >= 50 && house.area <= 400) areaNumber.value = areaRange.value = String(house.area);
    for (const [group, options] of Object.entries(groups)) {
      if (Object.hasOwn(options, house[group])) form.querySelector(`[name="${group}"][value="${house[group]}"]`).checked = true;
    }
    if (Array.isArray(house.extras)) {
      form.querySelectorAll('[name="extras"]').forEach(input => { input.checked = house.extras.includes(input.value); });
    }
  }

  function getHouse() {
    return {
      areaM2: Number(areaNumber.value),
      floors: form.elements.floors.value,
      material: form.elements.material.value,
      roof: form.elements.roof.value,
      foundation: form.elements.foundation.value,
      readiness: form.elements.readiness.value,
      extras: [...form.querySelectorAll('[name="extras"]:checked')].map(input => input.value),
    };
  }

  function estimate(house) {
    const base = house.areaM2 * config.materials[house.material].basePerM2[house.readiness]
      * config.floors[house.floors].coefficient * config.foundations[house.foundation].coefficient
      * config.roofs[house.roof].coefficient;
    const extras = house.extras.reduce((sum, key) => sum + config.extras[key].price, 0);
    const total = Math.round(base + extras);
    return { totalRub: total, minRub: Math.round(total * (1 - config.priceSpread)), maxRub: Math.round(total * (1 + config.priceSpread)) };
  }

  function update() {
    const area = Math.min(400, Math.max(50, Math.round(Number(areaNumber.value) || 120)));
    areaNumber.value = areaRange.value = String(area);
    const house = getHouse();
    const price = estimate(house);
    document.getElementById('request-estimate').textContent = `${money.format(price.minRub)} — ${money.format(price.maxRub)} ₽`;
    try { localStorage.setItem('brigada-house-v1', JSON.stringify({ area: house.areaM2, floors: house.floors, material: house.material, roof: house.roof, foundation: house.foundation, readiness: house.readiness, extras: house.extras })); } catch {}
  }

  function openForm() {
    section.hidden = false;
    trackEvent('lead_form_open');
    section.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
  }

  document.getElementById('open-request').addEventListener('click', openForm);
  if (location.hash === '#request-form') openForm();
  areaRange.addEventListener('input', () => { areaNumber.value = areaRange.value; update(); });
  areaNumber.addEventListener('change', update);
  form.addEventListener('change', event => {
    if (event.target.name === 'district') {
      const outside = event.target.value === 'outside';
      document.getElementById('locality-field').hidden = !outside;
      form.elements.locality.required = outside;
      if (!outside) form.elements.locality.value = '';
    }
    if (event.target.closest('.lead-form__house')) update();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const house = getHouse();
    const payload = {
      contact: {
        name: form.elements.name.value.trim(), phone: form.elements.phone.value.trim(),
        district: form.elements.district.value, locality: form.elements.locality.value.trim(),
        method: form.elements.method.value, consent: form.elements.consent.checked,
      },
      house, estimate: estimate(house), website: form.elements.website.value,
    };
    submit.disabled = true;
    status.textContent = 'Отправляем заявку…';
    try {
      const response = await fetch(API_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
      if (!response.ok) throw new Error('delivery_failed');
      status.textContent = 'Заявка отправлена. Мы получили параметры вашего дома и скоро свяжемся с вами.';
      form.elements.consent.checked = false;
      trackEvent('lead_submit');
    } catch {
      status.textContent = 'Не удалось отправить заявку. Попробуйте ещё раз чуть позже.';
    } finally { submit.disabled = false; }
  });

  applySavedHouse();
  update();
})();
