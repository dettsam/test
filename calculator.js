'use strict';

// ─── Fidelis Loan Config ─────────────────────────────────────────────────────
const LOANS = {
  'auto-new':    { rate: 5.49,  type: 'Fixed',    priceLabel: 'Vehicle Price',   showDown: true,  showTrade: true,  terms: [24,36,48,60,72,84], defaultTerm: 60,  priceMin: 5000,  priceMax: 150000,  priceDefault: 30000, downDefault: 5000  },
  'auto-used':   { rate: 5.49,  type: 'Fixed',    priceLabel: 'Vehicle Price',   showDown: true,  showTrade: true,  terms: [24,36,48,60,72,84], defaultTerm: 60,  priceMin: 3000,  priceMax: 100000,  priceDefault: 22000, downDefault: 3000  },
  'motorcycle':  { rate: 8.00,  type: 'Fixed',    priceLabel: 'Vehicle Price',   showDown: true,  showTrade: true,  terms: [24,36,48,60],       defaultTerm: 48,  priceMin: 2000,  priceMax: 50000,   priceDefault: 12000, downDefault: 2000  },
  'rv':          { rate: 8.00,  type: 'Fixed',    priceLabel: 'Purchase Price',  showDown: true,  showTrade: true,  terms: [24,36,48,60,72,84], defaultTerm: 60,  priceMin: 5000,  priceMax: 200000,  priceDefault: 40000, downDefault: 8000  },
  'personal':    { rate: 12.00, type: 'Fixed',    priceLabel: 'Loan Amount',     showDown: false, showTrade: false, terms: [12,24,36,48,60],    defaultTerm: 36,  priceMin: 500,   priceMax: 30000,   priceDefault: 8000,  downDefault: 0     },
  'mortgage-30': { rate: 6.875, type: 'Fixed',    priceLabel: 'Home Price',      showDown: true,  showTrade: false, terms: [360],               defaultTerm: 360, priceMin: 50000, priceMax: 2000000, priceDefault: 380000,downDefault: 76000 },
  'mortgage-15': { rate: 6.375, type: 'Fixed',    priceLabel: 'Home Price',      showDown: true,  showTrade: false, terms: [180],               defaultTerm: 180, priceMin: 50000, priceMax: 2000000, priceDefault: 380000,downDefault: 76000 },
  'heloc':       { rate: 8.25,  type: 'Variable', priceLabel: 'Credit Limit',    showDown: false, showTrade: false, terms: [60,120,180],        defaultTerm: 120, priceMin: 10000, priceMax: 500000,  priceDefault: 50000, downDefault: 0     },
};

const CREDIT_ADJ = { excellent: 0, good: 0.5, fair: 1.75, poor: 3.50 };

const TERM_LABELS = {
  12:'1 yr', 24:'2 yr', 36:'3 yr', 48:'4 yr', 60:'5 yr',
  72:'6 yr', 84:'7 yr', 120:'10 yr', 180:'15 yr', 360:'30 yr'
};

const LOAN_NAMES = {
  'auto-new':    'New Auto Loan',
  'auto-used':   'Used Auto Loan',
  'motorcycle':  'Motorcycle Loan',
  'rv':          'RV / Boat Loan',
  'personal':    'Personal Loan',
  'mortgage-30': '30-Year Mortgage',
  'mortgage-15': '15-Year Mortgage',
  'heloc':       'Home Equity Line of Credit',
};

// Anchor the rate sheet link to the relevant section on fideliscu.org/rates
const RATE_ANCHORS = {
  'auto-new':    '#vehicle-loans',
  'auto-used':   '#vehicle-loans',
  'motorcycle':  '#vehicle-loans',
  'rv':          '#vehicle-loans',
  'personal':    '#personal-loans',
  'mortgage-30': '#mortgage',
  'mortgage-15': '#mortgage',
  'heloc':       '#home-equity',
};

