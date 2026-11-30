<div align="center">

<img src="icons/128.png" width="96" height="96" alt="Currency Lens">

# Currency Lens for Steam

**A browser extension that shows Steam prices in your currency, compares them across Steam regions and warns you about fake Steam sites**

![Manifest V3](https://img.shields.io/badge/Manifest-V3-62eed4?style=flat-square&labelColor=0c111d)
![Chrome 120+](https://img.shields.io/badge/Chrome-120%2B-62eed4?style=flat-square&logo=googlechrome&logoColor=white&labelColor=0c111d)
![Languages](https://img.shields.io/badge/languages-10-62eed4?style=flat-square&labelColor=0c111d)
![Currencies](https://img.shields.io/badge/currencies-37-62eed4?style=flat-square&labelColor=0c111d)
![Regions](https://img.shields.io/badge/regions-41-62eed4?style=flat-square&labelColor=0c111d)
![License](https://img.shields.io/badge/license-PolyForm%20Strict%201.0.0-62eed4?style=flat-square&labelColor=0c111d)

**[How do I install it?](#installation)**

<img src="docs/images/hero.png" alt="Extension popup: main screen, currency calculator and settings" width="900">

</div>

## Features

- **Automatic conversion** of prices in the Steam Store and on the Community Market, including content that loads dynamically.
- **Steam's own price format** for every currency: `$1.98`, `8,60€`, `1 000,00₸`, `¥1,490`.
- **Steam's internal exchange rate** from three providers at once: [steam-currency.ru](https://steam-currency.ru/), [marketnet.pro](https://marketnet.pro/kb/steam-rate) and [csfolder.com](https://csfolder.com/ru/currencies). You can also set a **manual rate** of your own.
- **Rate chart** for the last 7 days to 1 year, with the low, average and high for the period.
- **Quick calculator** on the main screen. The ⇄ button switches the direction, and clicking an amount selects it so you can type a new number right away.
- **Currency calculator.** Convert any amount into your main currency and up to six more at once. Drag rows to reorder them and copy any result with one click.
- **Prices in other regions** on a game's store page, so you can see where the game is cheaper.
- **Historical low** *(beta)*: the lowest price of a game in your region and across all regions.
- **Fake Steam site warnings.** The extension recognizes lookalike addresses, fake sign-in windows and unofficial Steam downloads.
- **Notifications on Steam pages** when a new version is out or when the Steam currency differs from the one set in the extension.
- **Theme color:** six presets or any custom color. The toolbar icon follows the theme and turns gray when conversion is off.
- **37 Steam currencies** and **10 interface languages:** English, Русский, 简体中文, Español, Português (Brasil), 日本語, Deutsch, Polski, Français, 한국어.

## Exchange rate

The extension asks all three providers at the same time and uses the most recently updated rate. **Settings → Rate provider** lists every provider with its rate and update time, shows which one is in use and names the source of the rate chart.

The **⋯** menu on the rate card switches between an automatic and a manual rate, opens the rate chart, copies the rate and opens the current provider.

The chart is built from daily Steam rates published by [playwallet.bot](https://playwallet.bot/steam-currency). It can show the reverse rate, and a small version of it can appear on the main screen next to the rate.

<div align="center">
<img src="docs/images/chart.png" alt="Rate chart and the list of rate providers in Settings" width="760">
</div>

## On Steam pages

Prices can be shown in three ways, and discounts are handled in each of them:

- **Dual display.** The original and converted prices side by side.
- **Original on hover.** The converted price, with the original in a small tooltip.
- **Converted price only.**

When the extension finds that Steam shows prices in a different currency from the one in **Rate for**, it offers to switch. If you answer **No**, it won't ask again until the currencies match and then differ once more.

Once a day the extension checks [Releases](../../releases) for a newer version. If there is one, a notification appears on Steam pages, and a banner stays in Settings until you update. **Update** opens the releases page. **Skip this version** hides the notification until an even newer version comes out.

## Prices in other regions

On a game's store page, a **Prices in other regions** button appears next to the price of each edition. It opens a table with the game's price in each selected region: the local price, the price in your currency and how much cheaper or pricier it is than in your region.

<div align="center">
<img src="docs/images/regions.png" alt="Regional price table under a game's price and the regional price settings" width="900">
</div>

The **Settings** button under the table lets you:

- choose what to show: **Regional prices**, **Historical low** *(beta)* or **Both** *(beta)*;
- sort regions by price or by name;
- turn local prices and the comparison with your region on or off;
- pick any of the 41 Steam regions (9 are selected by default);
- turn the feature off. It can also be turned on or off in the extension settings.

Prices come straight from Steam for each region and are kept for 6 hours. The extension sends at most four requests at a time. If Steam starts limiting requests, it waits 10 minutes before trying again.

### Historical low (beta)

Two cards show the lowest price of the game in your region and the lowest price across all regions, with the date and the discount.

<div align="center">
<img src="docs/images/lows.png" alt="Historical low cards: lowest in your region and lowest across all regions" width="700">
</div>

Price history comes from [IsThereAnyDeal](https://isthereanydeal.com/) through the Augmented Steam API. IsThereAnyDeal tracks Steam prices only in some countries, so the extension uses its history for the US, the UK, eurozone countries, Canada, Brazil, Australia, Türkiye, China, India, South Korea, Japan, Indonesia and Taiwan.

- If your region isn't tracked, the first card says that price history is not available.
- For regions without history, the second card uses the current price, marked **now**.
- A recorded low is used only when its currency and current price match what Steam shows in that region, and it's never shown above the current price.
- Historical lows aren't shown for collections: editions whose name ends in *Collection* or *Complete*.

History is kept for 24 hours.

## Fake Steam site warnings

The extension checks the address of every page you open and the content of pages that look like Steam.

<div align="center">
<img src="docs/images/guard.png" alt="Full-page warning on a site whose address imitates steamcommunity.com" width="760">
</div>

- **Lookalike addresses**, such as a misspelled `steamcommunity.com` or letters from other alphabets that look like Latin ones, are stopped before the page opens, with a full-page warning.
- **Suspicious pages** that ask for your Steam password or Steam Guard code, draw a fake Steam sign-in window, copy Steam's design or offer an unofficial Steam download get a warning on top of the page.

From the warning you can go to the real Steam or open the site anyway. The next time you visit the same site, a third button, **Don't warn me about this site again**, appears. After that, the site opens without a warning, but a small reminder stays in the top right corner. **Warn me again** turns the warnings back on.

Search results pages are not flagged. All checks run in your browser, and nothing about the pages you visit is sent anywhere. Turn the checks off with **Warn about fake Steam sites** in Settings.

## First launch

A short setup walks you through four steps: interface language, currencies, price display and a summary. The interface language is chosen from your browser's language, and everything can be changed later in Settings.

On the first visit to Steam, a welcome window explains what the extension does and that converted prices are for reference only. Prices are converted after you click **I agree, start using**.

<div align="center">
<img src="docs/images/setup.png" alt="First-run setup in four steps" width="620">
</div>

## Installation

The extension is installed from source:

1. Download the latest version from [**Releases**](../../releases/latest) and unzip the archive.
2. Open your browser's extensions page (see the table below).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and select the extension folder.
5. Open any page of the [Steam Store](https://store.steampowered.com/).

To update, download the new version, replace the folder contents and click **Reload** on the extension card. Your settings are kept.

### Supported browsers

The extension works in Chrome 120 or later and in any browser built on the same version of Chromium or newer:

| Browser | Extensions page |
| --- | --- |
| Google Chrome | `chrome://extensions` |
| Microsoft Edge | `edge://extensions` |
| Yandex Browser | `browser://extensions` |
| Opera, Opera GX | `opera://extensions` |
| Brave | `brave://extensions` |
| Vivaldi | `vivaldi://extensions` |
| Arc, Chromium and other Chromium-based browsers | `chrome://extensions` |

Firefox, Safari and mobile browsers are not supported.

## How it works

| Stage | What happens |
| --- | --- |
| Currency detection | The page currency is read from Steam's markup, and each price is recognized by its currency symbol. |
| Fetching the rate | All three providers are asked at once, and the most recently updated rate is used. |
| Rate cache | Rates are stored locally for 6 hours. If a request fails, it is retried after 2, 5 and then 15 minutes, and the last saved rate is used in the meantime. |
| Conversion off | Rates are refreshed only when you open the extension popup or the currency calculator. |
| Conversion | Prices on the page are replaced on the fly. The number of converted prices is shown in the popup while a Steam tab is open. |
| Rate chart | Daily rates from playwallet.bot, stored for 6 hours. |
| Regional prices | Steam's store API, requested for each region and stored for 6 hours. |
| Historical low | The Augmented Steam API (IsThereAnyDeal data), checked against Steam's current price and stored for 24 hours. |
| Site checks | The address is checked before the page loads, and the page itself while it loads. Everything runs locally. |

> [!NOTE]
> Converted prices and prices in other regions are estimates. Steam always charges you in your account currency at the price shown in the store.

<details>
<summary><b>Supported currencies</b></summary>

<br>

`RUB` `KZT` `USD` `EUR` `UAH` `GBP` `BRL` `AUD` `CAD` `JPY` `KRW` `SGD` `CNY` `INR` `ILS` `CHF` `PLN` `NOK` `IDR` `MYR` `PHP` `THB` `VND` `MXN` `NZD` `CLP` `PEN` `COP` `ZAR` `HKD` `TWD` `SAR` `AED` `KWD` `QAR` `CRC` `UYU`

These are all the local currencies the Steam Store uses today. Regions priced in regional USD, such as Türkiye and Argentina, are treated as USD.

</details>

## Privacy and permissions

The extension collects no data, uses no analytics and sends no cookies: every request is made with `credentials: "omit"`.

| Permission or request | Why it's needed |
| --- | --- |
| `storage` | Store settings and caches on your computer |
| `alarms` | Refresh the rate when the cache expires and check for updates once a day |
| `webNavigation` | Show the full-page warning before a lookalike Steam site opens |
| `steam-currency.ru`, `marketnet.pro`, `csfolder.com` | Fetch exchange rates |
| `steam-rates.playwallet.bot` | Fetch rate history for the chart |
| `store.steampowered.com`, `api.steampowered.com` | Fetch prices in other regions. Only the game and edition IDs and the region codes are sent. |
| `api.augmentedsteam.com` | Fetch price history when a historical low is shown. Only the edition IDs and the country code are sent. |
| `api.github.com` | Check this repository for a new release |
| Steam Store and Community pages | Convert prices and show regional prices and notifications |
| All other websites | Check pages for fake Steam sites. The checks run locally, and Steam and Valve domains are skipped. |

Because of the site checks, Chrome says that the extension can read and change data on all websites. On pages that aren't Steam, the extension only looks for signs of a fake Steam site, and nothing leaves your browser.

## Project structure

```
├── manifest.json              Manifest (MV3)
├── background.js              Service worker: rates, caches, regional prices, site warnings, updates
├── common/
│   ├── shared.js              Currencies, regions, price formats, languages, settings
│   ├── i18n.js                Interface translations
│   ├── price-parser.js        Recognizing prices and amounts
│   ├── rate-source.js         Reading rate, history and price responses
│   └── theme.js               Theme colors, color picker and icon tinting
├── popup/                     Extension popup: rate, chart, calculator, settings and first-run setup
├── steam/
│   ├── content.js             Converting prices, tooltips and notifications on Steam pages
│   ├── content.css            Colors for dual prices on the page
│   └── regions.js             Prices in other regions and historical low
├── guard/
│   ├── guard.js               Address and page checks for fake Steam sites
│   ├── guard-ui.js            Warning window and reminder
│   ├── guard-page.js          Runs the checks on web pages
│   └── warning.html/.css/.js  Full-page warning
├── _locales/                  Extension name and description in 10 languages
├── icons/                     Extension icons
├── docs/images/               Images for the README
└── LICENSE                    License: PolyForm Strict 1.0.0
```

Plain JavaScript with no dependencies and no build step.

## License

Currency Lens is released under the [PolyForm Strict License 1.0.0](LICENSE).

You may install and use the extension for any noncommercial purpose. You may not change it, build new works on it, share copies of it or publish it anywhere, including extension stores, and you may not use it commercially. For any other use, contact the author.

## Author

Made by [toxi](https://steamcommunity.com/id/itoxi/). Report bugs and suggest ideas in [Issues](../../issues).
