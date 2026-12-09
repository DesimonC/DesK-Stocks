const originalAssets = [
  { symbol: "NOVA", name: "Nova Energy (demo)", market: "UK", price: 24.80, move: 1.8, volume: 1.35, volatility: 2.1 },
  { symbol: "HLTH", name: "Harbour Health (demo)", market: "UK", price: 18.35, move: 1.2, volume: 1.18, volatility: 1.4 },
  { symbol: "RIVR", name: "River Retail (demo)", market: "UK", price: 12.60, move: 0.6, volume: 1.42, volatility: 2.8 },
  { symbol: "ASTR", name: "Aster Systems (demo)", market: "US", price: 31.20, move: 2.3, volume: 1.08, volatility: 4.2 },
  { symbol: "MINT", name: "Mint Foods (demo)", market: "UK", price: 9.45, move: -0.3, volume: 0.91, volatility: 1.1 },
  { symbol: "VOLT", name: "Volt Mobility (demo)", market: "US", price: 16.70, move: 1.6, volume: 1.31, volatility: 3.6 }
];

const stored = readStore();
let state = stored || {
  cash: 100,
  session: 1,
  assets: originalAssets.map(asset => ({ ...asset, entryPrice: asset.price })),
  holdings: {}
};

const $ = id => document.getElementById(id);
const money = value => new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(value);
const round = value => Math.round(value * 100) / 100;

