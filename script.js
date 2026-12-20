/* On refresh, remove any section hash and return to the top, including on mobile browsers that restore scroll late. */
(function resetScrollPositionOnRefresh(){
  const navigation = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  if (!navigation || navigation.type !== 'reload') return;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  // A saved URL hash can make mobile browsers jump back to a section after the initial scroll.
  if (window.location.hash) {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  const returnToTop = () => window.scrollTo(0, 0);
  returnToTop();
  window.addEventListener('load', returnToTop, { once: true });
  window.addEventListener('pageshow', () => {
    returnToTop();
    window.setTimeout(returnToTop, 100);
    window.setTimeout(returnToTop, 400);
  }, { once: true });
})();

// Capture quantity-button clicks at the document level before any other page
// handler can swallow them. This remains effective even if a later initializer
// in the main script encounters an unrelated runtime error.
document.addEventListener('click', function(event) {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const button = target.closest('#kapsule .capsule-quantity-plus, #kapsule .capsule-quantity-minus');
  if (!button || button.disabled) return;
  const control = button.closest('.capsule-quantity-control');
  const gallery = control && control.closest('.blue-capsule-gallery');
  const source = gallery && gallery.querySelector('.capsule-select');
  const variety = source && source.dataset.capsule;
  if (!variety || typeof changeCapsuleQuantity !== 'function') return;
  event.preventDefault();
  event.stopImmediatePropagation();
  changeCapsuleQuantity(variety, button.classList.contains('capsule-quantity-plus') ? 1 : -1);
}, true);

const form = document.getElementById('order-form');
// Keep the new-customer form configured for secure endpoint.
if (form) {
  form.setAttribute('method', 'POST');
  form.method = 'post';
}
const status = document.getElementById('status');

// The appliance field is required only for an appliance offer. A general offer question
// must not be held back by an appliance the visitor is not trying to order.
const orderTopicField = document.getElementById('topic');
const orderModelField = document.getElementById('model');
function syncOrderConditionalRequirements(){
  if (!orderModelField) return;
  const isApplianceOrder = !!(orderTopicField && orderTopicField.value === 'Želim aparat uz mjesečnu kupnju kapsula');
  orderModelField.required = isApplianceOrder;
}
syncOrderConditionalRequirements();
if (orderTopicField) orderTopicField.addEventListener('change', () => {
  syncOrderConditionalRequirements();
  // Immediately show/hide and disable conditional appliance/capsule fields
  // when the inquiry type changes, then refresh submit-button readiness.
  if (typeof updateSelectedCapsuleField === 'function') updateSelectedCapsuleField();
  document.dispatchEvent(new Event('zfk:capsules-updated'));
});

// Keep a clearly named copy of the sender's email in the submitted message body.
// The required email field is validated by the browser before this submit handler runs.
if (form) {
  form.addEventListener('submit', (event) => {
    // Validate standard required fields first.
    if (!form.checkValidity()) {
      event.preventDefault();
      form.reportValidity();
      if (status) status.textContent = 'Ispunite sva obavezna polja označena zvjezdicom (*).';
      return;
    }

    // When an appliance is selected, the required minimum capsule boxes must also be selected.
    const selectedModel = document.getElementById('model');
    const selectedTopic = document.getElementById('topic');
    const capsuleInput = document.getElementById('capsules');
    const capsuleWrap = capsuleInput && capsuleInput.closest('.capsule-selection-field');
    const capsuleNote = document.getElementById('capsule-selection-note');
    const selectedCount = Array.from(selectedCapsules.values()).reduce((sum, qty) => sum + qty, 0);
    const minimum = capsulePackageLimit();
    const applianceOrder = selectedTopic && selectedTopic.value === 'Želim aparat uz mjesečnu kupnju kapsula';
    if (isCapsuleOnlyOrder() && (selectedCount < minimum || selectedCount > maxOnlineBoxes ||
        document.body.dataset.customerChangeMode === 'true')) {
      event.preventDefault();
      status.hidden = false;
      status.textContent = 'Za kupnju samo kapsula odaberite ukupno 2 do 20 kutija.';
      document.getElementById('order-choose-capsules').focus();
      return;
    }
    if (applianceOrder && selectedModel && selectedModel.value && minimum > 0 && selectedCount < minimum) {
      event.preventDefault();
      if (capsuleWrap) capsuleWrap.classList.add('capsule-selection-invalid');
      if (capsuleInput) capsuleInput.setAttribute('aria-invalid', 'true');
      if (capsuleNote) {
        capsuleNote.textContent = `Obavezno: odaberite najmanje ${minimum} ${minimum === 1 ? 'kutiju kapsula' : boxWordHr(minimum) + ' kapsula'} za odabrani aparat. Kliknite kapsule u galeriji iznad.`;
        capsuleNote.classList.add('capsule-error-note');
      }
      if (status) status.textContent = 'Upit nije poslan. Obavezno odaberite minimalnu količinu kapsula za odabrani aparat.';
      if (capsuleWrap) {
        capsuleWrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
        capsuleInput?.focus({ preventScroll: true });
      }
      return;
    }

    // Reassert the secure endpoint POST configuration before submission.
    form.setAttribute('method', 'POST');
    form.method = 'post';

    // Give every submission a distinct subject so mail clients are less likely to group inquiries into one conversation.
    const subjectInput = form.querySelector('input[name="subject"]');
    const topicForSubject = (selectedTopic && selectedTopic.value || 'Novi upit').trim();
    const modelForSubject = (selectedModel && selectedModel.value || '').trim();
    const subjectDetails = [topicForSubject, modelForSubject && modelForSubject !== 'Nisam još odabrao/la' ? modelForSubject : 'bez odabranog aparata']
      .filter(Boolean)
      .join(' — ');
    const submittedAt = new Date();
    const readableTime = submittedAt.toLocaleString('hr-HR', { dateStyle: 'short', timeStyle: 'medium' });
    if (subjectInput) subjectInput.value = `ZFK — ${subjectDetails} — ${readableTime} — #${Date.now()}`;

  });
}
const menu = document.querySelector('.menu');
const nav = document.querySelector('.header nav');

document.getElementById('year').textContent = new Date().getFullYear();

function closeMenu({ returnFocus = false } = {}) {
  nav.classList.remove('open');
  menu.setAttribute('aria-expanded', 'false');
  menu.setAttribute('aria-label', 'Otvori izbornik');
  if (returnFocus) menu.focus();
}

menu.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Zatvori izbornik' : 'Otvori izbornik');
});

nav.querySelectorAll('a').forEach(link => {
  link.addEventListener('click', () => closeMenu());
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    closeMenu({ returnFocus: true });
  }
});

window.matchMedia('(min-width: 701px)').addEventListener('change', event => {
  if (event.matches) closeMenu();
});




// Copy the direct email address for visitors who prefer ordering by email.
document.querySelectorAll('[data-copy-email]').forEach(button => {
  button.addEventListener('click', async () => {
    const email = button.getAttribute('data-copy-email');
    const status = document.querySelector('.email-copy-status');
    try {
      await navigator.clipboard.writeText(email);
      if (status) status.textContent = 'E-mail adresa kopirana. Zalijepite je u svoju poruku.';
    } catch (error) {
      if (status) status.textContent = 'Označite adresu e-pošte iznad i kopirajte je.';
    }
  });
});


// Step 1: when an appliance is selected, the visitor chooses exactly its minimum number of capsule boxes.
const capsuleField = document.getElementById('capsules');
const capsuleVarietiesField = document.getElementById('capsule-varieties');
const capsuleModelField = document.getElementById('model');
const topicField = document.getElementById('topic');
const contractEmailFieldWrap = document.getElementById('contract-email-field');
const contractEmailField = document.getElementById('contract-email');
const modelFieldWrap = capsuleModelField ? capsuleModelField.closest('.field') : null;
const capsuleVarietiesWrap = capsuleVarietiesField ? capsuleVarietiesField.closest('.field') : null;
const capsuleQuantityWrap = capsuleField ? capsuleField.closest('.field') : null;
const additionalCapsulesField = document.getElementById('additional-capsules');
const additionalCapsuleVarietiesField = document.getElementById('additional-capsule-varieties');
const additionalCapsulesWrap = document.getElementById('additional-capsules-field');
const additionalCapsulesDetails = document.getElementById('additional-capsules-details');
const additionalCapsulesChoices = document.querySelectorAll('input[name="Dodatne kapsule"]');
const selectedCapsules = new Map();
const maxOnlineBoxes = 20;
function boxWordHr(count) {
  const last = count % 10, lastTwo = count % 100;
  return last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? 'kutije' : 'kutija';
}

