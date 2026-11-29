# aidlc-workflows 2.11.5 更新記録

対象は公式 v2.11.5（2026-11-25）、タグが指すコミット `30d674ed196c7051222130ce344bf513c82eff2b`。比較元は manifest の公式 v2.11.3 `a8721be3631e6a254cf524ea57e5932aa56b4149`。v2.11.4（2026-11-13）と v2.11.5 の 2 リリース分で、差分は 385 コミット・902 ファイル。[公式リリース v2.11.5](https://github.com/awslabs/aidlc-workflows/releases/tag/v2.11.5)・[文書の同期差分](official-docs-diff-2.11.5.md)。

毎日の同期ジョブ（aidlc-workflows-update）は 2026-11-22〜11-28 の定期実行がすべて失敗した。それ以前の実行は未確認。11-28 の v2.11.5 向け実行では 3 OS とも Doctor の診断・日本語訳の検査で失敗した。依存ソースの指紋変更が OS ごとに 101 行報告され、`analysis-warning` では分析の指摘を二重に数えた。Kiro のコピー版では stamp が `(kiro-v2)` に変わり、ネイティブ版では git が追跡していない設定の未訳の警告で healthy が warning になった。同じ実行の `bun run check` も、同梱プラグインの検査で同期直後の未追跡ファイル `aidlc-claude-turn-pending.ts` を複製できず失敗した。publish は skipped となり、PR は作られていない。[CI 実行 46101379152](https://github.com/otomatty/andon-for-aidlc/actions/runs/46101379152)。

今回は公式タグの独立 checkout で `bun install --frozen-lockfile --ignore-scripts`、`bun scripts/package.ts claude`、`bun scripts/package.ts cursor` を実行して配布物を生成し、手元で同期した。作業前の main は `481596d`、作業ブランチは `claude/fervent-fermi-lszys8`。実装は Codex CLI が担当し、文書とシェルの同期、レビュー、テスト実行は Claude が担当した。

## 変更内容と互換性

- State Version **8**・基本 **33 ステージ**・**14 エージェント**は維持。スキルは `aidlc-issue-report` を加えて 42 → 43、`.claude/tools` の TypeScript ファイルは 113 → 131。フックは 20 件のまま。
- Claude / Cursor のシェル同期は 446 ファイルを書き（Claude 223、Cursor 223。上書き 370）、削除 0、維持 14。リポジトリ独自のスコープ `aidlc-prd-implementation.md` は維持した。新しいエンジンファイル 18 件は `aidlc-claude-own-command.ts`、`aidlc-claude-turn-origin.ts`、`aidlc-claude-turn-pending.ts`、`aidlc-git-name.ts`、`aidlc-launcher-voucher.ts`、`aidlc-new-chat.ts`、`aidlc-ooxml.ts`、`aidlc-pdf.ts`、`aidlc-plugin-commands.ts`、`aidlc-plugin-produces-kinds.ts`、`aidlc-plugin-rules.ts`、`aidlc-plugin-script-preload.ts`、`aidlc-plugin-script.ts`、`aidlc-stage-diary.ts`、`aidlc-state-upgrade.ts`、`aidlc-subagent-inflight.ts`、`aidlc-unit-dag.ts`、`aidlc-unit-holders.ts`。
- audit の Windows 追記修正（O_APPEND の位置指定）と Cursor adapter の PR #43 パッチ（進行中の作業がないときはガードを走らせない）は上流でも未修正で、両方を再適用した。保存した差分は全ハンクがオフセットだけで当たった。上流の adapter が 73 行追加・1,243 行削除で整理され、第 4 ハンクは約 1,150 行ずれた。再適用後の差分は保存済みの差分と一致し、Claude と Cursor の audit はバイト単位で一致した。
- `.gitignore` の AI-DLC ブロックに `.aidlc/worktree-meta.json` と `.aidlc/base-source-listing.tsv` が加わった。AGENTS.md の管理ブロックは `https://awslabs.github.io/aidlc-workflows/...` の公式文書を参照するようになった。manifest・README・AGENTS・bridge / agent / artifact map・`WORKFLOWS_TARGET_VERSION`・`.aidlc-version` を 2.11.5 に揃えた。`.mcp.json` の変更はなし。
- bridge-map は 12 ステージの説明を更新した。Refined Mockups は classic / workshop でも要件とストーリーから設計し、Units Generation はモックアップとインタラクション仕様を入力に加え、どの Unit も公開しないストーリーを指摘する。Practices Discovery のゲートは承認で追加するルールを列挙し、Code Generation と Build and Test の説明には Unit チェックポイントと IaC の扱いを反映した。`infra` スコープは Code Generation が IaC を書き、Build and Test が静的に検査する 15 ステージ（従来は 13）。agent-map はデリバリーの担当割り当てが予定であることと、開発エージェントが要件にも承認済みの計画にもないデータモデル要素を計画に加えてから実装することを明記した。
- ステージ一覧に README が加わったため、目次ではカテゴリとして扱い、日本語では日本語の README の題を使う。README のないカテゴリの検査は `guide/writing-inputs` に移した。プラグイン導入の結合テストは上流の障害注入で同期失敗を確かめ、導入記録だけが残ったときの判定は単体テストで確かめる構成にした。
- **reader と導入の互換性**:
  - F1（Unit の作業を保つジャンプ）。上流は `STAGE_JUMPED` に `Unit Work: kept` を記録するようになった。Andon は Unit のレビュー判定と進み具合をリセットし、受領を古いものとして除外していたため、対象の Unit ステージではこれらを保ち、その後の main のステージ開始では Unit の実行下限を動かさないようにした。ステージ自体の実行下限は更新する。
  - F2（Kiro のハーネス名）。上流では `2.11.4-preview.20261106.1` から `--harness kiro` が Kiro（Kiro IDE と Kiro CLI v3）を指し、V2 は `--harness kiro-v2` になった。保存される id はそれぞれ `kiro-ide` と `kiro` のままで、id を直接渡していた Andon は V2 の新規導入・更新・復帰で Kiro に切り替えるおそれがあった。実行するエンジン版に応じて導入・更新・復帰の引数と競合詳細の読み方を変え、Kiro 用の従来の別名 `kiro-ide` も使い、dry run が別のハーネスを返す場合は適用前に停止する。表示名は「Kiro」「Kiro CLI (V2)」に揃えた。
  - F3（スキップしたステージを含む Unit 末尾ゲート）。上流はチームの `GATE_REJECTED` に `Skipped Stages` を記録するようになり、Andon はスキップした最終ステージまで開き直していた。4 箇所の計算を `gateStagesReopened` にまとめ、`Gate Stages` からスキップ分を除くようにした（待ち時間の対応付けには引き続き `Gate Stages` を使う）。
  - F4（取り消されたターン）。上流は Claude Code の定期起動などを、後続の `HOST_TURN` で人の発言から取り消すようになった。Andon は元の `HUMAN_TURN` を人のターンや作業時間の観測に数えていたため、同じ shard の後続の `HOST_TURN` が同じ `Message Id` を持つときは除外する。
  - F5（Unit の観察日誌）。上流は Unit ステージの開始時に `construction/<unit>/<stage>/memory.md` を作るようになった。Andon は日誌だけのセルも成果物ありと判定していたため、セルのファイル一覧と旧形式の判定の走査から日誌を除いた。
  - F6（linked worktree）。上流は linked worktree にローカルカーソルがなければ main checkout のスペースと作業を参照し、git の共通ディレクトリを共有する登録済みの checkout から pin を解決するようになった。Andon は既定のスペースや手元の記録だけに戻り、pin 済みでもエンジン不一致を示していたため、同じフォールバックをファイル読み取りで行う。
  - F7（既知モデル）。上流は既定のモデル一覧を更新したが、Andon は `model-rates.json` がないときに古い一覧を使い、トークンがあって台帳が示す費用が 0 のモデルを未知と扱う場合があった。フォールバックを 2.11.5 の 15 モデルに揃え、費用は引き続き台帳と監査の記録値を使う。
- `aidlc config` は、プロジェクトの方が本体より新しい場合に終了コード 5（`action-needed`）を返す。Andon はこの応答を判別して適用を止め、Andon と本体の更新を日本語で案内する。`data.notes` はログに出す。
- reader の変更が不要だった範囲は、状態ファイルの項目・ステージ行・Guard Policy・Construction の設定、レビュー記録 JSON と照合項目、ソース指紋の計算と監視除外、Unit DAG の解析、`intents.json` とスペースの形式、設定・記録済みスイッチ・usage 台帳の形式、stamp・pin・channel の形式、ステージの成果物・Unit ごとの定義、ほかのゲート・実行下限と Swarm / Bolt の受領、質問ファイルと計画承認の回答形式。新しい監査イベント（`STATE_UPGRADED`、`SYSTEM_INSTALL_REQUESTED`、`SWARM_TAKEN_OVER`）は汎用解析で読める。追加フィールドやエンジン内部ファイルは読み取り対象を変えず、v7 の退避ファイル `aidlc-state.v7.md` はファイル名の照合で除外される。

### 上流と一致させていない点

前回からの持ち越しは、上流の該当処理が同じであることを確認した。

- `STAGE_OUTPUT_AMENDED` では、上流は新しい受領で承認を保つ。Andon の strict は現在の成果物とレビュー時の指紋を比べ、判定を保留する。
- `Review Kept` では、上流は変更なしで同じゲートに戻るときにレビューを保つ。Andon は差し戻しで判定を消す。
- `copiedAuditBlocks` のうち、同期ツールが写した監査 shard の競合コピーをまとめる処理は Andon に未実装。
- 競合マーカーを含む `intents.json` は引き続き判定を保留する。

今回の比較では、次の差も見つかった。

- strict のソース鮮度。上流は指紋が変わっても `Source Listing` で AI-DLC の管理ファイル外に変更がなければ受領を有効とし、2.11.5 は git で無視され誰もクレームできないファイルの除外と、リポジトリの基準一覧の統合も行う。Andon は指紋の比較で判定を保留する。
- 上流はステージの Validation Basis で Markdown 表の列揃えを同じ内容として扱う。Andon は Validation Basis を再現しておらず、レビュー成果物の指紋にもこの正規化は入らない。
- Unit ごとのステージは Andon では組み込みの 5 ステージで判定する。上流はグラフの `for_each: unit-of-work` も参照するため、プラグインの Unit ステージで差が出る。

調査中に見つかった既存の不具合も残っている。

- `/api/preflight?text=` は、2.11.1 で上流から削除された `inferScopeFromText` を参照し、常に `infer-failed` になる。
- `electActive` は記録が 1 件だけだとアーカイブ済みでも選ぶ。また、ローカルカーソルが指すディレクトリに `aidlc-state.md` がなくても選ぶ。上流は両方を除外する。

## Doctor

- 採取スクリプトは 3 点を修正した。2.11.5 の `doctor --json` は分析の指摘を `checks` に含めるため、`analysis-warning` の期待値で二重に数えない。ネイティブ版では `aidlc config` が書いた設定を初回コミットに含める。Kiro コピー版の stamp は、2.11.4 以降の `(kiro-v2)` を版に応じて照合する。
- 出力解析は `Project folder for this report:` の行を案内として受け入れ、診断の判定に含めない。
- 文言が変わった 15 項目（記録のコミット手順、Kiro の無効なフック、Codex の `AGENTS.override.md`、compose marker の置き換えなど）と、新しい診断 15 項目（git が追跡していない設定、forwarding latch、Kiro のモデルと端末、未読のナレッジ文書など）を訳した。コピー版の `bun <フォルダー>/tools/aidlc.ts` 形式を対処文 9 件で受け入れる。git 未追跡の設定の警告は、修正後の採取には出ないため単体テストで確認した（7 製品 × パス 1・2・3 個以上）。
- 契約として `core/tools` 133 ファイルの指紋を登録した（2.11.3 から 83 変化、18 新規、削除 0）。3 OS × 9 ケース（27 ケース、採取物 81 ファイル）を `7932f8b` で登録した。実行全体は failure で、登録前の採取の脚が出す「recorded capture missing」によるもの。record ジョブは成功した。Windows と macOS の実出力は CI の採取（修正前の 27 ケースと登録した 27 ケース）で確認した。[CI 実行 46217634961](https://github.com/otomatty/andon-for-aidlc/actions/runs/46217634961)。

## 文書

- 英語は変更 62、新規 4（`guide/harnesses/kiro.md`、`overview/releases/2.11.4.md`、`overview/releases/2.11.5.md`、`reference/04-stages/README.md`）、変更なし 330。同期で削除扱いになった `guide/getting-started.md`、`overview/release-highlights.md`、`reference/scopes.md` は、従来どおりリポジトリ独自のページとして維持した。
- 日本語の更新は 8 回に分けた。英語が変わったページは、日本語ページを持たない `overview/changelog.md` を除いてすべて更新した。
  1. Kiro のガイド 5 ページ。新しい統合ガイドを作り、`kiro-ide.md` と `kiro-cli.md` は移動先の案内にした。[Kiro の統合ガイド](../guide/ja/harnesses/kiro.md)。
  2. CLI・導入・トラブルシューティング 3 ページ。
  3. ユーザーガイドの残り 24 ページ。
  4. リファレンスの残りとプラグイン 19 ページ。日本語のステージ一覧 README を新設した。
  5. 2.11.4 の更新履歴 1 ページ。[2.11.4 の更新履歴](../overview/ja/releases/2.11.4.md)。
  6. 2.11.5 の更新履歴・改善点ガイド・リポジトリ独自ページ（日本語 5、英語 3）。改善点ガイドに 2 リリース分を加え、はじめにとスコープの対応版表記、文書 README の Kiro 設定名を更新した。[2.11.5 の更新履歴](../overview/ja/releases/2.11.5.md)。
  7. フックとツール・ハーネスエンジニアリング 7 ページ。
  8. オーケストレーター・状態機械・ステージプロトコル・ランタイムグラフ 4 ページ。
- 利用者向けガイドでは Unit ごとの日誌の場所、Doctor の日本語表示の対応範囲、導入時の版の案内を更新した。ダッシュボードのナレッジ文書選択は Excel・HTML・CSV に対応した。更新情報には `workflows-2-11-5` を追加し、拡張の `package.json` の版は変更していない。PR は未作成で、リリースラベルは未設定。
- `official-docs.translations.json`（人間の翻訳承認）は変更していない。

## 設計の見直し

これまでは同期のたびにローカルパッチを当て直してハッシュを書き、版表記を複数箇所で更新し、Doctor の契約を手作業で登録していた。シェルと文書の更新準備も、Doctor の依存ソースが変わるたびに止まっていた。

- 統合 diff を `scripts/shell-patches/` に置き、同期時に上流のファイルへ自動適用してハッシュも記録するようにした。ハンクの位置が一意に決まらなければ両シェルに書き込む前に止まる。2.11.5 から再同期するとパッチ対象 3 ファイルと 6 個のハッシュは変化しなかった（`changed=false`）。
- `bun run stamp:workflows-pin` で manifest を基準に版表記を更新し、書き換えと検査は `scripts/lib/workflows-pin.ts` の規則を共有する。`.aidlc-version` も互換性ゲートと同期 PR の対象に加えた。版の読み取りを文書同期から切り離し、`DOCTOR_INPUTS` から 8 ファイルを外した。
- 所有者の了承を得て、Doctor 候補の出所・ハッシュ・解析・件数・ケース欠落は blocking、診断依存の変化と未訳は review とした。確認後に `--accept-dependency-review` で候補を登録でき、blocking が残る間は登録できない。自動同期は契約を手で確認できるよう、同期を完了して確認項目と次のコマンドを Draft PR に載せる。出荷時の `check:workflows-compatibility` は従来どおり未訳や採取の欠落で失敗する。
- 同梱プラグインの検査では、gitignore されていない未追跡のシェルファイルも複製し、削除済みのファイルは除く。これで同期直後に増えたエンジンファイルも検査に入る。
- 所有者の選択に従い、実行元がなく同期もされていなかった、リポジトリ直下の旧 Cursor 用 `install.ts` を削除した。
- 上流の版を比較する `release-id` を shared-types に移し、reader と拡張で共有した。

設計レビューでは次の作業を見送った。

- 監査 shard の読み取り・記録パス解析・除外規則の共通化。shard を読む 3 箇所では、読み取りに失敗したときの扱いをそれぞれ保つ必要がある。
- 上流との適合テストの拡充。同梱エンジンと比較する既存テストは 1 件で、ソース指紋などの一致確認は毎回人手に頼っている。
- ハーネス id とフォルダーの表の共通化。9 箇所に重複があり、`packages/api-core/src/customization/catalog.ts` が `.kiro` を含まないため、Kiro だけのプロジェクトが未導入に見える。
- 診断文字列の版間比較。指紋の確認と古い訳の走査を置き換えるには、診断文字列の一覧を整備する必要がある。
- Doctor の実行時形式と検証用レジストリの分離、採取物の保持方針。`formatId` の参照に 25 万バイト超のレジストリを同梱し、採取物は版ごとに 81 ファイル増える。
- 版比較の残る呼び出しの統一。共有モジュールに移した比較処理と、拡張側で残る semver の利用箇所の移行は別に検討する。
- 大きいモジュール（`workflows-repair.ts`、`review-freshness.ts`、`native-harness-merge.ts`、`CustomizationPage.tsx`）の分割と、スクリプトの引数処理・テスト準備などの重複整理。版上げの手作業を減らす効果が限られ、`review-freshness.ts` の分割には適合テストを先に整える必要がある。
- `WORKFLOWS_TARGET_VERSION` を manifest から導出して pin を 1 つにする案。文書化された 2 つの pin の設計に関わるため見送った。

## 検証

- 公式 checkout に対する `check-workflows-drift --upstream` は、版を揃える前に `upstream_version=2.11.5`、State Version 8（対応済み）、findings 5（`install-target-stale`、`doctor-version-unsupported`、`agents-md-stale`、`readme-stale`、`source-version-stale`）、blocking 0。作業後は findings 0、blocking 0、`drift=false`。
- `bunx vitest run packages/reader-core packages/api-core` は 65 ファイル・1,478 件成功。Kiro は公式 2.11.5 のバイナリで一時プロジェクトに両ハーネスを適用し、stamp の id が Kiro CLI (V2) は `kiro`、Kiro は `kiro-ide` になることを実装エンジンが確認したと報告した。依頼者による再実行はしていない。
- Linux で修正後のコピー版 Doctor 6 ケースを採取した。ok / warn / fail は healthy 64/0/0、warning 63/1/0、failed 63/0/1、bun-path 64/0/0、analysis-warning 64/1/0、kiro-provider 57/0/0。未訳・未解析は 0。
- 日本語文書では見出しの段ごとの数・表の行数・箇条書き・コードフェンスの数を英語と機械的に照合した。差が出たのは `overview/ja/release-highlights.md`（従来どおり日本語は表）と `reference/ja/12-state-machine.md`（英語の折り返し行の行頭 `2.` を拾う既存の誤検出）。コードブロックの内容差は既存の図のラベルの訳だけで、作業前より増えていない。旧 Kiro ページへの日本語リンクは残っていない。`scripts/upstream-branch-refs.test.ts` が検出した上流タグ参照 5 箇所はコミット SHA に直した。成果物 map を再生成し、`row-order agreement: 71/71` と `--check` の up to date を確認した。
- 作業前の `bun audit` は `@andon/mcp-server > @modelcontextprotocol/sdk` 経由の `hono@4.13.13`（GHSA-4m76-xfj5-7975 ほか）と `@hono/node-server@2.1.5`（GHSA-qv5m-9pm6-hqp3 ほか）で 7 件（moderate 6、low 1）検出し、dependency-audit の定期実行も 2026-11-22〜11-29 に失敗した。ルートの `overrides` の下限を `hono ^4.13.16` と `@hono/node-server ^2.1.6` に上げて解消した。

作業ブランチの先頭で実施した最終検証は以下のとおり。

- `VITEST_MAX_WORKERS=3 bun run check` は成功。lint・整形・型（ルート・dashboard・vscode-extension）・文書索引・plugins・プラグインカタログ・互換性（対象版のメタデータと Doctor の証拠が一致）・coverage（280 ファイル・5,089 件成功・1 件 skip。文 90.72%、分岐 85.39%、関数 91.45%、行 93%）・監査 shard・`bun audit`（651 パッケージ、脆弱性なし）まで通過した。
- `bun run package:extension` は成功（720 ファイル、11.01 MB）。VSIX に日本語 115 ページ・2.11.4 / 2.11.5 の更新履歴（日英）・Kiro の統合ガイド（日英）があり、`aidlc/` の実行状態・`.env`・ローカル設定・`install.ts` が含まれないことを確認した。
- `bun scripts/check-bundled-shells.ts <公式 checkout>` は「bundled shells match the official source, including the registered local patches」。`bun scripts/stamp-workflows-pin.ts --check` は up to date。`.aidlc-version` を別の版にすると `check:workflows-compatibility` が失敗することも確認した。

未検証は、VS Code / Cursor の実拡張ホストでの操作（セットアップ、バージョン確認画面、更新後のプロジェクト更新、Kiro の導入と更新）、変更後の `aidlc-workflows-update.yml` と `doctor-record.yml` の新しい入力による main 上での実行、`--accept-dependency-review` を使った実際の登録（単体テストでのみ確認）。