function readStore() {
  try {
    const value = JSON.parse(localStorage.getItem("deskStocksPaperAccount"));
    if (value && Array.isArray(value.assets) && value.holdings) return value;
  } catch (_) {}
  return null;
}
function save() {
  localStorage.setItem("deskStocksPaperAccount", JSON.stringify(state));
}
function score(asset) {
  const momentum = Math.max(0, Math.min(55, 28 + asset.move * 7));
  const volume = Math.max(0, Math.min(25, 10 + (asset.volume - 1) * 30));
  const riskPenalty = Math.max(0, Math.min(28, asset.volatility * 5));
  return Math.round(Math.max(5, Math.min(95, momentum + volume - riskPenalty)));
}
function renderIdeas() {
  const market = $("market-filter").value;
  const assets = state.assets
    .filter(asset => market === "all" || asset.market === market)
    .sort((a, b) => score(b) - score(a));
  $("ideas-list").innerHTML = assets.map(asset => {
    const moveClass = asset.move >= 0 ? "" : "down";
    const trendReason = asset.move >= 0
      ? `Demo price trend is up ${Math.abs(asset.move).toFixed(1)}% this session`
      : `Demo price trend is down ${Math.abs(asset.move).toFixed(1)}% this session`;
    const riskText = asset.volatility >= 3 ? "Higher demo volatility: price swings can be sharp." : "Price can still reverse; the score is not a forecast.";
    const scoreValue = score(asset);
    return `<article class="idea-card">
      <div class="idea-top"><div><div class="symbol">${asset.symbol}</div><div class="company">${asset.name}</div></div><span class="market-tag">${asset.market} · DEMO</span></div>
      <div class="price-row"><span class="price">${money(asset.price)}</span><span class="change ${moveClass}">${asset.move >= 0 ? "+" : ""}${asset.move.toFixed(1)}%</span></div>
      <div class="score-row"><span>Trend watch score</span><span class="score">${scoreValue}/100</span></div>
      <div class="score-track"><div class="score-fill" style="width:${scoreValue}%"></div></div>
      <p class="reason">${trendReason}; demo volume is ${asset.volume.toFixed(2)}× its sample average.</p>
      <div class="risk"><strong>Risk to watch:</strong> ${riskText}</div>
      <div class="card-actions">
        <select id="amount-${asset.symbol}" aria-label="Paper investment amount for ${asset.symbol}">
          <option value="5">£5</option><option value="10" selected>£10</option><option value="20">£20</option>
        </select>
        <button class="buy-btn" data-buy="${asset.symbol}" ${state.cash < 5 ? "disabled" : ""}>Practice buy</button>
      </div>
    </article>`;
  }).join("") || '<div class="empty-state">No demo shares in this market.</div>';
}
function holdingsValue() {
  return Object.entries(state.holdings).reduce((sum, [symbol, holding]) => {
    const asset = state.assets.find(item => item.symbol === symbol);
    return sum + (asset ? asset.price * holding.units : 0);
  }, 0);
}
function renderHoldings() {
  const entries = Object.entries(state.holdings).filter(([, holding]) => holding.units > 0);
  if (!entries.length) {
    $("holdings-list").innerHTML = '<div class="empty-state">No open practice positions yet. Choose an idea above to try a paper trade.</div>';
    return;
  }
  $("holdings-list").innerHTML = entries.map(([symbol, holding]) => {
    const asset = state.assets.find(item => item.symbol === symbol);
    const value = asset.price * holding.units;
    const pnl = value - holding.cost;
    const pnlClass = pnl >= 0 ? "holding-positive" : "holding-negative";
    const stopPercent = Math.max(1, Math.min(25, Number($("stop-percent").value) || 5));
    const stopPrice = holding.entryPrice * (1 - stopPercent / 100);
    const warningPercent = Math.max(0.5, stopPercent - 2);
    const warningPrice = holding.entryPrice * (1 - warningPercent / 100);
    const stopOn = $("stop-enabled").checked;
    const approachingStop = stopOn && asset.price <= warningPrice && asset.price > stopPrice;
    return `<article class="holding-row">
      <div><strong>${symbol} · ${asset.name}</strong><div class="holding-sub">${holding.units.toFixed(4)} demo shares</div>${approachingStop ? `<div class="stop-warning" role="status">⚠ Near auto-sell level</div>` : ""}</div>
      <div><span class="label">VALUE</span><div><strong>${money(value)}</strong></div></div>
      <div><span class="label">PRACTICE P/L</span><div class="${pnlClass}"><strong>${pnl >= 0 ? "+" : ""}${money(pnl)}</strong></div></div>
      <div><span class="holding-sub">${stopOn ? `Auto-sell at ${money(stopPrice)}` : "Auto-sell off"}${approachingStop ? ` · warning zone starts at ${money(warningPrice)}` : ""}</span><button class="sell-btn" data-sell="${symbol}">Sell paper position</button></div>
    </article>`;
  }).join("");
}
function renderSummary() {
  const invested = holdingsValue();
  const total = state.cash + invested;
  const pl = total - 100;
  $("cash-balance").textContent = money(state.cash);
  $("cash-metric").textContent = money(state.cash);
  $("invested-value").textContent = money(invested);
  $("portfolio-value").textContent = money(total);
  $("day-pl").textContent = `${pl >= 0 ? "+" : ""}${money(pl)}`;
  $("day-pl").className = pl >= 0 ? "holding-positive" : "holding-negative";
  $("session-count").textContent = state.session;
}
function render() {
  renderSummary();
  renderIdeas();
  renderHoldings();
}
let toastTimer;
function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}
function buy(symbol) {
  const asset = state.assets.find(item => item.symbol === symbol);
  const amount = Number($(`amount-${symbol}`).value);
  const spend = Math.min(amount, state.cash);
  if (spend < 1) return toast("Not enough paper cash for this order.");
  const units = spend / asset.price;
  const old = state.holdings[symbol];
  if (old) {
    const newUnits = old.units + units;
    old.entryPrice = (old.entryPrice * old.units + asset.price * units) / newUnits;
    old.units = newUnits;
    old.cost += spend;
  } else {
    state.holdings[symbol] = { units, cost: spend, entryPrice: asset.price };
  }
  state.cash = round(state.cash - spend);
  save();
  render();
  toast(`Paper buy placed for ${money(spend)} of ${symbol}.`);
}
function sell(symbol, reason = "Paper position sold") {
  const holding = state.holdings[symbol];
  const asset = state.assets.find(item => item.symbol === symbol);
  if (!holding || !asset) return;
  const proceeds = round(holding.units * asset.price);
  delete state.holdings[symbol];
  state.cash = round(state.cash + proceeds);
  save();
  render();
  toast(`${reason}: ${symbol} sold at ${money(asset.price)} demo price.`);
}
function advanceSession() {
  state.session += 1;
  const triggered = [];
  state.assets.forEach(asset => {
    const noise = (Math.random() - 0.48) * (asset.volatility * 1.7);
    const dailyMove = Math.max(-12, Math.min(10, asset.move * 0.45 + noise));
    asset.price = round(Math.max(0.5, asset.price * (1 + dailyMove / 100)));
    asset.move = round(dailyMove);
    asset.volume = Math.max(0.55, round(asset.volume + (Math.random() - 0.5) * 0.35));
  });
  const warnings = [];
  if ($("stop-enabled").checked) {
    Object.entries(state.holdings).forEach(([symbol, holding]) => {
      const asset = state.assets.find(item => item.symbol === symbol);
      const stopPercent = Math.max(1, Math.min(25, Number($("stop-percent").value) || 5));
      const stopPrice = holding.entryPrice * (1 - stopPercent / 100);
      const warningPercent = Math.max(0.5, stopPercent - 2);
      const warningPrice = holding.entryPrice * (1 - warningPercent / 100);
      if (asset.price <= stopPrice) {
        triggered.push(symbol);
      } else if (asset.price <= warningPrice && !holding.warningNotified) {
        holding.warningNotified = true;
        warnings.push(symbol);
      } else if (asset.price > warningPrice) {
        holding.warningNotified = false;
      }
    });
  }
  save();
  render();
  if (triggered.length) {
    triggered.forEach(symbol => sell(symbol, "Stop-loss triggered"));
  } else if (warnings.length) {
    toast(`Warning: ${warnings.join(", ")} nearing auto-sell level. Check your open positions.`);
  } else {
    toast("Demo session advanced. Prices are simulated.");
  }
}

$("ideas-list").addEventListener("click", event => {
  const button = event.target.closest("[data-buy]");
  if (button) buy(button.dataset.buy);
});
$("holdings-list").addEventListener("click", event => {
  const button = event.target.closest("[data-sell]");
  if (button) sell(button.dataset.sell);
});
$("market-filter").addEventListener("change", renderIdeas);
$("advance-session").addEventListener("click", advanceSession);
$("stop-enabled").addEventListener("change", () => { save(); renderHoldings(); });
$("stop-percent").addEventListener("change", event => {
  event.target.value = Math.max(1, Math.min(25, Number(event.target.value) || 5));
  save();
  renderHoldings();
});

render();