function updateCapsuleButtonFeedback() {
  const atLimit = Array.from(selectedCapsules.values()).reduce((n, value) => n + value, 0) >= maxOnlineBoxes;
  const limitNotice = document.getElementById('online-order-limit');
  if (limitNotice) limitNotice.hidden = !atLimit;
  const selectedModel = capsuleModelField ? String(capsuleModelField.value || '').trim() : '';
  const existingMode = document.body.dataset.customerChangeMode === 'true';
  const existingQuantity = document.getElementById('change-quantity');
  const existingModel = document.getElementById('change-model');
  const canChooseCapsules = existingMode
    ? !!(existingQuantity && (existingQuantity.value === 'same' || Number(existingQuantity.value) >= 100) &&
         existingModel && existingModel.value)
    : isCapsuleOnlyOrder() || (!!selectedModel && selectedModel !== 'Odaberite aparat');
  const cart = document.getElementById('capsule-cart');
  cart.hidden = existingMode || !isCapsuleOnlyOrder();
  if (!cart.hidden) {
    const total = Array.from(selectedCapsules.values()).reduce((sum, qty) => sum + qty, 0);
    document.getElementById('capsule-cart-total').textContent =
      'Odabrano ' + total + ' od 20 kutija (' + total * 100 + ' kapsula).' +
      (total === 0 ? ' Odaberite najmanje 2 kutije.' : total === 1 ? ' Dodajte još jednu kutiju.' : '');
  }

  document.querySelectorAll('#kapsule .blue-capsule-gallery .capsule-select').forEach(button => {
    const variety = button.dataset.capsule;
    const count = selectedCapsules.get(variety) || 0;
    button.classList.toggle('capsule-selected', count > 0);
    button.setAttribute('aria-pressed', count > 0 ? 'true' : 'false');
    button.setAttribute('aria-label', variety + ': odabrano ' + count + ' ' + boxWordHr(count) + '.');
    button.classList.add('capsule-select-source');

    const selectedDisplay = button.nextElementSibling;
    const control = selectedDisplay && selectedDisplay.nextElementSibling;
    if (!selectedDisplay || !selectedDisplay.classList.contains('capsule-selected-count') ||
        !control || !control.classList.contains('capsule-quantity-control')) return;

    selectedDisplay.textContent = 'Odabrano';
    selectedDisplay.hidden = !canChooseCapsules;
    const minus = control.querySelector('.capsule-quantity-minus');
    const countLabel = control.querySelector('.capsule-quantity-count');
    const plus = control.querySelector('.capsule-quantity-plus');
    if (countLabel) countLabel.textContent = String(count);
    if (minus) minus.disabled = count === 0;
    if (plus) plus.disabled = !canChooseCapsules || atLimit;
    control.hidden = !canChooseCapsules;
    control.setAttribute('aria-label', variety + ', odabrano ' + count + ' ' + boxWordHr(count));

  });
}

// Direct quantity handling: do not route + through the hidden legacy selection button.
function changeCapsuleQuantity(variety, delta) {
  const current = selectedCapsules.get(variety) || 0;
  if (delta < 0) {
    if (current <= 0) return;
    if (current === 1) selectedCapsules.delete(variety);
    else selectedCapsules.set(variety, current - 1);
    saveCapsuleSelections();
    if (document.body.dataset.customerChangeMode === 'true') {
      updateChangeCapsuleField();
      const changeStatus = document.getElementById('customer-change-status');
      if (changeStatus) changeStatus.textContent = '';
    } else {
      updateSelectedCapsuleField();
      if (status) status.textContent = '';
    }
    updateCapsuleButtonFeedback();
    return;
  }

  const selectedBoxes = Array.from(selectedCapsules.values()).reduce((sum, qty) => sum + qty, 0);
  if (selectedBoxes >= maxOnlineBoxes) return;
  if (document.body.dataset.customerChangeMode === 'true') {
    const quantityField = document.getElementById('change-quantity');
    const changeStatus = document.getElementById('customer-change-status');
    const sameQuantity = !!(quantityField && quantityField.value === 'same');
    const targetBoxes = Number(quantityField && quantityField.value) / 100;
    if (!sameQuantity && (!Number.isFinite(targetBoxes) || targetBoxes < 1)) {
      if (changeStatus) changeStatus.textContent = 'Najprije odaberite aparat i novu mjesečnu količinu u obrascu.';
      return;
    }
    if (!sameQuantity && selectedBoxes >= targetBoxes) {
      if (changeStatus) changeStatus.textContent = 'Već ste odabrali vrste za svih ' + (targetBoxes * 100) + ' kapsula mjesečno.';
      return;
    }
    selectedCapsules.set(variety, current + 1);
    saveCapsuleSelections();
    updateChangeCapsuleField();
    if (changeStatus) changeStatus.textContent = '';
    const updatedCount = selectedBoxes + 1;
    if (!sameQuantity && updatedCount === targetBoxes) {
      const section = document.getElementById('promjena-kolicine');
      if (section) window.setTimeout(() => section.scrollIntoView({behavior:'smooth',block:'start'}), 250);
    }
    updateCapsuleButtonFeedback();
    return;
  }

  const selectedModelValue = capsuleModelField ? String(capsuleModelField.value || '').trim() : '';
  if (selectedModelValue && selectedModelValue !== 'Odaberite aparat' && topicField) {
    topicField.value = 'Želim aparat uz mjesečnu kupnju kapsula';
  }
  const minimum = capsulePackageLimit();
  const addingExtras = wantsAdditionalCapsules() && selectedBoxes >= minimum;
  if (!minimum) {
    if (status) status.textContent = 'Najprije odaberite aparat u odjeljku „ODABERITE SVOJ MODEL”, a zatim odaberite kapsule.';
    document.getElementById('ponuda')?.scrollIntoView({behavior:'smooth',block:'start'});
    return;
  }
  if (!isCapsuleOnlyOrder() && selectedBoxes >= minimum && !addingExtras) {
    if (status) status.textContent = '';
    return;
  }
  selectedCapsules.set(variety, current + 1);
  saveCapsuleSelections();
  updateSelectedCapsuleField();
  if (status) status.textContent = '';
  if (!isCapsuleOnlyOrder() && selectedBoxes + 1 === minimum) {
    const enquirySection = document.getElementById('narudzba');
    if (enquirySection) window.setTimeout(() => enquirySection.scrollIntoView({behavior:'smooth',block:'start'}), 250);
  }
  updateCapsuleButtonFeedback();
}

// Bind directly to each visible control. This avoids relying on delegated
// document clicks, which can be intercepted by other page-level handlers.
document.querySelectorAll('#kapsule .capsule-quantity-control').forEach(control => {
  if (control.dataset.directQuantityBound === 'true') return;
  const gallery = control.closest('.blue-capsule-gallery');
  const sourceButton = gallery && gallery.querySelector('.capsule-select');
  const variety = sourceButton && sourceButton.dataset.capsule;
  if (!variety) return;
  const plus = control.querySelector('.capsule-quantity-plus');
  const minus = control.querySelector('.capsule-quantity-minus');
  if (plus) plus.addEventListener('click', event => {
    event.preventDefault();
    changeCapsuleQuantity(variety, 1);
  });
  if (minus) minus.addEventListener('click', event => {
    event.preventDefault();
    changeCapsuleQuantity(variety, -1);
  });
  control.dataset.directQuantityBound = 'true';
});

const capsuleSelectionStorageKey = 'zfk-selected-capsules-v1';

function saveCapsuleSelections() {
  try { localStorage.setItem(capsuleSelectionStorageKey, JSON.stringify(Array.from(selectedCapsules.entries()))); } catch (error) { /* Storage may be unavailable; current-page selection still works. */ }
}

function restoreCapsuleSelections() {
  try {
    const saved = JSON.parse(localStorage.getItem(capsuleSelectionStorageKey) || '[]');
    if (Array.isArray(saved)) saved.forEach(entry => {
      if (Array.isArray(entry) && typeof entry[0] === 'string' && Number.isFinite(entry[1]) && entry[1] > 0) {
        selectedCapsules.set(entry[0], Math.floor(entry[1]));
      }
    });
  } catch (error) { /* Ignore invalid or unavailable saved selections. */ }
}

// When a visitor chooses a model from the finder, use its calculated quantity
// as the package target instead of falling back to the model's ordinary minimum.
let finderPackageLimit = 0;

function capsulePackageLimit() {
  if (isCapsuleOnlyOrder()) return 2;
  if (finderPackageLimit > 0) return finderPackageLimit;
  // Read both the selected value and visible option label, and normalize spaces
  // and punctuation so “LB 2600 Magystra” and “LB2600” resolve identically.
  const selectedOption = capsuleModelField && capsuleModelField.selectedOptions
    ? capsuleModelField.selectedOptions[0]
    : null;
  const selectedModel = [
    capsuleModelField ? capsuleModelField.value : '',
    selectedOption ? selectedOption.textContent : ''
  ].join(' ').toUpperCase().replace(/[^A-Z0-9]/g, '');
  // Each box contains 100 capsules. Enforce the published minimum for each model.
  if (selectedModel.includes('LB1300')) return 2;
  if (selectedModel.includes('LB2600')) return 4;
  return 0;
}

function isCapsuleOnlyOrder() {
  return topicField && topicField.value === 'Želim naručiti kapsule';
}

function isOfferQuestion() {
  return topicField && topicField.value === 'Imam pitanje o ponudi';
}

