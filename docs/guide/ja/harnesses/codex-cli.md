# Codex CLI で AI-DLC を動かす

Codex ランタイムは、フレームワークのハーネス配布の一つで、OpenAI **Codex CLI** ハーネス向けです。決定論的なコアは一つ、ハーネスは複数。エンジン、状態機械、監査ログ、グラフ、スウォームの審判、ラーニングゲートは、どの配布でもバイト一致です。違うのはシェルだけです。ソース／開発用のディレクトリツリーは `core/` + `harness/codex/` から `bun scripts/package.ts codex` で、無視されるローカル `dist/codex/` へ **生成** されます。手で編集しないでください。

プロジェクトの `.codex/config.toml` の `developer_instructions` がオンボーディングを提供します。信頼したプロジェクトでは、ファイルを読ませなくてもセッションに届きます。`.codex/onboarding.md` は同じ内容の人間向けコピーです。ルートの `AGENTS.md` はこのコピーを案内するハーネス共通ブロックとなり、エンジンディレクトリの異なるハーネスと共有できます。新しいセッションでAI-DLCコマンドを尋ね、`$aidlc` と `.agents/skills/` が案内されることを確認してください。

### ルートの指示ファイルの上書き

Codex は各ディレクトリで `AGENTS.override.md`、`AGENTS.md` の順に確認し、最初に存在するファイルを選びます（[Codex のファイル選択処理](https://github.com/openai/codex/blob/rust-v0.163.0/codex-rs/core/src/agents_md.rs)）。上書きファイルが空か空白だけの場合は、指示が追加されず、`AGENTS.md` も読みません。`AGENTS.override.md` という名前のディレクトリは対象外ですが、指示ファイルへのシンボリックリンクは対象です。

doctor は Codex が選ぶルートのファイルを確認し、上書きファイルが優先されるときはその名前を示します。AI-DLC のブロックがないか変更されていれば、助言として警告します。Codex が上書きファイルを読んでいる場合も、config や更新を妨げる `AGENTS.md` の壊れたブロックを報告します。doctor はどちらのファイルも編集しません。

`AGENTS.override.md` は利用者のファイルです。AI-DLC はそこに書き込まず、config とセッション開始は AI-DLC のブロックを `AGENTS.md` に置きます。どちらの場合も、AI-DLC 自身の指示は `.codex/config.toml` から Codex に届くため、上書きファイルへのコピーは任意です。Codex にそのブロックも読ませたい場合は、`<!-- BEGIN AI-DLC:agents -->` から `<!-- END AI-DLC:agents -->` までを `AGENTS.md` から、自分の記述を残したまま上書きファイルにコピーしてください。更新でブロックが変わったら、再度コピーします。壊れたり重複したりしたブロックにはコピーを追加せず、壊れたマーカー行ごと該当ブロックを置き換えてください。

## 前提条件

- **Codex CLI >= 0.145.0** — それより前のリリースは、ターン途中の自動コンパクションのあと compact 由来の `SessionStart` を遅らせるので、復元したワークフローの使命無しでモデルの継続が 1 回実行されることがあります。0.139.0 より前は、サブエージェントの役割帰属とハイフン付きエージェント TOML の解決も信頼できません。`/aidlc --doctor` がピンを案内します。確認は `codex --version`。
- **bun** は、ソース／開発用の `dist/` 投影を生成・実行するとき、または版付きの手動コピー用ランタイムを使うときだけ必要です。ネイティブ導入は自己完結です。
- **対象プロジェクトが Git リポジトリであること** — Codex がプロジェクトの `.codex/hooks.json` を見つけるのはその中だけです。ネイティブインストーラと AI-DLC ランタイム自体は Git に依存しません。
- **モデルプロバイダー** — 同梱設定はプロバイダーを選びません。`~/.codex/config.toml` からプロバイダー、認証、モデル、コンテキスト長、reasoning effortを継承します。agentもモデルを継承し、balanced reviewerはmediumのeffort上限だけを持ちます。プロバイダー設定はユーザーファイルへ置きます。プロジェクトの `model_provider` / `model_providers` は使われません。信頼済みプロジェクトの `model` などはユーザー設定より優先するため、共有上書きが必要な場合だけ追加します。

## インストール

### ネイティブチャネル（推奨）

```bash
tmp="$(mktemp -d)"
curl -fsSL \
  https://github.com/awslabs/aidlc-workflows/releases/latest/download/install.sh \
  -o "$tmp/install.sh"
sh "$tmp/install.sh"
rm -rf "$tmp"
cd your-project
aidlc config
aidlc doctor
codex
```

インストーラは、リリースのメタデータ、実行ファイル、全ハーネスのランタイムアーカイブを、公開された SHA-256 チェックサムに対して検証します。入れたランタイムに Bun、Node.js、Git は不要です。ハーネスの選択は `aidlc config` で行います。

Windows では `install.ps1` をダウンロードし、その PowerShell ウィンドウで `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force` を実行してスクリプトの実行を許可してから、`& $installer` で実行します。アカウントの範囲、User PATH への自動登録、`-NoModifyPath` については [Windows でのインストール](../18-install-and-lifecycle.md#windows-powershell) を見てください。エアギャップのパッケージでは、Unix は `install.sh --from <release-directory> --offline`、Windows は同じ `Set-ExecutionPolicy` の行を実行してから `& $installer -From <release-directory> -Offline` を実行します。

`aidlc config` は Codex シェルを投影し、`.gitignore` と `AGENTS.md` の AI-DLC ブロックをマージし、`.codex/config.toml`、フック、権限ルール、対応する `.codex/trust-seed.toml` を書きます。それらのフックが実行される前に、Codex はプロジェクト固有のフック信頼操作を 1 回求めます:

- `codex` を始め、フックダイアログで **Trust all and continue** を選ぶ（ダイアログを通り過ぎてしまったときは、Codex で `/hooks` と入力し、`t` を押してすべて信頼し、Esc を押します。同じチャットの次のメッセージから有効です）。または
- `.codex/trust-seed.toml` の `<PROJECT_DIR>` をプロジェクトの絶対パスに置き換え、その完全な `[hooks.state]` 集合を `$CODEX_HOME/config.toml` へマージする。同じフックパスの既存集合は置き換えてください。重複する TOML テーブルを足さないでください。

生成された `.codex/config.toml` はプロジェクトに置きます。`developer_instructions` にこのプロジェクトのAI-DLC案内が入るため、ユーザー設定へ丸ごとマージしません。プロバイダーとモデルはユーザー設定に置き、Codexで `$aidlc --doctor` を実行します。

生成される `sandbox_mode = "workspace-write"` は TOML のトップレベル設定で、`[shell_environment_policy]` の中には置きません。AI-DLC はこれを `developer_instructions` と並ぶ自分のエントリの一つとして追跡します。プロバイダーの回答で変わることはありません。更新では、あなたが設定した値を残し（リリースが別の値を出荷したときは注記を出します）、キーが削除されていれば同梱値を戻します。ファイルの残りはあなたのものです。現在のプロバイダーを選ぶと、由来を確認できる旧 Bedrock 既定値だけが除去され、サンドボックス方針は変わりません。

### 版付きの手動コピー（代替）

特定リリースの `aidlc-copy-runtime-X.Y.Z.tar.gz` を、[Install and Lifecycle: コピー経路](../18-install-and-lifecycle.md#コピー経路) のとおりダウンロードして展開し、`RUNTIME_ROOT` を展開した `runtime/` ディレクトリにします。

1. 配布をプロジェクトへコピーします（プロジェクトは **git リポジトリ** である必要があります。Codex がプロジェクトの `.codex/hooks.json` を見つけるのはその中だけです）:

   ```bash
   mkdir -p your-project/.codex/before-aidlc
   # The copy replaces .codex/config.toml, hooks.json and rules/default.rules; keep the project's own first.
   if [ -f your-project/.codex/config.toml ]; then
     cp your-project/.codex/config.toml your-project/.codex/before-aidlc/config.toml
   fi
   for f in hooks.json rules/default.rules; do
     if [ -f "your-project/.codex/$f" ] && [ ! -f "your-project/.codex/before-aidlc/$(basename "$f")" ]; then
       cp "your-project/.codex/$f" "your-project/.codex/before-aidlc/$(basename "$f")"
     fi
   done
   cp -R "$RUNTIME_ROOT/codex/.codex/." your-project/.codex/
   if [ -f your-project/.codex/before-aidlc/config.toml ]; then
     cp your-project/.codex/before-aidlc/config.toml your-project/.codex/config.toml
   fi
   cp -R "$RUNTIME_ROOT/codex/.agents/." your-project/.agents/
   cp -r "$RUNTIME_ROOT/codex/aidlc/"   your-project/aidlc/      # the workspace shell (spaces/default/memory) — a sibling of .codex/, not inside it
   ```

   コピーでは `.codex/config.toml`、`.codex/hooks.json`、`.codex/rules/default.rules` が置き換わります。この手順は先にプロジェクトのファイルを `.codex/before-aidlc/` に保存します。`.codex/` を Git の追跡対象外にしていれば、バックアップも対象外です。以前に保存した `hooks.json` や `default.rules` は上書きしません。その後 `config.toml` を元に戻し、手順 2 で元の設定を保ったまま AI-DLC の設定を足します。Codex プロジェクトの `hooks.json` と `default.rules` は AI-DLC が管理し、同梱版と異なる場合は手順 2 が競合で止まります。バックアップに独自のフックやルールがあれば移してください。Codex は `~/.codex/hooks.json` と `.codex/config.toml` の `[hooks]` テーブルのフックも実行し、一つのフォルダに両方あれば起動時に警告します。`.codex/rules/` と `~/.codex/rules/` のルールも読むので、`.codex/rules/project.rules` のような別名のファイルに独自のルールを保存できます。新規導入では保存するものはありません。`cp -R <src>/. <dst>/` は、`your-project/.codex` が存在するかどうかにかかわらず、Linux、macOS、Git Bash でフォルダの中身をコピーします。

   `aidlc/` ディレクトリはワークスペースシェルです。エンジンが読む、あらかじめ組んである `aidlc/spaces/default/memory/` の方法論ツリーを同梱します。`.codex/` の **兄弟** なので、別途コピーします（または `$RUNTIME_ROOT/codex/` 一式をまとめてコピーします）。ないと `$aidlc --doctor` の "workspace shell ready" 検査が落ちます。

2. プロジェクトから、コピーのセットアップを一度実行します:

   ```bash
   bun .codex/tools/aidlc.ts config --from "$RUNTIME_ROOT" --harness codex
   ```

   最初のワークフローの前に、`AGENTS.md` と `.gitignore` の既存の内容のあとへ AI-DLC の行を足します（ファイルがなければ作ります）。各インテントの `audit/` の下のクローンごとの監査シャードは意図してコミットします（クローンごとに自分の `<host>-<clone>.md` を書くので、並行追記が git 衝突しません）。ユーザーごとのカーソルとマシンローカルのランタイム状態は無視したままです。

3. プロジェクトを信頼し、フック信頼を事前シードします。Codex は未信頼のフックを実行しません（`--dangerously-bypass-hook-trust` フラグでも実行しません）。対話 TUI を一度実行し、フックダイアログで "Trust all and continue" を選ぶか、AI-DLC のソースチェックアウトから決定論的に事前シードします。ピンした開発依存を一度入れ、エントリを生成します:

   ```bash
   bun install --frozen-lockfile
   bun scripts/package.ts codex trust --project "/abs/path/to/your project"
   ```

   コマンドは `$CODEX_HOME/config.toml` へ貼れる `[hooks.state]` エントリを出します（各ハッシュがカバーするのは、Codex がハッシュするとおりのフックのイベント、マッチャー、コマンド、タイムアウトであり、パスではありません。コピーした `hooks.json` に対してエントリは正確です）。コマンドは出力全体を TOML として直列化するので、引用パス、空白、Windows のバックスラッシュは残ります。フックマニフェストが `<project>/.codex/hooks.json` にないときは、正確なパスを明示してください:

   ```bash
   bun scripts/package.ts codex trust \
     --project "/abs/path/to/your project" \
     --hooks-json "/abs/custom path/hooks.json"
   ```

   両方の引数をシェルで引用してください。`--hooks-json` は Codex の信頼識別情報としてそのまま使います。エントリを生成したあと正規化したり置き換えたりしないでください。コマンドの stdout 全体をユーザー設定へ貼ります。同じ `hooks.json` パスのエントリが既にあるときは、その集合をまるごと置き換えてください。二通目を足さないでください。重複する TOML テーブルは設定全体を無効にします。

   AI-DLC のアップグレードが `.codex/hooks.json` を変えたとき（新しいマッチャーを足すアップグレードも含む）は、この trust コマンドを再実行してください。新しい Codex セッションを開く前に古いテーブルを置き換えます。そうしないと Codex は起動時に、変わったフックについて改めて尋ねます（Codex 0.160.0 で確認）。

4. `your-project/` に戻り、同梱設定を信頼済みプロジェクトの `.codex/config.toml` に保持します。プロジェクト固有の `developer_instructions` があるため、`~/.codex/config.toml` へ丸ごとマージしません。確認は次です:

   ```bash
   cd your-project
   bun .codex/tools/aidlc-utility.ts doctor
   ```

Bun 形の投影が要るフレームワーク開発者は、リポジトリを clone し、`bun install --frozen-lockfile` と `bun scripts/package.ts` を実行し、無視されるローカル `dist/codex/` 出力を使えます。ソースチェックアウトの trust 生成は、それらの Bun 形フックコマンド向けであり、ネイティブランタイムでは使いません。

## 更新と版のずれ

`aidlc update` はマシンのランタイムを更新しますが、プロジェクトは書き換えません。`aidlc doctor` は、プロジェクトのランタイムスタンプを選んだエンジンと比べます。ワークフローの実行と実行の間に、プロジェクトの更新をプレビューして適用します:

```bash
aidlc config --dry-run
aidlc config
```

config はユーザー所有の内容を残し、ローカルのフレームワーク編集を衝突として出します。ワークフローが開いている間の更新も行われ、開いている仕事が続けられることを伝えます。アップグレードとロールバックは、プロジェクトファイルを触らないので、ワークフロー中でも安全です。更新は Codex のフック識別情報を変えることがあるので、Codex が求めたときは新しい信頼ダイアログを承認するか、config のあと対応する trust-seed エントリを置き換えてください。

## 使い方

オーケストレータの起動は `$aidlc`（または `/skills` → aidlc）のあとにスコープか説明です。コマンドは Claude ハーネスと同じです（`$aidlc --status`、`$aidlc --config [section]`、`$aidlc --help`、および関連形）。ステージランナーは明示だけです: `$aidlc-domain-design`、`$aidlc-bugfix` など（暗黙のスキル照合から外してあるので、ランナー説明 37 件が索引を汚しません）。

## Claude Code とのハーネス差分

- **ゲート** は、出荷設定のフラグが有効なら `request_user_input` ツールで出します。それ以外は番号付き散文へ落ちます（番号か自由文で答える）。ゲートの意味はどちらでもエンジン側にあります。Codex はこのピッカーをまだ開発中の機能としているため、同梱の `.codex/config.toml` はそれを有効にし、それに関する Codex の起動時警告を無効にします。このプロジェクトで作業している間は、開発中の他の機能の警告も隠れます。1 セッションだけ番号付き散文のゲートにするには、`codex -c features.default_mode_request_user_input=false` で Codex を起動します。
- **ステータスラインはプロジェクトの選択**: ワークフローの位置は `update_plan` ツール（`task-progress` ステータスライン項目）と `$aidlc --status` に乗ります。AI-DLC のステータスラインは、誰かが選ぶまでオフです。セットアップが一度だけ尋ね、`$aidlc --statusline on|off`（または `aidlc config --statusline on|off`）が共有の `.codex/config.toml` にある AI-DLC の `[tui]` `status_line` 行を追加または削除します。これはプロジェクトで作業する全員に効きます。Codex にはプロジェクト内の個人用設定ファイルがないので、各自は代わりに Codex の `/statusline` で自分のステータスラインにタスク進捗を加えられます。
- **時間切れになる質問ボックス**: Codex は、答えがないまま約 2 分たつと質問ボックスを閉じます。代わりに答えられるものはありません。戻ってくると、同じ質問がチャットで待っています。
- **サンドボックス下の git**: `workspace-write` は設計上、サンドボックス内の `.git` を読み取り専用にします。対話セッションは自動で昇格し、出荷の `.codex/rules/default.rules` は `git worktree`／`commit`／`add` を事前許可します。ヘッドレス実行（CI）は `writable_roots = ["<main repo>/.git"]` が要ります。テンプレートは出荷の `config.toml` にあります（リンクした worktree は `<main>/.git/worktrees/*` へ解決するので、メインリポジトリの `.git` である必要があります）。
- **サンドボックス下のネットワーク**: 同梱の `.codex/config.toml` は `[sandbox_workspace_write]` の下に `network_access = true` を設定しているので、このプロジェクトで Codex がサンドボックス内で実行するコマンドは、あなた自身の Codex 既定にかかわらずネットワークに届きます（パッケージのインストールや依存関係の取得のため）。このプロジェクトで閉じたままにするには、そこで `network_access = false` を設定してください。更新はあなたが設定した値を残します。1 セッションだけなら `codex -c sandbox_workspace_write.network_access=false` で Codex を起動します。
- **スウォームフロア = 開発者サブエージェント**: 出した Construction Unit ごとに `aidlc-developer-agent` サブエージェントが 1 体、並行して動き、それぞれがその Unit の Bolt の隔離 worktree で作業します。審判は同じ決定論的なものです。サブエージェントはあなたのサンドボックス内で、あなたの承認設定のまま動きます。あなたが承認したテストコマンドは、同梱ルールが許可する AI-DLC 自身の `swarm check` を通して実行するので、確認なしにサンドボックスの外で動きます。ここには Workflow ツールがないので `AIDLC_USE_SWARM=1` は目立つ劣化です（`SWARM_DEGRADED` が監査されます）。
- **あなたの返答として数えるのは、メインチャットで入力したものだけです。** Codex は、サブエージェントへのブリーフと、エージェントがそれへ送るすべての追送を、あなたのメッセージと同じプロンプトフックに通します。自身のレビュアー（`/review`、自動レビュー）にも同じことをし、サブエージェントの ID か自身のスレッドのトランスクリプトで印を付けます。AI-DLC はそれらを決してあなたのターンとして数えません。承認を満たさず、あなたの回答や変更要求としても読みません。サブエージェント自身のスレッドへ切り替えて（`/subagents`）そこで入力したメッセージはワーカー宛てなので、これもメインチャットの質問への回答にはなりません。
- **セッションのライフサイクル**: Codex に SessionEnd イベントはありません。閉じていないセッションは、次のセッション開始で推定した `SESSION_ENDED` 監査行として突き合わせます。コンパクションのあと、Codex は `source=compact` の SessionStart を出します。この対応イベントが、コンパクション後の最初の継続の前にワークフローの使命を再注入します。この即時ドレインが、AI-DLC が Codex >= 0.145.0 を求める理由です。
- **成果物監査の忠実度**: ヘッドレスの `codex exec` では、モデルがシェル heredoc でファイルを書くことが多く、`apply_patch` フックマッチャーを迂回します。`ARTIFACT_*` 行は疎になりえます。対話 TUI セッション（システムプロンプトが `apply_patch` を義務付ける）が高忠実度の監査モードです。
- **AIDLC のルール層** はワークスペースルートの `aidlc/spaces/<active-space>/memory/` にあります（手で直せる正本は一つ、どのハーネスでも同じ）。Codex にはこれらを常時取り込む仕組みがありません。エンジンがアクティブなスペースのファイルを読み、各ステップにそのルールを渡します（`config.toml` は `AIDLC_RULES_DIR` を空で出荷し、エンジンはこれを「なし」と読みます。そのため 2.11.0 からコピーしたプロジェクトは自身のツールで更新されます。以前のリリースの行が指すスペースは、次の `aidlc config` で空になります）。Codex ネイティブの `.codex/rules/` は Starlark の権限ルールで、AIDLC 方法論とは別物です。
- **ウェルカムメッセージはありません**: Claude ハーネスはセッション開始時に `settings.json` の `companyAnnouncements` からフェーズ／ステージ／スコープのオンボーディングバナーを描きます。Codex に同等はありません。セッション開始の経路はワークフロー文脈だけを注入します。
- **MCP サーバー**: Codex は `config.toml`（プロジェクトの `.codex/config.toml` または `~/.codex/config.toml`）の `[mcp_servers.<name>]` テーブルから MCP 定義を読みます。必要なサーバーはそこに足してください。出荷設定は **無し** です（Claude ハーネスは `.mcp.json` で 5 つ出荷。Codex の既定はゼロ）。

## 再生成

```bash
bun scripts/package.ts codex          # regenerate dist/codex from core/ + harness/codex/
bun scripts/package.ts --check        # build twice and byte-compare (every harness)
```

コアの `.ts` ファイルは `core/tools/` と `core/hooks/` のソースとバイト一致です（`tests/unit/t150-codex-packaging.test.ts` がピンします）。散文はパッケージャが `.codex` に置換する `{{HARNESS_DIR}}` トークンを持ちます（加えて `rules/` → `aidlc-rules/` の名前付け替え）。許された変換クラスはこれだけです。実機の通しは `tests/e2e/t-exec-codex-status.serial.test.ts` です（ゲート: `AIDLC_CODEX_EXEC_LIVE=1`）。

## 次のステップ

導入と信頼設定が済んだら、方法論の説明へ進みます。方法論はどのハーネスでも同じです。ハーネス非依存の章へ進んでください。

- [最初のワークフロー](../02-your-first-workflow.md) — 注釈付きの通し実行。
- [フェーズとステージ](../04-phases-and-stages.md) — 5 フェーズと 33 ステージ。
- [スコープ・深度・テスト戦略](../05-scopes-and-depth.md) — 作業に合う実行範囲の選び方。
- [用語集](../glossary.md) — 用語の定義。

ほかのハーネス: [Kiro で AI-DLC を動かす](kiro.md) · [Cursor で AI-DLC を動かす](cursor.md) · [ハーネス一覧](README.md)。
