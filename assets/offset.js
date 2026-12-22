import { timestamp } from '../core.js';

const form = document.querySelector('#offset-form');
const current = form.querySelector('#current-time');
const desired = form.querySelector('#desired-time');
const result = form.querySelector('output');

function updateOffset() {
  try {
    const milliseconds = timestamp(desired.value) - timestamp(current.value);
    if (!Number.isSafeInteger(milliseconds)) throw new RangeError();
    result.value = Math.abs(milliseconds) > 86400000
      ? 'Choose an offset between -86400 and 86400 seconds.'
      : String(milliseconds / 1000);
  } catch {
    result.value = 'Invalid timestamp value.';
  }
}

form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('input', updateOffset);
form.hidden = false;