function wantsAdditionalCapsules() {
  const selected = document.querySelector('input[name="Dodatne kapsule"]:checked');
  return selected && selected.value === 'Da';
}

function resizeCapsuleVarietiesField() {
  [capsuleVarietiesField, additionalCapsuleVarietiesField].forEach(field => {
    if (!field || field.tagName !== 'TEXTAREA') return;
    field.style.height = 'auto';
    field.style.height = `${Math.max(field.scrollHeight, 72)}px`;
  });
}

function updateSelectedCapsuleField() {
  if (!capsuleField) return;
  const selectedBoxes = Array.from(selectedCapsules.values()).reduce((sum, qty) => sum + qty, 0);
  const minimum = capsulePackageLimit();
  syncOrderConditionalRequirements();
  capsuleField.value = selectedBoxes ? selectedBoxes + ' ' + boxWordHr(selectedBoxes) : '';

  // Clear the visible validation state as soon as the required capsule quantity is selected.
  const capsuleSelectionWrap = capsuleField.closest('.capsule-selection-field');
  const capsuleSelectionNote = document.getElementById('capsule-selection-note');
  if (capsuleSelectionWrap && selectedBoxes >= minimum && minimum > 0) {
    capsuleSelectionWrap.classList.remove('capsule-selection-invalid');
    capsuleField.removeAttribute('aria-invalid');
    if (capsuleSelectionNote) capsuleSelectionNote.classList.remove('capsule-error-note');
    if (status && status.textContent.startsWith('Upit nije poslan. Obavezno odaberite')) status.textContent = '';
  }

  if (additionalCapsulesField) {
    const extraBoxes = Math.max(0, selectedBoxes - (isCapsuleOnlyOrder() ? 0 : minimum));
    const boxWord = boxWordHr(extraBoxes);
    additionalCapsulesField.value = `${extraBoxes} ${boxWord}`;
  }

  // For capsule-only orders, every selected box belongs in the main capsule summary.
  const packageBoxes = isCapsuleOnlyOrder() ? selectedBoxes : Math.min(selectedBoxes, minimum);
  const additionalBoxCount = Math.max(0, selectedBoxes - packageBoxes);
  const packageVarieties = new Map();
  const additionalVarieties = new Map();
  let remainingPackageBoxes = packageBoxes;

  selectedCapsules.forEach((qty, name) => {
    const inPackage = Math.min(qty, remainingPackageBoxes);
    if (inPackage > 0) packageVarieties.set(name, inPackage);
    remainingPackageBoxes -= inPackage;
    const extraQty = qty - inPackage;
    if (extraQty > 0) additionalVarieties.set(name, extraQty);
  });

  if (capsuleVarietiesField) {
    capsuleVarietiesField.value = packageVarieties.size
      ? Array.from(packageVarieties, ([name, qty]) => qty > 1 ? `${name} × ${qty}` : name).join(', ')
      : 'Nijedna vrsta još nije odabrana';
  }
  const additionalVarietiesText = additionalVarieties.size
    ? Array.from(additionalVarieties, ([name, qty]) => qty > 1 ? `${name} × ${qty}` : name).join(', ')
    : 'Nijedna dodatna vrsta još nije odabrana';

  // Keep the quantity field numeric-only; variety names stay in the separate field.
  if (additionalCapsulesField) {
    const extraBoxes = additionalBoxCount;
    additionalCapsulesField.value = `${extraBoxes} komada`;
  }
  if (additionalCapsuleVarietiesField) {
    additionalCapsuleVarietiesField.value = additionalVarietiesText;
  }
  // Grow both capsule summary fields to fit all varieties and quantities.
  resizeCapsuleVarietiesField();

  const note = document.getElementById('capsule-selection-note');
  if (note) {
    if (selectedBoxes >= maxOnlineBoxes) {
      note.textContent = 'Odabrali ste svih 20 kutija. Za veću količinu javite se e-mailom.';
    } else if (minimum >= maxOnlineBoxes) {
      note.textContent = 'Preporuka vodiča je 20 kutija. To je najveća količina u obrascu.';
    } else if (isCapsuleOnlyOrder()) {
      note.textContent = selectedBoxes === 1 ? 'Dodajte još jednu kutiju za minimalnu narudžbu.' :
        'Jednokratna kupnja od 2 do 20 kutija ukupno. Možete kombinirati svih šest vrsta bez mjesečne obveze.';
    } else if (minimum > 0) {
      const selectedCount = Array.from(selectedCapsules.values()).reduce((sum, qty) => sum + qty, 0);
      note.textContent = selectedCount < minimum
        ? `Za odabrani aparat obavezno odaberite najmanje ${minimum} ${minimum === 1 ? 'kutiju kapsula' : boxWordHr(minimum) + ' kapsula'}. Nakon odabira vratit ćemo vas na upit, gdje možete izabrati želite li odmah naručiti još kutija.`
        : 'Minimalna količina je odabrana. Nastavite na upit i odaberite DA ako želite dodati još kutija.';
    } else {
      note.textContent = 'Najprije odaberite aparat ili vrstu upita, a zatim izaberite kapsule.';
    }
  }

  updateCapsuleButtonFeedback();

  const offerQuestionOnly = isOfferQuestion();

  if (modelFieldWrap) {
    modelFieldWrap.hidden = isCapsuleOnlyOrder() || offerQuestionOnly;
  }
  if (capsuleVarietiesWrap) {
    capsuleVarietiesWrap.hidden = offerQuestionOnly;
  }
  if (capsuleQuantityWrap) {
    capsuleQuantityWrap.hidden = offerQuestionOnly;
  }

  if (additionalCapsulesWrap) {
    additionalCapsulesWrap.hidden = offerQuestionOnly || isCapsuleOnlyOrder() || !minimum || minimum >= maxOnlineBoxes;
  }
  if (additionalCapsulesDetails) {
    additionalCapsulesDetails.hidden = offerQuestionOnly || !wantsAdditionalCapsules() || isCapsuleOnlyOrder();
  }

  // These details are not sent with a general question, because that request needs only the message.
  [capsuleModelField, capsuleVarietiesField, capsuleField, additionalCapsulesField, additionalCapsuleVarietiesField, ...additionalCapsulesChoices]
    .filter(Boolean)
    .forEach(field => { field.disabled = offerQuestionOnly ||
      (isCapsuleOnlyOrder() && field !== capsuleVarietiesField && field !== capsuleField); });

  const extraDoneButton = document.getElementById('extra-capsules-done');
  if (extraDoneButton) {
    extraDoneButton.hidden = offerQuestionOnly || (isCapsuleOnlyOrder() ? selectedBoxes === 0 : !wantsAdditionalCapsules());
  }
  document.dispatchEvent(new Event('zfk:capsules-updated'));
}


function resetNewCustomerSelections() {
  // Clear the machine and capsule choices only after the new-customer inquiry
  // has been saved and secure endpoint has confirmed that the email was sent.
  if (capsuleModelField) capsuleModelField.selectedIndex = 0;
  finderPackageLimit = 0;
  selectedCapsules.clear();
  saveCapsuleSelections();

  const noExtraCapsules = document.querySelector('input[name="Dodatne kapsule"][value="Ne"]');
  if (noExtraCapsules) noExtraCapsules.checked = true;

  updateSelectedCapsuleField();
}

document.querySelectorAll('.model-select').forEach(button => {
  button.addEventListener('click', () => {
    if (document.body.dataset.customerChangeMode === 'true') {
      const target = document.getElementById('change-model');
      const modelName = button.dataset.model || '';
      if (target) {
        target.value = /LB\s*2600/i.test(modelName) ? 'Lavazza LB 2600 Magystra' : /LB\s*1300/i.test(modelName) ? 'Lavazza LB 1300C Soul' : '';
        target.dispatchEvent(new Event('change', {bubbles:true}));
      }
      document.getElementById('promjena-kolicine')?.scrollIntoView({behavior:'smooth',block:'start'});
      window.setTimeout(() => document.getElementById('change-quantity')?.focus({preventScroll:true}),350);
      return;
    }
    // Finder and machine-card buttons share this handler. Match the canonical form
    // option by model family so longer display names (e.g. "LB2600")
    // still select the corresponding inquiry-form option ("Lavazza LB 2600").
    const modelName = button.dataset.model || '';
    const quantityMatch = (button.dataset.quantity || '').match(/(\d+)\s*kapsula/i);
    // A finder recommendation like "300 kapsula mjesečno" means three 100-capsule
    // boxes in the inquiry. Regular machine-card selections keep their usual minimum.
    // Keep the selected machine's minimum available to the quantity controls,
    // even if another form listener clears the model select during the same click.
    // Finder recommendations with an explicit quantity still take precedence.
    finderPackageLimit = quantityMatch
      ? Math.max(1, Math.ceil(Number(quantityMatch[1]) / 100))
      : /LB\s*1300/i.test(modelName) ? 2
        : /LB\s*2600/i.test(modelName) ? 4
          : 0;
    const modelPattern = /LB\s*1300/i.test(modelName)
      ? /LB\s*1300/i
      : /LB\s*2600/i.test(modelName)
        ? /LB\s*2600/i
        : null;
    const modelOption = modelPattern
      ? Array.from(capsuleModelField.options).find(item => modelPattern.test(item.textContent))
      : null;
    if (modelOption) capsuleModelField.value = modelOption.value || modelOption.textContent;
    topicField.value = 'Želim aparat uz mjesečnu kupnju kapsula';
    selectedCapsules.clear();
    saveCapsuleSelections();
    const noExtra = document.querySelector('input[name="Dodatne kapsule"][value="Ne"]');
    if (noExtra) noExtra.checked = true;
    if (status) status.textContent = '';

    // Navigate immediately after a machine is selected. Do this before refreshing
    // capsule/form state so a validation or UI update cannot prevent the scroll.
    const capsuleSection = document.getElementById('kapsule');
    const scrollToCapsules = () => {
      if (!capsuleSection) return;
      const header = document.querySelector('header');
      const headerOffset = header ? header.getBoundingClientRect().height : 0;
      const top = window.scrollY + capsuleSection.getBoundingClientRect().top - headerOffset - 12;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    };
    scrollToCapsules();
    window.requestAnimationFrame(() => {
      updateSelectedCapsuleField();
      scrollToCapsules();
      window.setTimeout(scrollToCapsules, 180);
    });
  });
});

