"use strict";

importScripts("common/shared.js", "common/price-parser.js", "common/rate-source.js", "common/theme.js", "common/i18n.js", "guard/guard.js", "guard/guard-ui.js");

const TTL = 6 * 60 * 60 * 1000;
const BACKOFF = [2, 5, 15].map(minutes => minutes * 60 * 1000);
const REUSE = 60 * 1000;
const SETTLE = 2000;
const ALARM = "steam-fx-refresh";
const UPDATE_ALARM = "update-check";
const UPDATE_API = "https://api.github.com/repos/toxi-gh/Steam_Currency_Converter/releases/latest";
const DAY = 24 * 60 * 60 * 1000;
const HISTORY_API = "https://steam-rates.playwallet.bot/rates/";
const HISTORY_TTL = 6 * 60 * 60 * 1000;
const HISTORY_DAYS = 370;
const HISTORY_KEEP = 12;
const REGION_APP_API = "https://store.steampowered.com/api/appdetails";
const STORE_ITEMS_API = "https://api.steampowered.com/IStoreBrowseService/GetItems/v1/";
const LOW_API = "https://api.augmentedsteam.com/prices/v2";
const REGION_TTL = 6 * 60 * 60 * 1000;
const LOW_TTL = 24 * 60 * 60 * 1000;
const REGION_KEEP = 600;
const LOW_KEEP = 1500;
const STORE_KEEP = 1500;
const LOW_COUNTRIES = new Set(["US", "GB", "CA", "BR", "AU", "TR", "CN", "IN", "KR", "JP", "ID", "TW", "AT", "BE", "CY", "DE", "EE", "ES", "FI", "FR", "GR", "HR", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PT", "SI", "SK"]);
const REGION_PAUSE = 10 * 60 * 1000;
const REGION_LIMIT = 4;
const historyRequests = new Map();
const inFlight = new Map();
const controllers = new Set();
const snapshotRequests = new Map();
const hostFailures = new Map();
let writeQueue = Promise.resolve();
let requestQueue = Promise.resolve();
let alarmQueue = Promise.resolve();
let requestEpoch = 0;
const ICON_SIZES = [16, 32];
let iconBase = null;
let iconKey = "";
let iconQueue = Promise.resolve();

async function settingsNow() {
  const {settings} = await chrome.storage.local.get("settings");
  return SteamFX.normalizeSettings(settings);
}

function updateStored(key, updater) {
  const task = writeQueue.then(async () => {
    const stored = await chrome.storage.local.get(key);
    const value = await updater(stored[key]);
    if (value === undefined) return undefined;
    await chrome.storage.local.set({[key]: value});
    return value;
  });
  writeQueue = task.catch(() => {});
  return task;
}

function isAutomatic(settings) {
  return settings.enabled && !settings.manualEnabled;
}

function canFetch(settings, user = false) {
  return !settings.manualEnabled && (settings.enabled || user);
}

function fresh(value, since = 0) {
  return SteamFX.validTimestamp(value?.fetchedAt) && (since ? value.fetchedAt >= since : Date.now() - value.fetchedAt < TTL);
}

function recent(at, since) {
  return SteamFX.validTimestamp(at) && at >= (since || Date.now() - REUSE);
}

function validPair(key) {
  const codes = key.split(":");
  return codes.length === 2 && codes[0] !== codes[1] && codes.every(SteamFX.isCurrency);
}

function validEntry(entry) {
  return Boolean(SteamFX.positiveRate(entry?.rate) && SteamFX.validTimestamp(entry.fetchedAt));
}

function validFailure(failure) {
  return Boolean(SteamFX.validTimestamp(failure?.at) && Number.isFinite(failure.retryAt) && failure.retryAt >= failure.at && ["NETWORK", "FORMAT", "PAIR_UNAVAILABLE"].includes(failure.code));
}

function activeKeys(rateCache, rateFailures) {
  return [...new Set([...Object.keys(rateCache?.entries || {}), ...Object.keys(rateFailures || {})])].filter(key => validPair(key) && (validEntry(rateCache?.entries?.[key]) || validFailure(rateFailures?.[key])));
}

function usableSnapshot(value) {
  return Boolean(value) && typeof value === "object" && value.rates?.USD === 1 && Object.keys(value.rates).length > 1 && Object.entries(value.rates).every(([code, rate]) => SteamFX.isCurrency(code) && SteamFX.positiveRate(rate));
}

async function currentPair(target, epoch, free = false, user = false) {
  const settings = await settingsNow();
  return epoch === requestEpoch && canFetch(settings, user) && (free || settings.targetCurrency === target);
}

function failureRecord(error, previous) {
  const at = Date.now();
  const attempt = validFailure(previous) ? Math.min((Number.isInteger(previous.attempt) ? previous.attempt : 1) + 1, BACKOFF.length) : 1;
  return {code: error.message, at, retryAt: at + BACKOFF[attempt - 1], attempt, ...(Number.isInteger(error.status) ? {status: error.status} : {})};
}

function unavailableHost(error) {
  return error.message === "NETWORK" && (!error.status || [401, 403, 408, 429, 451].includes(error.status) || error.status >= 500);
}

async function fetchText(url) {
  if ((await settingsNow()).manualEnabled) throw new Error("CANCELLED");
  const controller = new AbortController();
  controllers.add(controller);
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, {credentials: "omit", cache: "no-store", signal: controller.signal});
    if (response.redirected && new URL(response.url).host !== new URL(url).host) throw new Error("NETWORK");
    if (!response.ok) {
      const error = new Error("NETWORK");
      error.status = response.status;
      throw error;
    }
    const text = await response.text();
    if (text.length > 2000000) throw new Error("FORMAT");
    if (controller.signal.reason?.message === "CANCELLED" || (await settingsNow()).manualEnabled) throw new Error("CANCELLED");
    return text;
  } catch (error) {
    if (error.message === "CANCELLED" || controller.signal.reason?.message === "CANCELLED" || (await settingsNow()).manualEnabled) throw new Error("CANCELLED");
    throw Object.assign(new Error(error.message === "FORMAT" ? "FORMAT" : "NETWORK"), {status: error.status});
  } finally {
    clearTimeout(timer);
    controllers.delete(controller);
  }
}