// Direct links to Fidelis's online application pages
const APPLY_URLS = {
  'auto-new':    'https://www.fideliscu.org/Apply/Vehicle-Loan',
  'auto-used':   'https://www.fideliscu.org/Apply/Vehicle-Loan',
  'motorcycle':  'https://www.fideliscu.org/Apply/Vehicle-Loan',
  'rv':          'https://www.fideliscu.org/Apply/Vehicle-Loan',
  'personal':    'https://www.fideliscu.org/Apply/Personal-Loan',
  'mortgage-30': 'https://www.fideliscu.org/Apply/First-Mortgage',
  'mortgage-15': 'https://www.fideliscu.org/Apply/First-Mortgage',
  'heloc':       'https://www.fideliscu.org/Apply/HELOC',
};

// ─── State ───────────────────────────────────────────────────────────────────
let state = {
  loanType:    'auto-new',
  creditScore: 'excellent',
  term:        60,
  price:       30000,
  down:        5000,
  trade:       0,
  customRate:  null,
};

// ─── DOM shortcuts ───────────────────────────────────────────────────────────
const $  = id => document.getElementById(id);
const fmt  = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtK = n => n >= 1000 ? '$' + (n/1000).toFixed(0) + 'K' : '$' + n;
const fmtPct = n => n.toFixed(3) + '%';

// ─── Rate ────────────────────────────────────────────────────────────────────
function effectiveRate() {
  const base = state.customRate !== null ? state.customRate : LOANS[state.loanType].rate;
  return base + CREDIT_ADJ[state.creditScore];
}

// ─── Amortization ────────────────────────────────────────────────────────────
function amortize(principal, annualRate, months) {
  const r = annualRate / 100 / 12;
  const payment = r === 0
    ? principal / months
    : principal * (r * Math.pow(1+r, months)) / (Math.pow(1+r, months) - 1);

  const rows = [];
  let balance = principal;
  const start = new Date(2026, 3, 26);

  for (let i = 1; i <= months; i++) {
    const interest = balance * r;
    const princ    = Math.min(payment - interest, balance);
    balance       -= princ;
    if (balance < 0.01) balance = 0;
    const date = new Date(start.getFullYear(), start.getMonth() + i, 1);
    rows.push({ num: i, date, payment, principal: princ, interest, balance });
  }
  return rows;
}

