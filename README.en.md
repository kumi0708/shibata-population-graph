# Shibata Population Monitor

**[Open the web app on GitHub Pages](https://kumi0708.github.io/shibata-population-graph/)** | [日本語 README](README.md)

Explore Shibata City's official population and household figures since 2005. The Japanese-language interface works on mobile and desktop without an account.

## Population, households, and age structure

<img src="docs/images/eva-desktop.webp" width="900" alt="Desktop screenshot with headline figures and a dual-axis population and household chart.">

- Switch between annual November snapshots and monthly records. Tap the chart or choose a date to see exact values.
- Stacked bars show ages 0–14, 15–64 and 65+. A dashed line shows the share of residents aged 65+.
- Headline changes use November 2005, after the city merger, as their baseline.

## Population pyramid and district rankings

<img src="docs/images/eva-mobile.webp" width="340" alt="Mobile screenshot of the population pyramid, year slider, and mirrored bars by sex and five-year age group.">

- Move the slider or play the November population pyramids from 2018 to 2026. The scale is fixed across years. Playback is disabled when reduced motion is enabled.

<img src="docs/images/eva-districts.webp" width="900" alt="Desktop district rankings showing the compilation break and separate positive and negative differences.">

- Switch between population and households to rank the 10 largest positive and negative differences in district figures as of November 30, 2018 and November 30, 2026. The app matches 272 districts by code and name and excludes 16 affected by suppression or aggregation.
- **The city changed its district compilation method in 2026.** These rankings compare published figures, not actual demographic change. Suppressed districts (＊) and the districts their figures are added to (＠) are excluded; no suppressed numbers are estimated or reconstructed.

## Sources and caveats

- Derived from [Shibata City Open Data](https://www.city.shibata.lg.jp/machidukuri/opendata/1024525.html) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Reference dates are displayed in the app and in [data/population.json](data/population.json). These are published registration figures, not a census.
- The [May 2005 merger](https://www.city.shibata.lg.jp/machidukuri/seisaku/kouiki/gappei/1002198.html) expanded city boundaries, so the monthly lines are split there. The 2012 resident register change is marked as well; earlier published totals already include foreign residents.
- The August 2022 headline population matches the age and nationality tables even though the sex subtotals do not add up to it in the citywide population and household table.
- Lines crossing on a dual-axis chart do not indicate equal values because the axes use different units.

## Run and verify locally

    git clone https://github.com/kumi0708/shibata-population-graph.git
    cd shibata-population-graph
    python3 -m http.server 8000

Open `http://localhost:8000/`. To rebuild the data from the official CSV editions and run validation:

    python3 scripts/build_data.py
    python3 -m unittest discover -s tests -v

Built with HTML, CSS, JavaScript and SVG. No paid API or backend. The UI references [evangelion-console-design](https://github.com/TakuroFukamizu/anime-design-skills) without official logos or character assets.
