const originalAssets = [
  { symbol: "SHEL", name: "Shell plc", isin: "GB00BP6MXD84", market: "UK", price: null, move: 0 },
  { symbol: "HSBA", name: "HSBC Holdings plc", isin: "GB0005405286", market: "UK", price: null, move: 0 },
  { symbol: "BP.", name: "BP p.l.c.", isin: "GB0007980591", market: "UK", price: null, move: 0 },
  { symbol: "LLOY", name: "Lloyds Banking Group plc", isin: "GB0008706128", market: "UK", price: null, move: 0 },
  { symbol: "VOD", name: "Vodafone Group plc", isin: "GB00BH4HKS39", market: "UK", price: null, move: 0 },
  { symbol: "AZN", name: "AstraZeneca plc", isin: "GB0009895292", market: "UK", price: null, move: 0 }
];

const $ = id => document.getElementById(id);
const money = value => new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(value);
const round = value => Math.round(value * 100) / 100;
const formatQuoteTime = value => value ? new Date(value).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) + " UTC" : "time unavailable";

function readStore() {
  try {
    const value = JSON.parse(localStorage.getItem("deskStocksPaperAccountV2"));
    if (value && Array.isArray(value.assets) && value.holdings) return value;
  } catch (_) {}
  return null;
}
let state = readStore() || {
  cash: 100,
  session: 0,
  assets: originalAssets.map(asset => ({ ...asset })),
  holdings: {},
  lastQuoteCheck: null
};
state.assets = originalAssets.map(stock => {
  const saved = state.assets.find(asset => asset.symbol === stock.symbol);
  return Object.assign({}, stock, saved || {});
});
let refreshingQuotes = false;

