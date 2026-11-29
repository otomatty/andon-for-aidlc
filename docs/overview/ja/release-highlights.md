# aidlc-workflows の更新履歴と改善点

最新の [2.11.5 の更新履歴](releases/2.11.5.md)と [2.11.4](releases/2.11.4.md)・[2.11.3](releases/2.11.3.md)・[2.11.2](releases/2.11.2.md)・[2.11.1](releases/2.11.1.md)・[2.11.0](releases/2.11.0.md)・[2.10.0](releases/2.10.0.md)・[2.9.0](releases/2.9.0.md) は全文を日本語で収録しています。過去版の履歴原文は英語を維持しています。

このページは AIDLC Guide がまとめた日本語の改善点ガイドです。公式 CHANGELOG の全文訳ではありません。各版のリンクから、同梱した原文の変更内容・修正・移行手順を確認できます。

[すべての更新履歴を開く](changelog.md)

## 2.11.5 で変わったこと

[2.11.5](releases/2.11.5.md) は2026年11月25日公開です。State Version 8 と基本 33 ステージは維持します。

| 領域 | 具体的に変わったこと |
| --- | --- |
| 計画の質問と承認 | 計画名だけでも、自分の言葉で「進めて」と答えても、別のチャットからでも、依頼時の設定でその依頼が始まります。修正と続行を一緒に頼めば承認は一度で済み、複数ステージをまとめたゲートではすべての未解決の指摘を表示します |
| 導入と更新 | 古い `aidlc config` は新しい版で設定したプロジェクトを変更せず、終了コード 5 で更新を案内します。新しい版で設定した作業を開いたときも更新手順が出ます。Git リポジトリでの初回設定では、チームのためにコミットするファイルを表示します |
| チームの Unit | `/aidlc unit pin` はマージの質問を出す前に main との競合を調べます。競合があれば対象ファイルと解消手順を表示します |
| モックアップと Unit 計画 | UI があるプロジェクトでは classic と workshop でも Refined Mockups が実行されます。Units Generation はモックアップを読み、どの Unit も公開しないストーリーやどの Unit も実装しない画面を指摘します |
| 実装とチェックポイント | 開発エージェントは承認済みのコード計画全体をもとに実装します。`git pull` で取り込んだ同僚のファイルはビルドによる変更に含めません。Unit チェックポイントには前段のステージの未解決の指摘を表示し、チェックに不合格でも条件に応じて「そのまま承認」で進めます |
| ナレッジベース | HTML のページを本文として読み、表は Markdown の表にします。追加済みのページは次回の `/aidlc knowledge sync` で読み直します |

