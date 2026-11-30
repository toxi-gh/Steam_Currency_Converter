(() => {
  "use strict";

  const DAY = 24 * 60 * 60 * 1000;
  const MOSCOW = 3 * 60 * 60 * 1000;
  const MONTHS = ["янв", "фев", "мар", "апр", "ма", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];

  function attribute(tag, name) {
    const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, "i"));
    return match?.[1] || "";
  }

  function plainText(html) {
    return html.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]*>/g, " ").replace(/&(?:nbsp|thinsp|#160|#xA0|#8201|#8239);/gi, " ").replace(/&amp;/gi, "&").replace(/\s+/g, " ").trim();
  }

  function pageText(html) {
    return plainText(html.replace(/<(script|style|noscript|template|head)\b[\s\S]*?<\/\1\s*>/gi, " "));
  }

  function classContent(html, className) {
    const tags = /<(div|span|td)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi;
    for (const match of html.matchAll(tags)) {
      if (attribute(match[2], "class").split(/\s+/).includes(className)) return match[3].replace(/<[^>]*>/g, "").trim();
    }
    const pattern = new RegExp(`<(?:div|span)\\b[^>]*class=["'][^"']*\\b${className}\\b[^"']*["'][^>]*>([^<]*)<\\/`, "i");
    return html.match(pattern)?.[1]?.trim() || "";
  }

  function checkedTime(time) {
    return Number.isFinite(time) && time > 0 && time <= Date.now() + DAY ? time : 0;
  }

  function moscowTime(year, month, day, hour = 0, minute = 0) {
    const time = Date.UTC(year, month - 1, day, hour, minute);
    const date = new Date(time);
    if (hour > 23 || minute > 59 || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return 0;
    return time - MOSCOW;
  }

  function dottedTime(text) {
    const match = String(text || "").match(/\b(\d{2})\.(\d{2})\.(\d{4})(?:\s+(\d{2}):(\d{2}))?/);
    return match ? checkedTime(moscowTime(+match[3], +match[2], +match[1], +(match[4] || 0), +(match[5] || 0))) : 0;
  }

  function isoTime(text) {
    if (typeof text !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(text)) return 0;
    return checkedTime(Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(text) ? text : `${text}Z`));
  }

  function russianTime(text) {
    const match = String(text || "").match(/(\d{1,2})\s+(янв|фев|мар|апр|ма[йя]|июн|июл|авг|сен|окт|ноя|дек)[а-яё]*\.?(?:\s+(\d{4}))?(?:\s*г\.?)?(?:,?\s+(?:в\s+)?(\d{1,2}):(\d{2}))?/i);
    if (!match) return 0;
    const month = MONTHS.findIndex(prefix => match[2].toLowerCase().startsWith(prefix)) + 1;
    const time = year => moscowTime(year, month, +match[1], +(match[4] || 0), +(match[5] || 0));
    if (match[3]) return checkedTime(time(+match[3]));
    const year = new Date(Date.now() + MOSCOW).getUTCFullYear();
    const current = time(year);
    return checkedTime(current > Date.now() + DAY ? time(year - 1) : current);
  }

  function oldest(...times) {
    return times.every(time => time > 0) ? Math.min(...times) : 0;
  }

  function jsonValue(text) {
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }

  function addRate(rates, code, value) {
    const rate = SteamFX.positiveRate(value);
    if (SteamFX.isCurrency(code) && code !== "USD" && rate && !rates[code]) rates[code] = rate;
  }

  function usdRates(rates) {
    if (!Object.keys(rates).length) throw new Error("FORMAT");
    return {USD: 1, ...rates};
  }

  function parseWidget(html, source, target) {
    const title = html.match(/<title\b[^>]*>([^<]*)<\/title>/i)?.[1] || "";
    if (!title.includes(`${source}:${target}`)) throw new Error("FORMAT");
    const raw = classContent(html, "rate").replace(/&(?:nbsp|#160|#xA0);/gi, "").replace(/\s/g, "");
    const rate = SteamFX.positiveRate(raw);
    if (!rate) throw new Error("FORMAT");
    return {rate, source: "widget", updatedAt: dottedTime(pageText(html))};
  }

  function parseTable(html) {
    const body = html.match(/<tbody\b[^>]*id=["']rates_table_body["'][^>]*>([\s\S]*?)<\/tbody>/i)?.[1];
    if (!body) throw new Error("FORMAT");
    const rates = {USD: 1};
    const dates = {};
    for (const row of body.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
      const pair = row[1].match(/data-pair=["']USD:([A-Z]{3})["']/)?.[1];
      if (!SteamFX.isCurrency(pair)) continue;
      const tag = [...row[1].matchAll(/<td\b[^>]*>/gi)].find(item => attribute(item[0], "class").split(/\s+/).includes("rate-steam"));
      const rate = SteamFX.positiveRate(tag ? attribute(tag[0], "data-raw") : "");
      if (!rate) continue;
      rates[pair] = rate;
      dates[pair] = row[1].match(/\b\d{2}\.\d{2}\.\d{4}\s+\d{2}:\d{2}\b/)?.[0] || "";
    }
    if (Object.keys(rates).length < 2) throw new Error("FORMAT");
    return {rates, dates};
  }

  function tablePair(table, source, target) {
    const from = SteamFX.positiveRate(table.rates?.[source]);
    const to = SteamFX.positiveRate(table.rates?.[target]);
    if (!from || !to) throw new Error("PAIR_UNAVAILABLE");
    const sourceDate = table.dates?.[source] || "";
    const targetDate = table.dates?.[target] || "";
    if (source !== "USD" && target !== "USD" && sourceDate.slice(0, 10) !== targetDate.slice(0, 10)) throw new Error("PAIR_UNAVAILABLE");
    const rate = SteamFX.positiveRate(to / from);
    if (!rate) throw new Error("FORMAT");
    const times = [source, target].filter(code => code !== "USD").map(code => dottedTime(table.dates?.[code]));
    return {rate, source: "table", fetchedAt: table.fetchedAt, updatedAt: oldest(...times)};
  }

  function parseMarketNet(html) {
    const rates = {};
    const calc = jsonValue(attribute(html.match(/<[^>]*\bdata-calc=[^>]*>/i)?.[0] || "", "data-calc").replace(/&quot;/g, "\"").replace(/&amp;/g, "&"));
    for (const [code, value] of Object.entries(calc?.rates || {})) addRate(rates, code, value);
    const parts = pageText(html).split(/зафиксировано/i).slice(1);
    if (!Object.keys(rates).length) {
      const symbols = {"₽": "RUB", "₸": "KZT", "₴": "UAH"};
      for (const part of parts) {
        const body = part.split(/Перевод суммы|К рублю|Как считается/i)[0].replace(/ЦБ РФ\s*(?:[\d\s,]+\s*(?:₽|₸|₴|[A-Z]{3})|—)/g, " ");
        for (const match of body.matchAll(/(\d{1,3}(?: \d{3})+(?:,\d+)?|\d+(?:,\d+)?) ?(₽|₸|₴|[A-Z]{3})(?![A-Za-z])/g)) addRate(rates, symbols[match[2]] || match[2], match[1].replace(/ /g, "").replace(",", "."));
      }
    }
    return {rates: usdRates(rates), updatedAt: russianTime(parts[0])};
  }

  function parseCsFolder(html) {
    const rates = {};
    for (const match of html.replace(/\\"/g, "\"").matchAll(/"currency":"([A-Z]{3})","steamRate":(\d+(?:\.\d+)?)[,}]/g)) addRate(rates, match[1], match[2]);
    if (!Object.keys(rates).length) {
      for (const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
        const cells = [...row[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(cell => plainText(cell[1]));
        const index = cells.findIndex(cell => /\bUSD:[A-Z]{3}\b/.test(cell));
        const value = cells[index + 1]?.match(/^\d[\d,]*(?:\.\d+)?(?!\S)/)?.[0];
        if (index >= 0 && value) addRate(rates, cells[index].match(/\bUSD:([A-Z]{3})\b/)[1], value.replace(/,/g, ""));
      }
    }
    const stamp = [...html.matchAll(/<time\b([^>]*)>([\s\S]*?)<\/time>/gi)].find(match => /Обновлено/i.test(plainText(match[2])));
    return {rates: usdRates(rates), updatedAt: isoTime(attribute(stamp?.[1] || "", "datetime")) || russianTime(pageText(html).match(/Обновлено(.{0,60})/)?.[1])};
  }

  function usdPair(snapshot, source, target, name) {
    const from = SteamFX.positiveRate(snapshot.rates?.[source]);
    const to = SteamFX.positiveRate(snapshot.rates?.[target]);
    if (!from || !to) throw new Error("PAIR_UNAVAILABLE");
    const rate = SteamFX.positiveRate(to / from);
    if (!rate) throw new Error("FORMAT");
    return {rate, source: name, updatedAt: checkedTime(snapshot.updatedAt), fetchedAt: snapshot.fetchedAt};
  }

  function discountOf(final, original) {
    return original > final ? Math.round((1 - final / original) * 100) : 0;
  }

  function parseRegionApp(payload, appId) {
    const item = payload?.[appId];
    if (!item || typeof item !== "object") throw new Error("FORMAT");
    const data = item.success === true && item.data && typeof item.data === "object" && !Array.isArray(item.data) ? item.data : null;
    if (!data || data.is_free === true) return {status: "unavailable"};
    const overview = data.price_overview;
    const packages = {};
    for (const group of Array.isArray(data.package_groups) ? data.package_groups : []) {
      for (const sub of Array.isArray(group?.subs) ? group.subs : []) {
        const id = String(sub?.packageid ?? "");
        const cents = Number(sub?.price_in_cents_with_discount);
        if (!/^\d+$/.test(id) || !Number.isInteger(cents) || cents <= 0 || sub.is_free_license === true || packages[id]) continue;
        const span = String(sub.option_text || "").match(/discount_original_price[^>]*>([^<]+)</)?.[1] || "";
        const original = SteamFXPrices.findPrices(span.replace(/&nbsp;/gi, " "))[0]?.amount || 0;
        const final = cents / 100;
        const discount = discountOf(final, original) || (Number(overview?.final) === cents ? Number(overview.discount_percent) || 0 : 0);
        packages[id] = {final, discount: Math.min(100, Math.max(0, discount))};
      }
    }
    if (!Object.keys(packages).length) return {status: "unavailable"};
    return {status: "ok", currency: SteamFX.currencyFromValue(overview?.currency) || "", packages};
  }

  function parseRegionBundles(payload) {
    const items = payload?.response?.store_items;
    if (!Array.isArray(items)) throw new Error("FORMAT");
    const bundles = {};
    for (const item of items) {
      const id = String(item?.bundleid ?? item?.id ?? "");
      if (!/^\d+$/.test(id)) continue;
      const option = item.success === 1 || item.success === true ? item.best_purchase_option : null;
      const final = Number(option?.final_price_in_cents) / 100;
      if (!option || !Number.isFinite(final) || final <= 0) {
        bundles[id] = null;
        continue;
      }
      const discount = Number(option.discount_pct) || discountOf(final, Number(option.original_price_in_cents) / 100);
      bundles[id] = {final, discount: Math.min(100, Math.max(0, discount))};
    }
    return bundles;
  }

  function parseHistory(payload, code) {
    if (!Array.isArray(payload) || payload.length > 5000) throw new Error("FORMAT");
    const days = new Map();
    for (const row of payload) {
      if (!row || row.currency_code !== code || row.base_currency_code !== "USD") continue;
      const rate = typeof row.exchange_rate === "number" ? SteamFX.positiveRate(row.exchange_rate) : null;
      if (!rate || typeof row.date !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(row.date)) continue;
      days.set(row.date.slice(0, 10), rate);
    }
    if (!days.size) throw new Error("PAIR_UNAVAILABLE");
    return [...days].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  }

  function itadMoney(value) {
    const amount = Number.isFinite(value?.amount) ? value.amount : Number.isFinite(value?.amountInt) ? value.amountInt / 100 : NaN;
    const currency = String(value?.currency || "").toUpperCase();
    return amount >= 0 && SteamFX.isCurrency(currency) ? {amount, currency} : null;
  }

  function parseLows(payload, keys) {
    const records = payload?.prices && typeof payload.prices === "object" ? payload.prices : null;
    if (!records) throw new Error("FORMAT");
    return Object.fromEntries(keys.map(key => {
      const record = records[key.replace(":", "/")] || records[key];
      const low = itadMoney(record?.lowest?.price);
      const current = itadMoney(record?.current?.price);
      const regular = itadMoney(record?.current?.regular);
      if (!low) return [key, {status: "none"}];
      const time = Date.parse(record.lowest.timestamp || "");
      const cut = Number(record.lowest.cut);
      return [key, {status: "ok", amount: low.amount, currency: low.currency, cut: Number.isFinite(cut) ? Math.min(100, Math.max(0, Math.round(cut))) : 0, time: Number.isFinite(time) ? time : 0, current: current && {amount: current.amount, regular: regular?.currency === current.currency ? regular.amount : 0, currency: current.currency}}];
    }));
  }

  function parseStoreItems(payload, keys) {
    const list = payload?.response?.store_items;
    if (!Array.isArray(list)) throw new Error("FORMAT");
    const found = {};
    for (const item of list) {
      const option = item?.success === 1 || item?.success === true ? item.best_purchase_option : null;
      const type = item?.item_type === 1 || item?.item_type === undefined && option?.packageid ? "sub" : item?.item_type === 2 || item?.item_type === undefined && option?.bundleid ? "bundle" : "";
      const id = String(item?.id ?? "");
      const final = Number(option?.final_price_in_cents) / 100;
      if (!type || !/^\d+$/.test(id) || !Number.isFinite(final) || final <= 0) continue;
      const original = Number(option.original_price_in_cents) / 100;
      const initial = Number.isFinite(original) && original > final ? original : final;
      found[`${type}:${id}`] = {final, initial, discount: Math.min(100, Math.max(0, Number(option.discount_pct) || discountOf(final, initial)))};
    }
    return Object.fromEntries(keys.map(key => [key, found[key] || null]));
  }

  globalThis.SteamFXSource = Object.freeze({parseWidget, parseTable, tablePair, parseMarketNet, parseCsFolder, usdPair, parseRegionApp, parseRegionBundles, parseHistory, parseLows, parseStoreItems});
})();
