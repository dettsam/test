'use strict';

// ─── Fidelis Published Rates ────────────────────────────────────────────────
const LOAN_TYPES = {
  'auto-new':    { label: 'New Vehicle',           baseRate: 5.49,  rateType: 'Fixed',    defaultTerm: 60,  purchaseLabel: 'Vehicle Price',  showTrade: true,  showDown: true,  termOptions: [24,36,48,60,72,84] },
  'auto-used':   { label: 'Used Vehicle',          baseRate: 5.49,  rateType: 'Fixed',    defaultTerm: 60,  purchaseLabel: 'Vehicle Price',  showTrade: true,  showDown: true,  termOptions: [24,36,48,60,72,84] },
  'motorcycle':  { label: 'Motorcycle',            baseRate: 8.00,  rateType: 'Fixed',    defaultTerm: 48,  purchaseLabel: 'Vehicle Price',  showTrade: true,  showDown: true,  termOptions: [24,36,48,60] },
  'rv':          { label: 'RV / Boat',             baseRate: 8.00,  rateType: 'Fixed',    defaultTerm: 60,  purchaseLabel: 'Purchase Price', showTrade: true,  showDown: true,  termOptions: [24,36,48,60,72,84] },
  'personal':    { label: 'Personal / Signature',  baseRate: 12.00, rateType: 'Fixed',    defaultTerm: 36,  purchaseLabel: 'Loan Amount',    showTrade: false, showDown: false, termOptions: [12,24,36,48,60] },
  'mortgage-30': { label: '30-Year Fixed Mortgage',baseRate: 6.875, rateType: 'Fixed',    defaultTerm: 360, purchaseLabel: 'Home Price',     showTrade: false, showDown: true,  termOptions: [360] },
  'mortgage-15': { label: '15-Year Fixed Mortgage',baseRate: 6.375, rateType: 'Fixed',    defaultTerm: 180, purchaseLabel: 'Home Price',     showTrade: false, showDown: true,  termOptions: [180] },
  'heloc':       { label: 'HELOC',                 baseRate: 8.25,  rateType: 'Variable', defaultTerm: 120, purchaseLabel: 'Credit Limit',   showTrade: false, showDown: false, termOptions: [60,120,180] },
};

// Credit score rate adjustments (percentage points added)
const CREDIT_ADJ = {
  excellent: 0,
  good:      0.50,
  fair:      1.75,
  poor:      3.50,
};
const CREDIT_LABELS = {
  excellent: 'Excellent (740+) — base rate applies',
  good:      'Good (670–739) — +0.50% adjustment',
  fair:      'Fair (580–669) — +1.75% adjustment',
  poor:      'Poor (<580) — +3.50% adjustment',
};

// ─── DOM refs ───────────────────────────────────────────────────────────────
const sel = id => document.getElementById(id);

const loanTypeEl    = sel('loanType');
const rateDisplayEl = sel('rateDisplay');
const rateTypeEl    = sel('rateTypeDisplay');
const customRateEl  = sel('customRate');
const purchaseLbl   = sel('purchaseLabel');
const purchaseEl    = sel('purchasePrice');
const downEl        = sel('downPayment');
const downPctEl     = sel('downPctNote');
const downGroup     = sel('downPaymentGroup');
const termEl        = sel('loanTerm');
const tradeGroup    = sel('tradeInGroup');
const tradeEl       = sel('tradeIn');
const creditEl      = sel('creditScore');
const creditNote    = sel('creditAdjNote');
const calcBtn       = sel('calcBtn');
const resultsSection= sel('resultsSection');
const toggleAmort   = sel('toggleAmort');
const amortSection  = sel('amortSection');

// ─── Helpers ────────────────────────────────────────────────────────────────
const fmt = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtPct = n => n.toFixed(3) + '%';

