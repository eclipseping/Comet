// Clinically Verified Nursing Drug Calculation Formulas
// Covers:
//   1. IV Flow Rate (mL/hr, gtt/min, drops/15sec, sec/drop)
//   2. Medication Dosage (Desired / Have * Vehicle with strict metric unit compatibility)
//   3. Weight-Based Dosing (mg/kg/day, mg/kg/dose, mcg/kg/dose + optional concentration -> mL)
//   4. High-Alert Continuous Infusion (mcg/kg/min, mcg/min, mg/hr, unit/hr <-> mL/hr)

const UNIT_FAMILY = {
  g: { family: 'mass', toBase: 1_000_000, label: 'g' },       // base: mcg
  mg: { family: 'mass', toBase: 1_000, label: 'mg' },
  mcg: { family: 'mass', toBase: 1, label: 'mcg' },
  unit: { family: 'unit', toBase: 1, label: 'unit' },       // base: unit (IU)
  mEq: { family: 'meq', toBase: 1, label: 'mEq' }           // base: mEq
};

function isPos(n) {
  return typeof n === 'number' && Number.isFinite(n) && n > 0;
}

export function formatNum(n, maxDecimals = 2) {
  if (!Number.isFinite(n)) return '--';
  const abs = Math.abs(n);
  // Prevent non-zero tiny clinical values (e.g., 0.0025 mL) from silently rounding to "0"
  if (abs > 0 && maxDecimals > 0 && abs < Math.pow(10, -maxDecimals)) {
    if (abs < 0.0001) return '<0.0001';
    return Number(n.toFixed(4)).toLocaleString('ko-KR', { maximumFractionDigits: 4 });
  }
  const rounded = Number(n.toFixed(maxDecimals));
  return rounded.toLocaleString('ko-KR', { maximumFractionDigits: maxDecimals });
}

/**
 * 1. IV Flow Rate (수액 주입 속도)
 * mL/hr = volumeMl / (totalMinutes / 60)
 * gtt/min = (volumeMl * dropFactor) / totalMinutes
 */
export function calcIvFlowRate({ volumeMl, timeValue, timeUnit = 'hr', dropFactor = 20 }) {
  const v = Number(volumeMl);
  const t = Number(timeValue);
  const df = Number(dropFactor);

  if (!isPos(v) || !isPos(t) || !isPos(df)) {
    return { valid: false, error: '총 수액량, 주입 시간, 방울 계수에 0보다 큰 값을 입력해 주세요.' };
  }

  const totalMinutes = timeUnit === 'hr' ? t * 60 : t;
  const totalHours = totalMinutes / 60;
  const mlPerHr = v / totalHours;
  const gttPerMinExact = (v * df) / totalMinutes;
  const gttPerMin = Math.round(gttPerMinExact);
  const gttPer15Sec = gttPerMinExact / 4;
  const secPerDrop = gttPerMinExact > 0 ? 60 / gttPerMinExact : 0;

  const warnings = [];
  if (gttPerMinExact > 250) {
    warnings.push('분당 방울 수가 매우 높습니다(250 gtt/min 초과). 시간 단위(시간/분)와 방울 계수를 다시 확인하세요.');
  } else if (mlPerHr > 1000) {
    warnings.push('시간당 1,000 mL를 초과하는 급속 주입 속도입니다. 처방 시간을 재확인하세요.');
  }

  return {
    valid: true,
    mlPerHr,
    gttPerMinExact,
    gttPerMin,
    gttPer15Sec,
    secPerDrop,
    totalMinutes,
    warnings,
    formula: `(${formatNum(v, 1)} mL × ${df} gtt/mL) ÷ ${formatNum(totalMinutes, 1)}분 = ${formatNum(gttPerMinExact, 2)} gtt/min`
  };
}

/**
 * 2. Medication Dosage (Desired / Have * Vehicle)
 * Automatically converts g <-> mg <-> mcg and blocks cross-family errors (e.g. mg vs unit).
 */