async function snapshot(cacheKey, loader, since) {
  if (snapshotRequests.has(cacheKey)) return snapshotRequests.get(cacheKey);
  const task = (async () => {
    const stored = (await chrome.storage.local.get(cacheKey))[cacheKey];
    if (recent(stored?.fetchedAt, since) && usableSnapshot(stored)) return stored;
    const failure = hostFailures.get(cacheKey);
    if (failure && recent(failure.at, since)) throw failure.error;
    let parsed;
    try {
      parsed = await loader();
    } catch (error) {
      if (error.message !== "CANCELLED") hostFailures.set(cacheKey, {at: Date.now(), error});
      throw error;
    }
    if ((await settingsNow()).manualEnabled) throw new Error("CANCELLED");
    const value = {...parsed, fetchedAt: Date.now()};
    await chrome.storage.local.set({[cacheKey]: value});
    return value;
  })();
  snapshotRequests.set(cacheKey, task);
  try {
    return await task;
  } finally {
    snapshotRequests.delete(cacheKey);
  }
}

async function fromProvider(name, since, load) {
  const failure = hostFailures.get(name);
  if (failure && recent(failure.at, since)) throw failure.error;
  try {
    return await load();
  } catch (error) {
    if (unavailableHost(error)) hostFailures.set(name, {at: Date.now(), error});
    throw error;
  }
}

function steamCurrencyRate(source, target, since) {
  return fromProvider("steamcurrency", since, async () => {
    try {
      const url = new URL("https://steam-currency.ru/widget");
      url.searchParams.set("pair", `${source}:${target}`);
      url.searchParams.set("theme", "dark");
      return SteamFXSource.parseWidget(await fetchText(url.href), source, target);
    } catch (error) {
      if (error.message === "CANCELLED" || unavailableHost(error)) throw error;
    }
    const table = await snapshot("tableCache", async () => SteamFXSource.parseTable(await fetchText("https://steam-currency.ru/")), since);
    return SteamFXSource.tablePair(table, source, target);
  });
}

function pageRate(name, url, parse) {
  return (source, target, since) => fromProvider(name, since, async () => {
    const rates = await snapshot(`${name}Cache`, async () => parse(await fetchText(url)), since);
    return SteamFXSource.usdPair(rates, source, target, name);
  });
}

const providers = [["steam-currency.ru", steamCurrencyRate], ["marketnet.pro", pageRate("marketnet", "https://marketnet.pro/kb/steam-rate", SteamFXSource.parseMarketNet)], ["csfolder.com", pageRate("csfolder", "https://csfolder.com/ru/currencies", SteamFXSource.parseCsFolder)]];

async function obtainPair(source, target, since) {
  const arrived = [];
  const sources = {};
  const tasks = providers.map(([site, load]) => load(source, target, since).then(rate => {
    arrived.push(rate);
    sources[site] = {rate: rate.rate, updatedAt: rate.updatedAt};
    return rate;
  }, error => {
    sources[site] = {error: error.message === "PAIR_UNAVAILABLE" ? "pair" : "failed"};
    throw error;
  }));
  const settled = Promise.allSettled(tasks).then(() => sources);
  const finish = rate => ({result: {...rate, sources: {...sources}}, settled});
  let timer = 0;
  await Promise.race([settled, new Promise(resolve => {
    timer = setTimeout(resolve, SETTLE);
  })]);
  clearTimeout(timer);
  if (arrived.length) return finish(arrived.reduce((best, rate) => rate.updatedAt > best.updatedAt ? rate : best));
  try {
    return finish(await Promise.any(tasks));
  } catch (error) {
    const errors = error.errors || [error];
    const code = ["CANCELLED", "NETWORK", "FORMAT", "PAIR_UNAVAILABLE"].find(name => errors.some(item => item.message === name)) || "NETWORK";
    throw Object.assign(new Error(code), {status: errors.find(item => item.message === code)?.status});
  }
}