function rebuildTermOptions(config) {
  termEl.innerHTML = '';
  const labels = { 12:'12 mo (1yr)', 24:'24 mo (2yr)', 36:'36 mo (3yr)', 48:'48 mo (4yr)',
                   60:'60 mo (5yr)', 72:'72 mo (6yr)', 84:'84 mo (7yr)',
                   120:'10 yr', 180:'15 yr', 360:'30 yr' };
  config.termOptions.forEach(m => {
    const o = document.createElement('option');
    o.value = m;
    o.textContent = labels[m] || `${m} months`;
    if (m === config.defaultTerm) o.selected = true;
    termEl.appendChild(o);
  });
}

function effectiveRate() {
  const config = LOAN_TYPES[loanTypeEl.value];
  const custom  = parseFloat(customRateEl.value);
  const base    = (!isNaN(custom) && custom > 0) ? custom : config.baseRate;
  const adj     = CREDIT_ADJ[creditEl.value] || 0;
  return base + adj;
}

function updateRateBadge() {
  const config = LOAN_TYPES[loanTypeEl.value];
  const custom  = parseFloat(customRateEl.value);
  const base    = (!isNaN(custom) && custom > 0) ? custom : config.baseRate;
  const adj     = CREDIT_ADJ[creditEl.value] || 0;
  rateDisplayEl.textContent = fmtPct(base + adj);
  rateTypeEl.textContent    = config.rateType;
}

function updateDownPct() {
  const price = parseFloat(purchaseEl.value) || 0;
  const down  = parseFloat(downEl.value) || 0;
  if (price > 0) {
    const pct = (down / price * 100).toFixed(1);
    downPctEl.textContent = `${pct}% of price`;
  } else {
    downPctEl.textContent = '';
  }
}

function updateCreditNote() {
  creditNote.textContent = CREDIT_LABELS[creditEl.value] || '';
}

function applyLoanTypeConfig() {
  const config = LOAN_TYPES[loanTypeEl.value];
  purchaseLbl.textContent = config.purchaseLabel;
  tradeGroup.style.display  = config.showTrade ? '' : 'none';
  downGroup.style.display   = config.showDown  ? '' : 'none';
  rebuildTermOptions(config);
  updateRateBadge();
  updateDownPct();
}