export function calcDosage({ desiredValue, desiredUnit = 'mg', haveValue, haveUnit = 'mg', vehicleValue = 1, vehicleUnit = 'mL' }) {
  const d = Number(desiredValue);
  const h = Number(haveValue);
  const veh = Number(vehicleValue);

  if (!isPos(d) || !isPos(h) || !isPos(veh)) {
    return { valid: false, error: '처방 용량, 보유 함량, 단위 용량에 0보다 큰 값을 입력해 주세요.' };
  }

  const dMeta = UNIT_FAMILY[desiredUnit];
  const hMeta = UNIT_FAMILY[haveUnit];
  if (!dMeta || !hMeta) {
    return { valid: false, error: '지원하지 않는 단위입니다.' };
  }
  if (dMeta.family !== hMeta.family) {
    return {
      valid: false,
      error: `단위가 일치하지 않습니다 (${dMeta.label} ↔ ${hMeta.label}). 같은 계열의 단위로 맞춰 주세요.`
    };
  }

  const dBase = d * dMeta.toBase;
  const hBase = h * hMeta.toBase;
  const amount = (dBase / hBase) * veh;
  const concentration = h / veh; // in haveUnit per 1 vehicleUnit

  const warnings = [];
  if (amount > 0 && amount < 0.01) {
    warnings.push('극소량 계산 결과입니다(0.01 미만). 처방 단위(g/mg/mcg)와 보유 함량을 다시 확인하세요.');
  } else if (vehicleUnit === '정' && amount > 6) {
    warnings.push('1회 경구 투여량이 6정을 초과합니다. 처방 용량과 단위(g/mg/mcg)를 다시 확인하세요.');
  } else if (vehicleUnit === 'mL' && amount > 100) {
    warnings.push('1회 주사 부피가 100 mL를 초과합니다. 단위가 맞는지 확인하세요.');
  }

  const convertedNote =
    desiredUnit !== haveUnit
      ? `단위 환산 적용 (${formatNum(d, 3)} ${desiredUnit} = ${formatNum((d * dMeta.toBase) / hMeta.toBase, 3)} ${haveUnit})`
      : null;

  return {
    valid: true,
    amount,
    vehicleUnit,
    concentration,
    haveUnit,
    convertedNote,
    warnings,
    formula: `(${formatNum((d * dMeta.toBase) / hMeta.toBase, 3)} ${haveUnit} ÷ ${formatNum(h, 3)} ${haveUnit}) × ${formatNum(veh, 2)} ${vehicleUnit} = ${formatNum(amount, 2)} ${vehicleUnit}`
  };
}

/**
 * 3. Weight-Based Dosing (체중 기반 용량 계산)
 * Supports mg/kg/day, mg/kg/dose, mcg/kg/dose + optional concentration (unit/mL) for volume.
 */
export function calcWeightDose({ weightKg, dosePerKg, doseMode = 'mg/kg/day', frequencyPerDay = 3, concPerMl = null }) {
  const w = Number(weightKg);
  const d = Number(dosePerKg);
  const freq = Number(frequencyPerDay);
  const conc = concPerMl !== null && concPerMl !== '' ? Number(concPerMl) : null;

  if (!isPos(w) || !isPos(d) || !isPos(freq)) {
    return { valid: false, error: '환자 체중(kg), 처방 용량, 1일 투여 횟수를 입력해 주세요.' };
  }

  const unit = doseMode.startsWith('mcg') ? 'mcg' : 'mg';
  let singleDose = 0;
  let dailyTotal = 0;
  let formula = '';

  if (doseMode === 'mg/kg/day') {
    dailyTotal = w * d;
    singleDose = dailyTotal / freq;
    formula = `(${formatNum(w, 1)} kg × ${formatNum(d, 2)} mg/kg/day) ÷ ${freq}회 = ${formatNum(singleDose, 2)} mg/회`;
  } else {
    singleDose = w * d;
    dailyTotal = singleDose * freq;
    formula = `${formatNum(w, 1)} kg × ${formatNum(d, 2)} ${unit}/kg = ${formatNum(singleDose, 2)} ${unit}/회 (1일 ${formatNum(dailyTotal, 2)} ${unit})`;
  }

  const singleVolumeMl = isPos(conc) ? singleDose / conc : null;

  const warnings = [];
  if (w > 200) {
    warnings.push('체중이 200 kg을 초과합니다. lb가 아닌 kg 단위인지 확인하세요.');
  }

  return {
    valid: true,
    unit,
    singleDose,
    dailyTotal,
    frequencyPerDay: freq,
    singleVolumeMl,
    warnings,
    formula
  };
}

