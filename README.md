# ルービックキューブ ソルバー

3×3 ルービックキューブの盤面を **タップ入力** または **写真読み取り** で入力し、少ない手数の解法を計算する静的Webアプリです（GitHub Pages）。

- 解法計算: [cubejs](https://github.com/ldez/cubejs)（MIT）の Kociemba 2フェーズ法。手数が減る解が見つかるたびに更新し、時間内に探索し尽くす/時間切れまで最短を追求します（Web Worker）。
- 写真入力: 面ごとに撮影/画像選択 → 3×3の枠を合わせて読み取り。6面分の中心色を基準に色を再判定。
- 盤面検証: 色数、コーナーの捻れ、エッジの反転、パリティをチェックし、不正な盤面は警告。
- 解法はステップ再生で確認できます。

## 開発 / デプロイ
ビルド不要。`docs/` をそのまま配信します（`python3 -m http.server -d docs`）。`main` への push で `.github/workflows/pages.yml` が Pages にデプロイします（Settings → Pages → Source: GitHub Actions）。
