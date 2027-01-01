// Nurse Clinical Drug Calculator App (간호 약물 계산기)
// Features 4 clinically verified modes, sleek Liquid Glass numeric steppers,
// modern Liquid Glass custom unit dropdowns, and reactive pastel 3D background objects.

import {
  calcIvFlowRate,
  calcDosage,
  calcWeightDose,
  calcContinuousInfusion,
  INFUSION_PRESETS,
  formatNum
} from '../medcalc-formulas.js';
import { MedCalcPastel3DScene } from '../medcalc-scene.js';
import { RollingNumber } from '../num-motion.js';

const MODES = [
  { id: 'iv', label: '수액 속도' },
  { id: 'dose', label: '약물 용량' },
  { id: 'weight', label: '체중 용량' },
  { id: 'infusion', label: '지속 주입' }
];

const RATE_UNITS = ['mcg/kg/min', 'mcg/min', 'mg/hr', 'unit/hr'];

const MINUS_SVG = `<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3.5" y1="8" x2="12.5" y2="8"/></svg>`;
const PLUS_SVG = `<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="8" y1="3.5" x2="8" y2="12.5"/><line x1="3.5" y1="8" x2="12.5" y2="8"/></svg>`;
const CHEVRON_SVG = `<svg class="med-select-chevron" width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 6 8 10 12 6"/></svg>`;

function renderStepper(bindKey, { step = 1 } = {}) {
  return `
    <div class="med-stepper" data-stepper="${bindKey}" data-step="${step}">
      <button type="button" class="med-step-btn" data-step-dir="-1" aria-label="값 줄이기">${MINUS_SVG}</button>
      <input
        type="number"
        inputmode="decimal"
        step="any"
        min="0"
        data-bind="${bindKey}"
        class="med-step-input tabular-nums"
      />
      <button type="button" class="med-step-btn" data-step-dir="1" aria-label="값 늘리기">${PLUS_SVG}</button>
    </div>
  `;
}

function renderGlassSelect(bindKey, selectedValue, options, { full = false } = {}) {
  const safeSelected = options.includes(selectedValue) ? selectedValue : options[0];
  return `
    <div class="med-select-wrap${full ? ' full' : ''}" data-glass-select="${bindKey}">
      <button type="button" class="med-select-trigger" aria-haspopup="listbox" aria-expanded="false">
        <span class="med-select-label">${safeSelected}</span>
        ${CHEVRON_SVG}
      </button>
      <div class="med-select-menu" role="listbox">
        ${options
          .map(
            (opt) => `
          <button
            type="button"
            role="option"
            class="med-select-option${opt === safeSelected ? ' selected' : ''}"
            data-option-val="${opt}"
            aria-selected="${opt === safeSelected}"
          >
            <span>${opt}</span>
          </button>
        `
          )
          .join('')}
      </div>
    </div>
  `;
}

function smartStep(currentVal, baseStep) {
  if (baseStep !== 'auto') return Number(baseStep) || 1;
  const v = Math.abs(Number(currentVal) || 0);
  if (v < 2) return 0.1;
  if (v < 20) return 1;
  if (v < 100) return 5;
  if (v < 500) return 50;
  return 100;
}

function cleanFloat(n) {
  return Number(Math.max(0, n).toFixed(4));
}