function ensurePair(source, target, since, free = false, user = false) {
  const key = SteamFX.pairKey(source, target);
  const pending = inFlight.get(key);
  if (pending?.epoch === requestEpoch) return pending.task;
  const epoch = requestEpoch;
  const task = (async () => {
    const {rateCache, rateFailures} = await chrome.storage.local.get(["rateCache", "rateFailures"]);
    const entry = rateCache?.entries?.[key];
    const failure = rateFailures?.[key];
    const failed = validFailure(failure) && (!validEntry(entry) || failure.at >= entry.fetchedAt);
    if (validEntry(entry) && fresh(entry, since) && !failed) return;
    if (failed && (since ? failure.at >= since : Date.now() < failure.retryAt)) return;
    if (!await currentPair(target, epoch, free, user)) return;
    const operation = requestQueue.then(async () => {
      if (!await currentPair(target, epoch, free, user)) return;
      try {
        const {result, settled} = await obtainPair(source, target, since);
        if (!await currentPair(target, epoch, free, user)) return;
        const stamp = result.fetchedAt || Date.now();
        const saved = await updateStored("rateCache", async value => await currentPair(target, epoch, free, user) ? {entries: {...value?.entries, [key]: {...result, fetchedAt: stamp}}} : undefined);
        if (!saved) return;
        settled.then(sources => {
          if (Object.keys(sources).length === Object.keys(result.sources).length) return;
          return updateStored("rateCache", value => {
            const stored = value?.entries?.[key];
            return stored?.fetchedAt === stamp ? {...value, entries: {...value.entries, [key]: {...stored, sources}}} : undefined;
          });
        }).catch(() => {});
        await updateStored("rateFailures", value => {
          const next = {...value};
          delete next[key];
          return next;
        });
      } catch (error) {
        if (error.message === "CANCELLED" || !await currentPair(target, epoch, free, user)) return;
        await updateStored("rateFailures", value => ({...value, [key]: failureRecord(error, value?.[key])}));
      }
    });
    requestQueue = operation.catch(() => {});
    await operation;
  })().finally(() => { if (inFlight.get(key) === request) inFlight.delete(key); });
  const request = {epoch, task};
  inFlight.set(key, request);
  return task;
}

async function refreshAlarm() {
  const {settings: raw, rateCache, rateFailures} = await chrome.storage.local.get(["settings", "rateCache", "rateFailures"]);
  const settings = SteamFX.normalizeSettings(raw);
  if (!isAutomatic(settings)) {
    await chrome.alarms.clear(ALARM);
    return;
  }
  const deadlines = activeKeys(rateCache, rateFailures).filter(key => key.endsWith(`:${settings.targetCurrency}`)).map(key => {
    const entry = rateCache?.entries?.[key];
    const failure = rateFailures?.[key];
    if (validFailure(failure) && (!validEntry(entry) || failure.at >= entry.fetchedAt)) return failure.retryAt;
    return entry.fetchedAt + TTL;
  });
  if (deadlines.length) await chrome.alarms.create(ALARM, {when: Math.max(Date.now() + 60000, Math.min(...deadlines))});
  else await chrome.alarms.clear(ALARM);
}

function scheduleRefresh() {
  const task = alarmQueue.then(refreshAlarm);
  alarmQueue = task.catch(() => {});
  return task;
}

function updateSettings(patch) {
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) return Promise.reject(new Error("FORMAT"));
  const changes = Object.fromEntries(Object.entries(patch).filter(([key]) => Object.hasOwn(SteamFX.defaults, key)));
  return updateStored("settings", raw => {
    const settings = SteamFX.normalizeSettings(raw);
    const next = SteamFX.normalizeSettings({...settings, ...changes});
    if (next.targetCurrency !== settings.targetCurrency || next.manualSourceCurrency !== settings.manualSourceCurrency) next.manualRate = "";
    return next;
  });
}

async function loadState(sources, force = false, user = false) {
  const settings = await settingsNow();
  const requested = Array.isArray(sources) ? sources : [settings.manualSourceCurrency];
  const valid = [...new Set(requested)].filter(code => SteamFX.isCurrency(code) && code !== settings.targetCurrency).slice(0, Object.keys(SteamFX.currencies).length);
  const since = force ? Date.now() : 0;
  if (canFetch(settings, user)) await Promise.all(valid.map(source => ensurePair(source, settings.targetCurrency, since, false, user)));
  const stored = await chrome.storage.local.get(["settings", "rateCache", "rateFailures"]);
  await scheduleRefresh();
  return {settings: SteamFX.normalizeSettings(stored.settings), rateCache: stored.rateCache || {entries: {}}, rateFailures: stored.rateFailures || {}};
}

async function loadPairs(pairs, force = false) {
  const settings = await settingsNow();
  const requested = Array.isArray(pairs) ? pairs : [];
  const valid = [...new Set(requested.filter(pair => Array.isArray(pair) && pair.length === 2).map(([source, target]) => SteamFX.pairKey(source, target)))].filter(validPair).slice(0, SteamFX.calcLimit + 1);
  const since = force ? Date.now() : 0;
  if (canFetch(settings, true)) await Promise.all(valid.map(key => ensurePair(...key.split(":"), since, true, true)));
  const stored = await chrome.storage.local.get(["settings", "rateCache", "rateFailures"]);
  return {settings: SteamFX.normalizeSettings(stored.settings), rateCache: stored.rateCache || {entries: {}}, rateFailures: stored.rateFailures || {}};
}