/**
 * 4. High-Alert Continuous Infusion (지속 주입 속도 계산 & 역계산)
 * Forward ('toMlHr'): ordered dose -> pump rate (mL/hr)
 * Reverse ('toDose'): current pump rate (mL/hr) -> actual delivered dose
 */
export function calcContinuousInfusion({
  drugAmount,
  drugUnit = 'mg',
  bagVolumeMl,
  weightKg = 60,
  rateUnit = 'mcg/kg/min',
  direction = 'toMlHr',
  targetValue
}) {
  const drug = Number(drugAmount);
  const bag = Number(bagVolumeMl);
  const val = Number(targetValue);
  const w = Number(weightKg);

  if (!isPos(drug) || !isPos(bag) || !isPos(val)) {
    return { valid: false, error: '약물 총량, 혼합 수액량, 목표 값을 0보다 큰 숫자로 입력해 주세요.' };
  }
  if (rateUnit === 'mcg/kg/min' && !isPos(w)) {
    return { valid: false, error: 'mcg/kg/min 계산에는 환자 체중(kg)이 필요합니다.' };
  }

  // Validate unit compatibility between bag drugUnit and rateUnit
  const isUnitRate = rateUnit === 'unit/hr';
  if (isUnitRate && drugUnit !== 'unit') {
    return { valid: false, error: 'unit/hr 주입은 약물 총량 단위를 unit(IU)으로 선택해 주세요.' };
  }
  if (!isUnitRate && drugUnit === 'unit') {
    return { valid: false, error: 'mg/mcg 계열 주입은 약물 총량 단위를 mg 또는 mcg로 선택해 주세요.' };
  }

  let mlPerHr = 0;
  let doseRate = 0;
  let concentrationLabel = '';
  let formula = '';

  if (rateUnit === 'mcg/kg/min') {
    const drugMcg = drugUnit === 'mg' ? drug * 1000 : drug;
    const concMcgPerMl = drugMcg / bag;
    concentrationLabel = `${formatNum(concMcgPerMl, 1)} mcg/mL`;
    if (direction === 'toMlHr') {
      doseRate = val;
      mlPerHr = (val * w * 60) / concMcgPerMl;
      formula = `(${formatNum(val, 2)} × ${formatNum(w, 1)} kg × 60분) ÷ ${formatNum(concMcgPerMl, 1)} mcg/mL = ${formatNum(mlPerHr, 2)} mL/hr`;
    } else {
      mlPerHr = val;
      doseRate = (val * concMcgPerMl) / (w * 60);
      formula = `(${formatNum(val, 2)} mL/hr × ${formatNum(concMcgPerMl, 1)} mcg/mL) ÷ (${formatNum(w, 1)} kg × 60분) = ${formatNum(doseRate, 2)} mcg/kg/min`;
    }
  } else if (rateUnit === 'mcg/min') {
    const drugMcg = drugUnit === 'mg' ? drug * 1000 : drug;
    const concMcgPerMl = drugMcg / bag;
    concentrationLabel = `${formatNum(concMcgPerMl, 1)} mcg/mL`;
    if (direction === 'toMlHr') {
      doseRate = val;
      mlPerHr = (val * 60) / concMcgPerMl;
      formula = `(${formatNum(val, 2)} mcg/min × 60분) ÷ ${formatNum(concMcgPerMl, 1)} mcg/mL = ${formatNum(mlPerHr, 2)} mL/hr`;
    } else {
      mlPerHr = val;
      doseRate = (val * concMcgPerMl) / 60;
      formula = `(${formatNum(val, 2)} mL/hr × ${formatNum(concMcgPerMl, 1)} mcg/mL) ÷ 60분 = ${formatNum(doseRate, 2)} mcg/min`;
    }
  } else if (rateUnit === 'mg/hr') {
    const drugMg = drugUnit === 'mcg' ? drug / 1000 : drug;
    const concMgPerMl = drugMg / bag;
    concentrationLabel = `${formatNum(concMgPerMl, 3)} mg/mL`;
    if (direction === 'toMlHr') {
      doseRate = val;
      mlPerHr = val / concMgPerMl;
      formula = `${formatNum(val, 2)} mg/hr ÷ ${formatNum(concMgPerMl, 3)} mg/mL = ${formatNum(mlPerHr, 2)} mL/hr`;
    } else {
      mlPerHr = val;
      doseRate = val * concMgPerMl;
      formula = `${formatNum(val, 2)} mL/hr × ${formatNum(concMgPerMl, 3)} mg/mL = ${formatNum(doseRate, 2)} mg/hr`;
    }
  } else if (rateUnit === 'unit/hr') {
    const concUnitPerMl = drug / bag;
    concentrationLabel = `${formatNum(concUnitPerMl, 2)} unit/mL`;
    if (direction === 'toMlHr') {
      doseRate = val;
      mlPerHr = val / concUnitPerMl;
      formula = `${formatNum(val, 2)} unit/hr ÷ ${formatNum(concUnitPerMl, 2)} unit/mL = ${formatNum(mlPerHr, 2)} mL/hr`;
    } else {
      mlPerHr = val;
      doseRate = val * concUnitPerMl;
      formula = `${formatNum(val, 2)} mL/hr × ${formatNum(concUnitPerMl, 2)} unit/mL = ${formatNum(doseRate, 2)} unit/hr`;
    }
  }

  const bagDurationHours = mlPerHr > 0 ? bag / mlPerHr : 0;

  const warnings = [];
  if (mlPerHr > 200) {
    warnings.push('고위험 지속주입 속도가 200 mL/hr를 초과합니다. 믹스 농도와 처방 단위를 반드시 이중 확인하세요.');
  }

  return {
    valid: true,
    mlPerHr,
    doseRate,
    rateUnit,
    direction,
    concentrationLabel,
    bagDurationHours,
    warnings,
    formula
  };
}

// Common clinical reference mix presets (always verify against actual hospital protocol & label)
export const INFUSION_PRESETS = [
  { id: 'dopamine', label: '도파민', drugAmount: 200, drugUnit: 'mg', bagVolumeMl: 200, rateUnit: 'mcg/kg/min', targetValue: 5 },
  { id: 'norepi', label: '노르에피', drugAmount: 8, drugUnit: 'mg', bagVolumeMl: 100, rateUnit: 'mcg/kg/min', targetValue: 0.1 },
  { id: 'ntg', label: 'NTG', drugAmount: 50, drugUnit: 'mg', bagVolumeMl: 250, rateUnit: 'mcg/min', targetValue: 20 },
  { id: 'heparin', label: '헤파린', drugAmount: 25000, drugUnit: 'unit', bagVolumeMl: 500, rateUnit: 'unit/hr', targetValue: 1000 },
  { id: 'insulin', label: '인슐린', drugAmount: 100, drugUnit: 'unit', bagVolumeMl: 100, rateUnit: 'unit/hr', targetValue: 5 }
];