スクリプトに影響する変更は次のとおりです。条件と終了コードの詳細は[2.11.5 の更新履歴](releases/2.11.5.md#スクリプトの互換性)を参照してください。

- 新しい版で設定したプロジェクトで古い `aidlc config` を実行すると、変更せず終了コード 5 を返します。
- main と競合する Unit の `aidlc unit pin` は終了コード 1 を返します。Git 2.38 より前では、引き続き land でチェックします。
- `aidlc system workspace-sync` のヘルプは使用方法を表示するだけです。未対応のフラグや語は拒否します。`aidlc engine worktree purge`、`restore`、`list`、`info` も余分な語を拒否します。
- Claude Code と Codex CLI では、プラグインが未導入で何も compose していないプロジェクトでの `aidlc engine plugin sync` は終了コード 0 を返します。
- `aidlc doctor --json` と `--quiet` の警告件数が増え、`status` が `warning` になる場合があります。Kiro の `aidlc config models --quiet` にモデルの警告行が加わり、`--json` には `agentModels` が加わります。

Andon は導入・更新の対象を 2.11.5 にし、Kiro の導入・更新・元に戻すコマンドを新しいハーネス名に合わせました。表示名は「Kiro」と「Kiro CLI (V2)」です。チームの Unit の作業を保つジャンプと、スキップ済みステージを含む差し戻しをレビュー判定と進み具合に反映し、Unit フォルダー内の観察日誌を成果物に数えません。Git worktree で開いたときはメインのチェックアウトのスペースと作業に従い、Doctor の新しい診断を日本語で表示します。

## 2.11.4 で変わったこと

[2.11.4](releases/2.11.4.md) は2026年11月13日公開です。State Version 8 と基本 33 ステージは維持します。

| 領域 | 具体的に変わったこと |
| --- | --- |
| Kiro | `aidlc config --harness kiro` で Kiro IDE と v3 エンジンの Kiro CLI に共通のハーネスを導入します。V2 エンジンの Kiro CLI は `--harness kiro-v2` を使います。`kiro-ide` も引き続き使えます。`aidlc config --yes` はプロジェクトで設定済みのハーネスをそのまま更新します |
| チームの受け渡し | `/aidlc unit share` での共有、担当者のクレーム、承認済み Unit のコミットと publish、リードのレビュー・マージ・push は、受け渡しごとに一つの質問で進みます。統合ブランチは Way of Working に記録した `- **Integration branch**: <name>` の行から読みます |
| ナレッジベースと Inception | Word・Excel・PDF を追加ツールなしで読みます。Inception は文書がすでに答えている質問を、回答・出典・短い引用とともに最初の一問にまとめ、確認や修正を求めます |
| 計画、ルール、実装 | `infra` は Code Generation と Build and Test を加えた 15 ステージになりました。Practices Discovery のゲートは承認で `project.md` に加わるルールを示します。コード計画では、どの要件にもないテーブルやフィールドの追加を `Adds:` 行で示します |
| Unit の記録と調査 | Unit ごとの観察日誌は `construction/<unit>/<stage>/memory.md` に置きます。`/aidlc-issue-report` は機微な情報を置き換え、実行の記録をローカルにまとめます |

スクリプトに影響する変更は次のとおりです。詳細は[2.11.4 の更新履歴](releases/2.11.4.md#スクリプトの互換性)を参照してください。

- Kiro CLI (V2) には `--harness kiro-v2` を渡します。保存された ID の `kiro` は引き続き Kiro CLI (V2) を表します。2.11.3 以前の手動コピーから Kiro を更新する場合は `--harness kiro-ide` を使います。`aidlc plugin build kiro` は共通の Kiro 向けです。
- `copilot -p` で AI-DLC のコマンドを個別に許可・拒否する場合は、`shell(.aidlc/bin/aidlc-engine)` を対象にします。
- エージェントを介さず `aidlc unit` を実行する場合は、先に `team.md` または `project.md` に `Integration branch` の行を追加します。`aidlc unit` はヘルプと未知の引数を明示的に処理します。依存 Unit が main に未取り込みなら pin と land は失敗し、pin の JSON の `evidence.reviewers_approved_over_concerns` は `{stage, findings}` の配列になります。
- `aidlc system rollback` と `aidlc system versions install`・`prune` は、ヘルプや受け付けないフラグで処理を実行しません。`aidlc engine runtime` と `aidlc engine plugin list|sync` の `--help` も使用方法だけを表示します。
- `aidlc engine intent add-repo` は、ローカルにない未登録のリポジトリに `--url` か `repos.json` の登録を求めます。`aidlc engine knowledge onboard` は指定した全パスを対象にし、上限超過や追加件数ゼロでは非ゼロで終了します。JSON に `not_added` が加わります。
- 無人実行では、完了済み・アーカイブ済みの作業でも、承認済みの計画にないシステムパッケージの導入が保留されます。`infra` は 13 ステージから 15 ステージに増えました。
- `aidlc doctor --json` の `status` はワークフローの警告があれば `warning` になり、`data.checks` と `--quiet` の警告件数に反映します。`aidlc engine gen runners --check` は Reverse Engineering のランナーがないと失敗し、無効にしたステージにプロジェクト独自のスキルがあっても失敗しません。

## 2.11.3 で変わったこと

[2.11.3](releases/2.11.3.md) は2026年11月4日公開です。State Version 8 と基本 33 ステージは維持します。

| 変更 | 利用時の動作 |
| --- | --- |
| セキュリティ | ネイティブの `aidlc` は Bun 1.4.4 でビルドされ、同梱の Brotli デコーダーの CVE-2026-111497 を修正します。2.11.2 以前のネイティブ版には影響を受けるデコーダーが組み込まれているため、`aidlc update` を実行し、古いリリースにピンしたプロジェクトは `aidlc config --pin 2.11.3` で移します。`http://` のメトリクス収集先（`AIDLC_METRICS_ENDPOINT`）は `https://` へ移します。手動コピーでは、自身の Bun を 1.4.4 以降に更新します |
| 入力した言葉の保持 | 計画の質問と記録は、引用符、バックスラッシュ、`$`、バッククォートを入力したまま残します。Windows の Claude Code（Git Bash）では、`!`、`$`、引用符、バッククォートの隣のアポストロフィも残ります。別の Claude セッションが送ったメッセージはゲートに答えません。番号付きの選択肢は、長いダッシュではなく平易な ` - ` です |
| ゲートと計画の再承認 | Request Changes の後の再レビューは、最初の一回で通ります。ビルド中に計画のステップへチェックを入れても、計画の再承認は求めません。Code Generation で保留した作業が、プロジェクトのほかの依頼を止めることはありません。Approval & Handoff と Feedback & Optimization のゲートは、何も実行していなかった選択肢を出さなくなりました |
| 完了した作業の延長 | 完了した作業にさらにステージを求めると、それらを実行する計画を示します。選ぶと、その計画へ切り替わり、承認済みのものを残したまま、新しい最初のステージを始めます |
| 並行ビルド | Guard Policy strict では、Unit のビルド中にメインのチェックアウトで求めた変更を取り込み、着地のときも残します。Git が無視し、追跡していないファイルは、計画の再承認を求めたり、着地やステージの完了を止めたりしません |
| チームの Unit | エージェントとともに、クレームから `/aidlc unit publish`、`/aidlc unit pin`、一つのマージの質問、着地、通常の `git pull` まで、最後まで動作します |
| システムパッケージ | 誰も求めていないシステムパッケージのインストールは、どの Guard Policy でも、コマンドと目的を伝えて了承を待ちます。了承すると一度だけ実行し、本人の言葉とともに記録します |
| exFAT | ハードリンクを作らないため、exFAT ドライブ（Linux または Windows）でも `aidlc config --harness <name> --yes`、`/aidlc knowledge onboard`、`aidlc system workspace-sync`、`/aidlc intent add-repo` がローカルディスクと同じように動作します |
| opencode | opencode 1.18.29 以降、または OpenCode 2 を求めます（以前は 1.17）。それより古い opencode 1 は、`aidlc doctor` が警告します |
| Kiro CLI の起動 | Kiro CLI を起動または再起動する行は、エンジンを名指しします。`kiro-cli --v3`、`--harness kiro` でセットアップしたプロジェクトでは `kiro-cli --v2` です |
| Windows の `aidlc.exe` | ネイティブ導入は bin フォルダーに `aidlc.exe` を加え、PowerShell、CMD、Git Bash が `aidlc.cmd` より先に実行します。引数は、入力したとおりに `aidlc` へ渡されます |

更新は `aidlc update` の後、各プロジェクトで `aidlc config --yes` を実行します（進行中の作業はそのまま続きます）。手動コピーでは `aidlc-copy-runtime-2.11.3.tar.gz` の `runtime/<harness>/` 全体を置き換えます。スクリプトに影響する変更は 3 つです。Windows では `aidlc.exe` が書かれた後、以前のリリースの `install.ps1` や `aidlc uninstall` では、そのリリースのインストールや完全な削除ができなくなるため、切り替えは `aidlc use <version>` を使います。承認した計画が名指ししていないシステムパッケージのインストールは、無人の実行でも保留されるため、CI のツールは AI-DLC が始まる前にインストールします。opencode 向けの `aidlc config runtime --check` は、1.18.29 より古い opencode 1 で失敗します。

Andon では、プロジェクトやエンジンの版が対応版（2.11.5）と違うと「バージョン確認」の画面を表示し、必要な更新を案内します。

## 2.11.2 で変わったこと

[2.11.2](releases/2.11.2.md) は2026年10月28日公開です。State Version 8 と基本 33 ステージは維持します。

| 変更 | 利用時の動作 |
| --- | --- |
| 本人の言葉と返答の記録 | どの質問でも、どのチャットからでも、返答を本人の言葉のまま選択肢と照らして読みます。記録には、各決定のもとになった返答がそのまま残ります。チャットに入力したキーやパスワードは、コミットされる記録では `[masked]` に置き換わります |
| 学びの記録 | 承認前の学びの確認は、そのステージで本人がエージェントを訂正したときだけ尋ねます（`You asked me to <your change>. Keep that for next time?`）。訂正がなければ、要約からそのまま承認か差し戻しに進みます |
| ゲートとレビュー | 先へ進む道のない「<Stage> can't go ahead as things stand」の質問が、Guard Policy strict でも大幅に減りました。承認前のレビュー要約は、Approve でリスクとして受け入れる未解決の指摘を示し、指摘ごとに修正の依頼や理由を添えた却下もできます |
| 計画の切り替えとジャンプ | 計画の切り替え、スキップ、取り消し、ジャンプ、`--single` での単独実行が、今いる場所から続きます。Requirements Analysis と Domain Design のゲートでは、合うステージがスキップされていれば「Approve, and add <Stage> next」を選べます |
| 多数のリポジトリ | 多数のリポジトリがあるワークスペースでも Reverse Engineering がゲートまで届きます。名前を挙げていないリポジトリが 10 以上見つかった場合は、読む前に一度だけ尋ねます。`/aidlc intent add-repo <name>` で、どのステージでもリポジトリを作業に加えられます |
| 並行ビルド | Unit の並行ビルドは本人のブランチから始まって同じブランチに戻り、各 Unit が記録に加えた変更も持ち帰ります |
| 本人のファイル | Code Generation の承認の質問（または各 Unit のチェックポイント）は、作業前からあったファイルのうちビルドが変更・削除したものを、git で元に戻すコマンドとともに示します |
| Build and Test | 毎回必ず作るのは 4 つのファイルで、結合・性能・セキュリティのテスト指示は、それを求めるテスト戦略のときだけ作ります。プロジェクト全体のカバレッジ床は全テストの実行で判定します |
| セットアップと Doctor | ターミナルでの `aidlc config --yes` は何も尋ねません。`aidlc doctor` は古い更新確認がいつのものかを示し、別のクローンで進んだ作業はフックの異常ではなく、そのマシンを示す警告になります |

更新は `aidlc update` の後、各プロジェクトで `aidlc config --yes` を実行します（進行中の作業はそのまま続きます）。手動コピーでは `aidlc-copy-runtime-2.11.2.tar.gz` の `runtime/<harness>/` 全体を置き換えます。スクリプトに影響する変更は 3 つです。ネイティブの `aidlc` もあるマシンで、コピーしたプロジェクト自身の `config` を `--from` なしで実行する場合は `--download` か `--from` が必要になりました。AI-DLC を動かすスクリプトや CI ジョブは `AIDLC_UNATTENDED=1` を設定します。Claude Code では Amazon Bedrock の回答が Git の対象外の `.claude/settings.local.json` に書かれるため、AWS のプロファイルは `harness.json` ではなく `aidlc config providers --show --json` から読みます。

Andon では、プロジェクトやエンジンの版が対応版（2.11.2）と違うと「バージョン確認」の画面を表示し、必要な更新を案内します。

## 2.11.1 で変わったこと

[2.11.1](releases/2.11.1.md) は2026年10月20日公開です。State Version 8 と基本 33 ステージは維持します。

| 変更 | 利用時の動作 |
| --- | --- |
| Code Generation の承認 | worktree（子フォルダー・`.worktrees/`・プロジェクト外のリポジトリ）、clone、サブモジュール、モノレポのパッケージに置いたコードでも承認の質問が開きます。レビューからコードが見えない場所では `AI-DLC found no source changes under <where it looked>` と一度だけ伝え、いつもどおり承認または変更の依頼ができます |
| Guard Policy off と会話の圧縮 | ビルドの途中でチャットが圧縮されても、拒否せずに記録済みのビルドステップのまま続けます |
| ゲートからの後戻り | 開いている Code Generation の承認の質問で前のステージへ戻る・やり直す依頼は、どの Guard Policy でも最初の依頼で通ります（GitHub Copilot は従来どおり一度拒否し、次のステップで実行します） |
| 本人の言葉での一時停止 | 「ちょっと待って」「今日はここまで」と止めた本人を先へ促さず、続けるか休むかも尋ねません。保留時は現在地と、`/aidlc --resume` を含む戻り方を示します |
| プラグインの名前とカタログ | 他の人が作ったプラグインは、作者が付けた名前（`<name>@<catalogue>`）で表示されます。AI-DLC 自身のプラグインは、更新をまたいで同じ場所に残る `aidlc-plugins` カタログを共有し、`/plugin marketplace add` で一度追加すれば済みます |
| Bun なしのプラグイン | ネイティブ導入では、Cursor と Kiro IDE のプラグインが Bun なしでセッション開始時に構成されます。2.11.0 でビルドしたプラグインは、作者がこのリリースで再ビルドし、本人が入れ直すまで Bun が必要です |
| 以前のリリースからの更新 | 2.8.0 から 2.11.0 までのどのリリースのプロジェクトも、構成済みのプラグインを含めて止まらずに更新できます |
| 計画の質問 | 作業を始める前に本人の返答を待ちます。待つ間も、読み取り・スキャン・テストの実行・AI-DLC 自身のコマンドは実行されます |
| Construction の担当 | Unit が二つ以上の計画では、Inception の終わりに一度だけ、誰がビルドするか（Just me / Several teams）を尋ねます |
| ステータスライン | AI-DLC のステータスラインを使うかどうかは本人が選び、一度だけ尋ねます。本人の設定を断りなく置き換えません |
| root と `.env` | `install.sh` と `aidlc uninstall` は、コンテナーや CI 向けに明示的な `--allow-root`（または `AIDLC_ALLOW_ROOT=1`）を受け付けます。プロジェクトの `.env` はエンジンに届かなくなりました |

更新は `aidlc update` の後、各プロジェクトで `aidlc config --yes` を実行します（進行中の作業はそのまま続きます）。手動コピーでは `aidlc-copy-runtime-2.11.1.tar.gz` の `runtime/<harness>/` 全体を置き換えます。Claude Code または Codex で AI-DLC のプラグインを使う場合は、新しいカタログのフォルダーを `/plugin marketplace add <folder>` または `codex plugin marketplace add <folder>` で一度だけ追加します。プラグインをビルド・インストールするスクリプトでは、AI-DLC が同梱しないプラグインの名前が `aidlc-<name>@aidlc-plugins` から `<name>@<catalogue>` に変わりました。

AIDLC Guide では、プロジェクトやエンジンの版が対応版（2.11.1）と違うと「バージョン確認」の画面を表示し、必要な更新を案内します。

## 2.11.0 で変わったこと

[2.11.0](releases/2.11.0.md) は2026年10月8日公開です。State Version 8 と基本 33 ステージは維持します。

| 変更 | 利用時の動作 |
| --- | --- |
| スコープの既定値 | `enterprise` 以外は Guard Policy が off、協働エージェント（collaborators）も off。各ステージは主担当エージェントだけで進みます。`/aidlc --collaborators on` で支援エージェントが戻ります |
| Plan Approval | エンジンが尋ね、承認済みの計画は会話の圧縮や中断の後も再び尋ねません。`express`・`poc` は off、`/aidlc --plan-approval on\|off` で切り替えます |
| 返答の読み取り | どのチャットからでも、本人の言葉どおりに読み取って記録します。新しいセッションの `/aidlc` は再開メニューを出さずに作業を続けます |
| 依頼の即時実行 | `--skip`・`--add`、スコープの変更、チャットで伝えた Construction の設定はその場で実行し、戻し方を一行で示します。完了済みの Unit は完了のまま残ります |
| 構成した計画 | その作業だけに属し、スコープファイルを書きません。残すときはゲートで **Approve and save as scope** を選びます |
| 作業中の config | 進行中の作業があっても `aidlc config` を実行でき、変更内容・戻し方・`Updated. Your open work (<name>) carries on.` を表示します |
| チームのファイル | `.claude/settings.json`・`.codex/config.toml`・`opencode.json`・`.gitignore` は AI-DLC の部分だけを更新します。`.gitignore` のブロックはチームの規則の後に置きます |
| フックの未実行 | フックが一度も動かないツールでは、最初のメッセージで止まり、そのツールで必要な手順を示します |
| Windows の管理者実行 | UAC で昇格した窓の `install.ps1` は拒否ではなく警告して確認します。非対話では `-Yes` がない限り停止します |

既存のインテントは、記録済みの Guard Policy・センサー・学習・要約の確認を保持します。Plan Approval と Collaborators はスコープの新しい既定値に従います。更新は `aidlc update` の後、各プロジェクトで `aidlc config --yes` を実行します（進行中の作業はそのまま続きます）。手動コピーでは `aidlc-copy-runtime-2.11.0.tar.gz` の `runtime/<harness>/` 全体を置き換えます。手動コピーには Bun 1.3.8 以降が必要です。

## 2.10.0 で変わったこと

[2.10.0](releases/2.10.0.md) は2026年9月24日公開です。State Version 8と基本33ステージは維持します。

| 変更 | 利用時の動作 |
| --- | --- |
| Constructionの検証 | 対象となる新規ソロワークフローはUnit順・直列実行。人間が許可したコマンドで検証し、Unitまたはバッチのチェックポイントで承認します。既存ワークフローは記録済みの方針を維持します |
| Guard Policy | Change Controlの後継名称。strict・relaxed・offを選択できます。offでも人間の承認ゲートやUnitの所有権は維持します。旧名称はこの版のみ互換読取りします |
| 複数ハーネス | 設定ファイルが衝突しない組合せを同じプロジェクトで利用できます。AGENTS.mdの共通案内と各ハーネスの設定を分けます |
| プロバイダー | Bedrockを明示的に選ばなければ、現在の設定を維持します |
| 作業の復元 | Boltのブランチ・参照・worktreeをIntent別に分離。保留した試行を元のバイト列で復元し、Doctorから復元手順を確認できます |
| 入力とフック | 改行したTesting Posture、推奨ラベル付きの回答、要約質問、根拠・追跡情報、Windowsパス、ネイティブ実行経路を修正しました |

更新はワークフローの合間に行います。`aidlc update` 後、各プロジェクトで `aidlc config --yes` と `aidlc doctor` を実行します。複数ハーネスでは `aidlc config --harness <name> --yes` をそれぞれ実行してください。手動コピーでは `aidlc-copy-runtime-2.10.0.tar.gz` の `runtime/<harness>/` 全体を置き換えます。

## 2.9.0 で変わったこと

[2.9.0](releases/2.9.0.md) は 2026年9月15日公開です。State Version は **8**、基本グラフは **33 ステージ**を維持します。新規 Classic の実行対象は 18 ステージになりました。

| 変更 | 利用時の動作 |
| --- | --- |
| Classic scope v1 | Inception から Build and Test までを実行。ステージ承認と Plan Approval は維持し、Skeleton とサマリー確認は既定で off。Sensors・Learnings は on |
| インテント設定 | 深さ・テスト・レビュー・Change Control・3 種の手続き設定をまとめて適用。不正な値があれば全体を拒否 |
| アーカイブ | 未完了の仕事を記録・監査ごと保持して一覧から外し、必要なら再開 |
| コミット来歴 | レビュー済み Unit とコミット内容を照合し、変更の有無・証拠の不足・信頼の根拠を報告 |
| 自律実行 | Construction 中に許可・取り消し可能。最初の承認、Unit の Plan Approval、失敗時の判断は人間が行う |
| 導入・モデル設定 | Bun のコピー版をネイティブ版から分離。Kiro はプロバイダー回答不要。balanced の effort は 3 グループとも medium |
| レビュー再試行 | 却下後の通し番号を修正し、誤ったレビュー予算超過を防止 |

進行中の Classic は記録済みのグラフを維持します。従来の 26 ステージが必要な新規作業には `workshop` を使い、Standard のテスト水準が必要なら `--test-strategy standard` を指定してください。

## 2.8.2 で変わったこと

2026年9月10日公開の [2.8.2](releases/2.8.2.md) は、サマリー確認、レビュー指摘表の診断、Unit の状態操作を修正します。[2.8.1](releases/2.8.1.md) のネイティブ導入・フック修正も含みます。State Version は 8、基本ステージ数は 33 のままです。

| 版 | 改善前の問題 | 改善後の動作 |
| --- | --- | --- |
| [2.8.2](releases/2.8.2.md) | 確認済みサマリーに区切り線と Assumption Confirmation を追加すると、本文未変更でも確認が失効する | 対象の装飾的区切り線を除外し、確認を維持する。本文の実質的な変更は引き続き再確認が必要 |
| [2.8.2](releases/2.8.2.md) | レビュー指摘表の列不足・余剰を直す場所が分かりにくい | セル数と期待する列順を表示する。不正な行を直すまでレビュー完了は拒否する |
| [2.8.2](releases/2.8.2.md) | wave で実行中の工程に serial 用 Unit 操作を使えてしまう | `unit start/pause/resume` を状態・監査を変えずに拒否し、`unit complete --wave` を案内する。unit-major に戻した場合も残りの Unit を完了できる |
| [2.8.1](releases/2.8.1.md) | 初期設定で既定値を選べない、同じ版への更新が失敗する、Cursor/Copilot のネイティブフックが動かない | Enter で既定値を受理し、通常の umask でも整合性を確認する。フックの引数を正しく渡し、Cursor の許可時にも有効な JSON を返す |

更新履歴に残る [2.8.6](releases/2.8.6.md) は、上流が保存している未公開の開発履歴です。2.8.6 は公開されておらず、当時の正式な対象版は 2.8.2 でした。現在の同梱対象は 2.11.5 です。

## 2.8.0 で変わったこと

2026年9月8日公開の [2.8.0](releases/2.8.0.md) は、2.7.x の改善をまとめたリリースです。2.7.2 から実行動作は変わりません。State Version は 8、ステージ数は 33 のままです。

| 版・公開日 | 改善前の問題・変更の目的 | 改善後の動作 |
| --- | --- | --- |
| [2.8.0](releases/2.8.0.md) · 2026-09-08 | 2.7.x の修正を新しい基準版としてまとめる | 各環境のバージョン表示と配布物を 2.8.0 に統一。2.7.2 の既存記録に移行は不要 |
| [2.7.2](releases/2.7.2.md) · 2026-09-07 | リリースのタグと配布物の出所を結び付ける | タグ・バージョン・コミットを照合し、配布物名に版数を含める。インストーラーは出所と SHA-256 を検証し、対応する GitHub CLI があれば署名付き証明も検証 |
| [2.7.1](releases/2.7.1.md) · 2026-09-01 | ソロ作業で計画を承認しても、ターン終了時に承認が無効になりコード生成へ進めない | Stop hook の読み取り専用確認が承認状態を書き換えなくなり、承認後にコード生成を開始できる |

## これまでに加わった改善

細かな修正を含む全版は[更新履歴一覧](changelog.md)に収録しています。以下は主な節目です。説明はそれぞれの版が公開された時点の変更内容です。

| 版 | 具体的な改善 | 利用時の変化 |
| --- | --- | --- |
| [2.7.0](releases/2.7.0.md) | 2.6.x の改善を統合。Domain Design・Contract Design を含む 33 ステージ、Classic/Express スコープ、承認・レビューの検証、CodeKB の部分再解析 | 作業規模に合わせた進め方を選び、解析済みの知識を保ちながら設計・実装できる。旧成果物名や独自ステージには移行上の注意あり |
| [2.6.124](releases/2.6.124.md) | 状態ファイルに書く Project Root / Worktree Path をプロジェクト相対パスに変更 | 別のマシンへ共有する記録に、作成者の絶対パスを残さない。既存ファイルは次にエンジンが該当項目を書くまで据え置き |
| [2.6.120](releases/2.6.120.md) | 対象を絞った再解析で、無関係な CodeKB を置き換えず結果を統合。知識・ソースの更新競合を検査 | 一部を調べ直す際に、他の領域の解析結果を失わずに済む |
| [2.6.116](releases/2.6.116.md) | 現在の記録内の回答を参照してから質問を出す | 一度答えた質問を繰り返さない。回答が曖昧な場合は前の回答を示して確認する |
| [2.6.115](releases/2.6.115.md) | ビジョン文書や既存の要求を、信頼境界とサイズ制限を設けて入力として取り込む | 既存資料から意図・要件を整理できる。文書中の命令がワークフローの権限を持つことはない |
| [2.5.0](releases/2.5.0.md) | 複数エージェントが順番に引き継ぐ pipeline と、互いの意見を検討する mob を追加 | 専門家ごとの寄稿を残し、未解決の判断や異論を人間の承認へ届ける |
| [2.4.0](releases/2.4.0.md) | レビューで欠陥の検出と検証可能な根拠を求める契約を導入 | テスト・受入基準・設計との照合を使い、印象だけの指摘と作業を止める欠陥を区別する |
| [2.3.0](releases/2.3.0.md) | ステージや成果物・センサーを追加できるプラグイン機構 | コアのワークフローへ必要な専門工程を追加できる |
| [2.2.0](releases/2.2.0.md) | 作業内容に応じて工程を提案する Adaptive Workflows と `/aidlc compose` | 実行・省略するステージと理由を確認し、承認してから開始・再構成できる |
| [2.1.0](releases/2.1.0.md) | spaces / intents 構成と、クローンごとの監査ログに移行 | 複数の作業記録やリポジトリを扱い、並行作業のログ競合を減らす |
| [2.0.0](releases/2.0.0.md) | ステージ後の LLM レビューと Kiro IDE 対応を追加 | 人間の最終承認前に、別の担当者による品質確認を挟める |
| [0.1.0](releases/0.1.0.md) | 最初の公開版。5 フェーズ・32 ステージ、専門エージェント、承認ゲート、監査記録 | アイデアから運用までの作業を、途中から再開できる記録付きの工程として進める |

## 2.9.0 へ更新するとき

公式ネイティブ版は `aidlc update` の後、各プロジェクトで `aidlc config --yes` を実行し、`aidlc doctor` で確認します。版を固定する場合は公式インストーラーの `install.sh --version 2.9.0` または `install.ps1 -Version 2.9.0` を使います。手動コピーは Bun 用の `aidlc-copy-runtime-2.9.0.tar.gz` から `runtime/<harness>/` 全体を置き換えてください。

旧 `aidlc-utility.ts change-control` 経路は削除されました。スクリプトは `aidlc engine config set change-control <strict|relaxed>` へ変更してください。`config-change` の未知のフラグはエラーになります。2.9.0 より前のレビューはコミット済みソース証拠がなく、来歴照合では次の Unit レビューまで `unverifiable` です。詳細は[2.9.0 の更新履歴](releases/2.9.0.md)と[導入・更新ガイド](guide/18-install-and-lifecycle.md)を確認してください。

表示している版数は AIDLC Guide に同梱したドキュメントの版数です。対象ワークスペースへのインストール済みバージョンや、AIDLC Guide 拡張自体のバージョンとは別です。