function allowedSender(sender) {
  if (sender.id !== chrome.runtime.id) return false;
  try {
    const url = new URL(sender.url || "");
    return (url.protocol === "chrome-extension:" && url.hostname === chrome.runtime.id) || (url.protocol === "https:" && ["store.steampowered.com", "steamcommunity.com"].includes(url.hostname));
  } catch {
    return false;
  }
}

function historyDay(time) {
  return new Date(time).toISOString().slice(0, 10);
}

function validHistory(entry) {
  return Boolean(entry) && Array.isArray(entry.points) && entry.points.length > 0 && Number.isFinite(entry.fetchedAt);
}

function usdHistory(code, force) {
  if (historyRequests.has(code)) return historyRequests.get(code);
  const request = (async () => {
    const {historyCache} = await chrome.storage.local.get("historyCache");
    const cached = historyCache?.entries?.[code];
    if (!force && validHistory(cached) && Date.now() - cached.fetchedAt < HISTORY_TTL) return cached;
    try {
      const url = new URL(HISTORY_API);
      url.searchParams.set("currency_code", code);
      url.searchParams.set("base_currency_code", "USD");
      url.searchParams.set("start_date", historyDay(Date.now() - HISTORY_DAYS * DAY));
      url.searchParams.set("end_date", historyDay(Date.now() + DAY));
      const response = await fetch(url, {credentials: "omit", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000)});
      if (!response.ok) throw new Error("NETWORK");
      const text = await response.text();
      if (text.length > 2000000) throw new Error("FORMAT");
      const value = {points: SteamFXSource.parseHistory(JSON.parse(text), code), fetchedAt: Date.now()};
      await updateStored("historyCache", current => {
        const entries = Object.entries(current?.entries || {}).filter(([key, entry]) => key !== code && SteamFX.isCurrency(key) && validHistory(entry)).sort((a, b) => b[1].fetchedAt - a[1].fetchedAt).slice(0, HISTORY_KEEP - 1);
        return {entries: {...Object.fromEntries(entries), [code]: value}};
      });
      return value;
    } catch (error) {
      if (validHistory(cached)) return cached;
      throw new Error(error.message === "PAIR_UNAVAILABLE" ? "PAIR_UNAVAILABLE" : "NETWORK");
    }
  })().finally(() => historyRequests.delete(code));
  historyRequests.set(code, request);
  return request;
}

async function loadHistory(source, target, force) {
  if (!SteamFX.isCurrency(source) || !SteamFX.isCurrency(target) || source === target) throw new Error("PAIR_UNAVAILABLE");
  const [from, to] = await Promise.all([source, target].map(code => code === "USD" ? null : usdHistory(code, force)));
  const divisor = from ? new Map(from.points) : null;
  const points = [];
  for (const [day, rate] of (to || from).points) {
    const value = !from ? rate : !to ? 1 / rate : divisor.has(day) ? rate / divisor.get(day) : null;
    if (SteamFX.positiveRate(value)) points.push([day, value]);
  }
  if (!points.length) throw new Error("PAIR_UNAVAILABLE");
  return {points};
}

function validRegion(entry) {
  if (!entry || !SteamFX.validTimestamp(entry.fetchedAt)) return false;
  if (entry.status === "unavailable") return true;
  return entry.status === "ok" && typeof entry.currency === "string" && Boolean(entry.packages || entry.bundles) && typeof (entry.packages || entry.bundles) === "object";
}

function validItems(entry) {
  if (!entry || !SteamFX.validTimestamp(entry.fetchedAt)) return false;
  return entry.status === "unavailable" || entry.status === "ok" && Boolean(entry.items) && typeof entry.items === "object";
}

function limiter(limit) {
  let active = 0;
  const waiting = [];
  return (task, first = false) => new Promise((resolve, reject) => {
    const run = () => {
      active++;
      task().then(resolve, reject).finally(() => {
        active--;
        waiting.shift()?.();
      });
    };
    if (active < limit) run();
    else if (first) waiting.unshift(run);
    else waiting.push(run);
  });
}

const priceSources = {
  region: {store: "regionCache", ttl: REGION_TTL, keep: REGION_KEEP, valid: validRegion, slot: limiter(REGION_LIMIT), requests: new Map(), pausedUntil: 0, batch: null},
  low: {store: "lowCache", ttl: LOW_TTL, keep: LOW_KEEP, valid: validItems, slot: limiter(REGION_LIMIT), requests: new Map(), pausedUntil: 0, batch: null},
  store: {store: "storeCache", ttl: REGION_TTL, keep: STORE_KEEP, valid: validItems, slot: limiter(REGION_LIMIT), requests: new Map(), pausedUntil: 0, batch: null}
};

async function sourceJson(source, url, options = {}) {
  if (Date.now() < source.pausedUntil) throw new Error("LIMITED");
  const response = await fetch(url, {credentials: "omit", cache: "no-store", signal: AbortSignal.timeout(15000), ...options});
  if (response.status === 429 || response.status === 403) {
    source.pausedUntil = Date.now() + REGION_PAUSE;
    throw new Error("LIMITED");
  }
  if (response.status === 400 || response.status === 404) throw new Error("UNSUPPORTED");
  if (!response.ok) throw new Error("NETWORK");
  const text = await response.text();
  if (text.length > 3000000) throw new Error("FORMAT");
  return JSON.parse(text);
}