function save() {
  localStorage.setItem("deskStocksPaperAccountV2", JSON.stringify(state));
}
function score(asset) {
  if (!Number.isFinite(asset.price) || !Number.isFinite(asset.move)) return 0;
  return Math.round(Math.max(5, Math.min(95, 50 + asset.move * 8)));
}
function renderIdeas() {
  const market = $("market-filter").value;
  const assets = state.assets.filter(asset => market === "all" || asset.market === market)
    .sort((a, b) => score(b) - score(a));
  $("ideas-list").innerHTML = assets.map(asset => {
    const moveClass = asset.move >= 0 ? "" : "down";
    const priceLabel = Number.isFinite(asset.price) ? money(asset.price) : "Waiting for quote";
    const changeLabel = Number.isFinite(asset.price) ? (asset.move >= 0 ? "+" : "") + asset.move.toFixed(2) + "%" : "—";
    const trendReason = !Number.isFinite(asset.price)
      ? "Waiting for the first delayed LSE trade."
      : "Price " + (asset.move >= 0 ? "up " : "down ") + Math.abs(asset.move).toFixed(2) + "% since the previous update.";
    const timeLabel = asset.quoteTime ? "Last trade " + formatQuoteTime(asset.quoteTime) : "No saved price yet";
    const scoreValue = score(asset);
    return '<article class="idea-card">' +
      '<div class="idea-top"><div><div class="symbol">' + asset.symbol + '</div><div class="company">' + asset.name + '</div></div><span class="market-tag">UK · LSE</span></div>' +
      '<div class="price-row"><span class="price">' + priceLabel + '</span><span class="change ' + moveClass + '">' + changeLabel + '</span></div>' +
      '<div class="score-row"><span>Recent trend score</span><span class="score">' + scoreValue + '/100</span></div>' +
      '<div class="score-track"><div class="score-fill" style="width:' + scoreValue + '%"></div></div>' +
      '<p class="reason">' + trendReason + ' ' + timeLabel + ' · quote is at least 15 min delayed.</p>' +
      '<div class="risk"><strong>Risk to watch:</strong> Recent movement can reverse. This score is not a forecast.</div>' +
      '<div class="card-actions">' +
      '<select id="amount-' + asset.symbol + '" aria-label="Paper investment amount for ' + asset.symbol + '">' +
      '<option value="5">£5</option><option value="10" selected>£10</option><option value="20">£20</option></select>' +
      '<button class="buy-btn" data-buy="' + asset.symbol + '"' + (state.cash < 5 || !Number.isFinite(asset.price) ? " disabled" : "") + '>Practice buy</button>' +
      '</div></article>';
  }).join("") || '<div class="empty-state">No UK shares in this market.</div>';
}
function holdingsValue() {
  return Object.entries(state.holdings).reduce((sum, entry) => {
    const asset = state.assets.find(item => item.symbol === entry[0]);
    return sum + (asset && Number.isFinite(asset.price) ? asset.price * entry[1].units : 0);
  }, 0);
}
function renderHoldings() {
  const entries = Object.entries(state.holdings).filter(entry => entry[1].units > 0);
  if (!entries.length) {
    $("holdings-list").innerHTML = '<div class="empty-state">No open practice positions yet. Choose a UK share above to try a paper trade.</div>';
    return;
  }
  $("holdings-list").innerHTML = entries.map(entry => {
    const symbol = entry[0];
    const holding = entry[1];
    const asset = state.assets.find(item => item.symbol === symbol);
    if (!asset) return "";
    const value = Number.isFinite(asset.price) ? asset.price * holding.units : 0;
    const pnl = value - holding.cost;
    const pnlClass = pnl >= 0 ? "holding-positive" : "holding-negative";
    const stopPercent = Math.max(1, Math.min(25, Number($("stop-percent").value) || 5));
    const stopPrice = holding.entryPrice * (1 - stopPercent / 100);
    const warningPercent = Math.max(0.5, stopPercent - 2);
    const warningPrice = holding.entryPrice * (1 - warningPercent / 100);
    const stopOn = $("stop-enabled").checked;
    const approachingStop = stopOn && Number.isFinite(asset.price) && asset.price <= warningPrice && asset.price > stopPrice;
    return '<article class="holding-row">' +
      '<div><strong>' + symbol + ' · ' + asset.name + '</strong><div class="holding-sub">' + holding.units.toFixed(4) + ' practice shares</div>' +
      (approachingStop ? '<div class="stop-warning" role="status">⚠ Near automatic paper-sell level</div>' : '') + '</div>' +
      '<div><span class="label">VALUE</span><div><strong>' + money(value) + '</strong></div></div>' +
      '<div><span class="label">PRACTICE P/L</span><div class="' + pnlClass + '"><strong>' + (pnl >= 0 ? "+" : "") + money(pnl) + '</strong></div></div>' +
      '<div><span class="holding-sub">' + (stopOn ? 'Auto-sell at ' + money(stopPrice) : 'Auto-sell off') +
      (approachingStop ? ' · warning zone starts at ' + money(warningPrice) : '') + '</span><button class="sell-btn" data-sell="' + symbol + '">Sell paper position</button></div>' +
      '</article>';
  }).join("");
}
function renderSummary() {
  const invested = holdingsValue();
  const total = state.cash + invested;
  const pnl = total - 100;
  $("cash-balance").textContent = money(state.cash);
  $("cash-metric").textContent = money(state.cash);
  $("invested-value").textContent = money(invested);
  $("portfolio-value").textContent = money(total);
  $("day-pl").textContent = (pnl >= 0 ? "+" : "") + money(pnl);
  $("day-pl").className = pnl >= 0 ? "holding-positive" : "holding-negative";
  $("quote-status").textContent = state.lastQuoteCheck
    ? "Checked " + new Date(state.lastQuoteCheck).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
    : "Waiting for quotes";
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
  toastTimer = setTimeout(() => el.classList.remove("show"), 3500);
}
function buy(symbol) {
  const asset = state.assets.find(item => item.symbol === symbol);
  if (!asset || !Number.isFinite(asset.price)) return toast("No current delayed quote is available for this share yet.");
  const amount = Number($("amount-" + symbol).value);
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
    state.holdings[symbol] = { units: units, cost: spend, entryPrice: asset.price, warningNotified: false };
  }
  state.cash = round(state.cash - spend);
  save();
  render();
  toast("Paper buy placed for " + money(spend) + " of " + symbol + ".");
}
function sell(symbol, reason) {
  const holding = state.holdings[symbol];
  const asset = state.assets.find(item => item.symbol === symbol);
  if (!holding || !asset || !Number.isFinite(asset.price)) return;
  const proceeds = round(holding.units * asset.price);
  delete state.holdings[symbol];
  state.cash = round(state.cash + proceeds);
  save();
  render();
  toast((reason || "Paper position sold") + ": " + symbol + " sold at " + money(asset.price) + ".");
}
async function refreshQuotes(options) {
  const silent = options && options.silent;
  if (refreshingQuotes) return;
  refreshingQuotes = true;
  const button = $("refresh-prices");
  button.disabled = true;
  $("quote-status").textContent = "Updating delayed quotes…";
  try {
    const response = await fetch("/.netlify/functions/market-prices", { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "The quote service is unavailable.");
    const warnings = [];
    const triggered = [];
    (result.quotes || []).forEach(quote => {
      const asset = state.assets.find(item => item.symbol === quote.symbol);
      if (!asset || !Number.isFinite(quote.price) || quote.price <= 0) return;
      const previousPrice = asset.price;
      if (Number.isFinite(previousPrice) && previousPrice > 0) {
        asset.move = round((quote.price / previousPrice - 1) * 100);
      }
      asset.price = quote.price;
      asset.quoteTime = quote.tradeTime || result.generatedAt;
      const holding = state.holdings[asset.symbol];
      if (!holding || !$("stop-enabled").checked) return;
      const stopPercent = Math.max(1, Math.min(25, Number($("stop-percent").value) || 5));
      const stopPrice = holding.entryPrice * (1 - stopPercent / 100);
      const warningPercent = Math.max(0.5, stopPercent - 2);
      const warningPrice = holding.entryPrice * (1 - warningPercent / 100);
      if (quote.price <= stopPrice) {
        triggered.push(asset.symbol);
      } else if (quote.price <= warningPrice && !holding.warningNotified) {
        holding.warningNotified = true;
        warnings.push(asset.symbol);
      } else if (quote.price > warningPrice) {
        holding.warningNotified = false;
      }
    });
    state.lastQuoteCheck = result.generatedAt || new Date().toISOString();
    state.session = (state.session || 0) + 1;
    save();
    render();
    if (triggered.length) {
      triggered.forEach(symbol => sell(symbol, "Practice stop-loss reached"));
    } else if (warnings.length) {
      toast("Warning: " + warnings.join(", ") + " nearing the automatic paper-sell level.");
    } else if (!silent) {
      toast(result.quotes && result.quotes.length ? "Delayed UK share prices updated." : "No recent trades; saved prices remain unchanged.");
    }
  } catch (error) {
    $("quote-status").textContent = "Price update failed";
    if (!silent) toast("Could not update prices: " + error.message);
  } finally {
    refreshingQuotes = false;
    button.disabled = false;
    renderSummary();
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
$("refresh-prices").addEventListener("click", () => refreshQuotes());
$("stop-enabled").addEventListener("change", () => { save(); renderHoldings(); });
$("stop-percent").addEventListener("change", event => {
  event.target.value = Math.max(1, Math.min(25, Number(event.target.value) || 5));
  save();
  renderHoldings();
});

render();
refreshQuotes({ silent: true });
setInterval(() => refreshQuotes({ silent: true }), 5 * 60 * 1000);