export function mountMedCalcApp(container) {
  let activeMode = 'iv';

  const formState = {
    iv: { volumeMl: 500, timeValue: 4, timeUnit: 'hr', dropFactor: 20 },
    dose: { desiredValue: 250, desiredUnit: 'mg', haveValue: 1, haveUnit: 'g', vehicleValue: 10, vehicleUnit: 'mL' },
    weight: { weightKg: 15, dosePerKg: 40, doseMode: 'mg/kg/day', frequencyPerDay: 3, concPerMl: 50 },
    infusion: {
      presetId: 'dopamine',
      drugAmount: 200,
      drugUnit: 'mg',
      bagVolumeMl: 200,
      weightKg: 60,
      rateUnit: 'mcg/kg/min',
      direction: 'toMlHr',
      targetValue: 5
    }
  };

  container.innerHTML = `
    <div class="medcalc-stage">
      <canvas class="medcalc-bg-canvas" aria-label="항목에 따라 변하는 파스텔 3D 배경"></canvas>

      <div class="medcalc-content">
        <div class="med-disclaimer med-dev-ban" role="alert">
          개발 중 - 임상 사용 절대 금지
        </div>

        <div class="med-tabs med-glass" role="tablist" aria-label="약물 계산 항목">
          ${MODES.map(
            (m) => `
            <button type="button" role="tab" class="med-tab${m.id === activeMode ? ' active' : ''}" data-mode="${m.id}" aria-selected="${m.id === activeMode}">
              ${m.label}
            </button>
          `
          ).join('')}
        </div>

        <div class="med-result med-glass" data-el="result-card">
          <div class="med-error is-hidden" data-el="res-error"></div>
          <div class="med-res-valid" data-el="res-valid">
            <div class="med-result-main">
              <div>
                <div class="med-result-label" data-el="res-main-label"></div>
                <div class="med-result-big tabular-nums">
                  <span data-el="res-main-num"></span><span class="med-result-unit" data-el="res-main-unit"></span>
                </div>
              </div>
              <div class="med-result-side">
                <div class="med-result-label" data-el="res-side-label"></div>
                <div class="med-result-subbig tabular-nums">
                  <span data-el="res-side-num"></span> <small data-el="res-side-unit"></small>
                </div>
              </div>
            </div>
            <div class="med-mini-grid is-hidden" data-el="res-mini"></div>
            <div class="med-note is-hidden" data-el="res-note"></div>
            <div class="med-formula tabular-nums" data-el="res-formula"></div>
            <div data-el="res-warns"></div>
          </div>
        </div>

        <div class="med-scenic-gap" aria-hidden="true"></div>

        <div class="med-panel med-glass" data-el="input-panel"></div>
      </div>
    </div>
  `;

  const canvas = container.querySelector('.medcalc-bg-canvas');
  const resultCard = container.querySelector('[data-el="result-card"]');
  const inputPanel = container.querySelector('[data-el="input-panel"]');

  const scene = new MedCalcPastel3DScene(canvas, activeMode);
  const resEl = (name) => resultCard.querySelector(`[data-el="${name}"]`);
  const mainRoller = new RollingNumber(resEl('res-main-num'));
  const sideRoller = new RollingNumber(resEl('res-side-num'));
  let hasRenderedOnce = false;

  function closeAllSelects(exceptWrap = null) {
    inputPanel.querySelectorAll('.med-select-wrap.open').forEach((w) => {
      if (w === exceptWrap) return;
      w.classList.remove('open');
      w.querySelector('.med-select-trigger')?.setAttribute('aria-expanded', 'false');
    });
  }

  const onDocPointerDown = (e) => {
    if (!e.target.closest('.med-select-wrap')) {
      closeAllSelects();
    }
  };
  const onKeyDown = (e) => {
    if (e.key === 'Escape') closeAllSelects();
  };
  document.addEventListener('pointerdown', onDocPointerDown);
  window.addEventListener('keydown', onKeyDown);

  function wireSteppersAndSelects(modeObj, { onSelectChange, placeholders = {} } = {}) {
    // Wire numeric inputs & sleek +/- stepper buttons
    inputPanel.querySelectorAll('[data-stepper]').forEach((wrap) => {
      const key = wrap.dataset.stepper;
      const stepSpec = wrap.dataset.step;
      const inp = wrap.querySelector('[data-bind]');
      inp.value = modeObj[key] == null ? '' : String(modeObj[key]);
      if (placeholders[key]) {
        inp.placeholder = placeholders[key];
      }

      inp.addEventListener('input', () => {
        modeObj[key] = inp.value;
        if (activeMode === 'infusion') modeObj.presetId = null;
        scene.nudge(0.18);
        renderResult();
      });

      wrap.querySelectorAll('[data-step-dir]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const dir = Number(btn.dataset.stepDir);
          const cur = Number.parseFloat(inp.value) || 0;
          const delta = smartStep(cur, stepSpec) * dir;
          const next = cleanFloat(cur + delta);
          inp.value = String(next);
          modeObj[key] = next;
          if (activeMode === 'infusion') modeObj.presetId = null;
          scene.nudge(0.32);
          renderResult();
        });
      });
    });

    // Wire Liquid Glass custom dropdowns
    inputPanel.querySelectorAll('[data-glass-select]').forEach((wrap) => {
      const key = wrap.dataset.glassSelect;
      const trigger = wrap.querySelector('.med-select-trigger');
      const labelEl = wrap.querySelector('.med-select-label');

      trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = !wrap.classList.contains('open');
        closeAllSelects(willOpen ? wrap : null);
        wrap.classList.toggle('open', willOpen);
        trigger.setAttribute('aria-expanded', String(willOpen));
        scene.nudge(0.24);
      });

      wrap.querySelectorAll('[data-option-val]').forEach((optBtn) => {
        optBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const val = optBtn.dataset.optionVal;
          modeObj[key] = val;
          labelEl.textContent = val;
          wrap.querySelectorAll('[data-option-val]').forEach((o) => {
            const sel = o.dataset.optionVal === val;
            o.classList.toggle('selected', sel);
            o.setAttribute('aria-selected', String(sel));
          });
          closeAllSelects();
          scene.nudge(0.45);
          if (onSelectChange) onSelectChange(key, val);
          renderResult();
        });
      });
    });
  }

  function showError(msg) {
    resEl('res-error').textContent = msg;
    resEl('res-error').classList.remove('is-hidden');
    resEl('res-valid').classList.add('is-hidden');
  }

  function applyResult({ mainLabel, mainVal, mainUnit, sideLabel, sideVal, sideUnit, miniItems = [], note = '', formula = '', warnings = [] }) {
    const animate = hasRenderedOnce;
    hasRenderedOnce = true;

    resEl('res-error').classList.add('is-hidden');
    resEl('res-valid').classList.remove('is-hidden');

    resEl('res-main-label').textContent = mainLabel;
    mainRoller.set(mainVal, animate);
    resEl('res-main-unit').textContent = mainUnit;

    resEl('res-side-label').textContent = sideLabel;
    sideRoller.set(sideVal, animate);
    resEl('res-side-unit').textContent = sideUnit;

    const miniEl = resEl('res-mini');
    miniEl.replaceChildren();
    if (miniItems.length > 0) {
      miniEl.classList.remove('is-hidden');
      for (const m of miniItems) {
        const item = document.createElement('div');
        item.className = 'med-mini-item';
        const labelEl = document.createElement('span');
        labelEl.textContent = String(m.label ?? '');
        const valEl = document.createElement('strong');
        valEl.className = 'tabular-nums';
        valEl.textContent = String(m.value ?? '');
        item.append(labelEl, valEl);
        miniEl.appendChild(item);
      }
    } else {
      miniEl.classList.add('is-hidden');
    }

    const noteEl = resEl('res-note');
    if (note) {
      noteEl.classList.remove('is-hidden');
      noteEl.textContent = note;
    } else {
      noteEl.classList.add('is-hidden');
    }

    resEl('res-formula').textContent = formula;
    const warnsEl = resEl('res-warns');
    warnsEl.replaceChildren();
    for (const w of warnings) {
      const warnDiv = document.createElement('div');
      warnDiv.className = 'med-warn';
      warnDiv.textContent = `⚠️ ${w}`;
      warnsEl.appendChild(warnDiv);
    }
  }

  function renderResult() {
    if (activeMode === 'iv') {
      const r = calcIvFlowRate(formState.iv);
      if (!r.valid) return showError(r.error);
      applyResult({
        mainLabel: '분당 방울 수 (Gravity)',
        mainVal: formatNum(r.gttPerMin, 0),
        mainUnit: 'gtt/min',
        sideLabel: '인퓨전 펌프',
        sideVal: formatNum(r.mlPerHr, 1),
        sideUnit: 'mL/hr',
        miniItems: [
          { label: '15초당 방울', value: `${formatNum(r.gttPer15Sec, 1)} 방울` },
          { label: '1방울 간격', value: `${formatNum(r.secPerDrop, 1)} 초` }
        ],
        formula: r.formula,
        warnings: r.warnings
      });
    } else if (activeMode === 'dose') {
      const r = calcDosage(formState.dose);
      if (!r.valid) return showError(r.error);
      applyResult({
        mainLabel: '1회 투여량 (D ÷ H × V)',
        mainVal: formatNum(r.amount, 2),
        mainUnit: r.vehicleUnit,
        sideLabel: '약물 농도',
        sideVal: formatNum(r.concentration, 2),
        sideUnit: `${r.haveUnit}/${r.vehicleUnit}`,
        note: r.convertedNote || '',
        formula: r.formula,
        warnings: r.warnings
      });
    } else if (activeMode === 'weight') {
      const r = calcWeightDose(formState.weight);
      if (!r.valid) return showError(r.error);
      applyResult({
        mainLabel: '1회 투여 용량',
        mainVal: formatNum(r.singleDose, 2),
        mainUnit: r.unit,
        sideLabel: `1일 총량 (${r.frequencyPerDay}회)`,
        sideVal: formatNum(r.dailyTotal, 1),
        sideUnit: `${r.unit}/day`,
        miniItems:
          r.singleVolumeMl !== null
            ? [
                { label: '1회 투여 부피', value: `${formatNum(r.singleVolumeMl, 2)} mL` },
                { label: '투여 간격', value: `q${Math.round(24 / r.frequencyPerDay)}h (${r.frequencyPerDay}회/일)` }
              ]
            : [],
        formula: r.formula,
        warnings: r.warnings
      });
    } else if (activeMode === 'infusion') {
      const r = calcContinuousInfusion(formState.infusion);
      if (!r.valid) return showError(r.error);
      const isToMlHr = r.direction === 'toMlHr';
      const [concNum, concUnit = ''] = r.concentrationLabel.split(' ');
      applyResult({
        mainLabel: isToMlHr ? '펌프 설정 속도' : '현재 실제 투여 용량',
        mainVal: isToMlHr ? formatNum(r.mlPerHr, 1) : formatNum(r.doseRate, 2),
        mainUnit: isToMlHr ? 'mL/hr' : r.rateUnit,
        sideLabel: '혼합 농도',
        sideVal: concNum,
        sideUnit: concUnit,
        miniItems: [
          {
            label: isToMlHr ? '처방 용량' : '펌프 속도',
            value: isToMlHr ? `${formatNum(r.doseRate, 2)} ${r.rateUnit}` : `${formatNum(r.mlPerHr, 1)} mL/hr`
          },
          { label: '1백 예상 소진', value: `${formatNum(r.bagDurationHours, 1)} 시간` }
        ],
        formula: r.formula,
        warnings: r.warnings
      });
    }
  }

  function renderInputs() {
    if (activeMode === 'iv') {
      const s = formState.iv;
      inputPanel.innerHTML = `
        <div class="med-row-2">
          <div class="med-field">
            <span>총 수액량 (mL)</span>
            ${renderStepper('volumeMl', { step: 50 })}
          </div>
          <div class="med-field">
            <span>주입 시간</span>
            <div class="med-input-group">
              ${renderStepper('timeValue', { step: s.timeUnit === 'min' ? 10 : 1 })}
              <div class="med-seg-inline">
                <button type="button" class="med-chip${s.timeUnit === 'hr' ? ' active' : ''}" data-set-timeunit="hr">시간</button>
                <button type="button" class="med-chip${s.timeUnit === 'min' ? ' active' : ''}" data-set-timeunit="min">분</button>
              </div>
            </div>
          </div>
        </div>

        <div class="med-field">
          <span>수액세트 방울 계수 (Drop Factor)</span>
          <div class="med-chip-row">
            ${[
              { v: 20, l: '20 (성인)' },
              { v: 60, l: '60 (소아/정밀)' },
              { v: 15, l: '15 gtt/mL' },
              { v: 10, l: '10 gtt/mL' }
            ]
              .map((o) => `<button type="button" class="med-chip${s.dropFactor === o.v ? ' active' : ''}" data-set-df="${o.v}">${o.l}</button>`)
              .join('')}
          </div>
        </div>
      `;

      wireSteppersAndSelects(formState.iv);

      inputPanel.querySelectorAll('[data-set-timeunit]').forEach((btn) => {
        btn.addEventListener('click', () => {
          formState.iv.timeUnit = btn.dataset.setTimeunit;
          scene.nudge(0.45);
          renderInputs();
          renderResult();
        });
      });

      inputPanel.querySelectorAll('[data-set-df]').forEach((btn) => {
        btn.addEventListener('click', () => {
          formState.iv.dropFactor = Number(btn.dataset.setDf);
          scene.nudge(0.5);
          renderInputs();
          renderResult();
        });
      });
    } else if (activeMode === 'dose') {
      const s = formState.dose;
      const units = ['g', 'mg', 'mcg', 'unit', 'mEq'];
      inputPanel.innerHTML = `
        <div class="med-row-2">
          <div class="med-field">
            <span>처방 용량 (Desired)</span>
            <div class="med-input-group">
              ${renderStepper('desiredValue', { step: 'auto' })}
              ${renderGlassSelect('desiredUnit', s.desiredUnit, units)}
            </div>
          </div>
          <div class="med-field">
            <span>보유 약물 함량 (Have)</span>
            <div class="med-input-group">
              ${renderStepper('haveValue', { step: 'auto' })}
              ${renderGlassSelect('haveUnit', s.haveUnit, units)}
            </div>
          </div>
        </div>

        <div class="med-row-2">
          <div class="med-field">
            <span>희석액 / 제형 단위 (Vehicle)</span>
            ${renderStepper('vehicleValue', { step: 1 })}
          </div>
          <div class="med-field">
            <span>제형 선택</span>
            <div class="med-chip-row">
              ${['mL', '정', '캡슐']
                .map((vu) => `<button type="button" class="med-chip${s.vehicleUnit === vu ? ' active' : ''}" data-set-vu="${vu}">${vu}</button>`)
                .join('')}
            </div>
          </div>
        </div>
      `;

      wireSteppersAndSelects(formState.dose);

      inputPanel.querySelectorAll('[data-set-vu]').forEach((btn) => {
        btn.addEventListener('click', () => {
          formState.dose.vehicleUnit = btn.dataset.setVu;
          scene.nudge(0.45);
          renderInputs();
          renderResult();
        });
      });
    } else if (activeMode === 'weight') {
      const s = formState.weight;
      inputPanel.innerHTML = `
        <div class="med-row-2">
          <div class="med-field">
            <span>환자 체중 (kg)</span>
            ${renderStepper('weightKg', { step: 1 })}
          </div>
          <div class="med-field">
            <span>체중당 처방 용량</span>
            ${renderStepper('dosePerKg', { step: 'auto' })}
          </div>
        </div>

        <div class="med-field">
          <span>처방 기준 단위</span>
          <div class="med-chip-row">
            ${['mg/kg/day', 'mg/kg/dose', 'mcg/kg/dose']
              .map((dm) => `<button type="button" class="med-chip${s.doseMode === dm ? ' active' : ''}" data-set-dm="${dm}">${dm}</button>`)
              .join('')}
          </div>
        </div>

        <div class="med-row-2">
          <div class="med-field">
            <span>1일 투여 횟수</span>
            <div class="med-chip-row">
              ${[
                { f: 1, l: '1회 (q24h)' },
                { f: 2, l: '2회 (q12h)' },
                { f: 3, l: '3회 (q8h)' },
                { f: 4, l: '4회 (q6h)' }
              ]
                .map((o) => `<button type="button" class="med-chip${s.frequencyPerDay === o.f ? ' active' : ''}" data-set-freq="${o.f}">${o.l}</button>`)
                .join('')}
            </div>
          </div>
          <div class="med-field">
            <span>농도 (${s.doseMode.startsWith('mcg') ? 'mcg/mL' : 'mg/mL'}, 선택)</span>
            ${renderStepper('concPerMl', { step: 5 })}
          </div>
        </div>
      `;

      wireSteppersAndSelects(formState.weight, { placeholders: { concPerMl: '선택' } });

      inputPanel.querySelectorAll('[data-set-dm]').forEach((btn) => {
        btn.addEventListener('click', () => {
          formState.weight.doseMode = btn.dataset.setDm;
          scene.nudge(0.45);
          renderInputs();
          renderResult();
        });
      });

      inputPanel.querySelectorAll('[data-set-freq]').forEach((btn) => {
        btn.addEventListener('click', () => {
          formState.weight.frequencyPerDay = Number(btn.dataset.setFreq);
          scene.nudge(0.45);
          renderInputs();
          renderResult();
        });
      });
    } else if (activeMode === 'infusion') {
      const s = formState.infusion;
      const safeRateUnit = RATE_UNITS.includes(s.rateUnit) ? s.rateUnit : RATE_UNITS[0];
      const needsWeight = safeRateUnit === 'mcg/kg/min';
      inputPanel.innerHTML = `
        <div class="med-field">
          <span>임상 다빈도 믹스 프리셋</span>
          <div class="med-chip-row">
            ${INFUSION_PRESETS.map(
              (p) => `<button type="button" class="med-chip${s.presetId === p.id ? ' active' : ''}" data-preset="${p.id}">${p.label}</button>`
            ).join('')}
          </div>
        </div>

        <div class="med-row-2">
          <div class="med-field">
            <span>계산 방향</span>
            <div class="med-chip-row">
              <button type="button" class="med-chip${s.direction === 'toMlHr' ? ' active' : ''}" data-dir="toMlHr">용량 → mL/hr</button>
              <button type="button" class="med-chip${s.direction === 'toDose' ? ' active' : ''}" data-dir="toDose">mL/hr → 용량</button>
            </div>
          </div>
          <div class="med-field">
            <span>처방 속도 단위</span>
            ${renderGlassSelect('rateUnit', safeRateUnit, RATE_UNITS, { full: true })}
          </div>
        </div>

        <div class="med-row-2">
          <div class="med-field">
            <span>믹스 약물 총량</span>
            <div class="med-input-group">
              ${renderStepper('drugAmount', { step: 'auto' })}
              ${renderGlassSelect('drugUnit', s.drugUnit, ['mg', 'mcg', 'unit'])}
            </div>
          </div>
          <div class="med-field">
            <span>혼합 수액 총량 (mL)</span>
            ${renderStepper('bagVolumeMl', { step: 50 })}
          </div>
        </div>

        <div class="med-row-2">
          <div class="med-field">
            <span data-el="infusion-target-label"></span>
            ${renderStepper('targetValue', { step: 'auto' })}
          </div>
          ${
            needsWeight
              ? `<div class="med-field">
                  <span>환자 체중 (kg)</span>
                  ${renderStepper('weightKg', { step: 1 })}
                </div>`
              : `<div class="med-field"><span>체중 입력</span><div class="med-static-note">비체중 기반 단위</div></div>`
          }
        </div>
      `;
      inputPanel.querySelector('[data-el="infusion-target-label"]').textContent =
        s.direction === 'toMlHr' ? `목표 용량 (${safeRateUnit})` : '현재 펌프 속도 (mL/hr)';

      wireSteppersAndSelects(formState.infusion, {
        onSelectChange(key, val) {
          formState.infusion.presetId = null;
          if (key === 'rateUnit') {
            if (val === 'unit/hr') formState.infusion.drugUnit = 'unit';
            else if (formState.infusion.drugUnit === 'unit') formState.infusion.drugUnit = 'mg';
            renderInputs();
          }
        }
      });

      inputPanel.querySelectorAll('[data-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = INFUSION_PRESETS.find((x) => x.id === btn.dataset.preset);
          if (!p) return;
          Object.assign(formState.infusion, {
            presetId: p.id,
            drugAmount: p.drugAmount,
            drugUnit: p.drugUnit,
            bagVolumeMl: p.bagVolumeMl,
            rateUnit: p.rateUnit,
            direction: 'toMlHr',
            targetValue: p.targetValue
          });
          scene.nudge(0.65);
          renderInputs();
          renderResult();
        });
      });

      inputPanel.querySelectorAll('[data-dir]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const nextDir = btn.dataset.dir;
          if (formState.infusion.direction === nextDir) return;
          const prevRes = calcContinuousInfusion(formState.infusion);
          formState.infusion.direction = nextDir;
          if (prevRes.valid) {
            formState.infusion.targetValue = Number(
              (nextDir === 'toDose' ? prevRes.mlPerHr : prevRes.doseRate).toFixed(2)
            );
          }
          scene.nudge(0.55);
          renderInputs();
          renderResult();
        });
      });
    }
  }

  container.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeMode = btn.dataset.mode;
      container.querySelectorAll('[data-mode]').forEach((b) => {
        const isAct = b.dataset.mode === activeMode;
        b.classList.toggle('active', isAct);
        b.setAttribute('aria-selected', String(isAct));
      });
      scene.setMode(activeMode);
      renderInputs();
      renderResult();
    });
  });

  renderInputs();
  renderResult();

  return () => {
    document.removeEventListener('pointerdown', onDocPointerDown);
    window.removeEventListener('keydown', onKeyDown);
    scene.destroy();
  };
}