function sourceSave(source, key, entry) {
  if (!source.batch) {
    const batch = new Map();
    source.batch = batch;
    batch.saved = updateStored(source.store, value => {
      source.batch = null;
      const entries = Object.entries(value?.entries || {}).filter(([name, item]) => !batch.has(name) && source.valid(item)).sort((a, b) => b[1].fetchedAt - a[1].fetchedAt).slice(0, Math.max(0, source.keep - batch.size));
      return {entries: {...Object.fromEntries(entries), ...Object.fromEntries(batch)}};
    }).catch(() => {});
  }
  source.batch.set(key, entry);
  return source.batch.saved;
}

function sourceCached(source, key, load, first = false) {
  if (source.requests.has(key)) return source.requests.get(key);
  const request = (async () => {
    const stored = (await chrome.storage.local.get(source.store))[source.store];
    const cached = stored?.entries?.[key];
    if (source.valid(cached) && Date.now() - cached.fetchedAt < source.ttl) return cached;
    try {
      const entry = {...await source.slot(load, first), fetchedAt: Date.now()};
      await sourceSave(source, key, entry);
      return entry;
    } catch (error) {
      if (source.valid(cached)) return cached;
      return {status: error.message === "LIMITED" ? "limited" : "error"};
    }
  })().finally(() => source.requests.delete(key));
  source.requests.set(key, request);
  return request;
}

function idList(list) {
  return Array.isArray(list) ? [...new Set(list.filter(id => typeof id === "string" && /^\d{1,10}$/.test(id)))].slice(0, 24) : [];
}

function regionCodes(list) {
  return Array.isArray(list) ? [...new Set(list.filter(code => typeof code === "string" && /^[A-Z]{2}$/.test(code)))].slice(0, Object.keys(SteamFX.regions).length + 1) : [];
}

function appPrices(appId, region) {
  return sourceCached(priceSources.region, `app:${appId}:${region}`, async () => {
    const url = new URL(REGION_APP_API);
    url.searchParams.set("appids", appId);
    url.searchParams.set("cc", region);
    return SteamFXSource.parseRegionApp(await sourceJson(priceSources.region, url), appId);
  });
}

function bundlePrices(ids, region, currency) {
  return sourceCached(priceSources.region, `bundles:${ids.join(",")}:${region}`, async () => {
    const url = new URL(STORE_ITEMS_API);
    url.searchParams.set("input_json", JSON.stringify({ids: ids.map(id => ({bundleid: Number(id)})), context: {language: "english", country_code: region, steam_realm: 1}}));
    return {status: "ok", currency, bundles: SteamFXSource.parseRegionBundles(await sourceJson(priceSources.region, url))};
  });
}

function itemPrice(entry, item) {
  if (entry.status !== "ok") return {status: entry.status};
  if (!item) return {status: "unavailable"};
  return SteamFX.isCurrency(entry.currency) ? {status: "ok", currency: entry.currency, final: item.final, discount: item.discount, fetchedAt: entry.fetchedAt} : {status: "error"};
}

async function loadRegionPrices(message) {
  const appId = message.appId;
  if (typeof appId !== "string" || !/^\d{1,10}$/.test(appId) || !Array.isArray(message.regions)) throw new Error("FORMAT");
  const packages = idList(message.packages);
  const bundles = idList(message.bundles).sort();
  const codes = regionCodes(message.regions);
  const prices = Object.fromEntries([...packages.map(id => `sub:${id}`), ...bundles.map(id => `bundle:${id}`)].map(key => [key, {}]));
  await Promise.all(codes.map(async region => {
    const app = await appPrices(appId, region);
    const currency = (app.status === "ok" && app.currency) || SteamFX.regions[region] || "";
    for (const id of packages) prices[`sub:${id}`][region] = itemPrice({...app, currency}, app.packages?.[id]);
    if (!bundles.length) return;
    const found = await bundlePrices(bundles, region, currency);
    for (const id of bundles) prices[`bundle:${id}`][region] = itemPrice(found, found.bundles?.[id]);
  }));
  return prices;
}

function lowPrices(country, packages, bundles, keys, first) {
  return sourceCached(priceSources.low, `itad:${country}:${keys.join(",")}`, async () => {
    try {
      const payload = await sourceJson(priceSources.low, LOW_API, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({country, shops: [61], apps: [], subs: packages.map(Number), bundles: bundles.map(Number), voucher: false})});
      return {status: "ok", items: SteamFXSource.parseLows(payload, keys)};
    } catch (error) {
      if (error.message === "UNSUPPORTED") return {status: "unavailable"};
      throw error;
    }
  }, first);
}

function storePrices(country, packages, bundles, keys, first) {
  return sourceCached(priceSources.store, `store:${country}:${keys.join(",")}`, async () => {
    const url = new URL(STORE_ITEMS_API);
    url.searchParams.set("input_json", JSON.stringify({ids: [...packages.map(id => ({packageid: Number(id)})), ...bundles.map(id => ({bundleid: Number(id)}))], context: {language: "english", country_code: country, steam_realm: 1}}));
    return {status: "ok", items: SteamFXSource.parseStoreItems(await sourceJson(priceSources.store, url), keys)};
  }, first);
}

