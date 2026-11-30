(() => {
  "use strict";

  const appId = location.pathname.match(/^\/app\/(\d+)/)?.[1];
  if (!appId || window.top !== window) return;

  const ICONS = {
    globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3.6 9h16.8M3.6 15h16.8M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18",
    sliders: "M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4",
    chevron: "m6 9 6 6 6-6",
    close: "M18 6 6 18M6 6l12 12",
    check: "m5 12.5 4.5 4.5L19 7.5",
    power: "M12 3v8M6.3 6.8a8 8 0 1 0 11.4 0"
  };
  const CURRENCY_REGIONS = Object.fromEntries(Object.entries(Object.values(SteamFX.regions).reduce((map, code) => ({...map, [code]: (map[code] || 0) + 1}), {})).filter(([, count]) => count === 1).map(([code]) => [code, Object.keys(SteamFX.regions).find(region => SteamFX.regions[region] === code)]));
  const STYLE = `
    :host { all: initial !important; display: block !important; margin-top: var(--lift, 0px) !important; margin-bottom: var(--gap, 0px) !important; }
    * { box-sizing: border-box; margin: 0; }
    button { font: inherit; color: inherit; cursor: pointer; }
    button:focus-visible { outline: 1px solid #67c1f5; outline-offset: 1px; }
    svg { display: block; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .drawer { display: flow-root; min-height: var(--hold, 0px); color: #c6d4df; font: 13px/1.4 "Motiva Sans", Arial, Helvetica, sans-serif; -webkit-font-smoothing: antialiased; }
    .drawer.open { border-radius: 0 0 4px 4px; }
    .tab { position: relative; top: calc(-1 * var(--rise, 0px)); display: flex; width: max-content; max-width: calc(100% - 16px); height: 24px; margin: 0 0 -24px 16px; padding: 2px; border-radius: 2px; background: #000; }
    .toggle { display: inline-flex; align-items: center; gap: 5px; height: 100%; padding: 0 8px; border: 0; border-radius: 2px; background: #67c1f533; color: #67c1f5; font-size: 11px; line-height: 1; white-space: nowrap; }
    .toggle:hover { background: linear-gradient(-60deg, #417a9b 5%, #67c1f5 95%); color: #fff; }
    .toggle svg { width: 10px; height: 10px; transition: transform .25s ease; }
    .open .toggle svg { transform: rotate(180deg); }
    .open.closing .toggle svg { transform: none; }
    .body { display: none; }
    .open .body { display: block; }
    .moving .body { overflow: hidden; pointer-events: none; }
    .inner { padding: calc(var(--clear, 0px) + 10px) 16px 16px; }
    .table { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(88px, auto) minmax(48px, auto); column-gap: 18px; border-radius: 3px; background: #00000033; overflow: hidden; }
    .no-local .table { grid-template-columns: minmax(0, 1fr) minmax(88px, auto) minmax(48px, auto); }
    .no-diff .table { grid-template-columns: minmax(0, 1fr) auto minmax(88px, auto); }
    .no-local.no-diff .table { grid-template-columns: minmax(0, 1fr) minmax(88px, auto); }
    .no-local .local, .no-diff .diff { display: none; }
    .items, .row { display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; }
    .row { align-items: center; min-height: 32px; padding: 0 12px; }
    .labels { min-height: 28px; }
    .labels > span { color: #8f98a0; font-size: 11.5px; }
    .item { border-top: 1px solid #ffffff0b; }
    .item:hover { background: #ffffff08; }
    .item.own { background: #67c1f517; }
    .name { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
    .name > span:first-child { overflow: hidden; color: #dfe3e6; text-overflow: ellipsis; white-space: nowrap; }
    .tag { flex-shrink: 0; color: #8f98a0; font-size: 11.5px; white-space: nowrap; }
    .local, .price, .diff { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .local { display: flex; justify-content: flex-end; align-items: center; gap: 6px; color: #8f98a0; font-size: 12.5px; }
    .sale { padding: 0 4px; border-radius: 2px; background: #4c6b22; color: #beee11; font-size: 11.5px; line-height: 16px; }
    .price { color: #fff; font-size: 14px; }
    .diff { color: #8f98a0; font-size: 12.5px; }
    .cheaper { color: #a4d007; }
    .muted { color: #8f98a0; font-size: 12.5px; }
    .gap { grid-column: 2 / -1; text-align: right; }
    .wait { display: block; height: 10px; border-radius: 5px; background: linear-gradient(90deg, #ffffff0b, #ffffff1c, #ffffff0b) 0 0 / 200% 100%; }
    .price .wait { width: 72px; margin-left: auto; }
    .local .wait { width: 56px; }
    .message { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 8px; padding: 9px 12px; border-radius: 3px; background: #00000033; font-size: 12.5px; }
    .link { flex-shrink: 0; padding: 0; border: 0; background: none; color: #67c1f5; font-size: 12.5px; }
    .link:hover { color: #fff; }
    .tools { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 8px; }
    .foot { color: #8f98a0; font-size: 11.5px; }
    .gear { display: inline-flex; flex-shrink: 0; align-items: center; gap: 6px; margin-left: auto; padding: 2px 0; border: 0; background: none; color: #8f98a0; font-size: 12px; }
    .gear:hover { color: #fff; }
    .gear svg { width: 13px; height: 13px; }
    .lows { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-bottom: 8px; }
    .low { display: flex; flex-direction: column; gap: 3px; min-width: 0; padding: 10px 12px; border-radius: 3px; background: #00000033; }
    .low-label { color: #8f98a0; font-size: 11.5px; line-height: 16px; }
    .low-price { color: #fff; font-size: 16px; line-height: 22px; font-variant-numeric: tabular-nums; }
    .low-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; color: #8f98a0; font-size: 12px; line-height: 16px; font-variant-numeric: tabular-nums; }
    .low-none { padding: 3px 0 2px; color: #8f98a0; font-size: 12.5px; }
    .low .wait { width: 96px; height: 12px; margin: 5px 0; }
    .low .wait + .wait { width: 150px; height: 10px; margin: 3px 0; }
    .note { grid-column: 1 / -1; color: #8f98a0; font-size: 11.5px; line-height: 16px; }
    .note .link { font-size: 11.5px; }
    .source { color: #8f98a0; font-size: 11.5px; text-decoration: none; }
    .source:hover { color: #fff; }
    @media (prefers-reduced-motion: no-preference) {
      .motion .wait { animation: shimmer 1.2s linear infinite; }
      @keyframes shimmer { to { background-position: -200% 0; } }
    }
  `;
  const DIALOG_STYLE = `
    :host { all: initial !important; position: fixed !important; inset: 0 !important; z-index: 2147483646 !important; display: block !important; }
    * { box-sizing: border-box; margin: 0; }
    [hidden] { display: none !important; }
    button { font: inherit; color: inherit; cursor: pointer; }
    button:focus-visible, input:focus-visible + .box, .switch input:focus-visible + .track { outline: 2px solid var(--accent); outline-offset: 2px; }
    svg { display: block; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .backdrop { position: fixed; inset: 0; display: grid; place-items: center; padding: 24px; background: #070a11b8; backdrop-filter: blur(3px); color: #eaf2fc; font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; -webkit-font-smoothing: antialiased; }
    .card { position: relative; display: flex; flex-direction: column; width: min(640px, 100%); max-height: calc(100vh - 48px); border: 1px solid #ffffff17; border-radius: 18px; background: radial-gradient(ellipse at top right, color-mix(in srgb, var(--accent) 12%, transparent), transparent 55%), #0f1623; box-shadow: 0 30px 80px #000c, 0 0 0 1px #0006; }
    .top { display: flex; align-items: flex-start; gap: 14px; padding: 22px 22px 0; }
    .mark { display: grid; flex-shrink: 0; place-items: center; width: 42px; height: 42px; border-radius: 12px; background: linear-gradient(145deg, var(--from), var(--to)); box-shadow: inset 0 0 0 1px var(--border); color: var(--accent); }
    .mark svg { width: 21px; height: 21px; }
    .titles { flex: 1; min-width: 0; }
    h1 { color: #f3f8ff; font-size: 19px; font-weight: 700; line-height: 1.3; }
    .lead { margin-top: 3px; color: #9fb0c4; font-size: 13px; }
    .close { display: grid; place-items: center; width: 32px; height: 32px; border: 0; border-radius: 8px; background: #ffffff0a; color: #b4c3d3; }
    .close:hover { background: #ffffff16; color: #fff; }
    .close svg { width: 16px; height: 16px; }
    .scroll { overflow: auto; padding: 18px 22px 4px; scrollbar-width: thin; scrollbar-color: #ffffff26 transparent; }
    section + section { margin-top: 16px; }
    .bar { display: flex; align-items: baseline; gap: 10px; margin-bottom: 9px; }
    h2 { color: #f3f8ff; font-size: 13.5px; font-weight: 650; }
    .count { flex: 1; color: #7f90a4; font-size: 12px; }
    .text { padding: 3px 8px; border: 0; border-radius: 6px; background: none; color: var(--accent); font-size: 12.5px; font-weight: 600; }
    .text:hover { background: #ffffff0d; }
    .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
    .pick { position: relative; display: flex; align-items: center; gap: 8px; min-width: 0; padding: 7px 9px; border-radius: 9px; background: #ffffff06; box-shadow: inset 0 0 0 1px #ffffff0f; cursor: pointer; }
    .pick:hover { background: #ffffff0d; }
    .pick input { position: absolute; opacity: 0; pointer-events: none; }
    .box { display: grid; flex-shrink: 0; place-items: center; width: 16px; height: 16px; border-radius: 5px; box-shadow: inset 0 0 0 1.5px #ffffff40; color: transparent; }
    .box svg { width: 12px; height: 12px; stroke-width: 3; }
    .pick input:checked + .box { background: var(--accent); box-shadow: none; color: var(--ink); }
    .pick:has(input:checked) { background: color-mix(in srgb, var(--accent) 9%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 35%, transparent); }
    .label { flex: 1; min-width: 0; overflow: hidden; color: #dbe5f0; font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
    .code { flex-shrink: 0; color: #7f90a4; font-size: 11px; font-variant-numeric: tabular-nums; }
    .line { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; padding-bottom: 10px; }
    .line strong { color: #dbe5f0; font-size: 13.5px; font-weight: 600; }
    .line + .switch { border-top: 1px solid #ffffff0d; }
    .line + .line { padding-top: 10px; border-top: 1px solid #ffffff0d; }
    .segment { display: grid; grid-auto-columns: auto; grid-auto-flow: column; flex-shrink: 0; gap: 6px; }
    .segment button { min-height: 32px; padding: 5px 14px; border: 0; border-radius: 9px; background: #ffffff08; box-shadow: inset 0 0 0 1px #ffffff12; color: #b4c3d3; font-size: 13px; }
    .segment button:hover { background: #ffffff10; }
    .segment .beta { margin-left: 5px; font-size: 11px; font-weight: 400; opacity: .75; }
    .segment button[aria-pressed="true"] { background: color-mix(in srgb, var(--accent) 12%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 45%, transparent); color: var(--accent); font-weight: 600; }
    .switch { display: flex; align-items: center; gap: 16px; padding: 10px 0; cursor: pointer; }
    .switch + .switch { border-top: 1px solid #ffffff0d; }
    .switch span:first-child { flex: 1; }
    .switch strong { display: block; color: #dbe5f0; font-size: 13.5px; font-weight: 600; }
    .switch small { display: block; color: #7f90a4; font-size: 12px; }
    .switch input { position: absolute; opacity: 0; pointer-events: none; }
    .track { position: relative; flex-shrink: 0; width: 40px; height: 22px; border-radius: 11px; background: #ffffff1f; transition: background .2s; }
    .track::after { content: ""; position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%; background: #c3cfdc; transition: transform .2s, background .2s; }
    .switch input:checked + .track { background: var(--accent); }
    .switch input:checked + .track::after { background: var(--ink); transform: translateX(18px); }
    .actions { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 22px 20px; }
    .primary { min-width: 120px; min-height: 40px; padding: 8px 20px; border: 0; border-radius: 10px; background: var(--accent); color: var(--ink); font-weight: 700; }
    .primary:hover { filter: brightness(1.06); }
    .off { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding: 8px 12px 8px 10px; border: 0; border-radius: 10px; background: none; color: #e9a3a3; font-size: 13px; font-weight: 600; text-align: left; }
    .off:hover { background: #e9a3a314; }
    .off svg { flex-shrink: 0; width: 16px; height: 16px; }
    .confirm { position: absolute; inset: 0; display: grid; place-items: center; padding: 24px; border-radius: 18px; background: #070a11cc; }
    .ask { width: min(400px, 100%); padding: 22px; border: 1px solid #ffffff17; border-radius: 16px; background: #131b29; box-shadow: 0 20px 60px #000c; }
    .ask h2 { font-size: 16px; line-height: 1.35; }
    .ask p { margin-top: 6px; color: #9fb0c4; font-size: 13px; }
    .buttons { display: flex; justify-content: flex-end; gap: 8px; margin-top: 18px; }
    .buttons .primary { min-width: 88px; }
    .secondary { min-width: 88px; min-height: 40px; padding: 8px 16px; border: 0; border-radius: 10px; background: #ffffff0d; box-shadow: inset 0 0 0 1px #ffffff1c; color: #dbe5f0; font-weight: 600; }
    .secondary:hover { background: #ffffff16; }
    .leaving { pointer-events: none; }
    @media (max-width: 560px) { .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (prefers-reduced-motion: no-preference) {
      .motion.backdrop { animation: veil .3s ease-out; }
      .motion .card { animation: lens .45s cubic-bezier(.2, .8, .2, 1); }
      .motion.backdrop.leaving { animation: veil-out .22s ease-in forwards; }
      .motion.leaving .card { animation: lens-out .22s ease-in forwards; }
      @keyframes veil { from { opacity: 0; } }
      @keyframes veil-out { to { opacity: 0; } }
      @keyframes lens { from { opacity: 0; filter: blur(6px); transform: translateY(10px) scale(.97); } }
      @keyframes lens-out { to { opacity: 0; transform: scale(.97); } }
      .motion .confirm { animation: veil .2s ease-out; }
      .motion .ask { animation: lens .3s cubic-bezier(.2, .8, .2, 1); }
    }
  `;

  let state = {settings: SteamFX.normalizeSettings(), rateCache: {entries: {}}, rateFailures: {}};
  let ready = false;
  let items = [];
  const prices = {};
  const lows = {};
  let lowsState = "";
  let loading = false;
  let failure = "";
  let pending = "";
  let attempt = 0;
  let dialog = null;
  let version = 0;
  const blocks = new Map();
  const requested = new Set();
  const own = ownRegion();

  function t(key, values) {
    return SteamFXI18n.translate(state.settings.language, key, values);
  }

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function button(className, text) {
    const element = node("button", className, text);
    element.type = "button";
    return element;
  }

  function icon(name, size) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    if (size) svg.style.width = svg.style.height = `${size}px`;
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", ICONS[name]);
    svg.append(path);
    return svg;
  }

  function jsonValue(text) {
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }

  function ownRegion() {
    const config = document.getElementById("application_config");
    for (const [attribute, field] of [["data-config", "COUNTRY"], ["data-userinfo", "country_code"]]) {
      const code = String(jsonValue(config?.getAttribute(attribute) || "")?.[field] || "").toUpperCase();
      if (/^[A-Z]{2}$/.test(code)) return code;
    }
    const meta = document.querySelector("meta[itemprop='priceCurrency']");
    return CURRENCY_REGIONS[SteamFX.currencyFromValue(meta?.getAttribute("content"))] || "";
  }

  function collection(box) {
    const heading = box.querySelector("h1, h2.title");
    if (!heading) return false;
    const direct = [...heading.childNodes].filter(child => child.nodeType === Node.TEXT_NODE).map(child => child.textContent).join(" ");
    const trim = text => text.replace(/\(\?\)/g, " ").replace(/[\s"'«»“”„‘’`™®©.,:;!?)\]-]+$/u, "");
    return [direct, heading.textContent].map(trim).flatMap(text => [text, trim(text.replace(/\s+[—–-]\s+[^—–-]*$/u, "")), trim(text.replace(/\s+\p{Lu}{3,}$/u, ""))]).some(text => /(?:^|[^\p{L}\p{N}])(?:collection|complete)[^\p{Script=Latin}\p{N}]*$/iu.test(text));
  }

  function editions() {
    const list = [];
    for (const box of document.querySelectorAll("#game_area_purchase .game_area_purchase_game:not(.demo_above_purchase)")) {
      const sub = box.querySelector("input[name='subid']")?.value || box.id.match(/add_to_cart_(\d+)$/)?.[1] || "";
      const bundle = box.querySelector("input[name='bundleid']")?.value || "";
      const key = /^\d{1,10}$/.test(sub) ? `sub:${sub}` : /^\d{1,10}$/.test(bundle) ? `bundle:${bundle}` : "";
      if (key && !list.some(item => item.key === key)) list.push({key, box, set: collection(box)});
    }
    return list;
  }

  function active() {
    return state.settings.enabled && state.settings.termsAccepted && state.settings.regionPrices;
  }

  function motion() {
    return state.settings.animations && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function colors(element) {
    const palette = SteamFXTheme.palette(state.settings.accentColor);
    for (const [name, value] of [["--accent", palette["--accent"]], ["--ink", palette["--accent-ink"]], ["--from", palette["--card-from"]], ["--to", palette["--card-to"]], ["--border", palette["--card-border"]]]) element.style.setProperty(name, value);
    element.lang = state.settings.language;
  }

  function showPrices() {
    return state.settings.regionShow !== "lows";
  }

  function showLows() {
    return state.settings.regionShow !== "prices";
  }

  function lowsOn(item) {
    return showLows() && !item.set;
  }

  function codes() {
    return [...new Set([own, ...(showPrices() ? state.settings.regions : [])].filter(Boolean))];
  }

  function itemIds(type, list = items) {
    return list.filter(item => item.key.startsWith(`${type}:`)).map(item => item.key.slice(type.length + 1));
  }

  function rateFor(currency) {
    const settings = state.settings;
    if (currency === settings.targetCurrency) return 1;
    if (settings.manualEnabled && currency === settings.manualSourceCurrency) return SteamFX.positiveRate(settings.manualRate);
    return SteamFX.positiveRate(state.rateCache?.entries?.[SteamFX.pairKey(currency, settings.targetCurrency)]?.rate);
  }

  function rateMissing(currency) {
    const settings = state.settings;
    return settings.manualEnabled || !settings.enabled || Boolean(state.rateFailures?.[SteamFX.pairKey(currency, settings.targetCurrency)]);
  }

  function currencies() {
    const list = Object.values(prices).flatMap(table => Object.values(table)).filter(entry => entry?.status === "ok").map(entry => entry.currency);
    for (const table of Object.values(lows)) for (const entry of Object.values(table)) if (entry?.status === "ok") list.push(entry.now?.currency);
    return list.filter(Boolean);
  }

  function requestRates() {
    const settings = state.settings;
    if (settings.manualEnabled || !active()) return;
    const sources = [...new Set(currencies())].filter(code => code !== settings.targetCurrency && !requested.has(`${code}:${settings.targetCurrency}`));
    if (!sources.length) return;
    for (const code of sources) requested.add(`${code}:${settings.targetCurrency}`);
    chrome.runtime.sendMessage({type: "GET_STATE", sources}).catch(() => {
      for (const code of sources) requested.delete(`${code}:${settings.targetCurrency}`);
    });
  }

  async function loadPrices(retry = false) {
    const list = codes();
    if (retry) attempt++;
    const key = `${list.join(",")}|${attempt}`;
    if (!list.length) for (const item of items) prices[item.key] ||= {};
    if (!items.length || !list.length || pending === key) return render();
    pending = key;
    loading = true;
    failure = "";
    render();
    try {
      const response = await chrome.runtime.sendMessage({type: "GET_REGION_PRICES", appId, packages: itemIds("sub"), bundles: itemIds("bundle"), regions: list});
      if (pending !== key) return;
      if (!response?.ok) throw new Error("NETWORK");
      for (const [item, table] of Object.entries(response.prices)) prices[item] = {...prices[item], ...table};
      const states = items.flatMap(item => list.map(code => prices[item.key]?.[code]?.status));
      failure = states.includes("limited") && !states.includes("ok") ? "limited" : states.every(status => status === "error") ? "error" : "";
    } catch (error) {
      if (!chrome.runtime.id || /Extension context invalidated/i.test(error.message)) return teardown();
      if (pending !== key) return;
      failure = "error";
      for (const item of items) prices[item.key] ||= {};
    }
    loading = false;
    requestRates();
    render();
  }

  async function loadLows(retry = false) {
    const targets = items.filter(lowsOn);
    if (!targets.length || lowsState === "loading" || !retry && lowsState && targets.every(item => lows[item.key])) return;
    lowsState = "loading";
    render();
    const request = async regions => {
      const response = await chrome.runtime.sendMessage({type: "GET_REGION_LOWS", packages: itemIds("sub", targets), bundles: itemIds("bundle", targets), regions});
      if (!response?.ok) throw new Error("NETWORK");
      for (const [key, table] of Object.entries(response.lows)) lows[key] = {...lows[key], ...table};
    };
    try {
      if (own) {
        await request([own]);
        requestRates();
        render();
      }
      await request([...new Set([own, ...Object.keys(SteamFX.regions)].filter(Boolean))]);
      const states = Object.values(lows).flatMap(table => Object.values(table).map(entry => entry?.status));
      lowsState = states.includes("ok") || !states.some(status => status === "limited" || status === "error") ? "done" : states.includes("limited") ? "limited" : "error";
    } catch (error) {
      if (!chrome.runtime.id || /Extension context invalidated/i.test(error.message)) return teardown();
      lowsState = "error";
    }
    requestRates();
    render();
  }

  function near(value, target) {
    return value > 0 && target > 0 && Math.abs(value - target) <= Math.max(0.011, target * 0.015);
  }

  function currentOf(item, code) {
    const entry = prices[item.key]?.[code];
    if (entry?.status === "ok") return {final: entry.final, initial: entry.discount > 0 && entry.discount < 100 ? entry.final / (1 - entry.discount / 100) : entry.final, discount: entry.discount, currency: entry.currency};
    const now = lows[item.key]?.[code]?.now;
    return now?.final > 0 && now.currency ? now : null;
  }

  function lowRow(item, code) {
    const entry = lows[item.key]?.[code];
    const current = currentOf(item, code);
    const low = entry?.status === "ok" ? entry.low : null;
    const history = low && current && low.currency === current.currency && low.current?.currency === current.currency && (near(low.current.amount, current.final) || near(low.current.regular, current.initial)) ? low : null;
    const now = current && {amount: current.final, currency: current.currency, cut: current.discount, time: 0};
    const pick = history && (!now || history.amount <= now.amount) ? history : now;
    if (!pick) return null;
    const rate = rateFor(pick.currency);
    return {code, entry: pick, history: Boolean(history), converted: rate ? pick.amount * rate : null};
  }

  function lowCard(label, row, place, empty) {
    const settings = state.settings;
    const card = node("div", "low");
    card.append(node("span", "low-label", label));
    if (!row) {
      card.append(...(empty ? [node("span", "low-none", empty)] : [waitBar(), waitBar()]));
      return card;
    }
    const local = SteamFX.formatMoney(row.entry.amount, row.entry.currency, {precision: Number.isInteger(row.entry.amount) ? "0" : "auto"});
    card.append(node("span", "low-price", row.converted !== null ? SteamFX.formatMoney(row.converted, settings.targetCurrency, settings) : local));
    const meta = node("span", "low-meta");
    if (place) meta.append(node("span", "", SteamFX.regionName(row.code, settings.language)));
    if (row.converted !== null && settings.regionLocal && row.entry.currency !== settings.targetCurrency) meta.append(node("span", "", local));
    meta.append(node("span", "", row.entry.time ? new Intl.DateTimeFormat(SteamFX.localeOf(settings.language), {day: "numeric", month: "short", year: "numeric"}).format(row.entry.time) : t("lowsNow")));
    if (row.entry.cut > 0) meta.append(node("span", "sale", `−${row.entry.cut}%`));
    card.append(meta);
    return card;
  }

  function ownLow(item) {
    const row = own ? lowRow(item, own) : null;
    if (row?.history) return {row};
    const entry = own ? lows[item.key]?.[own] : null;
    if (!entry && lowsState === "loading") return {row: null};
    if (!own) return {row: null, text: t("regionsNoData")};
    const history = entry?.history || entry?.status;
    return {row: null, text: t(history === "limited" ? "lowsLimited" : history === "error" ? "lowsError" : "lowsNoHistory")};
  }

  function renderLows(item) {
    if (lowsState === "error" || lowsState === "limited") return messageBox(t(lowsState === "limited" ? "lowsLimited" : "lowsError"), t("regionsRetry"), () => loadLows(true));
    const table = lows[item.key] || {};
    const mine = ownLow(item);
    const codesSeen = new Set([...Object.keys(table), ...Object.keys(prices[item.key] || {})]);
    const best = lowsState === "loading" ? null : [...codesSeen].map(code => lowRow(item, code)).filter(row => row && row.converted !== null).reduce((low, row) => !low || row.converted < low.converted ? row : low, null);
    const box = node("div", "lows");
    box.setAttribute("aria-label", t("lowsTitle"));
    box.append(lowCard(t("lowsOwn"), mine.row, false, mine.text), lowCard(t("lowsAll"), best, true, lowsState === "loading" ? "" : t("regionsNoData")));
    const missing = lowsState !== "loading" && Object.values(table).some(entry => entry?.status !== "ok" || entry.history === "error" || entry.history === "limited");
    const note = node("p", "note", t(missing ? "lowsIncomplete" : "lowsPartial"));
    if (missing) {
      const retry = button("link", t("regionsRetry"));
      retry.addEventListener("click", () => loadLows(true));
      note.append(" ", retry);
    }
    box.append(note);
    return box;
  }

  function rows(table) {
    const settings = state.settings;
    const collator = new Intl.Collator(SteamFX.localeOf(settings.language));
    const list = codes().map(code => {
      const entry = table[code];
      const rate = entry?.status === "ok" ? rateFor(entry.currency) : null;
      return {code, name: SteamFX.regionName(code, settings.language), entry, converted: rate ? entry.final * rate : null, own: code === own};
    });
    const rank = row => row.converted !== null ? 0 : row.entry?.status === "ok" ? 1 : row.entry ? 2 : 1;
    return list.sort((a, b) => settings.regionSort === "price" ? rank(a) - rank(b) || (a.converted ?? 0) - (b.converted ?? 0) || collator.compare(a.name, b.name) : collator.compare(a.name, b.name));
  }

  function percent(value) {
    const text = new Intl.NumberFormat(SteamFX.localeOf(state.settings.language), {maximumFractionDigits: Math.abs(value) < 0.1 ? 1 : 0}).format(Math.abs(value * 100));
    return `${value < 0 ? "−" : "+"}${text}%`;
  }

  function localPrice(entry) {
    return SteamFX.formatMoney(entry.final, entry.currency, {precision: Number.isInteger(entry.final) ? "0" : "auto"});
  }

  function waitBar() {
    return node("span", "wait");
  }

  function cell(className, ...content) {
    const element = node("span", className);
    element.setAttribute("role", "cell");
    element.append(...content);
    return element;
  }

  function difference(change) {
    if (Math.abs(change) < 1e-9) return "0%";
    if (Math.abs(change) < 0.005) return change < 0 ? "−0%" : "+0%";
    return percent(change);
  }

  function renderRow(row, context) {
    const item = node("div", "row item");
    item.setAttribute("role", "row");
    item.classList.toggle("own", row.own);
    const label = node("span", "", row.name);
    label.title = row.name;
    const name = cell("name", label);
    if (row.own) name.append(node("span", "tag", t("regionsYours")));
    item.append(name);
    const entry = row.entry;
    if (!entry || (entry.status !== "ok" && loading)) {
      item.append(cell("local", waitBar()), cell("price", waitBar()), cell("diff"));
      return item;
    }
    if (entry.status !== "ok") {
      item.append(cell("gap muted", t(entry.status === "unavailable" ? "regionsUnavailable" : "regionsNoData")));
      return item;
    }
    const local = cell("local");
    if (entry.discount > 0 && entry.discount !== context.discount) local.append(node("span", "sale", `−${entry.discount}%`));
    local.append(node("span", "", localPrice(entry)));
    const price = cell("price");
    if (row.converted !== null) price.textContent = SteamFX.formatMoney(row.converted, state.settings.targetCurrency, state.settings);
    else price.append(rateMissing(entry.currency) ? node("span", "muted", t("rowNoRate")) : waitBar());
    const diff = cell("diff");
    if (row.own) diff.textContent = "—";
    else if (row.converted !== null && context.base) {
      const change = row.converted / context.base - 1;
      diff.textContent = difference(change);
      diff.classList.toggle("cheaper", change < -1e-9);
    }
    item.append(local, price, diff);
    return item;
  }

  function renderList(block) {
    const settings = state.settings;
    const list = showPrices() ? rows(prices[block.item.key] || {}) : [];
    const mine = list.find(row => row.own);
    const compare = settings.regionCompare && Boolean(own);
    const container = block.inner;
    container.className = "inner";
    container.classList.toggle("no-local", !settings.regionLocal);
    container.classList.toggle("no-diff", !compare);
    const grid = node("div", "table");
    grid.setAttribute("role", "table");
    grid.setAttribute("aria-label", t("regionsTitle"));
    const labels = node("div", "row labels");
    labels.setAttribute("role", "row");
    for (const [className, text] of [["", t("regionsColRegion")], ["local", t("regionsColLocal")], ["price", t("regionsColConverted", {currency: settings.targetCurrency})], ["diff", t("regionsColDiff")]]) {
      const label = node("span", className, text);
      label.setAttribute("role", "columnheader");
      labels.append(label);
    }
    const body = node("div", "items");
    const context = {base: compare ? mine?.converted || 0 : 0, discount: mine?.entry?.status === "ok" ? mine.entry.discount : undefined};
    body.append(...list.map(row => renderRow(row, context)));
    grid.append(labels, body);
    const withLows = lowsOn(block.item);
    const parts = withLows ? [renderLows(block.item)] : [];
    if (list.length) parts.push(grid);
    if (showPrices() && !settings.regions.length) parts.push(messageBox(t("regionsEmpty"), t("regionsSettings"), event => openDialog(block, event.currentTarget)));
    else if (showPrices() && failure && !loading) parts.push(messageBox(t(failure === "limited" ? "regionsLimited" : "regionsError"), t("regionsRetry"), () => loadPrices(true)));
    const tools = node("div", "tools");
    if (settings.manualEnabled && [...list.filter(row => row.entry?.status === "ok"), ...(withLows ? Object.keys(lows[block.item.key] || {}).map(code => lowRow(block.item, code)).filter(Boolean) : [])].some(row => row.converted === null)) tools.append(node("p", "foot", t("regionsManual", {currency: settings.manualSourceCurrency})));
    if (withLows) {
      const source = node("a", "source", t("lowsSource"));
      source.href = "https://isthereanydeal.com/";
      source.target = "_blank";
      source.rel = "noopener noreferrer";
      tools.append(source);
    }
    const gear = button("gear");
    gear.title = t("regionsSettings");
    gear.append(icon("sliders"), node("span", "", t("settings")));
    gear.addEventListener("click", () => openDialog(block, gear));
    tools.append(gear);
    parts.push(tools);
    parts.forEach((part, index) => {
      const current = container.children[index];
      if (!current) container.append(part);
      else if (!current.isEqualNode(part)) current.replaceWith(part);
    });
    while (container.children.length > parts.length) container.lastElementChild.remove();
  }

  function messageBox(text, action, handler) {
    const box = node("div", "message");
    box.setAttribute("role", "status");
    const link = button("link", action);
    link.addEventListener("click", handler);
    box.append(node("span", "", text), link);
    return box;
  }

  function createBlock(item, collapsed) {
    const host = document.createElement("steam-currency-lens-regions");
    const shadow = host.attachShadow({mode: "closed"});
    const style = node("style");
    style.textContent = STYLE;
    const drawer = node("section", "drawer");
    const tab = node("div", "tab");
    const toggle = button("toggle");
    const label = node("span");
    toggle.append(label, icon("chevron"));
    tab.append(toggle);
    const body = node("div", "body");
    const inner = node("div", "inner");
    body.id = `${item.key.replace(":", "-")}-body`;
    body.append(inner);
    toggle.setAttribute("aria-controls", body.id);
    drawer.append(tab, body);
    shadow.append(style, drawer);
    const block = {item, host, drawer, tab, toggle, label, body, inner, collapsed, closing: false, animation: null, span: 0, saved: null};
    block.observer = new ResizeObserver(() => paint(block));
    toggle.addEventListener("click", () => flip(block));
    return block;
  }

  function settle(block) {
    block.animation?.cancel();
    block.animation = null;
    block.span = 0;
    block.drawer.classList.remove("moving");
    if (block.closing) block.collapsed = true;
    block.closing = false;
  }

  function flip(block) {
    const closing = !block.collapsed && !block.closing;
    if (!motion()) {
      settle(block);
      block.collapsed = closing;
      render();
      return;
    }
    const from = block.collapsed ? 0 : block.body.getBoundingClientRect().height;
    const fade = block.collapsed ? 0 : Number(getComputedStyle(block.body).opacity);
    block.animation?.cancel();
    block.collapsed = false;
    block.closing = closing;
    render();
    const full = block.inner.offsetHeight;
    block.span = block.item.box.getBoundingClientRect().height + full;
    block.drawer.classList.add("moving");
    paint(block);
    const animation = block.body.animate([{height: `${from}px`, opacity: fade}, {height: `${closing ? 0 : full}px`, opacity: closing ? 0 : 1}], {duration: closing ? 240 : 320, easing: closing ? "cubic-bezier(.4, 0, .2, 1)" : "cubic-bezier(.3, .6, .2, 1)", fill: "forwards"});
    block.animation = animation;
    animation.finished.then(() => {
      if (block.animation !== animation) return;
      block.animation = null;
      settle(block);
      render();
      animation.cancel();
    }).catch(() => {});
  }

  function restoreBox(block) {
    const box = block.item.box;
    if (!block.saved) return;
    box.style.backgroundSize = block.saved.size;
    box.style.backgroundPosition = block.saved.position;
    box.style.backgroundRepeat = block.saved.repeat;
    box.style.borderBottomLeftRadius = block.saved.left;
    box.style.borderBottomRightRadius = block.saved.right;
    block.saved = null;
  }

  function paint(block) {
    const box = block.item.box;
    if (!block.host.isConnected || !box.isConnected) return;
    const open = !block.collapsed;
    const style = getComputedStyle(box);
    const margin = parseFloat(style.marginBottom) || 0;
    const host = block.host.style;
    host.setProperty("--lift", `${-margin}px`);
    host.setProperty("--gap", `${margin}px`);
    const parts = [...box.querySelector(".game_purchase_action")?.children || []].map(child => child.getBoundingClientRect()).filter(rect => rect.width > 0 && rect.height > 0);
    const action = parts.length ? {left: Math.min(...parts.map(rect => rect.left)), top: Math.min(...parts.map(rect => rect.top)), bottom: Math.max(...parts.map(rect => rect.bottom))} : null;
    const boxRect = box.getBoundingClientRect();
    const tab = block.tab.getBoundingClientRect();
    const aligned = Boolean(action) && action.bottom - action.top >= 20 && action.bottom - action.top <= 64 && tab.right + 8 <= action.left;
    let rise = 0;
    if (aligned) rise = Math.round(boxRect.bottom - (action.top + action.bottom - tab.height) / 2);
    else if (action) rise = Math.round(Math.min(0, boxRect.bottom - action.bottom - 6));
    const below = tab.height - rise;
    host.setProperty("--rise", `${rise}px`);
    host.setProperty("--hold", `${aligned ? 0 : Math.max(0, below - margin)}px`);
    host.setProperty("--clear", `${Math.max(0, below, action ? Math.ceil(action.bottom - boxRect.bottom) : 0)}px`);
    if (!open) {
      restoreBox(block);
      block.drawer.removeAttribute("style");
      return;
    }
    block.saved ||= {size: box.style.backgroundSize, position: box.style.backgroundPosition, repeat: box.style.backgroundRepeat, left: box.style.borderBottomLeftRadius, right: box.style.borderBottomRightRadius};
    box.style.borderBottomLeftRadius = "0";
    box.style.borderBottomRightRadius = "0";
    const rect = block.drawer.getBoundingClientRect();
    const image = style.backgroundImage;
    block.drawer.style.backgroundColor = style.backgroundColor;
    if (!image || image === "none") return;
    const size = `${boxRect.width}px ${block.span || Math.max(boxRect.height, rect.bottom - boxRect.top)}px`;
    box.style.backgroundSize = size;
    box.style.backgroundPosition = "0 0";
    box.style.backgroundRepeat = "no-repeat";
    block.drawer.style.backgroundImage = image;
    block.drawer.style.backgroundSize = size;
    block.drawer.style.backgroundPosition = `${boxRect.left - rect.left}px ${boxRect.top - rect.top}px`;
    block.drawer.style.backgroundRepeat = "no-repeat";
  }

  function hide(block) {
    settle(block);
    block.observer.disconnect();
    restoreBox(block);
    block.host.remove();
  }

  function visible(item) {
    if (!showPrices() && !lowsOn(item)) return false;
    const table = prices[item.key];
    if (!table) return false;
    if (!codes().length) return true;
    const states = codes().map(code => table[code]?.status).filter(Boolean);
    if (!states.length) return loading;
    if (states.includes("ok") || states.includes("limited")) return true;
    if (states.every(status => status === "unavailable")) return false;
    return item.key.startsWith("sub:");
  }

  function render() {
    if (!ready) return;
    if (!active()) {
      for (const block of blocks.values()) hide(block);
      closeDialog();
      return;
    }
    for (const item of items) {
      let block = blocks.get(item.key);
      if (!visible(item)) {
        if (block) hide(block);
        continue;
      }
      if (!block) {
        block = createBlock(item, true);
        blocks.set(item.key, block);
      }
      if (block.item.box !== item.box) hide(block);
      block.item = item;
      if (block.host.previousElementSibling !== item.box) item.box.after(block.host);
      const expanded = !block.collapsed && !block.closing;
      block.drawer.classList.toggle("open", !block.collapsed);
      block.drawer.classList.toggle("closing", block.closing);
      block.drawer.classList.toggle("motion", motion());
      block.label.textContent = t(showPrices() ? "regionsTitle" : "lowsTitle");
      block.toggle.title = t(expanded ? "regionsCollapse" : "regionsExpand");
      block.toggle.setAttribute("aria-expanded", String(expanded));
      if (block.collapsed) block.inner.replaceChildren();
      else renderList(block);
      block.observer.observe(item.box);
      block.observer.observe(block.drawer);
      block.observer.observe(block.tab);
      const action = item.box.querySelector(".game_purchase_action");
      if (action) block.observer.observe(action);
      paint(block);
    }
    renderDialog();
    if ([...blocks.values()].some(block => !block.collapsed && block.host.isConnected && lowsOn(block.item))) loadLows();
  }

  function saveRegions(patch) {
    const previous = state.settings;
    state = {...state, settings: SteamFX.normalizeSettings({...state.settings, ...patch})};
    render();
    chrome.runtime.sendMessage({type: "PAGE_ACTION", action: "regions", patch}).then(response => {
      if (!response?.ok) throw new Error("STORAGE");
    }).catch(() => {
      state = {...state, settings: previous};
      render();
    });
    if (patch.regions || "regionShow" in patch) loadPrices();
  }

  function openDialog(block, opener) {
    if (dialog) return;
    const host = document.createElement("steam-currency-lens-region-settings");
    const shadow = host.attachShadow({mode: "closed"});
    const style = node("style");
    style.textContent = DIALOG_STYLE;
    const backdrop = node("div", "backdrop");
    const card = node("section", "card");
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");
    card.setAttribute("aria-labelledby", "dialog-title");
    const top = node("div", "top");
    const mark = node("span", "mark");
    mark.append(icon("globe"));
    const titles = node("div", "titles");
    const title = node("h1");
    title.id = "dialog-title";
    const lead = node("p", "lead");
    titles.append(title, lead);
    const close = button("close");
    close.append(icon("close"));
    top.append(mark, titles, close);
    const scroll = node("div", "scroll");
    const viewSection = node("section");
    const modeLine = node("div", "line");
    const modeTitle = node("strong");
    const modeSegment = node("div", "segment");
    modeSegment.setAttribute("role", "group");
    const modeButtons = ["prices", "lows", "both"].map(value => {
      const option = button("");
      option.dataset.mode = value;
      option.addEventListener("click", () => saveRegions({regionShow: value}));
      return option;
    });
    modeSegment.append(...modeButtons);
    modeLine.append(modeTitle, modeSegment);
    const order = node("div", "line");
    const sortTitle = node("strong");
    const segment = node("div", "segment");
    segment.setAttribute("role", "group");
    const sortButtons = ["price", "name"].map(value => {
      const option = button("");
      option.dataset.sort = value;
      option.addEventListener("click", () => saveRegions({regionSort: value}));
      return option;
    });
    segment.append(...sortButtons);
    order.append(sortTitle, segment);
    viewSection.append(modeLine, order);
    const switches = ["regionLocal", "regionCompare"].map(key => {
      const label = node("label", "switch");
      const text = node("span");
      const strong = node("strong");
      const small = node("small");
      text.append(strong, small);
      const input = node("input");
      input.type = "checkbox";
      input.setAttribute("role", "switch");
      input.addEventListener("change", () => saveRegions({[key]: input.checked}));
      label.append(text, input, node("span", "track"));
      viewSection.append(label);
      return {key, label, strong, small, input};
    });
    const pickSection = node("section");
    const bar = node("div", "bar");
    const pickTitle = node("h2");
    const count = node("span", "count");
    const all = button("text");
    const reset = button("text");
    bar.append(pickTitle, count, all, reset);
    const grid = node("div", "grid");
    pickSection.append(bar, grid);
    scroll.append(viewSection, pickSection);
    const actions = node("div", "actions");
    const off = button("off");
    const offText = node("span");
    off.append(icon("power"), offText);
    const done = button("primary");
    actions.append(off, done);
    card.append(top, scroll, actions);
    backdrop.append(card);
    shadow.append(style, backdrop);
    dialog = {host, shadow, backdrop, card, title, lead, close, pickTitle, count, all, reset, grid, modeTitle, modeSegment, modeButtons, order, pickSection, sortTitle, segment, sortButtons, switches, off, offText, done, opener: opener || block?.toggle || null, picks: new Map(), sequence: "", confirm: null};
    close.addEventListener("click", closeDialog);
    done.addEventListener("click", closeDialog);
    off.addEventListener("click", openConfirm);
    backdrop.addEventListener("pointerdown", event => { if (event.target === backdrop) closeDialog(); });
    all.addEventListener("click", () => saveRegions({regions: state.settings.regions.length === Object.keys(SteamFX.regions).length ? [] : Object.keys(SteamFX.regions)}));
    reset.addEventListener("click", () => saveRegions({regions: [...SteamFX.defaults.regions]}));
    host.addEventListener("keydown", event => {
      event.stopPropagation();
      if (event.key === "Escape") {
        event.preventDefault();
        if (dialog?.confirm) closeConfirm();
        else closeDialog();
      } else if (event.key === "Tab") trapFocus(event, dialog?.confirm?.element || card);
    });
    for (const type of ["keyup", "keypress"]) host.addEventListener(type, event => event.stopPropagation());
    document.documentElement.append(host);
    renderDialog();
    requestAnimationFrame(() => close.focus({preventScroll: true}));
  }

  function openConfirm() {
    if (!dialog || dialog.confirm) return;
    const element = node("div", "confirm");
    const ask = node("div", "ask");
    ask.setAttribute("role", "alertdialog");
    ask.setAttribute("aria-modal", "true");
    ask.setAttribute("aria-labelledby", "confirm-title");
    ask.setAttribute("aria-describedby", "confirm-text");
    const title = node("h2", "", t("regionsOffTitle"));
    title.id = "confirm-title";
    const text = node("p", "", t("regionsOffText"));
    text.id = "confirm-text";
    const buttons = node("div", "buttons");
    const no = button("secondary", t("no"));
    const yes = button("primary", t("yes"));
    buttons.append(no, yes);
    ask.append(title, text, buttons);
    element.append(ask);
    element.addEventListener("pointerdown", event => {
      event.stopPropagation();
      if (event.target === element) closeConfirm();
    });
    no.addEventListener("click", closeConfirm);
    yes.addEventListener("click", () => {
      closeDialog();
      saveRegions({regionPrices: false});
    });
    dialog.card.append(element);
    dialog.confirm = {element, no};
    no.focus({preventScroll: true});
  }

  function closeConfirm() {
    if (!dialog?.confirm) return;
    dialog.confirm.element.remove();
    dialog.confirm = null;
    dialog.off.focus({preventScroll: true});
  }

  function trapFocus(event, scope) {
    const focusable = [...scope.querySelectorAll("button, input")].filter(element => !element.disabled && element.getClientRects().length);
    if (!focusable.length) return;
    const index = focusable.indexOf(dialog.shadow.activeElement);
    const next = event.shiftKey ? (index <= 0 ? focusable.length - 1 : index - 1) : (index === focusable.length - 1 ? 0 : index + 1);
    event.preventDefault();
    focusable[next].focus();
  }

  function closeDialog() {
    if (!dialog) return;
    const closing = dialog;
    dialog = null;
    const finish = () => {
      closing.host.remove();
      if (closing.opener?.isConnected) closing.opener.focus({preventScroll: true});
    };
    if (!motion()) return finish();
    closing.backdrop.classList.add("leaving");
    setTimeout(finish, 220);
  }

  function renderDialog() {
    if (!dialog) return;
    const settings = state.settings;
    const total = Object.keys(SteamFX.regions).length;
    colors(dialog.backdrop);
    dialog.backdrop.classList.toggle("motion", motion());
    dialog.title.textContent = t("regionsTitle");
    dialog.lead.textContent = t("regionsSettingsText");
    dialog.close.setAttribute("aria-label", t("regionsClose"));
    dialog.close.title = t("regionsClose");
    dialog.pickTitle.textContent = t("regionsPick");
    dialog.count.textContent = t("regionsCount", {count: settings.regions.length, total});
    dialog.all.textContent = t(settings.regions.length === total ? "regionsNone" : "regionsAll");
    dialog.reset.textContent = t("regionsDefault");
    const collator = new Intl.Collator(SteamFX.localeOf(settings.language));
    const order = Object.keys(SteamFX.regions).map(code => [code, SteamFX.regionName(code, settings.language)]).sort((a, b) => collator.compare(a[1], b[1]));
    const sequence = order.map(([code]) => code).join();
    const reorder = dialog.sequence !== sequence;
    dialog.sequence = sequence;
    for (const [code, name] of order) {
      let pick = dialog.picks.get(code);
      if (!pick) {
        const label = node("label", "pick");
        const input = node("input");
        input.type = "checkbox";
        input.value = code;
        input.addEventListener("change", () => {
          const selected = new Set(state.settings.regions);
          if (input.checked) selected.add(code);
          else selected.delete(code);
          saveRegions({regions: Object.keys(SteamFX.regions).filter(region => selected.has(region))});
        });
        const box = node("span", "box");
        box.append(icon("check"));
        const text = node("span", "label");
        label.append(input, box, text, node("span", "code", SteamFX.regions[code]));
        pick = {label, input, text};
        dialog.picks.set(code, pick);
      }
      pick.text.textContent = name;
      pick.label.title = `${name} · ${SteamFX.regions[code]}`;
      pick.input.checked = settings.regions.includes(code);
      if (reorder) dialog.grid.append(pick.label);
    }
    dialog.modeTitle.textContent = t("regionsShow");
    dialog.modeSegment.setAttribute("aria-label", t("regionsShow"));
    for (const option of dialog.modeButtons) {
      option.replaceChildren(t({prices: "regionsShowPrices", lows: "regionsShowLows", both: "regionsShowBoth"}[option.dataset.mode]));
      if (option.dataset.mode !== "prices") option.append(node("span", "beta", t("regionsBeta")));
      option.setAttribute("aria-pressed", String(settings.regionShow === option.dataset.mode));
    }
    dialog.order.hidden = !showPrices();
    dialog.pickSection.hidden = !showPrices();
    dialog.sortTitle.textContent = t("regionsSort");
    dialog.segment.setAttribute("aria-label", t("regionsSort"));
    for (const option of dialog.sortButtons) {
      option.textContent = t(option.dataset.sort === "price" ? "regionsSortPrice" : "regionsSortName");
      option.setAttribute("aria-pressed", String(settings.regionSort === option.dataset.sort));
    }
    for (const item of dialog.switches) {
      item.strong.textContent = t(item.key === "regionLocal" ? "regionsLocal" : "regionsCompare");
      item.small.textContent = t(item.key === "regionLocal" ? "regionsLocalHint" : "regionsCompareHint");
      item.input.checked = settings[item.key];
      item.label.hidden = item.key === "regionCompare" && !showPrices();
    }
    dialog.offText.textContent = t("regionsOff");
    dialog.done.textContent = t("done");
  }

  function teardown() {
    ready = false;
    for (const block of blocks.values()) hide(block);
    dialog?.host.remove();
    dialog = null;
  }

  async function refreshState() {
    const current = ++version;
    try {
      const stored = await chrome.storage.local.get(["settings", "rateCache", "rateFailures"]);
      if (current !== version) return;
      const previous = state.settings;
      state = {settings: SteamFX.normalizeSettings(stored.settings), rateCache: stored.rateCache || {entries: {}}, rateFailures: stored.rateFailures || {}};
      if (previous.targetCurrency !== state.settings.targetCurrency) requested.clear();
      ready = true;
      if (!active()) return render();
      if (!codes().length || items.some(item => codes().some(code => !prices[item.key]?.[code]))) loadPrices();
      else {
        requestRates();
        render();
      }
    } catch {
      if (current === version) teardown();
    }
  }

  function scan() {
    const found = editions();
    if (found.map(item => item.key).join() !== items.map(item => item.key).join() || found.some((item, index) => item.box !== items[index]?.box)) {
      items = found;
      return true;
    }
    return false;
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && ["settings", "rateCache", "rateFailures"].some(key => key in changes)) refreshState();
  });

  new MutationObserver(() => {
    if (!ready || !active()) return;
    if (scan()) refreshState();
    else if (items.some(item => blocks.get(item.key)?.host.isConnected === false && visible(item))) render();
  }).observe(document.body, {childList: true, subtree: true});

  scan();
  refreshState();
})();