// ─── Amortization calc ──────────────────────────────────────────────────────
function calcLoan(principal, annualRate, months) {
  const r = annualRate / 100 / 12;
  let payment;
  if (r === 0) {
    payment = principal / months;
  } else {
    payment = principal * (r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
  }

  const schedule = [];
  let balance = principal;
  const start = new Date(2026, 3, 26); // April 2026

  for (let i = 1; i <= months; i++) {
    const interest  = balance * r;
    const princ     = payment - interest;
    balance        -= princ;
    if (balance < 0.005) balance = 0;

    const date = new Date(start);
    date.setMonth(date.getMonth() + i);
    schedule.push({ num: i, date, payment, principal: princ, interest, balance });
  }
  return schedule;
}

// ─── Charts ─────────────────────────────────────────────────────────────────
let lineChart = null;
let pieChartObj = null;

function drawLineChart(schedule) {
  const canvas = sel('loanChart');
  const ctx = canvas.getContext('2d');
  const W = canvas.offsetWidth || 700;
  const H = 260;
  canvas.width  = W * window.devicePixelRatio;
  canvas.height = H * window.devicePixelRatio;
  canvas.style.width  = W + 'px';
  canvas.style.height = H + 'px';
  ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

  const pad = { top: 20, right: 20, bottom: 40, left: 72 };
  const cW = W - pad.left - pad.right;
  const cH = H - pad.top - pad.bottom;

  ctx.clearRect(0, 0, W, H);

  // sample up to 60 points for perf
  const step = Math.max(1, Math.floor(schedule.length / 60));
  const pts  = schedule.filter((_, i) => i % step === 0 || i === schedule.length - 1);

  const maxVal = Math.max(...pts.map(p => p.balance));
  const minVal = 0;
  const range  = maxVal - minVal || 1;

  const xOf = i => pad.left + (i / (pts.length - 1)) * cW;
  const yOf = v => pad.top  + cH - ((v - minVal) / range) * cH;

  // Grid lines
  ctx.strokeStyle = '#e8ecf4';
  ctx.lineWidth = 1;
  for (let g = 0; g <= 4; g++) {
    const y = pad.top + (g / 4) * cH;
    ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(pad.left + cW, y); ctx.stroke();
    const val = maxVal * (1 - g / 4);
    ctx.fillStyle = '#9ba5b8';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('$' + (val >= 1000 ? (val / 1000).toFixed(0) + 'k' : val.toFixed(0)), pad.left - 6, y + 4);
  }

  // Balance area fill
  ctx.beginPath();
  ctx.moveTo(xOf(0), yOf(pts[0].balance));
  pts.forEach((p, i) => ctx.lineTo(xOf(i), yOf(p.balance)));
  ctx.lineTo(xOf(pts.length - 1), pad.top + cH);
  ctx.lineTo(xOf(0), pad.top + cH);
  ctx.closePath();
  ctx.fillStyle = 'rgba(26,45,90,0.10)';
  ctx.fill();

  // Balance line
  ctx.beginPath();
  ctx.moveTo(xOf(0), yOf(pts[0].balance));
  pts.forEach((p, i) => ctx.lineTo(xOf(i), yOf(p.balance)));
  ctx.strokeStyle = '#1a2d5a';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Cumulative interest area fill
  let cumInt = 0;
  const intPts = pts.map(p => { cumInt += p.interest; return cumInt; });
  const maxInt = intPts[intPts.length - 1] || 1;
  const iScale = cH / (maxVal || 1);

  ctx.beginPath();
  ctx.moveTo(xOf(0), pad.top + cH);
  intPts.forEach((v, i) => ctx.lineTo(xOf(i), pad.top + cH - v * iScale));
  ctx.lineTo(xOf(pts.length - 1), pad.top + cH);
  ctx.closePath();
  ctx.fillStyle = 'rgba(184,134,11,0.18)';
  ctx.fill();

  ctx.beginPath();
  intPts.forEach((v, i) => {
    if (i === 0) ctx.moveTo(xOf(i), pad.top + cH - v * iScale);
    else ctx.lineTo(xOf(i), pad.top + cH - v * iScale);
  });
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 2;
  ctx.stroke();

  // X-axis labels (year marks)
  ctx.fillStyle = '#9ba5b8';
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'center';
  const months = schedule.length;
  const yearStep = months <= 60 ? 12 : months <= 120 ? 24 : 60;
  for (let m = 0; m <= months; m += yearStep) {
    const idx = pts.findIndex(p => p.num >= m);
    if (idx < 0) continue;
    ctx.fillText('Yr ' + Math.round(m / 12), xOf(idx), H - pad.bottom + 18);
  }

  // Legend
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  const lx = pad.left + 10;
  const ly = pad.top + 14;

  ctx.strokeStyle = '#1a2d5a'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 28, ly); ctx.stroke();
  ctx.fillStyle = '#1a2d5a'; ctx.fillText('Remaining Balance', lx + 34, ly + 4);

  ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(lx + 200, ly); ctx.lineTo(lx + 228, ly); ctx.stroke();
  ctx.fillStyle = '#b8860b'; ctx.fillText('Cumulative Interest', lx + 234, ly + 4);
}

function drawPieChart(principal, totalInterest) {
  const canvas = sel('pieChart');
  const ctx = canvas.getContext('2d');
  const S = 180;
  canvas.width  = S * window.devicePixelRatio;
  canvas.height = S * window.devicePixelRatio;
  canvas.style.width  = S + 'px';
  canvas.style.height = S + 'px';
  ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

  const cx = S / 2, cy = S / 2, r = S / 2 - 8;
  const total  = principal + totalInterest;
  const pAngle = (principal / total) * 2 * Math.PI;
  const iAngle = 2 * Math.PI - pAngle;

  ctx.clearRect(0, 0, S, S);

  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + pAngle);
  ctx.closePath();
  ctx.fillStyle = '#1a2d5a';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, r, -Math.PI / 2 + pAngle, -Math.PI / 2 + pAngle + iAngle);
  ctx.closePath();
  ctx.fillStyle = '#b8860b';
  ctx.fill();

  const legend = sel('pieLegend');
  legend.innerHTML = `
    <div class="legend-item">
      <div class="legend-dot" style="background:#1a2d5a"></div>
      <div><strong>Principal</strong><br>${fmt(principal)} (${(principal/total*100).toFixed(1)}%)</div>
    </div>
    <div class="legend-item">
      <div class="legend-dot" style="background:#b8860b"></div>
      <div><strong>Total Interest</strong><br>${fmt(totalInterest)} (${(totalInterest/total*100).toFixed(1)}%)</div>
    </div>
  `;
}