// ─── Chart ───────────────────────────────────────────────────────────────────
function drawChart(schedule) {
  const canvas = $('loanChart');
  const wrap   = canvas.parentElement;
  const DPR    = window.devicePixelRatio || 1;
  const W      = wrap.clientWidth;
  const H      = 220;
  canvas.width  = W * DPR;
  canvas.height = H * DPR;
  canvas.style.width  = W + 'px';
  canvas.style.height = H + 'px';

  const ctx = canvas.getContext('2d');
  ctx.scale(DPR, DPR);
  ctx.clearRect(0, 0, W, H);

  const pad = { t: 16, r: 16, b: 36, l: 62 };
  const cW  = W - pad.l - pad.r;
  const cH  = H - pad.t - pad.b;

  // sample down for perf
  const step = Math.max(1, Math.floor(schedule.length / 80));
  const pts  = schedule.filter((_, i) => i % step === 0 || i === schedule.length - 1);

  const maxBal = pts[0].balance + pts[0].interest;
  const range  = maxBal || 1;

  const xOf = i => pad.l + (i / (pts.length - 1)) * cW;
  const yOf = v => pad.t + cH - (v / range) * cH;

  // Grid
  ctx.strokeStyle = '#F0F4F9';
  ctx.lineWidth   = 1;
  for (let g = 0; g <= 4; g++) {
    const y   = pad.t + (g / 4) * cH;
    const val = maxBal * (1 - g / 4);
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + cW, y); ctx.stroke();
    ctx.fillStyle  = '#8FA3C0';
    ctx.font       = '11px Inter, sans-serif';
    ctx.textAlign  = 'right';
    ctx.fillText(val >= 1000 ? '$' + (val/1000).toFixed(0)+'K' : '$'+val.toFixed(0), pad.l - 6, y + 4);
  }

  // Build cumulative interest path
  let cumInt = 0;
  const intCum = pts.map(p => { cumInt += p.interest; return cumInt; });
  const intScale = cH / (maxBal || 1);

  // Interest area fill
  ctx.beginPath();
  ctx.moveTo(xOf(0), pad.t + cH);
  intCum.forEach((v, i) => ctx.lineTo(xOf(i), pad.t + cH - v * intScale));
  ctx.lineTo(xOf(pts.length - 1), pad.t + cH);
  ctx.closePath();
  const gInt = ctx.createLinearGradient(0, pad.t, 0, pad.t + cH);
  gInt.addColorStop(0, 'rgba(82,194,122,0.35)');
  gInt.addColorStop(1, 'rgba(82,194,122,0.04)');
  ctx.fillStyle = gInt;
  ctx.fill();

  // Interest line
  ctx.beginPath();
  intCum.forEach((v, i) => {
    const fn = i === 0 ? 'moveTo' : 'lineTo';
    ctx[fn](xOf(i), pad.t + cH - v * intScale);
  });
  ctx.strokeStyle = '#52C27A';
  ctx.lineWidth   = 2;
  ctx.stroke();

  // Balance area fill
  ctx.beginPath();
  ctx.moveTo(xOf(0), yOf(pts[0].balance));
  pts.forEach((p, i) => ctx.lineTo(xOf(i), yOf(p.balance)));
  ctx.lineTo(xOf(pts.length - 1), pad.t + cH);
  ctx.lineTo(xOf(0), pad.t + cH);
  ctx.closePath();
  const gBal = ctx.createLinearGradient(0, pad.t, 0, pad.t + cH);
  gBal.addColorStop(0, 'rgba(0,75,141,0.25)');
  gBal.addColorStop(1, 'rgba(0,75,141,0.02)');
  ctx.fillStyle = gBal;
  ctx.fill();

  // Balance line
  ctx.beginPath();
  pts.forEach((p, i) => {
    const fn = i === 0 ? 'moveTo' : 'lineTo';
    ctx[fn](xOf(i), yOf(p.balance));
  });
  ctx.strokeStyle = '#004B8D';
  ctx.lineWidth   = 2.5;
  ctx.stroke();

  // X-axis year labels
  ctx.fillStyle  = '#8FA3C0';
  ctx.font       = '11px Inter, sans-serif';
  ctx.textAlign  = 'center';
  const months   = schedule.length;
  const yStep    = months <= 60 ? 12 : months <= 120 ? 24 : 60;
  for (let m = yStep; m <= months; m += yStep) {
    const idx = pts.findIndex(p => p.num >= m);
    if (idx < 0) continue;
    ctx.fillText('Yr ' + Math.round(m/12), xOf(idx), H - pad.b + 16);
  }
}

// ─── Ring chart ──────────────────────────────────────────────────────────────
const CIRC = 2 * Math.PI * 82; // ≈515

function updateRing(principal, totalInterest, downAndTrade) {
  const total     = principal + totalInterest + downAndTrade;
  const princFrac = principal     / total;
  const intFrac   = totalInterest / total;

  // Principal arc starts at top, interest arc follows
  const princLen = CIRC * princFrac;
  const intLen   = CIRC * intFrac;

  const ringP = $('ringPrincipal');
  const ringI = $('ringInterest');

  // Principal: offset = CIRC - length
  ringP.style.strokeDashoffset = CIRC - princLen;
  // Interest: offset such that it starts after principal
  // We rotate the interest ring visually by using a stroke-dasharray trick
  // Actually: draw interest starting after principal gap
  // Simplest: use two separate arcs via CSS rotation
  ringI.style.strokeDashoffset  = CIRC - intLen;
  ringI.style.transform         = `rotate(${princFrac * 360}deg)`;
  ringI.style.transformOrigin   = 'center';
}

