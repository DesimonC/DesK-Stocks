# DesK Stocks

A small browser-based paper-trading prototype for learning with a £100 pretend balance.

## Current prototype

- Ranks fictional demo shares using a transparent trend-watch score based on sample momentum, relative volume, and volatility.
- Lets the user practise fractional-share buys (£5, £10, or £20) and paper sells.
- Advances a simulated session with fictional price changes.
- Includes an adjustable automatic stop-loss (on by default at 5%, adjustable from 1% to 25%). The paper position sells after a simulated session crosses its stop price.
- Saves the practice balance, positions, and session number in the browser's local storage.

## Important limitations

All companies and prices are fictional demonstration data. The app does not connect to a broker, use live quotes, or place orders. The score is a simple demonstration heuristic, not a prediction or a personal recommendation. US demo prices are displayed in GBP-equivalent for simplicity; foreign-exchange movements and fees are not modelled.

A stop-loss is checked only when the user advances a demo session. In a live market, prices can jump past a stop price and an order may execute at a different price.

## Run

Open index.html in a modern browser, or serve the repository with any static file server. No build step or dependencies are required. The web font is optional; the page has system fallbacks.
