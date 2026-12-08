import { defaults, dimensions, MAX_BAYS, parameterLimits } from './geometry.js';
import { controlLabels, profiles } from './presentation.js';
import { drawElevation } from './elevation.js';
import { setupScene } from './scene.js';
import './style.css';

const $ = selector => document.querySelector(selector);
const params = { ...defaults };
let normalized = false;
let bayCount = 1;
const bayInput = $('#bay-count');
const archSelect = $('#convergence-arch');
const convergence = $('#convergence');
const elevation = { svg: $('#plot'), note: $('#plot-note'), legend: $('#legend') };
const scene = setupScene({
  viewport: $('#viewport'),
  viewButtons: document.querySelectorAll('[data-view]'),
  websInput: $('#webs'),
  masonryInput: $('#masonry'),
}, params, bayCount);

function applyBayCount(count) {
  if (count === bayCount) return;
  bayCount = count;
  $('#bay-badge').textContent = count === 1 ? 'SINGLE NAVE BAY' : `${count} NAVE BAYS`;
  scene?.setBayCount(count);
}

bayInput.addEventListener('input', () => {
  if (bayInput.validity.valid && Number.isInteger(bayInput.valueAsNumber)) applyBayCount(bayInput.valueAsNumber);
});
bayInput.addEventListener('change', () => {
  const value = bayInput.valueAsNumber;
  const count = Number.isFinite(value) ? Math.max(1, Math.min(MAX_BAYS, Math.round(value))) : bayCount;
  bayInput.value = count;
  applyBayCount(count);
});

function drawPlot() {
  drawElevation(elevation, params, { normalized, selectedArch: archSelect.value });
}

function refreshConvergence() {
  const key = archSelect.value;
  const percent = params[`${key}Hold`];
  const { lead } = dimensions(key, params);
  convergence.value = percent;
  $('#convergence-value').value = `${percent}% · ${lead.toFixed(2)} m`;
}

function refresh() {
  for (const key of Object.keys(parameterLimits)) {
    $(`#${key}`).value = params[key];
    $(`#${key}-value`).value = `${params[key].toFixed(2)} m`;
  }
  refreshConvergence();
  drawPlot();
  scene?.updateGeometry(params);
}

$('#sliders').innerHTML = Object.entries(parameterLimits).map(([key, [min, max]]) => `<div class="slider"><label for="${key}">${controlLabels[key]}</label><output id="${key}-value" for="${key}"></output><input type="range" id="${key}" min="${min}" max="${max}" step="0.05"></div>`).join('');
for (const key of Object.keys(parameterLimits)) $(`#${key}`).addEventListener('input', e => { params[key] = Number(e.target.value); refresh(); });
archSelect.innerHTML = profiles.map(({ key, label }) => `<option value="${key}">${label}</option>`).join('');
archSelect.value = 'clerestory';
archSelect.addEventListener('change', () => { refreshConvergence(); drawPlot(); });
convergence.addEventListener('input', e => {
  params[`${archSelect.value}Hold`] = Number(e.target.value);
  refresh();
});
$('#reset').addEventListener('click', () => {
  Object.assign(params, defaults);
  bayInput.value = 1;
  applyBayCount(1);
  refresh();
});
const modeButtons = document.querySelectorAll('[data-mode]');
for (const button of modeButtons) button.addEventListener('click', () => {
  normalized = button.dataset.mode === 'normalized';
  for (const peer of modeButtons) peer.setAttribute('aria-pressed', peer === button);
  drawPlot();
});
refresh();
