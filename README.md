# DesK Stocks

A browser-based UK paper-trading practice app with a £100 pretend balance.

## Current features

- Displays six UK-listed shares using LSEG London Stock Exchange delayed trade data.
- Refreshes quotes on page load, every five minutes while the page is open, and on demand.
- Allows fractional paper buys (£5, £10, or £20) and paper sells.
- Includes an adjustable automatic stop-loss, on by default at 5% and adjustable from 1% to 25%.
- Shows a warning in an open position and an alert when the price enters the warning band above its stop.
- Saves the paper balance, positions, and last quotes in browser local storage.

## Data and limitations

The quote function reads LSEG DMD trade files, published with at least a 15-minute delay. The app refreshes every five minutes while open, so it is not a live feed. Prices may be stale when no recent LSE trade has occurred or the exchange is closed. If a new price is unavailable, the app keeps the last saved quote and reports the most recent check time.

Delayed data is provided as-is for information purposes. If the app is later distributed for a fee or used as part of a paid value-added service, check LSEG licensing terms before doing so. The app never places real orders and does not provide personal investment advice. A practice stop-loss cannot run while the app page is closed.

The Netlify Function in `netlify/functions/market-prices.js` proxies LSEG's file-list and short-lived download endpoints. These are website endpoints rather than a documented API, so they may change.

## Run

Deploy to Netlify so the `/.netlify/functions/market-prices` endpoint is available. The static page can be opened locally, but quote updates require the Netlify Function.