// ─── Amortization table ───────────────────────────────────────────────────────
function buildTable(schedule) {
  const mfmt = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' });
  $('amortBody').innerHTML = schedule.map(r => `
    <tr>
      <td>${r.num}</td>
      <td>${mfmt.format(r.date)}</td>
      <td>${fmt(r.payment)}</td>
      <td>${fmt(r.principal)}</td>
      <td>${fmt(r.interest)}</td>
      <td>${fmt(r.balance)}</td>
    </tr>`).join('');
}

// ─── Savings tip ─────────────────────────────────────────────────────────────
function updateTip(principal, annualRate, months, totalInterest) {
  const tipBox  = $('tipBox');
  const tipText = $('tipText');

  if (months <= 12 || principal <= 0) { tipBox.style.display = 'none'; return; }

  // How much saved by adding $50/month
  const r  = annualRate / 100 / 12;
  if (r === 0) { tipBox.style.display = 'none'; return; }

  const extraPayment = 50;
  const newPayment   = (principal * (r * Math.pow(1+r, months)) / (Math.pow(1+r, months) - 1)) + extraPayment;

  // months to pay off with extra payment
  let bal = principal, m = 0;
  while (bal > 0 && m < months * 2) {
    bal = bal * (1 + r) - newPayment;
    m++;
    if (bal < 0) { bal = 0; break; }
  }

  const savedMonths   = months - m;
  const newTotalInt   = newPayment * m - principal;
  const savedInterest = totalInterest - newTotalInt;

  if (savedMonths > 0 && savedInterest > 50) {
    tipBox.style.display = 'flex';
    tipText.textContent  = `Adding just $50/month saves you ${fmt(savedInterest)} in interest and pays off your loan ${savedMonths} month${savedMonths !== 1 ? 's' : ''} sooner.`;
  } else {
    tipBox.style.display = 'none';
  }
}

// ─── Animated number counter ──────────────────────────────────────────────────
let animFrame = null;
function animateValue(el, from, to, duration = 500) {
  if (animFrame) cancelAnimationFrame(animFrame);
  const start = performance.now();
  function step(now) {
    const t = Math.min((now - start) / duration, 1);
    const ease = 1 - Math.pow(1 - t, 3);
    el.textContent = fmt(from + (to - from) * ease);
    if (t < 1) animFrame = requestAnimationFrame(step);
  }
  animFrame = requestAnimationFrame(step);
}

// ─── Main update ─────────────────────────────────────────────────────────────
let lastMonthly = 0;
update._last = {};

function update() {
  const cfg       = LOANS[state.loanType];
  const price     = state.price;
  const down      = cfg.showDown  ? state.down  : 0;
  const trade     = cfg.showTrade ? state.trade : 0;
  const principal = Math.max(0, price - down - trade);
  const rate      = effectiveRate();
  const months    = state.term;

  if (principal <= 0 || rate <= 0) return;

  const schedule     = amortize(principal, rate, months);
  const totalPaid    = schedule.reduce((s, r) => s + r.payment, 0);
  const totalInterest = totalPaid - principal;
  const monthly      = schedule[0].payment;
  const payoffDate   = schedule[schedule.length - 1].date;

  // Monthly payment animated
  animateValue($('monthlyPayment'), lastMonthly, monthly);
  lastMonthly = monthly;

  // Legend values
  $('legendPrincipal').textContent = fmt(principal);
  $('legendInterest').textContent  = fmt(totalInterest);
  $('legendDown').textContent      = fmt(down + trade);

  // Stats
  $('loanAmountStat').textContent   = fmt(principal);
  $('totalInterestStat').textContent= fmt(totalInterest);
  $('totalCostStat').textContent    = fmt(totalPaid + down + trade);
  $('payoffDateStat').textContent   = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(payoffDate);

  // Down pct badge
  if (cfg.showDown && price > 0) {
    $('downPctBadge').textContent = ((down / price) * 100).toFixed(1) + '%';
  }

  // Ring
  updateRing(principal, totalInterest, down + trade);

  // Rate badge + rate sheet link
  $('rateDisplay').textContent     = fmtPct(rate);
  $('rateTypeDisplay').textContent = cfg.type + ' Rate';
  $('rateSheetLink').href          = 'https://www.fideliscu.org/rates' + (RATE_ANCHORS[state.loanType] || '');

  // Store for modal
  update._last = { principal, down, trade, rate, months, monthly, totalInterest, totalPaid: totalPaid + down + trade };

  // Chart
  requestAnimationFrame(() => drawChart(schedule));

  // Table
  buildTable(schedule);

  // Tip
  updateTip(principal, rate, months, totalInterest);
}