// ─── Amortization table ─────────────────────────────────────────────────────
function buildAmortTable(schedule) {
  const tbody = sel('amortBody');
  const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' });
  tbody.innerHTML = schedule.map(row => `
    <tr>
      <td>${row.num}</td>
      <td>${monthFmt.format(row.date)}</td>
      <td>${fmt(row.payment)}</td>
      <td>${fmt(row.principal)}</td>
      <td>${fmt(row.interest)}</td>
      <td>${fmt(row.balance)}</td>
    </tr>
  `).join('');
}

// ─── Main calculate ──────────────────────────────────────────────────────────
function calculate() {
  const config      = LOAN_TYPES[loanTypeEl.value];
  const price       = parseFloat(purchaseEl.value)  || 0;
  const down        = config.showDown  ? (parseFloat(downEl.value)  || 0) : 0;
  const trade       = config.showTrade ? (parseFloat(tradeEl.value) || 0) : 0;
  const months      = parseInt(termEl.value);
  const annualRate  = effectiveRate();
  const principal   = Math.max(0, price - down - trade);

  if (principal <= 0) {
    alert('Loan amount must be greater than zero. Check your price, down payment, and trade-in values.');
    return;
  }
  if (annualRate <= 0) {
    alert('Please enter a valid interest rate.');
    return;
  }

  const schedule     = calcLoan(principal, annualRate, months);
  const totalPaid    = schedule.reduce((s, r) => s + r.payment, 0);
  const totalInterest= totalPaid - principal;
  const payoffDate   = schedule[schedule.length - 1].date;

  // Populate summary
  sel('monthlyPayment').textContent    = fmt(schedule[0].payment);
  sel('loanAmountDisplay').textContent = fmt(principal);
  sel('totalInterest').textContent     = fmt(totalInterest);
  sel('totalCost').textContent         = fmt(totalPaid + down + trade);
  sel('aprUsed').textContent           = fmtPct(annualRate);
  sel('payoffDate').textContent        = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(payoffDate);

  resultsSection.style.display = 'block';
  resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });

  // Charts (defer one frame so layout is complete)
  requestAnimationFrame(() => {
    drawLineChart(schedule);
    drawPieChart(principal, totalInterest);
  });

  buildAmortTable(schedule);
  amortSection.style.display = 'none';
  toggleAmort.textContent = 'Show Full Amortization Schedule';
}

// ─── Event wiring ────────────────────────────────────────────────────────────
loanTypeEl.addEventListener('change', applyLoanTypeConfig);
customRateEl.addEventListener('input', updateRateBadge);
creditEl.addEventListener('change', () => { updateCreditNote(); updateRateBadge(); });
purchaseEl.addEventListener('input', updateDownPct);
downEl.addEventListener('input', updateDownPct);
calcBtn.addEventListener('click', calculate);
toggleAmort.addEventListener('click', () => {
  const open = amortSection.style.display === 'block';
  amortSection.style.display = open ? 'none' : 'block';
  toggleAmort.textContent = open ? 'Show Full Amortization Schedule' : 'Hide Amortization Schedule';
});

// Recalculate chart on resize
let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (resultsSection.style.display !== 'none') {
      const schedule = calcLoan(
        parseFloat(sel('loanAmountDisplay').textContent.replace(/[$,]/g, '')) || 0,
        parseFloat(sel('aprUsed').textContent) || 0,
        parseInt(termEl.value)
      );
      if (schedule.length) drawLineChart(schedule);
    }
  }, 200);
});

// ─── Init ────────────────────────────────────────────────────────────────────
applyLoanTypeConfig();
updateCreditNote();