async function loadRegionLows(message) {
  const packages = idList(message.packages);
  const bundles = idList(message.bundles).sort();
  const keys = [...packages.map(id => `sub:${id}`), ...bundles.map(id => `bundle:${id}`)];
  const codes = regionCodes(message.regions);
  if (!keys.length || !codes.length) throw new Error("FORMAT");
  const first = codes.length === 1;
  const lows = Object.fromEntries(keys.map(key => [key, {}]));
  await Promise.all(codes.map(async country => {
    const [store, history] = await Promise.all([storePrices(country, packages, bundles, keys, first), LOW_COUNTRIES.has(country) ? lowPrices(country, packages, bundles, keys, first) : {status: "unavailable"}]);
    const currency = SteamFX.regions[country] || "";
    const failed = [store.status, history.status].find(status => status === "limited") || [store.status, history.status].find(status => status === "error");
    for (const key of keys) {
      const now = store.status === "ok" && store.items[key] && currency ? {...store.items[key], currency} : null;
      const low = history.status === "ok" && history.items[key]?.status === "ok" ? history.items[key] : null;
      lows[key][country] = {status: store.status === "ok" || history.status === "ok" ? "ok" : failed || "error", now, low, history: history.status === "unavailable" ? "none" : history.status};
    }
  }));
  return lows;
}

function updateRecord(value) {
  const record = value && typeof value === "object" ? value : {};
  return {latest: SteamFX.parseVersion(record.latest), skipped: SteamFX.parseVersion(record.skipped), checkedAt: Number.isFinite(record.checkedAt) ? record.checkedAt : 0};
}

let updateCheck = null;

function checkUpdate(force = false) {
  if (updateCheck) return updateCheck;
  updateCheck = (async () => {
    const {updateInfo} = await chrome.storage.local.get("updateInfo");
    const record = updateRecord(updateInfo);
    if (!force && Date.now() - record.checkedAt < DAY) return;
    try {
      const response = await fetch(UPDATE_API, {credentials: "omit", cache: "no-store", headers: {Accept: "application/vnd.github+json"}, signal: AbortSignal.timeout(15000)});
      if (!response.ok && response.status !== 404) throw new Error("NETWORK");
      const release = response.ok ? await response.json() : {};
      const latest = SteamFX.parseVersion(release?.tag_name) || SteamFX.parseVersion(release?.name);
      await updateStored("updateInfo", value => ({...updateRecord(value), latest, checkedAt: Date.now()}));
    } catch {}
  })().finally(() => {
    updateCheck = null;
  });
  return updateCheck;
}

async function scheduleUpdates() {
  if (!await chrome.alarms.get(UPDATE_ALARM)) await chrome.alarms.create(UPDATE_ALARM, {delayInMinutes: 60, periodInMinutes: 60});
  await checkUpdate();
}

async function pageAction(message) {
  const settings = await settingsNow();
  const currency = SteamFX.isCurrency(message.currency) ? message.currency : null;
  if (message.action === "accept") return updateSettings({termsAccepted: true});
  if (message.action === "mute") return updateSettings({promptMuted: true});
  if (message.action === "regions") {
    const patch = message.patch && typeof message.patch === "object" ? message.patch : {};
    return updateSettings(Object.fromEntries(["regions", "regionPrices", "regionSort", "regionLocal", "regionCompare", "regionShow"].filter(key => Object.hasOwn(patch, key)).map(key => [key, patch[key]])));
  }
  if (message.action === "skipUpdate") {
    const version = SteamFX.parseVersion(message.version);
    if (!version) throw new Error("FORMAT");
    return updateStored("updateInfo", value => ({...updateRecord(value), skipped: version}));
  }
  if (message.action === "switch" && currency) return updateSettings({manualSourceCurrency: currency, promptMuted: false});
  if (message.action === "seen" && currency) {
    await chrome.storage.local.set({steamCurrency: currency});
    if (settings.promptMuted && settings.manualSourceCurrency === currency) return updateSettings({promptMuted: false});
    return settings;
  }
  throw new Error("FORMAT");
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id === chrome.runtime.id && typeof message?.type === "string" && message.type.startsWith("GUARD_")) {
    guardMessage(message, sender).then(respond).catch(() => respond(null));
    return true;
  }
  if (allowedSender(sender) && message?.type === "PAGE_ACTION") {
    pageAction(message).then(() => respond({ok: true})).catch(() => respond({ok: false}));
    return true;
  }
  if (!allowedSender(sender) || !["GET_STATE", "REFRESH_RATES", "UPDATE_SETTINGS", "GET_PAIRS", "GET_HISTORY", "GET_REGION_PRICES", "GET_REGION_LOWS"].includes(message?.type)) return false;
  if (!["GET_STATE", "GET_REGION_PRICES", "GET_REGION_LOWS"].includes(message.type) && !sender.url?.startsWith(`chrome-extension://${chrome.runtime.id}/`)) return false;
  if (message.type === "GET_REGION_PRICES") {
    loadRegionPrices(message).then(prices => respond({ok: true, prices})).catch(() => respond({ok: false}));
    return true;
  }
  if (message.type === "GET_REGION_LOWS") {
    loadRegionLows(message).then(lows => respond({ok: true, lows})).catch(() => respond({ok: false}));
    return true;
  }
  if (message.type === "UPDATE_SETTINGS") {
    updateSettings(message.patch).then(settings => respond({ok: true, settings})).catch(() => respond({ok: false, error: "STORAGE"}));
    return true;
  }
  if (message.type === "GET_HISTORY") {
    loadHistory(message.source, message.target, message.force === true).then(history => respond({ok: true, history})).catch(error => respond({ok: false, error: error.message === "PAIR_UNAVAILABLE" ? "PAIR_UNAVAILABLE" : "NETWORK"}));
    return true;
  }
  if (message.type === "GET_PAIRS") {
    loadPairs(message.pairs, message.force === true).then(state => respond({ok: true, state})).catch(() => respond({ok: false, error: "STORAGE"}));
    return true;
  }
  const user = Boolean(sender.url?.startsWith(`chrome-extension://${chrome.runtime.id}/`));
  loadState(message.sources, message.type === "REFRESH_RATES", user).then(state => respond({ok: true, state})).catch(() => respond({ok: false, error: "STORAGE"}));
  return true;
});