// ─── UI builders ─────────────────────────────────────────────────────────────
function buildTermButtons() {
  const cfg      = LOANS[state.loanType];
  const container = $('termButtons');
  container.innerHTML = '';
  cfg.terms.forEach(m => {
    const btn = document.createElement('button');
    btn.className   = 'term-btn' + (m === state.term ? ' active' : '');
    btn.textContent = TERM_LABELS[m] || m + ' mo';
    btn.addEventListener('click', () => {
      state.term = m;
      container.querySelectorAll('.term-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      update();
    });
    container.appendChild(btn);
  });
}

function applyLoanType() {
  const cfg = LOANS[state.loanType];

  // Ensure term is valid
  if (!cfg.terms.includes(state.term)) state.term = cfg.defaultTerm;

  // Set default values
  state.price = cfg.priceDefault;
  state.down  = cfg.downDefault;
  state.trade = 0;

  // Update purchase label
  $('purchaseLabel').textContent = cfg.priceLabel;

  // Show/hide down & trade
  $('downPaymentGroup').style.display = cfg.showDown  ? '' : 'none';
  $('tradeInGroup').style.display     = cfg.showTrade ? '' : 'none';

  // Update price slider range
  const slider = $('purchaseSlider');
  slider.min   = cfg.priceMin;
  slider.max   = cfg.priceMax;
  slider.value = cfg.priceDefault;
  $('sliderMin').textContent = fmtK(cfg.priceMin);
  $('sliderMax').textContent = fmtK(cfg.priceMax);

  // Update price input
  $('purchasePrice').value = cfg.priceDefault;

  // Down slider
  const downMax = Math.round(cfg.priceDefault * 0.5 / 1000) * 1000;
  $('downSlider').max   = downMax;
  $('downSlider').value = cfg.downDefault;
  $('downSliderMax').textContent = fmtK(downMax);
  $('downPayment').value = cfg.downDefault;

  // Trade
  $('tradeIn').value = 0;

  // Rate badge
  $('rateDisplay').textContent     = fmtPct(cfg.rate + CREDIT_ADJ[state.creditScore]);
  $('rateTypeDisplay').textContent = cfg.type + ' Rate';

  buildTermButtons();
  update();
}

// ─── Event listeners ─────────────────────────────────────────────────────────

// Loan type tabs
document.querySelectorAll('.type-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.type-tab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.loanType = btn.dataset.type;
    state.customRate = null;
    $('customRate').value = '';
    applyLoanType();
  });
});

// Credit score
document.querySelectorAll('.credit-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.credit-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.creditScore = btn.dataset.score;
    update();
  });
});

// Custom rate
$('customRate').addEventListener('input', e => {
  const v = parseFloat(e.target.value);
  state.customRate = (!isNaN(v) && v > 0) ? v : null;
  update();
});

// Purchase price input + slider sync
$('purchasePrice').addEventListener('input', e => {
  state.price = parseFloat(e.target.value) || 0;
  $('purchaseSlider').value = state.price;
  // Update down slider max
  const newMax = Math.round(state.price * 0.5 / 1000) * 1000;
  $('downSlider').max = newMax;
  $('downSliderMax').textContent = fmtK(newMax);
  update();
});
$('purchaseSlider').addEventListener('input', e => {
  state.price = parseInt(e.target.value);
  $('purchasePrice').value = state.price;
  const newMax = Math.round(state.price * 0.5 / 1000) * 1000;
  $('downSlider').max = newMax;
  $('downSliderMax').textContent = fmtK(newMax);
  update();
});

