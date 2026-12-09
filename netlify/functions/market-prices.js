const DMD_API = "https://dmd.lseg.com/api/web";
const WATCHLIST = [
  { symbol: "SHEL", name: "Shell plc", isin: "GB00BP6MXD84" },
  { symbol: "HSBA", name: "HSBC Holdings plc", isin: "GB0005405286" },
  { symbol: "BP.", name: "BP p.l.c.", isin: "GB0007980591" },
  { symbol: "LLOY", name: "Lloyds Banking Group plc", isin: "GB0008706128" },
  { symbol: "VOD", name: "Vodafone Group plc", isin: "GB00BH4HKS39" },
  { symbol: "AZN", name: "AstraZeneca plc", isin: "GB0009895292" }
];

async function getJson(url) {
  const response = await fetch(url, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error("LSEG returned HTTP " + response.status);
  return response.json();
}

function parseCsvLine(line) {
  const fields = [];
  let value = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"' && line[i + 1] === '"' && quoted) {
      value += '"';
      i += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === ";" && !quoted) {
      fields.push(value);
      value = "";
    } else {
      value += char;
    }
  }
  fields.push(value);
  return fields;
}

async function getRecentQuotes() {
  const listing = await getJson(DMD_API + "/files");
  const allFiles = listing && listing.result && listing.result.initialPayloadResponse &&
    listing.result.initialPayloadResponse.fileDetails &&
    listing.result.initialPayloadResponse.fileDetails["LSE Post-Trade Documents"];
  if (!Array.isArray(allFiles) || !allFiles.length) {
    throw new Error("LSEG did not return LSE trade files.");
  }

  const newestFirst = allFiles
    .filter(file => file && file.fileName && file.fileName.startsWith("XLON-post-") && file.fileName.endsWith(".csv"))
    .sort((a, b) => b.fileName.localeCompare(a.fileName));
  const byIsin = new Map(WATCHLIST.map(stock => [stock.isin, stock]));
  const latest = new Map();

  for (const file of newestFirst.slice(0, 30)) {
    const decodedFileKey = decodeURIComponent(file.fileKey);
    const download = await getJson(DMD_API + "/download?fileName=" + encodeURIComponent(decodedFileKey));
    const signedUrl = download && download.result && download.result.preSignedUrl;
    if (!signedUrl) continue;

    const response = await fetch(signedUrl);
    if (!response.ok) continue;
    const csv = await response.text();
    const lines = csv.split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) continue;

    const headers = parseCsvLine(lines[0]);
    const column = Object.fromEntries(headers.map((header, index) => [header, index]));
    if (column.instrumentIdentificationCode == null || column.mifidPrice == null || column.priceCurrency == null) {
      throw new Error("The LSE file format changed; quote mapping needs updating.");
    }

    for (const line of lines.slice(1)) {
      const fields = parseCsvLine(line);
      const stock = byIsin.get(fields[column.instrumentIdentificationCode]);
      if (!stock) continue;

      const rawPrice = Number(fields[column.mifidPrice]);
      const currency = (fields[column.priceCurrency] || "").toUpperCase();
      if (!Number.isFinite(rawPrice) || rawPrice <= 0) continue;
      const price = currency === "GBX" || currency === "GBPENCE"
        ? rawPrice / 100
        : currency === "GBP" ? rawPrice : NaN;
      if (!Number.isFinite(price) || price <= 0) continue;

      const tradeTime = fields[column.tradingDateAndTime] || fields[column.distributionTime] || null;
      const previous = latest.get(stock.symbol);
      if (!previous || (tradeTime && (!previous.tradeTime || tradeTime > previous.tradeTime))) {
        latest.set(stock.symbol, {
          symbol: stock.symbol,
          name: stock.name,
          price: Math.round(price * 10000) / 10000,
          tradeTime,
          venue: "LSE"
        });
      }
    }
    if (latest.size === WATCHLIST.length) break;
  }

  return {
    generatedAt: new Date().toISOString(),
    source: "LSEG delayed market data",
    delayMinutes: 15,
    quotes: [...latest.values()]
  };
}

exports.handler = async function handler(event) {
  if (event.httpMethod !== "GET") {
    return { statusCode: 405, headers: { Allow: "GET" }, body: JSON.stringify({ error: "Method not allowed." }) };
  }
  try {
    const result = await getRecentQuotes();
    if (!result.quotes.length) throw new Error("No recent LSE trades were found for the practice watchlist.");
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=60" },
      body: JSON.stringify(result)
    };
  } catch (error) {
    return {
      statusCode: 502,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
      body: JSON.stringify({ error: error.message || "Could not retrieve delayed UK prices." })
    };
  }
};
