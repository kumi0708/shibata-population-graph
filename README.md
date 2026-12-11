# 新発田 人口グラフ

**[Webアプリを開く（GitHub Pages）](https://kumi0708.github.io/shibata-population-graph/)** ｜ [English README](README.en.md)

新発田市のオープンデータで、**人口は減っているのに世帯は増えている**という長期の変化を、2005年からのデータで追えるWebアプリです。スマホとPCで使えます。

## 人口・世帯の推移と年齢構成

<img src="docs/images/eva-desktop.webp" width="900" alt="PCの実画面。人口・世帯数・高齢化率の最新値と、人口と世帯数の2軸折れ線。">

- 2軸折れ線を年次（毎年11月末）と月次で切り替え。図をクリック・タップするか「数値を見る」で基準日を選びます。
- 0〜14歳、15〜64歳、65歳以上の人口を積み上げ棒にし、高齢化率を破線で表示します。
- 最新の人口・世帯数・高齢化率を要約。人口・世帯数の変化率は、合併後の2005年11月末を基準にしています。

## 人口ピラミッドと地区別ランキング

<img src="docs/images/eva-mobile.webp" width="340" alt="スマホの実画面。人口ピラミッドの年スライダーと、男女別・5歳階級別の人口を表す横棒。">

- 人口ピラミッドは2018〜2026年のスライダーと再生ボタンで比較。横軸の尺度は固定。端末の動きを減らす設定が有効な場合は、手動で年を切り替えられます。

<img src="docs/images/eva-districts.webp" width="900" alt="2018年と2026年の地区の公表値の差を示すPC画面。集計方法変更の警告と、プラス・マイナスのランキング。">

- 地区別では人口／世帯数を切り替え、2018年11月30日と2026年11月30日の公表値の差がプラス・マイナスの上位10地区を確認できます。コードと地区名が一致した272地区を比較し、秘匿・合算に関わる16地区は除外。
- **2026年に町丁目字別の集計方法が変更されました。** 地区の順位は公表値の差で、実際の人口や世帯数の増減を示しません。「＊」は秘匿・合算元、「＠」は合算先。秘匿値は推計・復元していません。

## 出典と読み方

- [新発田市オープンデータ](https://www.city.shibata.lg.jp/machidukuri/opendata/1024525.html)（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.ja)）を加工。公表元・基準日はアプリ内と [data/population.json](data/population.json) に記載。国勢調査ではなく住民登録等の公表値です。
- [2005年5月1日の合併](https://www.city.shibata.lg.jp/machidukuri/seisaku/kouiki/gappei/1002198.html)で市域が変わったため、月次グラフでは線を分けています。2012年7月には住民基本台帳制度が変更されました。変更前も外国人住民を含む市公表の総数を使用しています。
- 2022年8月末は、市人口・世帯数の原表で男女の内訳の和と公表総人口が一致しません。年齢階級別・国籍別の集計と一致する公表総人口を使っています。
- 折れ線の左右の軸は単位が異なり、線の交差は値の一致を示しません。

## ローカルで起動・変換・検証

    git clone https://github.com/kumi0708/shibata-population-graph.git
    cd shibata-population-graph
    python3 -m http.server 8000

ブラウザで `http://localhost:8000/` を開きます。市がExcelと併載している公式CSVからの再生成とテスト：

    python3 scripts/build_data.py
    python3 -m unittest discover -s tests -v

変換時は和暦を西暦へ揃え、年月の連続性、年齢階級の合計と市の公表人口の一致、地区の照合・除外を検証。HTML、CSS、JavaScript＋SVG製で、有料APIやサーバー処理は不要です。UIは [evangelion-console-design](https://github.com/TakuroFukamizu/anime-design-skills) を参照し、公式ロゴやキャラクター素材は使用していません。