// Down payment input + slider sync
$('downPayment').addEventListener('input', e => {
  state.down = parseFloat(e.target.value) || 0;
  $('downSlider').value = state.down;
  update();
});
$('downSlider').addEventListener('input', e => {
  state.down = parseInt(e.target.value);
  $('downPayment').value = state.down;
  update();
});

// Trade-in
$('tradeIn').addEventListener('input', e => {
  state.trade = parseFloat(e.target.value) || 0;
  update();
});

// Amortization toggle
$('toggleAmort').addEventListener('click', () => {
  const content  = $('amortContent');
  const chevron  = document.querySelector('.chevron');
  const open     = content.style.display === 'block';
  content.style.display = open ? 'none' : 'block';
  chevron.classList.toggle('open', !open);
});

// Resize redraws chart
let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(update, 150);
});

// ─── Modal ────────────────────────────────────────────────────────────────────
function openModal() {
  const last = update._last || {};
  const cfg  = LOANS[state.loanType];

  // Populate visible summary
  $('modalLoanType').textContent     = LOAN_NAMES[state.loanType] || 'Loan';
  $('mType').textContent             = LOAN_NAMES[state.loanType];
  $('mLoanAmount').textContent       = last.principal  != null ? fmt(last.principal)      : '—';
  $('mDown').textContent             = last.down       != null ? fmt(last.down)           : '—';
  $('mTrade').textContent            = last.trade      != null ? fmt(last.trade)          : '—';
  $('mRate').textContent             = last.rate       != null ? fmtPct(last.rate)        : '—';
  $('mTerm').textContent             = last.months     != null ? (TERM_LABELS[last.months] || last.months + ' mo') : '—';
  $('mMonthly').textContent          = last.monthly    != null ? fmt(last.monthly)        : '—';
  $('mTotalInterest').textContent    = last.totalInterest != null ? fmt(last.totalInterest) : '—';
  $('mTotalCost').textContent        = last.totalPaid  != null ? fmt(last.totalPaid)      : '—';

  // Show/hide down & trade rows
  $('mDownRow').style.display  = cfg.showDown  ? '' : 'none';
  $('mTradeRow').style.display = cfg.showTrade ? '' : 'none';

  // Populate hidden fields (carried as URL params to application page)
  $('hLoanType').value   = LOAN_NAMES[state.loanType];
  $('hLoanAmount').value = last.principal  != null ? fmt(last.principal)  : '';
  $('hDown').value       = last.down       != null ? fmt(last.down)       : '';
  $('hRate').value       = last.rate       != null ? fmtPct(last.rate)    : '';
  $('hTerm').value       = last.months     != null ? (TERM_LABELS[last.months] || last.months + ' mo') : '';
  $('hMonthly').value    = last.monthly    != null ? fmt(last.monthly)    : '';

  // Set apply link with URL params so Fidelis can see the referred data
  const params = new URLSearchParams({
    loan_type:   LOAN_NAMES[state.loanType],
    amount:      last.principal  != null ? Math.round(last.principal)  : '',
    down:        last.down       != null ? Math.round(last.down)       : '',
    rate:        last.rate       != null ? last.rate.toFixed(3)        : '',
    term_months: last.months || '',
    monthly_est: last.monthly   != null ? last.monthly.toFixed(2)     : '',
    source:      'loan-calculator',
  });
  $('modalApplyLink').href = (APPLY_URLS[state.loanType] || 'https://www.fideliscu.org') + '?' + params.toString();

  $('modalOverlay').style.display = 'flex';
  document.body.style.overflow    = 'hidden';
}

function closeModal() {
  $('modalOverlay').style.display = 'none';
  document.body.style.overflow    = '';
}

$('applyBtn').addEventListener('click', openModal);
$('modalClose').addEventListener('click', closeModal);
$('modalOverlay').addEventListener('click', e => { if (e.target === $('modalOverlay')) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

// ─── Init ─────────────────────────────────────────────────────────────────────
applyLoanType();
