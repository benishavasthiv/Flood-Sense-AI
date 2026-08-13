// ============================================================================
// FloodSense AI — front-end logic
// Ambient rain + wave animation, city search/chip selection, prediction call,
// and the animated tide-gauge readout.
// ============================================================================

const CITY_CHIPS = Array.from(document.querySelectorAll('.chip'));
const CITY_NAMES = CITY_CHIPS.map(c => c.dataset.city);

/* ---------------------------------------------------------------------
   1. Ambient rain canvas
--------------------------------------------------------------------- */
(function initRain() {
  const canvas = document.getElementById('rain-canvas');
  const ctx = canvas.getContext('2d');
  let drops = [];
  let w, h;

  function resize() {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
    const count = Math.floor((w * h) / 22000);
    drops = Array.from({ length: count }, makeDrop);
  }

  function makeDrop() {
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      len: 8 + Math.random() * 16,
      speed: 4 + Math.random() * 6,
      opacity: 0.08 + Math.random() * 0.22,
    };
  }

  function tick() {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#8FE9DC';
    ctx.lineWidth = 1;
    for (const d of drops) {
      ctx.globalAlpha = d.opacity;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 2, d.y + d.len);
      ctx.stroke();
      d.y += d.speed;
      d.x -= 0.4;
      if (d.y > h) {
        d.y = -d.len;
        d.x = Math.random() * w;
      }
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(tick);
  }

  window.addEventListener('resize', resize);
  resize();
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    tick();
  }
})();

/* ---------------------------------------------------------------------
   2. Ambient wave background (gentle sine drift on two layered paths)
--------------------------------------------------------------------- */
(function initWaves() {
  const back = document.getElementById('wave-back');
  const front = document.getElementById('wave-front');
  if (!back || !front) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let t = 0;
  function buildPath(phase, amp, baseline) {
    const points = [];
    const step = 240;
    for (let x = 0; x <= 1440; x += step) {
      const y = baseline + Math.sin((x / 1440) * Math.PI * 2 + phase) * amp;
      points.push([x, y]);
    }
    let d = `M0,${points[0][1]}`;
    for (let i = 1; i < points.length; i++) {
      const [px, py] = points[i - 1];
      const [cx, cy] = points[i];
      const midX = (px + cx) / 2;
      d += ` C ${midX},${py} ${midX},${cy} ${cx},${cy}`;
    }
    d += ` L1440,220 L0,220 Z`;
    return d;
  }

  function animate() {
    t += 0.006;
    back.setAttribute('d', buildPath(t, 18, 140));
    front.setAttribute('d', buildPath(t * 1.3 + 2, 22, 158));
    requestAnimationFrame(animate);
  }
  animate();
})();

/* ---------------------------------------------------------------------
   3. City search box + suggestions + chip selection
--------------------------------------------------------------------- */
const input = document.getElementById('city-input');
const suggestionsBox = document.getElementById('suggestions');
let highlightedIndex = -1;

function renderSuggestions(query) {
  const q = query.trim().toLowerCase();
  suggestionsBox.innerHTML = '';
  highlightedIndex = -1;
  if (!q) {
    suggestionsBox.classList.remove('active');
    return;
  }
  const matches = CITY_NAMES.filter(c => c.toLowerCase().includes(q)).slice(0, 8);
  if (matches.length === 0) {
    suggestionsBox.classList.remove('active');
    return;
  }
  matches.forEach(city => {
    const item = document.createElement('div');
    item.className = 'suggestion-item';
    item.textContent = city;
    item.addEventListener('click', () => {
      input.value = city;
      suggestionsBox.classList.remove('active');
      setSelectedChip(city);
      runAnalysis(city);
    });
    suggestionsBox.appendChild(item);
  });
  suggestionsBox.classList.add('active');
}

input.addEventListener('input', () => renderSuggestions(input.value));

input.addEventListener('keydown', (e) => {
  const items = Array.from(suggestionsBox.querySelectorAll('.suggestion-item'));
  if (e.key === 'ArrowDown' && items.length) {
    e.preventDefault();
    highlightedIndex = (highlightedIndex + 1) % items.length;
    items.forEach((it, i) => it.classList.toggle('highlighted', i === highlightedIndex));
  } else if (e.key === 'ArrowUp' && items.length) {
    e.preventDefault();
    highlightedIndex = (highlightedIndex - 1 + items.length) % items.length;
    items.forEach((it, i) => it.classList.toggle('highlighted', i === highlightedIndex));
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (highlightedIndex >= 0 && items[highlightedIndex]) {
      items[highlightedIndex].click();
    } else {
      suggestionsBox.classList.remove('active');
      runAnalysis(input.value);
    }
  } else if (e.key === 'Escape') {
    suggestionsBox.classList.remove('active');
  }
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('.search-box')) {
    suggestionsBox.classList.remove('active');
  }
});