document.querySelectorAll('.capsule-select').forEach(button => {
  let capsuleFeedbackTimer = null;
  button.addEventListener('click', () => {
    // Give new and existing customers the same one-second click feedback.
    button.classList.remove('capsule-click-resting');
    button.classList.remove('capsule-click-feedback');
    if (capsuleFeedbackTimer) window.clearTimeout(capsuleFeedbackTimer);
    // Restart the animation reliably for repeated taps on the same variety.
    void button.offsetWidth;
    button.classList.add('capsule-click-feedback');
    capsuleFeedbackTimer = window.setTimeout(() => {
      button.classList.remove('capsule-click-feedback');
      button.classList.add('capsule-click-resting');
      capsuleFeedbackTimer = null;
    }, 1000);
    if (!button.dataset.capsuleRestingListeners) {
      button.addEventListener('pointerleave', () => button.classList.remove('capsule-click-resting'));
      button.addEventListener('focusout', () => button.classList.remove('capsule-click-resting'));
      button.dataset.capsuleRestingListeners = 'true';
    }
    if (!capsuleField) return;
    if (Array.from(selectedCapsules.values()).reduce((sum, qty) => sum + qty, 0) >= maxOnlineBoxes) return;
    const variety = button.dataset.capsule;
    if (document.body.dataset.customerChangeMode === 'true') {
      const quantityField = document.getElementById('change-quantity');
      const changeStatus = document.getElementById('customer-change-status');
      const capsuleText = document.getElementById('change-capsule-varieties');
      const sameQuantity = !!(quantityField && quantityField.value === 'same');
      const targetBoxes = Number(quantityField && quantityField.value) / 100;
      const selectedCount = Array.from(selectedCapsules.values()).reduce((sum, qty) => sum + qty, 0);
      if (!sameQuantity && (!Number.isFinite(targetBoxes) || targetBoxes < 1)) {
        if (changeStatus) changeStatus.textContent = 'Najprije odaberite aparat i novu mjesečnu količinu u obrascu.';
        return;
      }
      if (!sameQuantity && selectedCount >= targetBoxes) {
        if (changeStatus) changeStatus.textContent = 'Već ste odabrali vrste za svih ' + (targetBoxes * 100) + ' kapsula mjesečno.';
        return;
      }
      selectedCapsules.set(variety, (selectedCapsules.get(variety) || 0) + 1);
      saveCapsuleSelections();
      updateChangeCapsuleField();
      if (changeStatus) changeStatus.textContent = '';

      // Return existing customers to their inquiry as soon as the requested
      // monthly quantity has been filled with capsule boxes.
      const updatedSelectedCount = Array.from(selectedCapsules.values()).reduce((sum, qty) => sum + qty, 0);
      if (!sameQuantity && updatedSelectedCount === targetBoxes) {
        const changeSection = document.getElementById('promjena-kolicine');
        if (changeSection) {
          window.setTimeout(() => changeSection.scrollIntoView({ behavior: 'smooth', block: 'start' }), 250);
        }
      }
      return;
    }
    const selectedBoxes = Array.from(selectedCapsules.values()).reduce((sum, qty) => sum + qty, 0);
    if (selectedBoxes >= maxOnlineBoxes) return;
    const selectedModelValue = capsuleModelField ? String(capsuleModelField.value || '').trim() : '';
    if (selectedModelValue && selectedModelValue !== 'Odaberite aparat' && topicField) {
      topicField.value = 'Želim aparat uz mjesečnu kupnju kapsula';
    }
    const minimum = capsulePackageLimit();
    const addingExtras = wantsAdditionalCapsules() && selectedBoxes >= minimum;

    if (!minimum) {
      if (status) status.textContent = 'Najprije odaberite aparat u odjeljku „ODABERITE SVOJ MODEL”, a zatim odaberite kapsule.';
      const modelSection = document.getElementById('ponuda');
      if (modelSection) {
        // On phones, reliably move the visitor to model selection before allowing
        // any capsule choice; delay scrolling slightly so the tap/UI update settles.
        if (window.matchMedia('(max-width: 760px)').matches) {
          window.location.hash = 'ponuda';
          window.setTimeout(() => modelSection.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
        } else {
          modelSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
      return;
    }
    if (!isCapsuleOnlyOrder() && selectedBoxes >= minimum && !addingExtras) {
      if (status) status.textContent = '';
      return;
    }

    selectedCapsules.set(variety, (selectedCapsules.get(variety) || 0) + 1);
    saveCapsuleSelections();
    updateSelectedCapsuleField();
    if (status) status.textContent = '';
    if (!isCapsuleOnlyOrder() && minimum > 0 && selectedBoxes + 1 === minimum) {
      const enquirySection = document.getElementById('narudzba');
      if (enquirySection) window.setTimeout(() => enquirySection.scrollIntoView({ behavior: 'smooth', block: 'start' }), 250);
    }
  });
});

additionalCapsulesChoices.forEach(choice => {
  choice.addEventListener('change', () => {
    if (choice.value === 'Ne') {
      // Switching back to NE cancels every capsule box selected as an extra.
      const minimum = capsulePackageLimit();
      let remainingPackageBoxes = minimum;
      const packageSelections = new Map();

      selectedCapsules.forEach((qty, name) => {
        const keepQty = Math.min(qty, remainingPackageBoxes);
        if (keepQty > 0) packageSelections.set(name, keepQty);
        remainingPackageBoxes -= keepQty;
      });

      selectedCapsules.clear();
      packageSelections.forEach((qty, name) => selectedCapsules.set(name, qty));
      saveCapsuleSelections();
    }

    updateSelectedCapsuleField();
    if (choice.value === 'Da') {
      const capsuleSection = document.getElementById('kapsule');
      if (capsuleSection) capsuleSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      const enquirySection = document.getElementById('narudzba');
      if (enquirySection) enquirySection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
});

const extraCapsulesDoneButton = document.getElementById('extra-capsules-done');
if (extraCapsulesDoneButton) {
  extraCapsulesDoneButton.addEventListener('click', () => {
    const enquirySection = document.getElementById('narudzba');
    if (enquirySection) enquirySection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

function updateContractEmailField() {
  const required = isCapsuleOnlyOrder();
  if (contractEmailFieldWrap) contractEmailFieldWrap.hidden = !required;
  if (contractEmailField) {
    contractEmailField.required = required;
    if (!required) contractEmailField.value = '';
  }
}

if (topicField) {
  updateContractEmailField();
  topicField.addEventListener('change', () => {
    leaveChangeMode();
    finderPackageLimit = 0;
    updateContractEmailField();
    if ((isCapsuleOnlyOrder() || isOfferQuestion()) && capsuleModelField) {
      // Do not include a previously selected appliance with a capsule-only order or a general question.
      capsuleModelField.selectedIndex = 0;
      const noExtra = document.querySelector('input[name="Dodatne kapsule"][value="Ne"]');
      if (noExtra) noExtra.checked = true;
    }
    selectedCapsules.clear();
    saveCapsuleSelections();
    if (status) status.textContent = '';
    updateSelectedCapsuleField();
  });
}

if (capsuleModelField) {
  capsuleModelField.addEventListener('change', () => {
    finderPackageLimit = 0;
    selectedCapsules.clear();
    saveCapsuleSelections();
    if (status) status.textContent = '';
    updateSelectedCapsuleField();
  });
}

// Do not revive a stale capsule quantity from an earlier visit. Keep saved choices
// only when returning from a capsule detail page, where the query parameter records
// the user's explicit add-to-order action.
const capsuleDetailParams = new URLSearchParams(window.location.search);
const capsuleFromDetail = capsuleDetailParams.get('odaberiKapsulu');
if (capsuleFromDetail) {
  restoreCapsuleSelections();
} else {
  selectedCapsules.clear();
  try { localStorage.removeItem(capsuleSelectionStorageKey); } catch (error) { /* Storage may be unavailable. */ }
}
updateSelectedCapsuleField();

function leaveChangeMode() {
  if (document.body.dataset.customerChangeMode !== 'true') return;
  delete document.body.dataset.customerChangeMode;
  document.getElementById('promjena-kolicine').hidden = true;
  selectedCapsules.clear();
  saveCapsuleSelections();
  updateChangeCapsuleField();
  updateSelectedCapsuleField();
}

function selectCapsulesOnly() {
  leaveChangeMode();
  if (!isCapsuleOnlyOrder()) {
    topicField.value = 'Želim naručiti kapsule';
    topicField.dispatchEvent(new Event('change', {bubbles:true}));
  }
}
document.querySelectorAll('[data-only-capsules]').forEach(link =>
  link.addEventListener('click', selectCapsulesOnly));
document.getElementById('order-choose-capsules').addEventListener('click', leaveChangeMode);
if (capsuleFromDetail || capsuleDetailParams.get('samoKapsule') === '1') {
  selectCapsulesOnly();
  capsuleDetailParams.delete('odaberiKapsulu');
  capsuleDetailParams.delete('samoKapsule');
  const query = capsuleDetailParams.toString();
  history.replaceState(null, '', location.pathname + (query ? '?' + query : '') + '#narudzba');
  requestAnimationFrame(() => document.getElementById('narudzba').scrollIntoView());
}

// First screen: new visitors browse normally; existing customers open the dedicated monthly-quantity form.
(function setupCustomerGateway(){
  const routes = document.querySelectorAll('[data-customer-route]');
  const changeSection = document.getElementById('promjena-kolicine');
  const changeForm = document.getElementById('customer-change-form');
  const changeModel = document.getElementById('change-model');
  routes.forEach(link => link.addEventListener('click', event => {
    if (link.dataset.customerRoute !== 'existing') return;
    event.preventDefault();
    if (changeSection) changeSection.hidden = false;
    // Start a fresh existing-customer selection so choices from the new-customer
    // flow cannot silently fill the requested quantity and bounce the visitor away.
    selectedCapsules.clear();
    saveCapsuleSelections();
    document.body.dataset.customerChangeMode = 'true';
    updateSelectedCapsuleField();
    updateChangeCapsuleField();
    if (changeSection) {
      changeSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.setTimeout(() => {
        const firstField = changeForm && changeForm.querySelector('input:not([type="hidden"])');
        if (firstField) firstField.focus({ preventScroll: true });
      }, 400);
    }
  }));
  const chooseCapsules = document.getElementById('change-choose-capsules');
  if (chooseCapsules) chooseCapsules.addEventListener('click', () => {
    const quantity = document.getElementById('change-quantity');
    const status = document.getElementById('customer-change-status');
    if (document.body.dataset.customerChangeMode !== 'true') {
      selectedCapsules.clear();
      saveCapsuleSelections();
      updateSelectedCapsuleField();
    }
    // Keep capsule choices when the customer returns to the gallery.
    // Clearing here made it impossible to add or adjust varieties over multiple visits.
    document.body.dataset.customerChangeMode = 'true';
    updateChangeCapsuleField();
    if (!changeModel || !changeModel.value || !quantity || !quantity.value) {
      if (status) status.textContent = 'Odaberite aparat i mjesečnu količinu u obrascu prije odabira kapsula.';
    } else if (status) {
      status.textContent = '';
    }
    const gallery = document.getElementById('kapsule');
    if (gallery) gallery.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
})();
 
/* Interactive appliance finder with capsule-use estimate and recommendation rules. */
(function setupApplianceFinder(){
  const finder = document.getElementById('appliance-finder');
  if (!finder) return;
  const steps = Array.from(finder.querySelectorAll('[data-finder-step]'));
  const result = document.getElementById('finder-result');
  const progressLabel = document.getElementById('finder-progress-label');
  const progressFill = document.getElementById('finder-progress-fill');
  const statusMessage = document.getElementById('finder-status');
  const resultTitle = document.getElementById('finder-result-title');
  const resultCopy = document.getElementById('finder-result-copy');
  const resultTag = document.getElementById('finder-result-tag');
  const resultFacts = document.getElementById('finder-result-facts');
  const resultButton = result.querySelector('.finder-result-button');
  const resultModels = document.getElementById('finder-result-models');
  const peopleInput = document.getElementById('finder-people-count');
  const monthlyEstimate = document.getElementById('finder-monthly-estimate');
  const boxEstimate = document.getElementById('finder-box-estimate');
  let activeStep = 1;
  const useLabels = {home:'za dom', apartment:'za apartman', office:'za ured ili poslovni prostor'};
  const models = {
    mini:{name:'LB 1300C Soul',modelValue:'Lavazza LB 1300C Soul',quantity:'Preporučena količina prema vodiču',tag:'Za espresso i crnu kavu',facts:['Kompaktan format','Za espresso i crnu kavu','Bez sustava za mliječne napitke']},
    milk:{name:'LB 2600 Magystra',modelValue:'Lavazza LB 2600 Magystra',quantity:'Preporučena količina prema vodiču',tag:'Za mliječne napitke i veće potrebe',facts:['Za espresso i mliječne napitke','Spremnik za vodu od 3,6 l','Spremnik za iskorištene kapsule do 25 kapsula']}
  };
  function answer(name){const chosen=finder.querySelector(`input[name="${name}"]:checked`);return chosen?chosen.value:'';}
  function people(){const n=Number.parseInt(peopleInput.value,10);return Number.isFinite(n)?Math.min(500,Math.max(1,n)):1;}
  function packageText(boxes) {
    return (boxes * 100).toLocaleString('hr-HR') + ' kapsula (' + boxes + ' ' + boxWordHr(boxes) + ')';
  }
  function estimate(){
    const count = people(), monthly = count * 40;
    const drinks = answer('finder-drinks');
    // Keep the reserve box on exact multiples except at the form's upper limit.
    const boxes = monthly === maxOnlineBoxes * 100 ? maxOnlineBoxes : Math.floor(monthly / 100) + 1;
    const mini = Math.max(boxes, 2), milk = Math.max(boxes, 4);
    const large = monthly > maxOnlineBoxes * 100;
    monthlyEstimate.textContent = monthly.toLocaleString('hr-HR') + ' kapsula mjesečno';
    if (large) boxEstimate.textContent = 'Ponuda po dogovoru';
    else if (drinks === 'black') boxEstimate.textContent = packageText(mini);
    else if (drinks === 'milk' || mini === milk) boxEstimate.textContent = packageText(milk);
    else boxEstimate.textContent = 'Soul ' + packageText(mini) + ' · Magystra ' + packageText(milk);
    return {count, monthly, mini, milk, large};
  }
  function showStep(step){activeStep=step;if(step===3)estimate();steps.forEach(item=>{item.hidden=Number(item.dataset.finderStep)!==step;});result.hidden=true;statusMessage.textContent='';progressLabel.textContent=`Korak ${step} od ${steps.length}`;progressFill.style.width=`${(step/steps.length)*100}%`;}
  function setModelButton(button,model,quantity){button.dataset.model=model.modelValue;button.dataset.quantity=quantity;button.setAttribute('aria-label',`Odaberi aparat ${model.name}`);}
  function showRecommendation(){
    const use=answer('finder-use'),drinks=answer('finder-drinks');
    if(!use||!drinks){statusMessage.textContent='Odaberite odgovor prije prikaza preporuke.';return;}
    const e=estimate();
    let key='',showBoth=false,tag='',copy='';
    if(drinks==='black'){key='mini';tag='Preporuka prema vašim željama';copy=`Budući da želite samo espresso i crnu kavu, preporučujemo LB 1300C Soul ${useLabels[use]}. Veća potrošnja kapsula ne isključuje ovaj model ako ne trebate mliječne napitke.`;}
    else if(drinks==='milk'){key='milk';tag='Preporuka prema vašim željama';copy=`Budući da želite i mliječne napitke, preporučujemo Lavazza LB 2600 Magystra ${useLabels[use]}.`;}
    else if(e.count>3||e.monthly>=400){key='milk';showBoth=true;tag='Naš savjet: Lavazza LB 2600 Magystra';copy=`Za više od 3 osobe praktičniji može biti Lavazza LB 2600 Magystra zbog većeg spremnika za vodu i kapaciteta za iskorištene kapsule. Od 400 kapsula mjesečno naviše posebno preporučujemo ovaj model. Ipak, konačan izbor je vaš.`;}
    else {showBoth=true;tag='Usporedite oba modela';copy=`Budući da još niste odlučili koje napitke želite, usporedite oba aparata i odaberite onaj koji vam više odgovara.`;}
    const model=key?models[key]:null;
    resultTag.textContent=tag;resultTitle.textContent=showBoth?'Koji aparat vam više odgovara?':`Lavazza ${model.name}`;resultCopy.textContent=copy;
    const facts = ['Procijenjena potrošnja ' + e.monthly.toLocaleString('hr-HR') + ' kapsula mjesečno'];
    if (e.large) facts.push('Količina po dogovoru');
    else if (showBoth) facts.push('Soul · ' + packageText(e.mini), 'Magystra · ' + packageText(e.milk));
    else facts.push('Preporučena količina ' + packageText(e[key]));
    facts.push('Broj osoba ' + e.count);
    if (!showBoth) facts.push(...model.facts);
    resultFacts.replaceChildren();
    facts.forEach(fact => {
      const li = document.createElement('li');
      li.textContent = fact;
      resultFacts.append(li);
    });
    document.getElementById('finder-large-order').hidden = !e.large;
    resultModels.hidden = !showBoth || e.large;
    resultButton.hidden = showBoth || e.large;
    const quantity = boxes => (boxes * 100) + ' kapsula mjesečno (preporuka vodiča)';
    if (!e.large && !showBoth) setModelButton(resultButton, model, quantity(e[key]));
    if (!e.large && showBoth) resultModels.querySelectorAll('.finder-model-button').forEach(button => {
      const id = button.dataset.model.includes('2600') ? 'milk' : 'mini';
      setModelButton(button, models[id], quantity(e[id]));
    });
    steps.forEach(item=>{item.hidden=true;});result.hidden=false;statusMessage.textContent='';progressLabel.textContent='Preporuka je spremna';progressFill.style.width='100%';resultTitle.focus({preventScroll:true});
  }
  finder.querySelectorAll('[data-finder-next]').forEach(button=>button.addEventListener('click',()=>{const current=steps.find(item=>Number(item.dataset.finderStep)===activeStep);if(!current||!current.querySelector('input[type="radio"]:checked')){statusMessage.textContent='Odaberite jednu opciju za nastavak.';return;}showStep(Number(button.dataset.finderNext));}));
  finder.querySelectorAll('[data-finder-prev]').forEach(button=>button.addEventListener('click',()=>showStep(Number(button.dataset.finderPrev))));
  document.getElementById('finder-show-result')?.addEventListener('click',showRecommendation);
  document.getElementById('finder-people-minus')?.addEventListener('click',()=>{peopleInput.value=String(Math.max(1,people()-1));estimate();});
  document.getElementById('finder-people-plus')?.addEventListener('click',()=>{peopleInput.value=String(Math.min(500,people()+1));estimate();});
  peopleInput?.addEventListener('input',estimate);
  peopleInput?.addEventListener('change',()=>{peopleInput.value=String(people());estimate();});
  document.getElementById('finder-restart')?.addEventListener('click',()=>{finder.querySelectorAll('input[type="radio"]').forEach(input=>{input.checked=false;});peopleInput.value='1';estimate();resultModels.hidden=true;resultButton.hidden=false;showStep(1);});
  estimate();showStep(1);
})();
 
 
/* Native page scrolling; only in-page actions use the browser's gentle smooth-scroll behavior. */


/* Mobile-specific scroll effects: lightweight reveal and subtle portrait hero parallax. */
(function setupMobileScrollEffects(){
  const mobile = window.matchMedia('(max-width:700px)');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!mobile.matches) return;

  const revealTargets = Array.from(document.querySelectorAll('.model-card, .capsule-card, #kako-radi .steps article'));
  if ('IntersectionObserver' in window && !reduceMotion.matches) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, {threshold:0.12, rootMargin:'0px 0px -36px 0px'});

    const groups = [
      Array.from(document.querySelectorAll('.model-card')),
      Array.from(document.querySelectorAll('.capsule-card')),
      Array.from(document.querySelectorAll('#kako-radi .steps article'))
    ];
    groups.forEach(group => group.forEach((element,index) => {
      element.classList.add('mobile-reveal');
      element.style.setProperty('--mobile-reveal-delay', Math.min(index,3) * 55 + 'ms');
      observer.observe(element);
    }));
  }

})();


function refreshCustomerChangeButtons(){
  const form = document.getElementById('customer-change-form');
  if (!form) return;
  const chooseButton = document.getElementById('change-choose-capsules');
  const submitButton = form.querySelector('button[type="submit"]');
  const quantity = document.getElementById('change-quantity');
  const capsuleVarieties = document.getElementById('change-capsule-varieties');
  const selectedBoxes = Array.from(selectedCapsules.values()).reduce((sum, qty) => sum + qty, 0);
  const sameQuantity = !!(quantity && quantity.value === 'same');
  const targetBoxes = Number(quantity && quantity.value) / 100;

  if (chooseButton) {
    const hasCapsules = selectedBoxes > 0 && !!(capsuleVarieties && capsuleVarieties.value.trim());
    chooseButton.classList.toggle('is-ready', hasCapsules);
    chooseButton.style.setProperty('background-color', hasCapsules ? '#003da5' : '#8a8f98', 'important');
    chooseButton.style.setProperty('border-color', hasCapsules ? '#003da5' : '#8a8f98', 'important');
    chooseButton.style.setProperty('color', '#fff', 'important');
  }

  const fieldsReady = Array.from(form.querySelectorAll('[required]')).every(field =>
    !field.disabled && field.checkValidity()
  );
  const capsuleSelectionReady = sameQuantity
    ? selectedBoxes > 0
    : Number.isFinite(targetBoxes) && targetBoxes > 0 && selectedBoxes === targetBoxes;
  const ready = fieldsReady && capsuleSelectionReady &&
    !!(capsuleVarieties && capsuleVarieties.value.trim());
  if (submitButton) {
    submitButton.classList.toggle('is-ready', ready);
    submitButton.style.setProperty('background-color', ready ? '#003da5' : '#8a8f98', 'important');
    submitButton.style.setProperty('border-color', ready ? '#003da5' : '#8a8f98', 'important');
    submitButton.style.setProperty('color', '#fff', 'important');
  }
}

function updateChangeCapsuleField(){
  const capsuleVarieties = document.getElementById('change-capsule-varieties');
  const quantity = document.getElementById('change-quantity');
  const capsuleNote = document.getElementById('change-capsule-note');
  if (!capsuleVarieties) return;
  const selectedBoxes = Array.from(selectedCapsules.values()).reduce((sum, qty) => sum + qty, 0);
  capsuleVarieties.value = selectedBoxes
    ? Array.from(selectedCapsules, ([name, qty]) => qty > 1 ? name + ' × ' + qty : name).join(', ')
    : '';
  const sameQuantity = !!(quantity && quantity.value === 'same');
  const targetBoxes = Number(quantity && quantity.value) / 100;
  if (capsuleNote && sameQuantity) {
    capsuleNote.textContent = selectedBoxes
      ? 'Odabrane vrste kapsula za promjenu; količina ostaje ista.'
      : 'Količina ostaje ista. U galeriji odaberite željene vrste kapsula.';
  } else if (capsuleNote && targetBoxes > 0) {
    capsuleNote.textContent = selectedBoxes < targetBoxes
      ? 'Odabrano ' + (selectedBoxes * 100) + ' od ' + (targetBoxes * 100) + ' kapsula. Odaberite još ' + ((targetBoxes - selectedBoxes) * 100) + ' kapsula u galeriji.'
      : 'Odabir kapsula je popunjen za željenu mjesečnu količinu.';
  } else if (capsuleNote) {
    capsuleNote.textContent = 'Odaberite vrste kapsula u galeriji. Svaki klik dodaje jednu kutiju od 100 kapsula.';
  }
  updateCapsuleButtonFeedback();
  refreshCustomerChangeButtons();
}


/* Existing customers can request a monthly capsule quantity change. */
(function setupCustomerQuantityChange(){
  const form = document.getElementById('customer-change-form');
  const model = document.getElementById('change-model');
  const newModel = document.getElementById('change-new-model');
  const quantity = document.getElementById('change-quantity');
  const note = document.getElementById('change-quantity-note');
  const status = document.getElementById('customer-change-status');
  const capsuleVarieties = document.getElementById('change-capsule-varieties');
  const capsuleNote = document.getElementById('change-capsule-note');
  const chooseCapsules = document.getElementById('change-choose-capsules');
  if (!form || !model || !quantity) return;

  const minimums = {
    'Lavazza LB 1300C Soul': 200,
    'Lavazza LB 2600 Magystra': 400
  };
  function effectiveModel(){
    const currentModel = model.value;
    const requestedModel = newModel && newModel.value;
    // The stable "same" option explicitly means keep the current appliance.
    if (requestedModel === 'same') return currentModel;
    return requestedModel && Object.prototype.hasOwnProperty.call(minimums, requestedModel)
      ? requestedModel
      : currentModel;
  }
  // Quantity choices are rendered in index.html, not rebuilt by JavaScript.
  // This avoids mobile native-select bugs when options are dynamically replaced.
  function configure(){
    const targetModel = effectiveModel();
    const minimum = minimums[targetModel];
    const previousQuantity = quantity.value;
    const isSwitching = !!(newModel && newModel.value && newModel.value !== 'same' && newModel.value !== model.value);
    Array.from(quantity.options).forEach(option => {
      const amount = Number(option.value);
      if (option.value === 'same') {
        // When switching appliances, the current monthly quantity is unknown.
        // Require an explicit quantity so the new model's minimum is enforced.
        option.disabled = isSwitching;
        option.hidden = false;
      } else if (option.value && Number.isFinite(amount)) {
        option.disabled = !minimum || amount < minimum;
        option.hidden = !!minimum && amount < minimum;
      }
    });
    quantity.disabled = !minimum;
    if (!minimum) {
      quantity.value = '';
      if (note) note.textContent = 'Najprije odaberite aparat u polju „Vaš aparat”.';
      return;
    }
    if (previousQuantity && previousQuantity !== 'same' && Number(previousQuantity) < minimum) {
      quantity.value = '';
    }
    if (note) note.textContent = (newModel && newModel.value === 'same' ? 'Aparat ostaje isti. ' : '') +
      'Minimalno ' + minimum + ' kapsula mjesečno za ' + (isSwitching ? 'novi odabrani aparat' : 'odabrani aparat') +
      '. Količine su u koracima od 100 kapsula.' +
      (isSwitching ? ' Pri promjeni aparata odaberite konkretnu količinu; opcija „Bez promjene količine” nije dostupna jer se postojeća količina ne može provjeriti.' : '');
  }
  function configureNewModel(){
    if (!newModel) return;
    // Keep a stable set of native <option> elements. Replacing the options each
    // time the current model changes can make mobile browser pickers lose taps
    // or reset their selected value.
    const options = Array.from(newModel.options);
    const placeholder = options.find(option => option.value === '');
    const same = options.find(option => option.value === 'same');
    const soul = options.find(option => option.value === 'Lavazza LB 1300C Soul');
    const lb2600 = options.find(option => option.value === 'Lavazza LB 2600 Magystra');
    const current = model.value;
    if (placeholder) placeholder.textContent = current
      ? 'Odaberite ostanak ili novi aparat'
      : 'Najprije odaberite svoj aparat';
    if (same) same.textContent = 'Bez promjene aparata';
    if (soul) soul.textContent = current === soul.value
      ? 'Trenutačni aparat: Lavazza LB 1300C Soul'
      : 'Novi aparat: Lavazza LB 1300C Soul';
    if (lb2600) lb2600.textContent = current === lb2600.value
      ? 'Trenutačni aparat: Lavazza LB 2600 Magystra'
      : 'Novi aparat: Lavazza LB 2600 Magystra';
    newModel.disabled = false;
    // Do not silently select a model. Preserve a user's explicit choice.
    if (newModel.value === current && current) newModel.value = 'same';
  }
  function clearCapsuleChoices(){
    selectedCapsules.clear();
    saveCapsuleSelections();
    updateChangeCapsuleField();
    if (status) status.textContent = '';
  }
  const refreshMachineOptions = () => {
    configureNewModel();
    configure();
    clearCapsuleChoices();
  };
  // Native select controls on mobile/tablet may emit both input and change.
  // Rebuilding dependent selects twice can erase the user's choice, so react
  // to the committed selection only.
  model.addEventListener('change', refreshMachineOptions);
  if (newModel) {
    const refreshNewMachine = () => {
      // Choosing "Bez promjene aparata" must keep the quantity/capsule-change
      // selector available for the existing appliance.
      const keepingCurrent = newModel.value === 'same';
      if (!keepingCurrent) quantity.value = '';
      configure();
      if (keepingCurrent && model.value && minimums[model.value]) {
        quantity.disabled = false;
        if (note) note.textContent = 'Aparat ostaje isti. Odaberite novu mjesečnu količinu ili samo promjenu vrste kapsula.';
      }
      clearCapsuleChoices();
      refreshCustomerChangeButtons();
    };
    newModel.addEventListener('change', refreshNewMachine);
  }
  quantity.addEventListener('change', () => {
    const minimum = minimums[effectiveModel()];
    const selectedAmount = Number(quantity.value);
    // A browser's native select must never retain a quantity below the
    // effective appliance's minimum, even if a disabled option is tapped.
    if (quantity.value && quantity.value !== 'same' &&
        (!Number.isFinite(selectedAmount) || selectedAmount < minimum || selectedAmount % 100 !== 0)) {
      quantity.value = '';
      if (status) status.textContent = 'Za LB2600 najmanja je količina 400 kapsula (4 kutije), a za LB 1300C Soul 200 kapsula (2 kutije) mjesečno. Odaberite dopuštenu količinu.';
      configure();
    }
    clearCapsuleChoices();
    refreshCustomerChangeButtons();
  });
  form.addEventListener('input', refreshCustomerChangeButtons);
  form.addEventListener('change', refreshCustomerChangeButtons);
  configureNewModel();
  configure();
  updateChangeCapsuleField();
  form.addEventListener('invalid', event => {
    if (status) {
      status.hidden = false;
      status.textContent = 'Ispunite sva obavezna polja označena zvjezdicom (*).';
    }
  }, true);
  form.addEventListener('submit', event => {
    if (status) status.hidden = false;
    const minimum = minimums[effectiveModel()];
    const sameQuantity = quantity.value === 'same';
    const amount = Number(quantity.value);
    const selectedBoxes = Array.from(selectedCapsules.values()).reduce((sum, qty) => sum + qty, 0);
    const isSwitching = !!(newModel && newModel.value && newModel.value !== 'same' && newModel.value !== model.value);
    if ((sameQuantity && isSwitching) || (!sameQuantity && (!minimum || !Number.isFinite(amount) || amount < minimum || amount % 100 !== 0))) {
      event.preventDefault();
      if (status) status.textContent = sameQuantity && isSwitching
        ? 'Pri promjeni aparata odaberite konkretnu mjesečnu količinu koja zadovoljava minimum novog aparata.'
        : 'Odaberite valjanu mjesečnu količinu za odabrani aparat.';
      quantity.focus();
      return;
    }
    if (((sameQuantity ? selectedBoxes < 1 : selectedBoxes !== amount / 100) || !capsuleVarieties || !capsuleVarieties.value.trim())) {
      event.preventDefault();
      updateChangeCapsuleField();
      if (status) status.textContent = 'Odaberite vrste kapsula za cijelu odabranu mjesečnu količinu.';
      if (capsuleVarieties) capsuleVarieties.focus();
      return;
    }
    if (status) status.textContent = 'Zahtjev se šalje…';
  });
  const params = new URLSearchParams(window.location.search);
  if (params.has('promjena-poslana')) {
    const section = document.getElementById('promjena-kolicine');
    if (section) {
      section.hidden = false;
      document.body.dataset.customerChangeMode = 'true';
    }
    if (status) {
      status.textContent = 'Poruka je uspješno poslana!';
      status.hidden = false;
    }
    params.delete('promjena-poslana');
    const query = params.toString();
    window.history.replaceState({}, document.title, window.location.pathname + (query ? '?' + query : '') + window.location.hash);
    if (section) window.requestAnimationFrame(() => section.scrollIntoView({ behavior: 'auto', block: 'start' }));
  }
})();




(function handleCustomerRouteMode(){
  document.querySelectorAll('[data-customer-route="new"]').forEach(link => link.addEventListener('click', () => {
    leaveChangeMode();
    const section = document.getElementById('promjena-kolicine');
    if (section) section.hidden = true;
  }));
})();


// Keep button readiness aligned with the actual capsule selection state and required fields.
(function refreshOrderSubmitReadiness(){
  const form = document.getElementById('order-form');
  if (!form) return;
  const button = form.querySelector('button[type="submit"]');
  const name = document.getElementById('name');
  const phone = document.getElementById('phone');
  const email = document.getElementById('email');
  const customerType = document.getElementById('customer-type');
  const topic = document.getElementById('topic');
  const model = document.getElementById('model');
  let refreshQueued = false;

  function refreshButton(){
    refreshQueued = false;
    const contactFields = [
      [name, 'Ime i prezime / ime firme'],
      [phone, 'Broj telefona'],
      [email, 'E-mail (provjerite format adrese)'],
      [customerType, 'Ponuda za'],
      [topic, 'Vrsta upita']
    ];
    const missing = contactFields
      .filter(([field]) => !field || !field.checkValidity())
      .map(([, label]) => label);

    const applianceOrder = !!(topic && topic.value === 'Želim aparat uz mjesečnu kupnju kapsula');
    if (isCapsuleOnlyOrder()) {
      const total = Array.from(selectedCapsules.values()).reduce((sum, n) => sum + n, 0);
      if (total < 2 || total > maxOnlineBoxes || document.body.dataset.customerChangeMode === 'true')
        missing.push('odabrati 2 do 20 kutija kapsula');
    }
    if (applianceOrder) {
      // Read the model directly from the visible form; the separate capsule
      // guide's model selector may not have been used.
      const selectedModel = String(model && model.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      const minimum = selectedModel.includes('LB1300') ? 2
        : selectedModel.includes('LB2600') ? 4 : 0;
      const selectedCount = Array.from(selectedCapsules.values()).reduce((sum, qty) => sum + qty, 0);
      if (!model || !model.value || !model.checkValidity() || minimum === 0) {
        missing.push('odabrati aparat');
      }
      if (minimum > 0 && selectedCount < minimum) {
        missing.push('odabrati najmanje ' + minimum + ' kutije kapsula (trenutno: ' + selectedCount + ')');
      }
    }
    const ready = missing.length === 0;

    if (button) {
      const color = ready ? '#003da5' : '#8a8f98';
      button.classList.toggle('is-ready', ready);
      button.style.setProperty('background-color', color, 'important');
      button.style.setProperty('background', color, 'important');
      button.style.setProperty('border-color', color, 'important');
      button.style.setProperty('color', '#fff', 'important');
      button.setAttribute('aria-disabled', ready ? 'false' : 'true');
      button.title = ready
        ? 'Sve je ispunjeno — upit je spreman za slanje'
        : 'Pogledajte poruku ispod gumba kako biste vidjeli što nedostaje';
    }
  }

  function queueRefresh(){
    if (refreshQueued) return;
    refreshQueued = true;
    window.setTimeout(refreshButton, 60);
  }

  ['input','change','focusout'].forEach(type => form.addEventListener(type, queueRefresh, true));
  document.addEventListener('zfk:capsules-updated', refreshButton);
  document.addEventListener('click', queueRefresh, true);
  document.addEventListener('pointerup', queueRefresh, true);
  document.addEventListener('touchend', queueRefresh, { passive: true, capture: true });
  window.addEventListener('pageshow', queueRefresh);
  window.addEventListener('resize', queueRefresh);
  window.addEventListener('orientationchange', queueRefresh);
  document.addEventListener('visibilitychange', queueRefresh);
  queueRefresh();
})();

/* Submit both ZFK forms through the secure server endpoint. */
(function setupSecureSubmission(){
  const forms = [document.getElementById('order-form'), document.getElementById('customer-change-form')].filter(Boolean);
  forms.forEach(form => {
    let inFlight = false;
    let lastFingerprint = null;
    let submissionId = null;
    const storageKey = 'zfk-production-submission-v1:' + form.id;
    const retryWindow = 23 * 60 * 60 * 1000;
    let submissionCreatedAt = 0;
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
      if (saved && /^[0-9a-f]{64}$/.test(saved.fingerprint) && /^[0-9a-f-]{36}$/.test(saved.id) && Date.now() >= saved.createdAt && Date.now() - saved.createdAt < retryWindow) {
        lastFingerprint = saved.fingerprint;
        submissionId = saved.id;
        submissionCreatedAt = saved.createdAt;
      }
    } catch { /* Storage unavailable: retain in-memory protection. */ }
    form.setAttribute('method', 'POST');
    form.setAttribute('action', '/api/customer-request');
    form.addEventListener('submit', async event => {
      if (event.defaultPrevented) return;
      event.preventDefault();
      if (inFlight) return;
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      const isExisting = form.id === 'customer-change-form';
      const statusElement = document.getElementById(isExisting ? 'customer-change-status' : 'status');
      const successElement = isExisting ? statusElement : document.getElementById('success-message');
      const submitButton = form.querySelector('button[type="submit"]');
      const originalButtonText = submitButton ? submitButton.innerHTML : '';
      const subjectField = form.querySelector('input[name="subject"]');
      if (subjectField) {
        const submittedAt = new Date();
        const timestamp = submittedAt.toLocaleString('hr-HR', { dateStyle: 'short', timeStyle: 'medium' });
        subjectField.value = (isExisting ? 'ZFK — Zahtjev postojećeg korisnika' : 'ZFK — Novi upit') + ' — ' + timestamp + ' — #' + Date.now();
      }

      if (statusElement) {
        statusElement.hidden = false;
        statusElement.textContent = isExisting ? 'zahtjev se šalje…' : 'upit se šalje…';
      }
      if (submitButton) {
        submitButton.disabled = true;
        submitButton.setAttribute('aria-busy', 'true');
      }

      inFlight = true;
      let savedInSupabase = false;
      try {
        const payload = { turnstile_token: '' };
        if (form.querySelector('[name="botcheck"]')?.checked) throw new Error('Sigurnosna provjera nije potvrđena.');
        const fields = Object.fromEntries(new FormData(form));
        delete fields['cf-turnstile-response'];
        delete fields.subject;
        const canonical = JSON.stringify(Object.entries(fields).sort(([a],[b]) => a.localeCompare(b)));
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
        const fingerprint = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
        if (fingerprint !== lastFingerprint || !submissionId || Date.now() - submissionCreatedAt >= retryWindow) {
          submissionId = crypto.randomUUID();
          lastFingerprint = fingerprint;
          submissionCreatedAt = Date.now();
        }
        try {
          sessionStorage.setItem(storageKey, JSON.stringify({fingerprint, id: submissionId, createdAt: submissionCreatedAt}));
        } catch { /* Storage unavailable: retain in-memory protection. */ }
        payload.turnstile_token = form.querySelector('[name="cf-turnstile-response"]')?.value || '';
        if (!payload.turnstile_token) {
          throw new Error('Molimo dovršite Cloudflare sigurnosnu provjeru prije slanja.');
        }
        // Submit to the secure server endpoint.
        const verificationResponse = await fetch('/api/customer-request', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: payload.turnstile_token, kind: isExisting ? 'existing' : 'new', fields, submission_id: submissionId })
        });
        const verification = await verificationResponse.json().catch(() => null);
        if (!verification) throw new Error('Slanje upita nije potvrđeno. Pokušajte ponovno.');
        if (!verificationResponse.ok || verification.success !== true || verification.email_sent !== true) {
          throw new Error(verification.message || 'Sigurnosna provjera ili slanje e-maila nije potvrđeno.');
        }
        if (statusElement) {
          statusElement.hidden = false;
          statusElement.textContent = verification.duplicate === true ? 'Vaš upit već je zaprimljen. Nije ga potrebno ponovno slati.' : verification.database_saved === true ? 'Vaš upit je uspješno zaprimljen.' : 'Vaš upit je zaprimljen putem e-maila. Nije ga potrebno ponovno slati.';
        }
        if (submitButton) {
          submitButton.disabled = false;
          submitButton.removeAttribute('aria-busy');
        }
        if (window.turnstile) {
          const widget = form.querySelector('.cf-turnstile');
          if (widget) { try { window.turnstile.reset(widget); } catch (resetError) { console.warn('Turnstile reset:', resetError); } }
        }
        return;
      } catch (error) {
        if (window.turnstile) {
          const widget = form.querySelector('.cf-turnstile');
          if (widget) { try { window.turnstile.reset(widget); } catch (resetError) { console.warn('Turnstile reset:', resetError); } }
        }
        if (statusElement) {
          if (savedInSupabase || error.savedInSupabase) {
            statusElement.textContent = 'Zahtjev je spremljen u evidenciju, ali e-mail nije potvrđen. Nemojte slati obrazac ponovno; javite nam se na zagrebfinakava@proton.me kako bismo izbjegli duplikat.';
          } else {
            statusElement.textContent = 'Zahtjev nije uspješno spremljen i poslan. ' + (error.message || 'Provjerite internetsku vezu i pokušajte ponovno.');
          }
        }
        if (submitButton && !(savedInSupabase || error.savedInSupabase)) {
          submitButton.disabled = false;
          submitButton.innerHTML = originalButtonText;
          submitButton.removeAttribute('aria-busy');
        } else if (submitButton) {
          submitButton.innerHTML = 'Zahtjev spremljen — provjerite e-mail';
          submitButton.setAttribute('aria-label', 'Zahtjev spremljen, ali slanje e-maila nije potvrđeno');
        }
      } finally {
        inFlight = false;
      }
    });
  });
})();

// Load the verification script once, when a form approaches the viewport.
(function setupInquiryForms() {
  let loading = false;
  function loadVerification() {
    if (loading || window.turnstile) return;
    loading = true;
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
    script.async = true;
    script.onerror = () => {
      loading = false;
      script.remove();
      document.querySelectorAll('.turnstile-field .form-note').forEach(note => {
        note.textContent = 'Provjera se nije učitala. Pokušajte ponovno ili pišite na zagrebfinakava@proton.me.';
      });
    };
    script.onload = () => document.querySelectorAll('.turnstile-field .form-note').forEach(note => {
      note.textContent = 'Dovršite sigurnosnu provjeru prije slanja upita.';
    });
    document.head.append(script);
  }
  const observer = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) loadVerification();
  }, {rootMargin:'550px'});
  for (const [id,kind] of [['order-form','new'],['customer-change-form','existing']]) {
    const form = document.getElementById(id);
    if (!form) continue;
    if (observer) observer.observe(form);
    else loadVerification();
    form.addEventListener('focusin', loadVerification);
    let started = false;
    form.addEventListener('input', event => {
      if (!event.isTrusted || started || !event.target.matches('input:not([type=hidden]),textarea,select')) return;
      started = true;
      fetch('/api/form-start?kind=' + kind, {
        method:'POST',credentials:'omit',keepalive:true,referrerPolicy:'same-origin'
      }).catch(() => {});
    });
  }
})();