function iconImages() {
  iconBase ||= Promise.all(ICON_SIZES.map(async size => {
    const response = await fetch(chrome.runtime.getURL(`icons/${size}.png`));
    const bitmap = await createImageBitmap(await response.blob());
    const canvas = new OffscreenCanvas(size, size);
    const context = canvas.getContext("2d", {willReadFrequently: true});
    context.drawImage(bitmap, 0, 0, size, size);
    bitmap.close();
    return [size, context.getImageData(0, 0, size, size).data];
  })).catch(error => {
    iconBase = null;
    throw error;
  });
  return iconBase;
}

async function applyIcon(settings) {
  const accent = SteamFXTheme.ensureReadable(settings.accentColor);
  const key = settings.enabled ? accent : "off";
  if (key === iconKey) return;
  if (settings.enabled && accent === SteamFXTheme.defaultColor) {
    await chrome.action.setIcon({path: Object.fromEntries(ICON_SIZES.map(size => [size, `icons/${size}.png`]))});
  } else {
    const images = await iconImages();
    const imageData = Object.fromEntries(images.map(([size, base]) => {
      const data = new Uint8ClampedArray(base);
      if (settings.enabled) SteamFXTheme.tintPixels(data, accent);
      else SteamFXTheme.grayPixels(data);
      return [size, new ImageData(data, size, size)];
    }));
    await chrome.action.setIcon({imageData});
  }
  iconKey = key;
}

function refreshIcon(settings) {
  const task = iconQueue.then(async () => applyIcon(settings || await settingsNow()));
  iconQueue = task.catch(() => {});
  return task;
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !changes.settings) return;
  const settings = SteamFX.normalizeSettings(changes.settings.newValue);
  const previous = SteamFX.normalizeSettings(changes.settings.oldValue);
  refreshIcon(settings).catch(() => {});
  if (settings.promptMuted && settings.manualSourceCurrency !== previous.manualSourceCurrency) {
    chrome.storage.local.get("steamCurrency").then(({steamCurrency}) => {
      if (steamCurrency === settings.manualSourceCurrency) updateSettings({promptMuted: false}).catch(() => {});
    }).catch(() => {});
  }
  const changed = previous.manualEnabled !== settings.manualEnabled || previous.targetCurrency !== settings.targetCurrency;
  if (changed) requestEpoch++;
  if (settings.manualEnabled || changed) for (const controller of controllers) controller.abort(new Error("CANCELLED"));
  scheduleRefresh().catch(() => {});
});

chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === UPDATE_ALARM) {
    checkUpdate().catch(() => {});
    return;
  }
  if (alarm.name !== ALARM) return;
  chrome.storage.local.get(["rateCache", "rateFailures"]).then(stored => {
    const keys = activeKeys(stored.rateCache, stored.rateFailures);
    return settingsNow().then(settings => loadState(keys.filter(key => key.endsWith(`:${settings.targetCurrency}`)).map(key => key.split(":")[0])));
  }).catch(() => {});
});

function prunePairs(value, valid) {
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).filter(([key, entry]) => validPair(key) && valid(entry)));
}

const GUARD_LIMIT = 300;
const GUARD_REASONS = Object.freeze(["lookalike", "letters", "password", "window", "clone", "download"]);
let sessionQueue = Promise.resolve();

function hostOf(address) {
  try {
    const url = new URL(address);
    return /^https?:$/.test(url.protocol) ? url.hostname.toLowerCase().replace(/\.$/, "") : "";
  } catch {
    return "";
  }
}

function updatePasses(updater) {
  const task = sessionQueue.then(async () => {
    const {guardPass} = await chrome.storage.session.get("guardPass");
    const value = updater({...guardPass});
    if (value) await chrome.storage.session.set({guardPass: value});
  });
  sessionQueue = task.catch(() => {});
  return task;
}

async function guardMemory() {
  const [{guardSeen, guardTrusted}, {guardPass}] = await Promise.all([chrome.storage.local.get(["guardSeen", "guardTrusted"]), chrome.storage.session.get("guardPass")]);
  return {seen: guardSeen || {}, trusted: guardTrusted || {}, pass: guardPass || {}};
}

function recentHosts(map) {
  return Object.fromEntries(Object.entries(map || {}).slice(-GUARD_LIMIT));
}