function setSelectedChip(city) {
  CITY_CHIPS.forEach(chip => {
    chip.classList.toggle('selected', chip.dataset.city.toLowerCase() === city.toLowerCase());
  });
}

CITY_CHIPS.forEach(chip => {
  chip.addEventListener('click', () => {
    const city = chip.dataset.city;
    input.value = city;
    setSelectedChip(city);
    runAnalysis(city);
  });
});

document.getElementById('analyze-btn').addEventListener('click', () => {
  runAnalysis(input.value);
});

/* ---------------------------------------------------------------------
   4. Prediction request + result rendering
--------------------------------------------------------------------- */
const resultSection = document.getElementById('result-section');
const emptyState = document.getElementById('empty-state');
const analyzeBtn = document.getElementById('analyze-btn');

async function runAnalysis(rawLocation) {
  const location = (rawLocation || '').trim();
  if (!location) {
    input.classList.add('shake');
    input.focus();
    setTimeout(() => input.classList.remove('shake'), 400);
    return;
  }

  analyzeBtn.classList.add('loading');
  analyzeBtn.querySelector('span').textContent = 'ANALYZING…';

  try {
    const res = await fetch('/predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ location }),
    });
    const data = await res.json();

    if (!res.ok) {
      alert(data.error || 'Something went wrong.');
      return;
    }

    setSelectedChip(data.location);
    renderResult(data);
  } catch (err) {
    alert('Could not reach the prediction server. Is app.py running?');
  } finally {
    analyzeBtn.classList.remove('loading');
    analyzeBtn.querySelector('span').textContent = 'ANALYZE';
  }
}

const RISK_COLORS = {
  LOW: ['#3ED598', '#29E7C9'],
  MODERATE: ['#FFD060', '#FFB020'],
  HIGH: ['#FF7A6E', '#FF4D5E'],
};

function renderResult(data) {
  emptyState.hidden = true;
  resultSection.hidden = false;

  document.getElementById('result-city').textContent = data.location;

  const banner = document.getElementById('risk-banner');
  banner.className = 'risk-banner ' + data.risk;
  document.getElementById('risk-icon').textContent = data.icon;
  document.getElementById('risk-label').textContent = data.risk + ' RISK';

  // env grid
  const envGrid = document.getElementById('env-grid');
  envGrid.innerHTML = '';
  Object.entries(data.env).forEach(([label, value]) => {
    const item = document.createElement('div');
    item.className = 'env-item';
    item.innerHTML = `<div class="env-item-label">${label}</div><div class="env-item-value">${value}</div>`;
    envGrid.appendChild(item);
  });

  // tips
  const tipsGrid = document.getElementById('tips-grid');
  tipsGrid.innerHTML = '';
  data.tips.forEach(tip => {
    const card = document.createElement('div');
    card.className = 'tip-card ' + data.risk;
    card.textContent = tip;
    tipsGrid.appendChild(card);
  });

  animateGauge(data.probability, data.risk);

  // rising tide line reflects probability
  const tideLine = document.getElementById('tide-line');
  tideLine.style.bottom = `${data.probability * 0.6}px`;

  resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ---------------------------------------------------------------------
   5. Animated arc gauge
--------------------------------------------------------------------- */
function animateGauge(targetPct, risk) {
  const arc = document.getElementById('gauge-fill-arc');
  const tip = document.getElementById('gauge-tip');
  const numberEl = document.getElementById('gauge-number');
  const [c1, c2] = RISK_COLORS[risk] || RISK_COLORS.LOW;

  document.getElementById('grad-stop-1').setAttribute('stop-color', c1);
  document.getElementById('grad-stop-2').setAttribute('stop-color', c2);
  tip.style.fill = c2;
  tip.style.color = c2;
  numberEl.style.color = c2;

  const length = arc.getTotalLength();
  arc.style.strokeDasharray = `${length}`;

  const startPct = animateGauge._current || 0;
  const duration = 900;
  const startTime = performance.now();

  function frame(now) {
    const progress = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    const pct = startPct + (targetPct - startPct) * eased;

    const offset = length * (1 - pct / 100);
    arc.style.strokeDashoffset = `${offset}`;

    const point = arc.getPointAtLength(length * (pct / 100));
    tip.setAttribute('cx', point.x);
    tip.setAttribute('cy', point.y);

    numberEl.textContent = pct.toFixed(1);

    if (progress < 1) {
      requestAnimationFrame(frame);
    } else {
      animateGauge._current = targetPct;
    }
  }
  requestAnimationFrame(frame);
}
