# Protein Architecture 立案ツール

望む機能が決まっているとき、それを分子として実現するには、どんな部品をどう組めばよいか。このリポジトリは、その候補を出すウェブアプリと、アプリが従う規則の文書を公開する。

ブラウザで使う: https://sakakicr.github.io/architecture-compiler/

## 内容

| パス | 内容 |
|---|---|
| `app/` | 立案ツール（`index.html`）、用語集とマニュアル（`manual.html`）、規則の実装（`rules.js`）、テスト（`node app/test_rules.js`） |
| `docs/rules_overview_ja.md` | 規則の入門。初めて読む人はここから |
| `docs/protein_architecture_procedure.md` | 立案手順の全文 |
| `docs/design_system/v2/vocabulary_v2.md` | 語彙の定義 |

## 規則の版

アプリは規則 v2.3 に従う。v2.3 は v2.2 に、光で構造が動く部品の扱いを1つ足した版で、入力で機能が失われる向き（off）のとき、候補を `NOT:D4` にする。文書は v2.2 を説明している。

## 使う前に知っておいてほしいこと

- 規則が出すのは候補で、正解を保証しない。
- 「253件で全件的中」は、事例に合わせて規則を直した結果である。規則 v2.0 を固定して新しい事例（Gate があるもの72件）で試した的中は71%だった。
- アプリの注記にある v2.3 の「5/5」は、性能の見積もりにならない。5件のうち4件は止める仕組みが要らない事例で、v2.3 で足した扱いに当たる事例もなかった。
- 事例の機構の読み取り（注釈）は、人間の確認が済んでいない。
- 作業中の研究の一部を公開したもので、内容は今後変わる。

## このリポジトリに含まれないもの

文書には、ここに含まれないファイルへの参照がある（注釈データ、評価結果、規則の Python 実装、設計要素のカタログ、読書ノート、提案の下書きなど）。そのため、文書にある集計の再現手順は、このリポジトリだけでは実行できない。文書中の Grammar と Compiler は、[protein-engineering-grammar](https://github.com/sakakicr/protein-engineering-grammar) で定義している。

## ライセンス

- `app/`: [MIT License](LICENSE)
- `docs/` とこの README: [CC BY 4.0](LICENSE-docs)

著者: Koichiro Saka