function guardTranslate(settings) {
  return (key, values) => SteamFXI18n.translate(settings.language, key, values);
}

async function guardTab(tabId, address) {
  const verdict = SteamFXGuard.inspect(address);
  if (verdict?.level !== "block" || !(await settingsNow()).phishingGuard) return;
  const memory = await guardMemory();
  if (memory.trusted[verdict.host] || memory.pass[tabId] === verdict.host) return;
  const page = new URL(chrome.runtime.getURL("guard/warning.html"));
  page.search = new URLSearchParams({url: address, reason: verdict.reason, brand: verdict.brand, target: verdict.target}).toString();
  await chrome.tabs.update(tabId, {url: page.href});
}

function leaveHost(tabId, address) {
  const host = hostOf(address);
  return updatePasses(passes => {
    if (!passes[tabId] || passes[tabId] === host) return null;
    delete passes[tabId];
    return passes;
  });
}

async function guardHit(message, sender, settings) {
  const tabId = sender.tab.id;
  const frame = await chrome.webNavigation.getFrame({tabId, frameId: 0}).catch(() => null);
  const host = hostOf(frame?.url);
  if (!host || SteamFXGuard.isOfficial(host)) return null;
  const memory = await guardMemory();
  if (memory.trusted[host] || memory.pass[tabId] === host) return null;
  const verdict = SteamFXGuard.inspect(frame.url);
  const reason = GUARD_REASONS.includes(message.reason) ? message.reason : "password";
  const text = SteamFXGuardUI.dialogText(guardTranslate(settings), {reason, host, brand: verdict?.brand, mode: "stay", seen: memory.seen[host] || 0});
  const target = reason === "download" ? "https://store.steampowered.com/about/" : verdict?.target || "https://steamcommunity.com/";
  await chrome.tabs.sendMessage(tabId, {type: "GUARD_SHOW", text, target}, {frameId: 0});
  return {ok: true};
}

async function guardMessage(message, sender) {
  const tabId = sender.tab?.id;
  if (typeof tabId !== "number" || tabId < 0) return null;
  const settings = await settingsNow();
  if (!settings.phishingGuard) return null;
  if (message.type === "GUARD_HIT") return guardHit(message, sender, settings);
  const page = sender.url?.startsWith(chrome.runtime.getURL("guard/warning.html"));
  const host = page ? hostOf(message.url) : sender.frameId === 0 ? hostOf(sender.url) : "";
  if (!host || SteamFXGuard.isOfficial(host)) return null;
  const badge = {text: SteamFXGuardUI.badgeText(guardTranslate(settings))};
  if (message.type === "GUARD_BADGE") return (await guardMemory()).trusted[host] ? badge : null;
  if (message.type === "GUARD_UNTRUST") {
    await updateStored("guardTrusted", value => {
      const next = {...value};
      delete next[host];
      return next;
    });
    return {ok: true};
  }
  if (message.type !== "GUARD_PASS" && message.type !== "GUARD_TRUST") return null;
  await updateStored("guardSeen", value => recentHosts({...value, [host]: Math.min(99, (value?.[host] || 0) + 1)}));
  if (message.type === "GUARD_TRUST") await updateStored("guardTrusted", value => recentHosts({...value, [host]: true}));
  await updatePasses(passes => ({...passes, [tabId]: host}));
  return message.type === "GUARD_TRUST" ? badge : {ok: true};
}

function watchNavigation(details) {
  if (details.frameId !== 0 || details.tabId < 0 || details.documentLifecycle === "prerender") return;
  guardTab(details.tabId, details.url).catch(() => {});
}

chrome.webNavigation.onBeforeNavigate.addListener(watchNavigation);
chrome.webNavigation.onCommitted.addListener(details => {
  if (details.frameId !== 0 || details.tabId < 0 || details.documentLifecycle === "prerender") return;
  leaveHost(details.tabId, details.url).then(() => guardTab(details.tabId, details.url)).catch(() => {});
});
chrome.tabs.onRemoved.addListener(tabId => {
  leaveHost(tabId, "").catch(() => {});
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.remove(["steamCurrencyFailure", "tableFailure", "playwalletFailure", "playwalletCache", "steamratesKey", "steamratesStatus", "steamratesCache", "lowCache"]).catch(() => {});
  updateStored("rateCache", value => value?.entries ? {...value, entries: prunePairs(value.entries, entry => validEntry(entry) && entry.source !== "playwallet")} : undefined).catch(() => {});
  updateStored("rateFailures", value => value && typeof value === "object" ? prunePairs(value, validFailure) : undefined).catch(() => {});
  for (const key of ["guardSeen", "guardTrusted"]) {
    updateStored(key, value => value && typeof value === "object" ? Object.fromEntries(Object.entries(value).filter(([host]) => !SteamFXGuard.isListing(host))) : undefined).catch(() => {});
  }
  updateStored("settings", SteamFX.normalizeSettings).then(() => {
    refreshIcon().catch(() => {});
    return scheduleRefresh();
  }).catch(() => {});
});

chrome.runtime.onStartup.addListener(() => {
  refreshIcon().catch(() => {});
  scheduleRefresh().catch(() => {});
});

refreshIcon().catch(() => {});

scheduleUpdates().catch(() => {});
