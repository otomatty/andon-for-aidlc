# Kiro で AI-DLC を動かす

このページは、Kiro IDE と v3 エンジンで動く Kiro CLI（`kiro-cli --v3`）向けの Kiro（`aidlc config --harness kiro`）を扱います。Kiro CLI (V2)（`aidlc config --harness kiro-v2` で設定し、`kiro-cli --v2` で起動）は、このページの末尾の [Kiro CLI (V2)](#kiro-cli-v2) を見てください。

フレームワークのハーネスの一つです。この Kiro ランタイムは、同じ AI-DLC 方法論を [Kiro](https://kiro.dev/) の中で実行します。Kiro IDE 1.x と Kiro CLI v3 は一つのエージェントハーネスを動かし、同じ `.kiro/` ツリーを読みます。決定論的なコア — ツール、ステージファイル 33、プロトコル、ナレッジ、センサー、スコープ、ルール — はどのハーネスでもバイト共有です。違うのはシェル（スキル、エージェントの面、フック配線、起動）だけです。

ハーネス固有の導入案内は `.kiro/steering/aidlc-onboarding.md` にあり、その `inclusion: always` frontmatter で自動的に読み込まれます。ルートの `AGENTS.md` ブロックはハーネス共通で、導入済みの他のハーネスと共有します。エンジンディレクトリはそれぞれ別にする必要があります。Kiro CLI (V2) と Kiro の配布は `.kiro/` を共有できません。Kiro CLI (V2) のプロジェクトで `aidlc config --harness kiro` を実行すると、その場で `.kiro/` が Kiro の配布に切り替わります。ターミナルでは先に確認し、`--yes` を付けると切り替えます。ターミナルがない場合や `--quiet` または `--json` を指定した場合は、変更せずに `--yes` 付きのコマンドを表示します。
AI-DLC 2.11.3 以前と 2026-11-04、2026-11-05 の 2.11.4 プレビューでは、Kiro は `--harness kiro-ide`、Kiro CLI (V2) は `--harness kiro` で、`kiro-v2` は認識されません。これらのリリースでも今回のリリースでも、`--harness kiro-ide` は Kiro を指します（[ルート統合と所有](../18-install-and-lifecycle.md#ルート統合と所有)）。

> [!IMPORTANT]
> **Kiro では Claude Opus 4.8 で AI-DLC を動かしてください。** コンダクターはステージごとに、質問、成果物の生成、レビュアーの通過、ラーニングの手順、承認ゲート、という複数段の手順を回します。Opus 4.8 はこの手順を最後まで追い、どのゲートでも正しく止まります。弱いモデルは任意の段（レビュアーの通過とラーニングの手順）を飛ばし、ゲートを急ぐことがあります。ワークフローを始める前に、チャットモデルを **Claude Opus 4.8** にしてください。

## 前提条件

- **Kiro IDE 1.1.70 以降**（サインイン済み）、または **Kiro CLI 2.24.1 以降**（`kiro-cli --version`、サインイン済み）。この配布を確認した最も古いビルドです。PATH 上の `kiro-cli` がそれより古いと `/aidlc --doctor` が警告します。Kiro IDE の版は読めません。
- チャットモデルに **Claude Opus 4.8** を選ぶ（上の注を見てください）
- **bun** は、ソース／開発用の `dist/` 投影を生成または実行する場合、または版付きの手動コピーのランタイムを使う場合にだけ必要です。ネイティブ導入は自己完結です。

> [!TIP]
> ソース生成の `dist/` 導入では、IDE がフックやツールへ渡す PATH に bun がないといけません。ターミナルから開いた IDE は、そのターミナルの PATH を渡すので、そこで `bun --version` が通れば十分です。Dock やデスクトップのアイコンから開いた場合は、そうならないことがあります。フックが bun を見つけられないときは、そのようなターミナルで `bun .kiro/tools/aidlc.ts doctor` を実行してください。その `Runtime hook PATH` 行が、足すべきディレクトリと足す場所を示します。足したあとで IDE を再起動します。それまでは、そのターミナルから IDE を開いてください。

## インストール

### ネイティブチャネル（推奨）

まだ信頼していないプロジェクトフォルダで、Kiro IDE 自身のターミナルからこれらのコマンドを実行すると、Kiro はまずそのフォルダを信頼するか尋ねます。**Trust Folder & Continue** を選ぶのは、自分のプロジェクトか、中身を確認したプロジェクトだけにしてください。それ以外では **Cancel** を選びます（[初回の実行](#初回の実行) を参照）。

```bash
tmp="$(mktemp -d)"
curl -fsSL \
  https://github.com/awslabs/aidlc-workflows/releases/latest/download/install.sh \
  -o "$tmp/install.sh"
sh "$tmp/install.sh"
rm -rf "$tmp"
cd your-project
aidlc config --harness kiro
aidlc doctor
```

インストーラは、リリースのメタデータ、実行ファイル、全ハーネスのランタイムアーカイブを、公開された SHA-256 チェックサムに対して検証します。入れたランタイムに Bun、Node.js、Git は不要です。ハーネスの選択は `aidlc config` で行います。

Windows では `install.ps1` をダウンロードし、その PowerShell ウィンドウで `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force` を実行してスクリプトの実行を許可し、`& $installer` で起動します。インストール中に Kiro を開いていた場合は（Kiro 自身のターミナルでインストーラを実行した場合も含めて）、最初の `/aidlc` の前に Kiro を完全に終了してから開き直してください。Kiro は起動時の PATH を保持するので、再起動するまでは、そのフック、エージェント、ほかのターミナルは `aidlc` を見つけられません。**Developer: Reload Window** では足りません。アカウントの範囲、User PATH への自動登録、`-NoModifyPath` については [Windows でのインストール](../18-install-and-lifecycle.md#windows-powershell) を見てください。エアギャップのパッケージでは、Windows で同じ `Set-ExecutionPolicy` を実行したうえで、Unix は `install.sh --from <release-directory> --offline`、Windows は `& $installer -From <release-directory> -Offline` です。

`aidlc config` は、プロジェクトを開く前に Kiro シェルを投影します。ネイティブの `aidlc engine *` 信頼付与と、後述のコピーしたプロジェクト向けに挙げる読み取り専用および再有効化のための決まったコマンドは、コンダクター（`.kiro/agents/aidlc-aidlc.md`）の権限の中に入って出荷されます。コンダクターが仕事を渡すエージェントには、どれもそれらのコマンドが拒否されます。コンダクターからも外してあるコマンドがあります。`aidlc engine config set *` はあなたの作業の設定を変え、`aidlc engine adapter *` は IDE 自身のフックが実行する入口です。また `$`、バッククォート、`>`、`<`、`&`、`@(`、`@{`、改行を含む AI-DLC コマンドは、その一つのコマンド以上のものを実行、展開、リダイレクトしうるからです。エージェントがこれらのどれかを実行するときは、Kiro IDE がまずあなたに尋ねます。以前のリリースはこれを `.vscode/settings.json` の `kiroAgent.trustedCommands` にもマージしていましたが、Kiro IDE 1.x はもうそのキーを読まないので、そのエントリは取り除いて構いません。最初のワークフローの前に、[初回の実行](#初回の実行) に従ってください。`your-project/` を Kiro IDE で開き、フォルダを信頼してウィンドウを再読み込みし、チャットパネルのエージェントピッカーで **aidlc** を選び、`/aidlc --doctor` を実行します。Kiro CLI では、代わりにプロジェクトで `kiro-cli --v3` を実行します。`aidlc` エージェントで開きます。最初の一度、Kiro CLI 2.33.0 以降は、このワークスペースを信頼するかを尋ねます。このフォルダの中身を知っているなら **Trust, continue** を選んでください。Kiro CLI は、そのときだけフォルダのフックとエージェントを読み込みます（**Don't trust** は終了します）。

### 版付きの手動コピー（代替）

特定リリースの `aidlc-copy-runtime-X.Y.Z.tar.gz` を、[Install and Lifecycle: コピー経路](../18-install-and-lifecycle.md#コピー経路) のとおりダウンロードして展開し、`RUNTIME_ROOT` を展開した `runtime/` ディレクトリにします。

```bash
mkdir -p your-project/.kiro your-project/aidlc
# Safe on fresh installs; required over an install from v2.5.56 or earlier.
for retired_hook in \
  audit-logger block mint runtime-compile stop sync-statusline \
  enforce-approval-gate plan-approval-guard review-freeze state-transition-guard \
  terminal-command-guard rebuild-stage-graph sync-workflow-state \
  after-shell write-audit-log terminal-command
do
  rm -f \
    "your-project/.kiro/hooks/aidlc-${retired_hook}.json" \
    "your-project/.kiro/hooks/aidlc-${retired_hook}.kiro.hook"
done
rm -f \
  your-project/.kiro/agents/aidlc.json \
  your-project/.kiro/agents/aidlc-*-agent.json \
  your-project/.kiro/hooks/aidlc-*.kiro.hook
# The copy replaces .kiro/settings/cli.json; keep the project's own first.
if [ -f your-project/.kiro/settings/cli.json ] && [ ! -f your-project/cli.json.before-aidlc ]; then
  cp your-project/.kiro/settings/cli.json your-project/cli.json.before-aidlc
fi
cp -R "$RUNTIME_ROOT/kiro-ide/.kiro/." your-project/.kiro/
cp -R "$RUNTIME_ROOT/kiro-ide/aidlc/." your-project/aidlc/     # the workspace shell (spaces/default/memory) — a sibling of .kiro/, not inside it
cd your-project && bun .kiro/tools/aidlc.ts config --from "$RUNTIME_ROOT" --harness kiro
```

この方法で設定したプロジェクトを新しいリリースへ更新するときは、上のブロックを再実行しないでください。コピーをやり直すと、プラグインの選択やセットアップの回答を保存する `.kiro/tools/data/harness.json` と、コピー対象ファイルへの変更が、通知なしで上書きされます。`RUNTIME_ROOT` を新しいリリースから展開した `runtime/` ディレクトリに設定し、プロジェクトフォルダからセットアップコマンドだけを実行します。

```bash
bun .kiro/tools/aidlc.ts config --from "$RUNTIME_ROOT"
```

プラグインの選択とセットアップの回答を引き継いで、プロジェクトの AI-DLC ファイルをそのリリースに更新します。新しいリリースで配布されなくなった AI-DLC ファイルは削除され、ファイル名が表示されるので、コピーブロックの削除操作は不要です。変更した AI-DLC ファイルが更新と競合すると、何も変更せずにファイル名を表示します。`--harness` を指定しないと、プロジェクトにある一つのハーネスを更新します。Claude Code など別のハーネスもある場合は、変更せずにハーネスの指定を求めます。2.11.4 より前のリリースでも Kiro として認識される `--harness kiro-ide` を追加してください。この方法は、AI-DLC 2.11.0 以降でセットアップコマンドを実行したプロジェクトが対象です。2.11.0 で初期化するか尋ねられたら `y` と答え、新しいリリースのツールがセットアップを確認できるよう、もう一度実行します。それより前のリリースからコピーした場合やセットアップコマンドを一度も実行していない場合は、ブロック全体を実行します。そのコピーですべてのプラグインが再び有効になるので、無効にしていたものは再度無効にしてください。

最初の削除ループは v2.5.57 のフック名移行です。二番目は、古い配布が出荷していた Kiro CLI 形式のエージェント JSON と、Kiro IDE 1.x が決して実行しない IDE 0.x の `.kiro.hook` 登録を消します。上書きコピーでは廃止されたファイルは消えません。コピーは `.kiro/settings/cli.json` も置き換えます。このファイルは Kiro CLI に v3 エンジンと `aidlc` エージェントを求めます（どの Kiro CLI のリリースがそこからエンジンを読むかは、下の一覧を見てください）。このファイルは `.kiro/` の他の部分と同じく AI-DLC が管理します。出荷版と異なるコピーがあると、`aidlc config` は上書きせずに衝突で止まり、`--force` で置き換えます。自分の Kiro CLI 設定は、代わりにユーザー単位の `~/.kiro/settings/cli.json` に置いてください。Kiro CLI はそのファイルも読み、プロジェクトのファイルが優先されるのは、それが設定するキーだけです。プロジェクトが `.kiro/settings/cli.json` に設定を持っていた場合、上のブロックはそれを `cli.json.before-aidlc` として保存するので、ユーザー単位のファイルに移せます。以前の実行で保存したコピーがあれば、ブロックを再実行しても上書きしません。このブロックを実行するたびに AI-DLC の `.kiro/settings/cli.json` が入るので、以降の変更はユーザー単位のファイルに加えてください。どちらの削除も新規導入では no-op です。掃除のあと、`cp -R <src>/. <dst>/` の形は、`your-project/.kiro` が既にあってもなくても木の **中身** をコピーします。素の `cp -r "$RUNTIME_ROOT/kiro-ide/.kiro" your-project/.kiro` は、既存の `.kiro/` の中にもう一つ `.kiro` を入れ子にし、IDE は新しいファイルを見ません。

`aidlc/` ディレクトリはワークスペースシェルです。エンジンが読む、あらかじめ組んである `aidlc/spaces/default/memory/` の方法論ツリーを同梱します。`.kiro/` の **兄弟** なので、別途コピーします。ないと `/aidlc --doctor` の "workspace shell ready" 検査が落ちます。

コピーしたプロジェクトでは、`aidlc` エージェントは AI-DLC のエンジンコマンド（`bun .kiro/tools/aidlc.ts engine ...`）、そのツールスクリプト、読み取り専用のコマンド（`--verbose` の有無を問わない `doctor` と `--doctor`、`version`、`--version`、`status`、`--status`、`config --help`、`config --show` と `--json` の有無を問わない `config <section> --show`、`config <section> --help`）、検査の再有効化（`config flags --clear-bypass <switch> --yes`）を、カードなしで実行します。ネイティブ導入も、同じコマンドを `aidlc ...` としてカードなしで実行します。ほかの `config` の変更（素の `config` やガイド付きセットアップも含む）、マシンの AI-DLC 導入を変えるコマンド（`use`、`update`、`rollback`、`uninstall`、`system`）、そして `$`、バッククォート、`>`、`<`、`&`、`@(`、`@{`、改行を含む AI-DLC コマンドは、先に Kiro のカードを表示します。作業の開始依頼や計画の変更依頼にこうした文字が含まれる場合、エージェントは `aidlc/.aidlc-request-text/` にファイルを書いて、入力された文を渡します。その文のためにカードが表示されることはありません。

Bun 形のソース投影が要るフレームワーク開発者は、リポジトリを clone し、`bun install --frozen-lockfile` と `bun scripts/package.ts` を実行し、無視されるローカル `dist/kiro-ide/` 出力を代わりに使えます。

出荷の `.gitignore` は、ワークスペースのコミット／無視の分け方を持ちます。ユーザーごとのカーソル（`aidlc/active-space`、`aidlc/spaces/*/intents/active-intent`）とマシンローカルのランタイム（`aidlc/.aidlc-clone-id`、`runtime-graph.json`、センサーキャッシュ、`spaces/*/knowledge/.sources.local.json`）は未追跡のまま、共有の記録 — 方法論メモリ、状態、監査シャード、成果物 — は git に乗ります。最後の行、つまりコピーのセットアップが、それらの行と `AGENTS.md` の AI-DLC 部分を、ファイルの既存の内容のあとへ足します（プロジェクトにファイルがなければ作ります）。これで最初のワークフローの前に AI-DLC 規則が入ります。

導入が出荷するものは次です:

- `.kiro/skills/aidlc/SKILL.md` と `workflow.md` には、aidlc エージェント向けの AI-DLC の指示が入っています。エージェントは、その隣の `question-rendering.md` と `composer.md` とともに、どのチャットでも最初の行からそれらを持っているので、あなたの依頼に応じて動く前にファイルを読むことはありません。
- `.kiro/agents/aidlc-aidlc.md` — 同じコンダクターを、ワークスペースのエージェント選択に出すもの（`aidlc-*-agent.md` の専門エージェントより前に並ぶようにこの名前にしています。Kiro はエージェントをファイル名の順に並べるので、ピッカーでも `/` メニューでも `aidlc` が最初に来ます）。`invoke_sub_agent`（Kiro IDE）または `orchestrate_subagent`（Kiro CLI）で委譲します。各ペルソナを、それ自身のツールと拒否規則のもとで実行するディスパッチツールです。
- `.kiro/agents/aidlc-*-agent.md` — 委譲ペルソナ 14 体すべて。`tools:` 付与と `permissions.rules` を持ちます。委譲された呼び出しでは、Kiro はペルソナの拒否規則を強制しますが、コマンドはコンダクターの許可のもとで実行するので、各ペルソナは、デリゲートが実行してよい AI-DLC コマンドを除いて、その許可を拒否します。デリゲートは、コマンドをどう引用しても、どう空白を入れても、ワークフローを進めること、ステージの状態を変えること、インテントやスペースを切り替えたり作ったりすることはできません。Bolt の worktree を作成、マージ、破棄、復元するのは pipeline-deploy ペルソナだけです。agent-v1 JSON は出荷しません。シェルの規則は、AI-DLC 自身のコマンドと `bun --version` を確認なしで実行し、プロジェクト自身のテストやビルドのコマンドは引き続き確認を求めます。
- `.kiro/settings/cli.json` — `"chat.agentEngine": "v3"` と `"chat.defaultAgent": "aidlc"` を設定します。Kiro CLI の v2 エンジンは `.kiro/hooks/` の登録をどれも実行せず、フックはそれを内側から検出できないので、Kiro CLI は `kiro-cli --v3` で始めてください。Kiro CLI 2.33.0 は、エンジンをコマンドラインか、あなた自身の Kiro CLI 設定からしか取りません。プロジェクトファイルのエンジン値は無視し、`kiro-cli settings --workspace chat.agentEngine` を拒否します。Kiro CLI 2.24.1 から 2.32.x は、このファイルからエンジンを読みます。Kiro IDE はこのファイルを読みません。`kiro-cli acp` はその `chat.defaultAgent` を読みますが、エンジンの値は読まないので、ACP クライアントは `kiro-cli acp --agent-engine v3` を起動し、`initialize` リクエストで `clientCapabilities._meta.kiro.hooks` を `{ enabled: true, v2: true }` と宣言する必要があります。そうしないと、セッションはフックを一つも実行しません（[Kiro CLI のフックが動かない](../15-troubleshooting.md#kiro-cli-のフックが動かない) を参照）。
- `.kiro/steering/aidlc-active-memory.md`: コンダクターと委譲エージェントのために、アクティブスペースのメモリ本文を運ぶ、常に読み込まれる steering。AI-DLC がチャットごとに `aidlc/spaces/<active-space>/memory/` から書き出し、git の外に置きます。編集するのはメモリファイルで、このファイルではありません。チャットは始めたときのコピーを保つので、メモリを編集したあとは、新しいチャットを始めるまで、ステージのルールが各ステップと一緒に届きます。
- `.kiro/steering/aidlc-onboarding.md` — 常に読み込まれる、ハーネスの設定とコマンド。
- `.kiro/hooks/aidlc-*.json` — Kiro の v2 フック形式のフレームワークフック。どちらの面もセッション開始時にこれらを登録します。Kiro IDE では Agent Hooks パネルに出ます。そこで一つを off にすると、そのファイルに `"enabled": false` が書き込まれます。この状態でコミットすると、同じパネルを持たない Kiro CLI でも無効になります。`/aidlc --doctor` はそれを報告し、次の AI-DLC の手順は変更ごとに一度それを伝えます。`aidlc-record-human-turn` が off の間は、承認時には、Kiro IDE なら Agent Hooks で再び有効にするよう案内します。Kiro CLI なら、そのファイルで `"enabled": false` を `true` に変え、Kiro を終了してフォルダ内で `kiro-cli --v3` を再起動するよう案内します。ファイルはセッション開始時に読み込まれます。AI-DLC がフックをあなたの代わりに on に戻すことはありません。IDE 0.x の `.kiro.hook` 形式はもう出荷しません。Kiro IDE 1.x はそれを決して実行しません。

## 初回の実行

Kiro IDE がフォルダのフックを実行し、その `aidlc` エージェントを読み込むのは、フォルダを信頼してウィンドウを再読み込みしたあとだけです。信頼していないフォルダは Restricted Mode で開きます。ウィンドウの上部にバナーが出て、ステータスバーに "Restricted Mode" と表示されます。それまでは AI-DLC のフックは動かず、`aidlc` エージェントはエージェントピッカーに出ず、最初の承認の質問はあなたの返答を見られません。

信頼するのは、中身を知っているフォルダだけにしてください。自分のプロジェクトか、確認したプロジェクトです。信頼すると、フォルダの `.kiro` のフックがあなたのマシンでコマンドを実行できるようになるので、他人のプロジェクトは確認が済むまで Restricted Mode のままにしてください。

Kiro はこの信頼をもっと早く求めることがあります。信頼する前にそのフォルダで Kiro IDE のターミナルを開くと（たとえばそこで `aidlc config` を実行するため）、Kiro はまず "Do you trust the authors of the files in this folder?" と尋ねます。知っているフォルダなら **Trust Folder & Continue** を選びます。手順 1 と同じように信頼され、`aidlc config` が終わったら、手順 2 から続けてウィンドウを再読み込みします。それ以外では **Cancel** を選びます。

1. `your-project/` を Kiro IDE で開きます。ウィンドウの上部に Restricted Mode のバナーが出ていて、フォルダの中身を知っているなら、バナーの **Manage** を選び、開いた Workspace Trust ページで **Trust** を選びます。
2. コマンドパレット（Ctrl+Shift+P、macOS では Cmd+Shift+P）を開き、**Developer: Reload Window** を実行します。
3. チャットパネルのエージェントピッカーで **aidlc** エージェントを選びます（[Kiro IDE のチャットで AI-DLC を始める](#kiro-ide-のチャットで-ai-dlc-を始める) を参照）。
4. チャットで `/aidlc --doctor` を実行してセットアップを確認し、`/aidlc <description>` でワークフローを始めます。

Kiro CLI では、`your-project/` で `kiro-cli --v3` を始めます。Kiro がこのワークスペースを信頼するかを尋ね、このフォルダの中身を知っているなら、**Trust, continue** を選んでください。それから手順 4 へ進みます。

Kiro CLI 2.24.1 以降が PATH にあり、Kiro IDE の外（IDE のターミナルの外）でセットアップを実行すると、Kiro CLI の手順が先に案内され、そのあとに Kiro IDE の手順が表示されます。doctor の "AIDLC hooks have not run in this project yet" の修正案内も同じ順です。

`kiro-cli` が PATH にあるときは、セットアップは Kiro CLI のセッションモデルも提案し、あなた個人の Kiro 設定（`~/.kiro/settings/cli.json`）に保存します。これは Kiro CLI の設定です。Kiro IDE は自身のモデルピッカーで選んだモデルを使います。この行でセットアップが保存するのはモデルだけで、effort は保存せず、Kiro auto より優先して勧めるモデルはありません。Enter は Kiro auto のままにし、Kiro IDE 自身のターミナルでは推奨セットアップは尋ねず、Kiro auto のもとでは各ホストがどこでモデルを選ぶかを伝えます（Customize は手順 2 で引き続き尋ねます）。後から保存するには `aidlc config models --session-model <id>` を使います。

チャットメッセージを送ったあとで doctor が "AIDLC hooks have not run in this project yet" と報告するときは、手順 1 から 3 を繰り返してください。[トラブルシュート: Kiro IDE のフックが動かない](../15-troubleshooting.md#kiro-ide-のフックが動かない) を見てください。

## 使い方

Claude Code ハーネスと同じです。`/aidlc <description>` でワークフローを始め、`/aidlc --status` が位置を出し、`/aidlc --doctor`、`--stage`、`--phase`、`--depth`、`--test-strategy`、`--config [section]` もすべて動きます。ステージごと（`/aidlc-domain-design`）とスコープごと（`/aidlc-feature`）のランナースキルも入っています。出荷のシェルがワークスペースの足場を組み、最初の `/aidlc` で AI-DLC が最初のインテントを自動作成します。

### Kiro IDE のチャットで AI-DLC を始める

Kiro IDE は、新しいチャットをいつも自身の **Default** エージェントで始めます。`aidlc` ではありません。`.kiro/settings/cli.json` の `"chat.defaultAgent": "aidlc"` の行は Kiro CLI の設定で、`aidlc` を `kiro-cli` セッションの既定エージェントにするだけです。Kiro IDE はそのファイルを読みません。なので Kiro IDE の新しいチャットではそのたびに:

1. チャットパネルのエージェントピッカーを開き、**aidlc** を選びます（そこに並ぶ AI-DLC のエージェントの最初のもの。説明は "AI-DLC. Choose this agent in the agent picker" で始まります）。このエージェントを使うと、AI-DLC のコマンドが確認なしで実行され、AI-DLC が専門エージェントを呼び出せます。チャットの開始時点で AI-DLC の指示を持っているため、最初の入力に応じて動く前にファイルを読む必要もありません。
2. 依頼全体を入力してから Enter を押します。たとえば `/aidlc --doctor` や `/aidlc build a to-do app` です。素の `/aidlc` も動きます。`/` メニューが開いている間に Enter を押すと、行はメニューの最初の項目、つまり `/aidlc` そのものに補完され、次の Enter でそれが送られます。
3. `/` メニューから `aidlc` を選んでも、チャットが使うエージェントは変わりません。チャットがまだ **Default** のままなら、最初の依頼に対する AI-DLC の最初の動きはそれ自身のコマンドで、Kiro はその承認を求め、Kiro の **Approve for me** モードが on の場合を除き、その後も実行するコマンドごとに承認を求めます。それを避けるには、先にエージェントピッカーで **aidlc** を選んでください（手順 1）。**Default**（または **Default v2**）では、`/aidlc` の依頼を入力したとき、すでに Kiro の承認カードのどれかで AI-DLC のコマンドに **Always allow** を選んでいない場合で、Approve for me も off なら、AI-DLC はチャットでこれを一度伝えます。`/` メニューの `aidlc-...-agent` の項目は、ワークフロー中に AI-DLC が呼び込む専門エージェントで、自分で始めるものではありません。

`aidlc` エージェントを選んでいれば、"start an AI-DLC workflow for a to-do app" や "continue my AI-DLC workflow" のように普通の言葉で頼むこともできます。Kiro のウェルカムパネル（Spec、Plan、Bug Fix、Quick Spec）は Kiro 自身のワークフローを並べたもので、AI-DLC はそこに出ません。上のとおりチャットから始めてください。

### Supervised、Autopilot、Approve for me

Kiro IDE のチャットボックスの右下にある **Autopilot** スイッチ（**Settings > Agent > Agent Autonomy** にもあります）は、エージェントの操作について Kiro 自身がどのくらい承認を求めるかを決めます。**Approve for me** を選べるチャット（Kiro IDE 1.4.154 以降）では、同じ場所に **Supervised**、**Accept file changes**（旧 Autopilot）、**Approve for me** の 3 モードを選ぶメニューが出ます。ワークフローの途中でもいつでも切り替えられます。AI-DLC が止まるチェックポイントはどのモードでも同じです。

- **Supervised**（スイッチ off）では、ファイルを変更したターンのたびに **Review changes** が表示され、**Accept** か **Reject** を選ぶまで Kiro が待ちます。AI-DLC は質問、ステージ文書、計画をファイルに置くので、AI-DLC 自身の質問に加えてこのカードが何度も出ます。
- **Accept file changes**（スイッチ表示の場合は **Autopilot** を on）では、ファイルの変更はカードなしで適用されます。変更はチャットの **View changes** で確認できます。
- **Approve for me** でも、ファイルの変更はカードなしで適用されます。コマンドなどの操作では、あなたと AI-DLC が設定した拒否・確認・許可のルールが先に適用されます。AI-DLC のルールが拒否や確認を指定する操作は、ほかのモードと同様に拒否または確認されます。ルールで判断が決まらない場合は Kiro のモデルが判断し、安全と判断した操作は承認し、安全でないと判断した操作はブロックし、判断がつかない場合は確認を求めます。
- Kiro CLI 2.36 以降の v3 エンジンでこの選択肢が表示される場合は、`/permissions` → **Policies** で選べます。**approve for me** の動作は Kiro IDE と同じです。選択はプロジェクトごとに保存され、on の間はステータスラインに **approve for me** が表示されます。
- Supervised と Accept file changes（Autopilot）では、プロジェクトのテスト、`git push`、再帰的な削除など、`aidlc` エージェントがまだ許可していないコマンドに Kiro が **Allow** を求めます。あなた自身のコマンドには AI-DLC のルールが適用されないので、一度 **Always allow** を選ぶと、Kiro はリダイレクトや連結も含めて記憶します。
- どのモードでも、AI-DLC 自身のコマンドにリダイレクト、連結、置換（`>`、`&&`、`$(...)`）が含まれる場合は確認を求めます。許可済みの AI-DLC コマンドに別の処理を付け足せないようにするためです。意図的に許可対象から外している 2 つの AI-DLC コマンドも確認を求めます（[ネイティブチャネル](#ネイティブチャネル推奨) を参照）。
- Kiro CLI の v3 エンジンでは、並行ビルドのワーカーやレビュアーからの確認が "tool approval pending" の枠にまとめられます。(f) **Approve all pending and auto-approve future subagent requests** を選ぶと、後から始まるレビュアーも含め、要求した操作を確認なしで実行できます。Kiro CLI 3.1.0 では、AI-DLC の質問に答えたあとなど、同じチャットでその枠が再び出ることがあります。その場合は (f) をもう一度選べます。メインチャットからの要求は引き続き確認を求め、Kiro は (f) の設定を書き込みません。
- v3 エンジンの Kiro CLI 3.1.0 では、メインチャットがあなた自身のコマンドの承認を求めるカードに **Always allow** はありません。代わりに **Allow once** と **Create allow rule to approve future similar actions** が表示されます。Kiro が最初に提案するルールは、そのコマンドに対する **exact match · session** です。選ぶと同じコマンドを次回からカードなしで実行できます。別のテストファイルを指定するなど、引数の異なるコマンドには適用されません。

どのモードでも、AI-DLC は各質問、すべての承認ゲート、計画承認が有効なときの Code Generation の **Approve Plan** で止まり、入力した返答を待ちます。計画承認は express と poc を除く同梱スコープですべて既定で有効で、利用者が切り替えられます（[計画承認](../13-customization.md#計画承認plan-approval) を参照）。Kiro のモードでこれらのチェックポイントを飛ばすことはできません。AI-DLC のフックはどのモードでも動きます。計画が承認されるまで、または計画承認が off の場合は AI-DLC が確認なしで計画をビルドすると記録するまで、フックがコードの変更を拒否します。AI-DLC が回答や承認を受け付けるのは、質問に返答を入力したあとです。定型の承認を飛ばすには、AI-DLC の Construction で **Continue automatically** を選びます（[最初のワークフロー](../02-your-first-workflow.md#コンストラクションフェーズ-construction) を参照）。Kiro の Accept file changes や Approve for me では、この承認は省略されません。

最初のワークフローや、一つひとつの変更が重要なコードでファイルの変更をその場で確認したいときは、Supervised を使ってください。クリックを減らしたいときは Accept file changes（Autopilot）を使います。AI-DLC のチェックポイントには引き続きすべてチャットで答え、変更は後から確認できます。Approve for me では、コマンドの承認も Kiro のモデルに任せられます。モデルが判断できない操作や、利用者または AI-DLC のルールが確認を求める操作については、引き続き確認が表示されます。

### チャットがいっぱいになってきたら

Kiro はチャットがどれだけいっぱいかをあなたに表示しますが、作業中の AI-DLC にはその数値を渡しません。Kiro IDE と Kiro CLI の v3 エンジンは、チャットが 80% に達すると自分でチャットを要約し、それ以降エージェントはその要約をもとに作業します。AI-DLC は Kiro 自身のチャットの記録（`~/.kiro/sessions/`、読み取りのみ）を読み、Kiro がチャットを要約したあとの最初の承認の質問または Unit チェックポイントで、そのことを一行で伝え、一時停止して新しいチャットで続けることを提案します。Kiro の自動コンパクションを off にしている場合は、チャットが 80% いっぱいになった時点で同じ提案が出ます。作業の最初のターンですでに半分以上に達し、そのときと同じモデルを使い続けている場合は、同じモデルで新しいチャットを始めても、開始時点で同程度まで埋まります。その場合は新規チャットを提案せず、そのことを伝えます。決めるのはあなたの答えです。ひとりでに一時停止することはなく、その一行は一つのチャットで一度だけ出ます。

この一行が出ないのは、ステージの途中（どのみち尋ねられる質問と一緒にしか出ません）、このマシンに記録がないチャット、そして Kiro の更新で Kiro のチャットの記録方法が変わった場合です。Kiro IDE で一つのウィンドウに AI-DLC のチャットを二つ開いているときは、最後に始まったチャットについて伝えることがあります。いつでも同じことを手で行えます。

1. ステージの境界で止めます。承認し、同じ返答の中でいったんここで止めたいと伝えるか、`/aidlc park` と入力します。`/aidlc --status` は `Paused at <stage> (you stopped it); pick it back up with /aidlc --resume` と表示するようになります。
2. 新しいチャットを始めます。Kiro IDE では、新しいチャットを開いてエージェントピッカーで **aidlc** を選びます（新しいチャットは Kiro の Default エージェントで始まります。[Kiro IDE のチャットで AI-DLC を始める](#kiro-ide-のチャットで-ai-dlc-を始める) を参照）。Kiro CLI では `/chat new` と入力します。
3. `/aidlc --resume` と入力します。`/aidlc --status` はもう Paused と表示しません。

古いチャットで話し合ったものの、ファイルに書かなかったことは引き継がれません。だからステージの終わりが最適なタイミングです（[ワークフロー途中でのモデル変更](../11-session-management.md#ワークフロー途中でのモデル変更) を参照）。

## Kiro でのフックの動き

Kiro IDE と Kiro CLI v3 は、v2 フック JSON ファイル（`{"version":"v1","hooks":[{name,trigger,matcher,action}]}`、PascalCase のトリガー）を `.kiro/hooks/` の下で登録します（エージェント JSON の中に `hooks` ブロックを持つ Kiro CLI (V2) の配布とは別の仕組みです）。ネイティブのフックコマンドは `aidlc engine adapter kiro-ide` 経由です。ソース／開発コピーは、投影した `aidlc-kiro-adapter.ts` シム経由です。どちらも IDE イベントを、共有コアフックが期待する形へ正規化します。Kiro のどのツールが書き込み、シェル、委譲、読み取りなのかは、アダプタの隣にある一つの表 `aidlc-kiro-tool-names.ts` で決めます。アダプタはそれを読みます。フック登録は手書きの JSON で、そのマッチャーは同じシェル、委譲、監査対象の書き込みの名前を並べます。

Kiro IDE 1.x と Kiro CLI v3 はフック文脈を **stdin の JSON** で渡します（snake_case: `{ session_id, tool_name, tool_input, tool_response }`。古い 0.12 ビルドは代わりに `USER_PROMPT` 環境変数へ camelCase 相当を載せます。アダプタは両方受けます）。以前のビルドは PostToolUse の write／shell のツール入力を空のままにしていたので、入力にパスがないときは、アダプタが書いたパスを結果テキストから復元し、監査末尾のフック（`rebuild-stage-graph`、`sync-workflow-state`）は監査証跡から実行されます。グラフ再構築の経路はシェル結果とセッション識別情報も残すので、成功した `intent-create` が呼び出したセッションに結び付きます。新しいイベントは正確な `session_id` を持ち、レガシー経路は計測した `VSCODE_IPC_HOOK`／`VSCODE_PID` 環境から安定したホストインスタンス識別情報を導き、SessionStart で保持します。新しい Stop も同様にイベントローカルの `session_id` を優先するので、インテントを作成または選択したあと、並行する別のチャットが、そのチャットの引き渡しを消費することはありません。レガシーの agentStop は保持した識別情報へ落ちます。後の 1.x ビルドは一部の PreToolUse と委譲入力を埋めます。アダプタはその欄を残します。Windows では、決定論的ユーティリティがこれらの連携箇所を使い、IDE のシェル結果輸送を避けます。送信プロンプトを出すビルドは UserPromptSubmit でユーティリティを実行し、1.0.242 のようにプロンプト欄が空のビルドは、正確な `execute_pwsh` PreToolUse コマンドへ落ちます。ユーティリティはターンにつき一度実行され、UTF-8 テキストは端末プロトコル／制御バイト無しで中継し、重複するシェル呼び出しは拒否します。新しいチャットはターンと出力状態を `session_id` ごとに持ちます。セッション識別情報のない文脈は、レガシー互換用の領域を 1 つ使います。1.0 より前の camelCase ペイロードは、同じフォールバックを `toolArgs.command` 経由で取ります。生のプロンプト本文は、より新しい世代向けの互換形式だけです。

ペイロード取得は **ペイロード依存の対象にゲート** します（`audit-and-sensors`、`log-subagent`、`plan-approval-guard`、`rebuild-stage-graph`、`review-freeze`、`state-transition-guard`、そしてそれらを実行する `guard-tool-call`、`person-message`、`after-shell` のカード）、端末コマンドの連携箇所、それに新しい `session_id` のための `session-start` と `continue-workflow`、正確な承認応答のための `record-human-turn`。空でない `USER_PROMPT` は 0.12 ビルドで直ちに消費します（stdin を開いて一度も書かないため）。それ以外はアダプタが 1.x の stdin 経路を Kiro が閉じるまで読むので、混み合ったマシンで遅れて渡されたメッセージも丸ごと記録されます。閉じない経路には 60 秒の安全上限があります。何も届かなかったときは、あなたのターンは記録されず（あなたが何も入力しなかったと記録するものはありません）、エージェントは、このチャットの最後のメッセージが AI-DLC の記録に届かなかったので、それが質問の一つへの回答だったなら、その質問をもう一度尋ねられる、と伝えるよう指示されます。ほかの対象はどちらの経路にも触れず、ゼロ遅延の道を保ちます。

| フック | トリガー（マッチャー） | 目的 |
|------|-------------------|---------|
| `aidlc-session-start` | `SessionStart` | 新しいセッションが最初のプロンプトを受け取ったときに、ワークフロー再開の文脈を注入する（両面とも。既存セッションの再開では発火しない）。Kiro IDE 1.1.14 は新しいチャットで SessionStart フックを実行しないので、代わりに `aidlc-record-human-turn` がこの仕事をする |
| `aidlc-record-human-turn` | `UserPromptSubmit` | メッセージごとにカード一枚。まず直前の書き込みやコマンドが残した作業を済ませ（下の「書き込みのあと」と「コマンドのあと」の 2 行）、次にプロンプトごとに人のターンのイベントを記録し（人の存在ゲート）、さらにプロンプト本文があるとき、コマンドを入力したチャットのために、status、doctor、help、ナビゲーションなどの端末ユーティリティをモデルより先に実行する。最後に見たチャット以外のチャット、またはまだ始まっていないチャットからのプロンプトは、`aidlc-session-start` と同じように、まずそのチャットのセッションを始めるので、そのチャットは自分の `AIDLC Runtime Session:` 行か再開の文脈を受け取る。Kiro が自分で作るプロンプト（Workflows のステップのブリーフ、ワークフローが終わったという通知）はあなたのターンとして数えない。`HOST_TURN` として記録し、セッションを始めず、質問にも答えない |
| `aidlc-continue-workflow` | `Stop` | 転送ループの監査（advisory のみ。IDE の Stop トリガーはブロックできない — 強制はコンダクター自身の Stop プロトコルに頼る） |
| `aidlc-guard-tool-call` | `PreToolUse`（読み取りを除くすべてのツール） | カード一枚。まず直前の書き込みやコマンドが残した作業を済ませ（下の「書き込みのあと」と「コマンドのあと」の行）、次に下の 4 つの検査を、同じ呼び出しに対してこの順で実行する。各検査は横に書いたツールに対してだけ動く。一つが拒否しても全検査が動き、どれか一つでも拒否すれば呼び出しは拒否され、理由はそれぞれ一度ずつ示す。読み取り（`read_file`、`list_directory`、検索）はカードなしで動く。承認に答えることも、ワークスペースを変えることもできないため。補助エージェントが答えを返す呼び出し（`subagent_response`）もカードなしで動く。検査されるのは、その答えに基づいて動く呼び出しの方 |
| `plan-approval-guard` | `aidlc-guard-tool-call` の中（読み取りを除くすべてのツール） | 引数があるときは、対象を正確に分類して Code Generation Plan Approval を強制する。シェルツールは IDE の 3 つの名前すべてで認識する。`execute_bash`、`execute_pwsh`（Windows）、`shell`。それぞれ共有ガードへ `Bash` として転送し、レガシー復旧も同じ経路。アクティブなワークフローがないときは、どのシェル呼び出しも拒否しない。`execute_pwsh` は PowerShell として扱うので、計画が承認待ちの間も、読み取り専用のコマンドレット（`Get-Content`、`Select-Object`、`ConvertFrom-Json` など）、`2>$null`、`aidlc.cmd` やインストールしたエンジンのフルパスは動く。`Out-File`、`Set-Content`、`Add-Content`、`Tee-Object`、ファイルへの `>` は動かない。引数のないレガシーペイロードでは、このフックに関する限り、計測した `fs_write`/`str_replace` の計画質問書き込みだけを許す。`review-freeze` と `state-transition-guard` がそうした書き込みを拒否するので、実際には実行されない。PostToolUse は黙る。0.12 がその出力を捨てるから。呼び出した Code Generation の `next`／最後の `continue` ディレクティブが、保護された選択能力を 1 つ持つ。復旧は、まず平易な復旧の質問へのその人の「はい」が要り、それはエージェントが記録する。別の生きている窓は開始できない。所有者 PID が落ちたあと、または IPC だけのエンドポイントが消えたあとは、代わりの窓が復旧できる。引き継ぎは、チャレンジを回す前に古い応答証拠を消す。書き込み前に途切れた窓は、PostToolUse が走らなくても復旧ラッチのまま。確定の `toolSuccess:false` か、認識できる失敗の散文なら、変更がないのでラッチを外す。不明な結果はラッチしたまま。アダプタが持つ復旧は、人への質問は残し、再発行が成功したあとに違反／窓の状態だけを消す。`UserPromptSubmit` は正確な復旧／承認ラベルを出せるが、開示も譲渡もしない。未知の変更者はフェイルクローズ。共有ファイルと監査に平文の秘密は残らない。 |
| `review-freeze` | `aidlc-guard-tool-call` の中（書き込みとシェル） | 新しい終端レビューの受領記録がステージのレビュー済み出力を覆っている間、ゲートの前に、その出力への書き込みやシェルによる変更を拒否する。書き込みツールは対象パス付きの Write/Edit として、シェルツールは Bash として、チャットのセッションと一緒に共有フックへ届く。委譲されたエージェント自身の書き込みも同じように判断する。`execute_pwsh` のコマンドは、ここでも `state-transition-guard` でも PowerShell として読む（バックスラッシュのパス、`Set-Location`）。入力を読めない呼び出し（Kiro IDE 1.1.70 や Kiro CLI 2.24.1 より古いビルドは引数なしで送ることがある）は、ワークフローの内外を問わず、`AIDLC_DISABLE_REVIEW_FREEZE_HOOK=1` でも、フックが動く前に拒否され、対応ビルドを示す行が出る。 |
| `state-transition-guard` | `aidlc-guard-tool-call` の中（書き込みとシェル） | AIDLC のフック、セッション制御、ランタイム記録、監査証跡へのツール呼び出しによる書き込みを拒否する。`aidlc-state.ts` のライフサイクル動詞の直接実行は state ツール自身が拒否し、`aidlc-orchestrate.ts report` を案内する。Kiro IDE は呼び出しに委譲エージェントの名前を付けないので、デリゲートの呼び出しにはコンダクターの規則が適用される。入力を読めない呼び出しは、`review-freeze` と同じように拒否する。 |
| `terminal-command-guard` | `aidlc-guard-tool-call` の中（`execute_bash\|execute_pwsh\|shell`） | プロンプトが空の IDE 版向けフォールバック。分類したユーティリティを一度実行し、重複する Windows シェル呼び出しを拒否する。あるチャットのターンで端末コマンドが実行されたあとは、同じターンのそのチャットのほかのシェル呼び出しも、何を実行するものであれ拒否する（ペイロードが名指すチャットについて）。そのため `/aidlc --status` のターンが次のステージを渡すことはない。Windows では、cmd.exe が分割してしまう値を持つ `aidlc` コマンドも拒否する（下の Windows の引用符の行を参照）。どのシェルでも、返答がファイルへ向かう AI-DLC エンジンコマンド（`>`、`>>`、または `Out-File`、`Set-Content`、`Add-Content`、`Tee-Object`、`tee` へのパイプ）を拒否するので、エージェントはそれを単独で実行し、Kiro が丸ごと返す結果から返答を読む。エージェントが返答を結果から外してパイプしたり取り込んだりする手順コマンド（`orchestrate next` や `continue`）（任意のプログラムへのパイプ、`$(...)`、`$x = ...`、捨てられたストリーム）は拒否しない。次のカードが、そのチャットがその手順の規則を渡されたことを忘れるので、エージェントの次の手順がそれを再び運ぶ |
| 書き込みのあと（`fs_write\|str_replace\|fs_append`） | カードなし: 次のカードが行う | 成果物の作成／更新を記録し、当たるセンサーを発火する。`aidlc-guard-tool-call` は、通した書き込みが対象とするファイルを書き留める。どのみち動く次のカード（次のガード、あなたの次のメッセージ、またはターンの終わり）が、ファイルが変わっていれば、ほかの何よりも先に、その書き込みのチャットとともにそれを記録する。ファイルを元のままにした書き込みは何も記録しない |
| `aidlc-log-subagent` | `PostToolUse` (`^(?!subagent_response$)(subagent_.+\|invoke_sub_agent\|orchestrate_subagent)$`) | デリゲートの識別情報付きで `SUBAGENT_COMPLETED` を記録する。`orchestrate_subagent` パイプラインではステージごとに 1 行。マッチャーは広く、どのデリゲート名もアダプタに届く。補助の `subagent_response` シェルは除外し、アダプタはほかのすべての入口でもそれを落とす。各デリゲートが送られたという記録（`SUBAGENT_DISPATCHED`）は、ガードのカードが呼び出しを通した時点で書く |
| コマンドのあと（`execute_bash\|execute_pwsh\|shell`） | カードなし: 次のカードが行う | 下の 2 つのフックを、この順に、コマンドごとに一度、どのみち動く次のカードがその中のほかの何よりも先に実行する。コマンドが新しい作業を作ったときは、再構築がその名前を受け取るので、それを実行したチャットがその作業に加わる |
| `rebuild-stage-graph` | コマンドのあと | ランタイムグラフを再コンパイルする（監査末尾でゲート） |
| `sync-workflow-state` | コマンドのあと | 監査の最新 `STAGE_STARTED` から `Current Stage` を進行方向にのみ同期する（IDE はパースする task ペイロードを出さない）。その開始のあとに Unit を開き直したときは、`Current Stage` を開き直しが置いた場所のままにする |

`aidlc-session-end` には **登録がありません**。Kiro の `Stop` トリガーは、どちらの面でも会話の閉じではなく、アシスタントターンの終わりごとに発火するので、登録すると同じセッションのプロンプト間に偽の `SESSION_ENDED` が付きます。Kiro が本物のセッション終了イベントを出すまで、`SESSION_ENDED` は記録されません。

これらの登録のどれかが動くたびに、Kiro は "Run Command Hook" のカードを出します。ファイル変更、コマンド、別エージェントへの引き渡しの前に一枚、そのあとはなし、読み取りや補助エージェントが答えを返すときはなし、送るメッセージごとに一枚、各ターンの終わりに一枚（そのターンの最後の書き込みやコマンドも済ませます）、補助エージェントが終わったときに一枚です。フックファイルが古いプロジェクトでは、`config` が更新するまで、書き込みのあとのカード、コマンドのあとのカード、メッセージごとの二枚目のカードが残ります。更新すると `aidlc-write-audit-log.json`、`aidlc-after-shell.json`、`aidlc-terminal-command.json` が取り除かれます。

### フックのデバッグ

フックの動きが想定と違うときは、デバッグログを付けてください。各フックが判断経路（どのゲートを通ったか、解決したパス、なぜ抜けたか）を `<record>/.aidlc-engine/hooks-health/hook-debug.log` に追記します。**既定はオフ** です。通常の実行ではログは書かれず、オーバーヘッドもありません。付け方は 2 つ。どちらでも動きます。

- **ファイルシステムのマーカー（Kiro IDE ではいちばん簡単）:** プロジェクトで `touch aidlc/.aidlc-hook-debug`（PowerShell では `New-Item -ItemType File aidlc/.aidlc-hook-debug`）。次のフック発火から効きます。IDE の再起動は不要です。`rm aidlc/.aidlc-hook-debug` でオフに戻ります。
- **環境変数:** `export AIDLC_HOOK_DEBUG=1`。フックが見るのは IDE が起動したときの環境なので、IDE を終了し、変数を export したターミナルから開き直してください。Windows では、代わりに PowerShell でユーザー変数として設定します。`[Environment]::SetEnvironmentVariable("AIDLC_HOOK_DEBUG", "1", "User")` のあと、IDE を終了して開き直します（オフにするには `"1"` の代わりに `$null` で再実行します）。

## Kiro で違うところ

| 領域 | Claude Code | Kiro IDE と Kiro CLI |
|------|-------------|----------|
| フック登録 | `settings.json` の `hooks` ブロック | `.kiro/hooks/aidlc-*.json` の v2 フックファイル（Kiro IDE 1.x、Kiro CLI v3 エンジン） |
| ゲートと質問 | `AskUserQuestion` ウィジェット | 番号付きの散文選択肢（番号で返す）。正本は `[Answer]:` タグ付きの questions ファイル |
| ステータスライン | 今のステージ + モデル + コンテキスト % | ない。`/aidlc --status` と、各ゲートの進捗行を使う。いっぱいになってきたチャットについては [チャットがいっぱいになってきたら](#チャットがいっぱいになってきたら) を参照 |
| ディスパッチステージ（2.1 パイプライン、2.2 サブエージェント、2.4 モブ、3.5 サブエージェント） | `Task` ツール | `invoke_sub_agent`（Kiro IDE）または `orchestrate_subagent`（Kiro CLI）→ Markdown ペルソナ 14 体すべて。それぞれ自身の frontmatter の `tools:` と拒否規則、およびコンダクターのコマンド許可のもとで動く |
| Construction スウォーム | 並行 `Task` フロア、任意の ultracode Workflow | サブエージェントの fan-out だけ。`AIDLC_USE_SWARM=1` は no-op と告知する |
| セッション監査イベント | `SESSION_STARTED/RESUMED/ENDED`、`SESSION_COMPACTED` | 新しいセッションが最初のプロンプトを受け取ったときの `SESSION_STARTED`、Kiro IDE ではプロンプトが以前のチャットへ戻ったときの `SESSION_RESUMED`（本物のセッション終了トリガーがないので `SESSION_ENDED` はない。コンパクション前イベントもない） |
| MCP サーバー | 5 つ出荷（`.mcp.json`: `context7` + AWS 系 4 つ） | 同梱なし。AI-DLC 自身のチャット、14 体の委譲ペルソナ、プラグインが加えるエージェントは、ワークスペースとユーザーの `.kiro/settings/mcp.json` にあるすべてのサーバーを使え、各呼び出しはまずあなたに尋ねる（Kiro CLI ではペルソナの 2 手目から）。 |
| Windows で記録されるテキスト中の引用符 | 入力したとおりに記録 | Kiro IDE はエージェントのコマンドを Windows PowerShell 5.1 で実行する。これは空の引数を落とし、値の中の二重引用符を `\"` と書かない限り取り除く。エージェントは引用符をその形で書くので、回答やフィードバックは引用符付きで記録される。`&`、`<`、`>`、`^`、パイプ記号も含む値は、代わりに内側を単一引用符にして書く。`aidlc` コマンドは cmd.exe を通して動き、cmd.exe はそれらの文字に反応してしまうから。フックは、そうした文字が引用符の外で cmd.exe に届くコマンドを拒否する。それでも質問や回答が二つに分かれて届いたときは、AI-DLC はそれを記録せず、渡し方を伝えるので、監査証跡にその一部だけが残ることはない |
| ワークフロー途中でガード、要約確認、計画承認を無効にする | 自分の言葉で頼めばエージェントが設定コマンドを実行する。またはチャットで切り替えを入力する（例: `/aidlc config set summary-confirmation off`） | 同じ。ただし、フックに空のメッセージを渡す Kiro IDE ビルド（1.0.242 など）は設定コマンドも拒否する。その場合、要約確認と計画承認については、拒否が示すターミナルコマンドを実行すると、今動いている作業も含めすべての作業で今すぐ無効になる（ネイティブ導入では `aidlc config flags --bypass AIDLC_DISABLE_SUMMARY_CONFIRMATION --local --yes` または `--bypass AIDLC_DISABLE_PLAN_APPROVAL_GUARD`。`--clear-bypass` で再び有効になる）。他のガードについては、Kiro IDE を更新して切り替えを入力する |

それ以外 — 状態機械、監査証跡、インテントごとのレコードディレクトリ（`aidlc/spaces/<space>/intents/<YYMMDD>-<label>/`）の下の成果物、ラーニングの手順、センサー、スコープ、深度／テスト戦略 — は同じコアを使うため、同じ動作です。ネイティブ導入は `aidlc` 経由で配送し、ソースコピーは `.kiro/tools/` の対応ツールを実行します。

プロジェクトの `aidlc/` ワークスペースはハーネス非依存です。ハーネス間の移動（または両方を並べて実行すること）は、対応はしていますが未テストです。アクティブなワークフローがある状態で衝突するハーネス導入を見つけると、`/aidlc --doctor` が警告します。

### Unit のレビュアーはその Unit だけを読む

Unit のレビューの間、レビュアーはその Unit のファイルと、渡された共有コントラクトだけを読むことになっています。Claude Code やほかのハーネスでは、フックがそれを守らせます。Kiro ではレビュアーの読み取りをフックが見分けられないので、代わりに Kiro がレビュアーにそれを守らせます。Unit のレビューごとに、AI-DLC はレビュアーのコピー `.kiro/agents/aidlc-scoped-review-<id>.md` を書き、そのコピーをディスパッチします。コピーの権限は、ほかのすべての Unit の `construction/` フォルダ（別の作業にある同名の Unit も含む）での読み取りを拒否します。Kiro はそうした読み取りを拒否し、それらのファイルを検索結果から外します。`cat` のようなシェルでの読み取りは対象外で、まずあなたに尋ねます。コピーはほかの Unit のファイルを開きません。その Unit の設計が統合点として名指すものでもです。レビュアーは代わりにその点を所見として記します。コピーはレビューの間、Kiro のエージェント一覧と `/` メニューに出ます。AI-DLC がディスパッチするので、選ぶ必要はありません。判定が記録されるとコピーは削除されます。判定のないままレビューが終わったコピー（孤立した `--single` の実行の外で、それなしに Unit またはステージを承認した場合）は、あとから消えます。その作業がフォルダの現在の作業である間、AI-DLC はその作業の記録を読めるようになると、その中のチャットが始まったとき、またはその中のレビューが求められたとき、あるいは記録されたときに、そのコピーを削除します。差し戻したレビューのコピーは、その Unit またはそのステージを承認するまで残ることがあります。閉じたチャットが残し、その後何もしていないコピーは残ります。AI-DLC は、別のチャットでまだ動いているレビューと見分けられず、削除して構いません。AI-DLC の `.gitignore` ブロックは、コピーをコミットから外します。書くべきコピーを AI-DLC が書けないとき、または Kiro にコピーの名前のエージェントがないとき（古い Kiro ビルドは読み込まないことがあります）、AI-DLC はコピーなしの場合と同じくレビュアー自身をディスパッチし、このレビューが検査なしで動くことを 1 行で伝えます。そのとき doctor はフックのドロップを数えます。AI-DLC が書けなかったコピーは `reviewer-scope` の下に原因を名指しして数え、Kiro が読み込まなかったコピーは `kiro-adapter` の下に数え、そのファイル（`<record>/.aidlc-engine/hooks-health/kiro-adapter.drops`）がコピーを名指します。Kiro CLI 2.31.0 と Kiro IDE 1.3.0 で計測し、ワークフロー全体では Kiro CLI 2.31.1 で計測しました。並行してビルドする Unit や、レビュアー読み取り範囲の検査が off の間はコピーはありません。off になるのは、Guard Policy `off`（enterprise 以外のすべてのプランの既定）、`guard.reviewer-scope off`、`AIDLC_DISABLE_REVIEWER_SCOPE_HOOK=1` のときです。その場合レビュアーは指示だけでその Unit に留められます。そのようなプランでコピーを使うには、その作業についてレビュアー読み取り範囲の検査を on にするようチャットで頼んでください（または `/aidlc config set guard.reviewer-scope on` と入力します）。コピーは書かれたときの権限を保つので、検査を off にすると次の Unit レビューから適用されます。

### 1 つのエージェントを独自のモデルと effort で

Kiro では、AI-DLC のどのエージェントも、そのエージェントにモデルや effort が設定されていない限り、チャットのモデルと effort（Kiro IDE で選ぶモデル、または Kiro CLI のセッションモデル）で動きます。Kiro は委譲されたエージェントを独自のモデルと effort で動かせます。たとえばレビュアーを別のモデルファミリーで動かせます。

```bash
aidlc config models --agent architecture-reviewer --model gpt-5.6-terra --effort high --project --yes
```

AI-DLC はモデルと effort を `aidlc.settings.json` に記録し、そのエージェントの `.kiro/agents/aidlc-architecture-reviewer-agent.md` に `model:`（引用符付きの文字列として）と `effortLevel:` を書きます。Unit のレビュアーのコピーもそれらを保ちます。Kiro は次にそのエージェントをディスパッチするときにそれらを読みます。すでに開いているチャットでもです。モデルは Kiro が提供するもの（`kiro-cli chat --list-models`、または Kiro IDE のモデルピッカー）でなければなりません。Kiro が提供していないモデルを設定したエージェントは、チャットのモデルとそのエージェントの effort で動きます。Kiro は警告を表示しません（Kiro CLI 3.3.0 と Kiro IDE 1.4.178 で計測）。`aidlc config models`、`aidlc config models --check`、`aidlc doctor` は、エージェントに設定したモデルを `kiro-cli` でサインインしているアカウントの一覧と照合し、一覧にないモデル名を表示します。一覧を読めない場合（`kiro-cli` が見つからない、サインインしていない、またはオフラインの場合）、`config models` は確認できなかった旨を表示します。doctor では `--verbose` を付けると表示されます。`config models` はこれらの行を `Note:` として、`--quiet` が指定された場合は `Warning:` として出力します。`--json` では検査名が `agentModels` で、各行は `notes` に入ります。書き込みを実行または予定する場合（`--dry-run`）は `models` の下に、`--check` またはポリシーに変更がない場合は `data` の直下にあります。モデルが受け付けない effort はモデル自身の既定で動き、モデルを与えて effort を与えていないエージェントは、チャットの effort ではなくそのモデルの既定の effort で動きます。`--model default` と `--effort default` で再び取り除けます。プリセットやグループの effort（`--preset`、`--reviewing-effort`）は Kiro では引き続き何も変えず、セットアップはそこでプリセットを記録せず、コンダクターはチャットのモデルのままです。

AI-DLC は、出荷するエージェントファイルのモデルと effort の行（`model:`、`effortLevel:`、およびほかのツールが使う `effort:`、`variant:`、`tier:` のキー）を、Claude Code と同じように所有します。`aidlc config` は設定を持つエージェントのそれらを書くので、手ではなく `aidlc config models` で変えてください。`aidlc config models --check` は、設定と一致しない `model:` や `effortLevel:` の行（手で足したものも含む）を報告します。自分で足したエージェントファイルには触れません。

エージェントの effort はすべてのツールで共有され、モデルはツールごとに記録されるので、あるエージェントについて別のツール向けに記録した effort は Kiro でも適用されます。`aidlc config` の実行が、Kiro のエージェントファイルにそれまでと異なるモデルや effort の値を書くときは（その実行自身が変える値を除く）、そのことを 1 行で伝え、各値がどこで設定されているかを示す `aidlc config models --show --harness kiro` を名指します。そのエージェントについて `--effort default`（または `--model default`）を、それがあるファイルに応じて `--project`、`--local`、`--global`（マシン設定）と、プロジェクトにほかのハーネスがあるときは `--harness kiro` とともに使うと、それを取り除けます（この方法で取り除いた effort は、すべてのツールで消えます）。`effortLevel` は Kiro のドキュメントにはありません。v3 エンジンの Kiro CLI 2.31.1 と Kiro IDE 1.3.0 で計測しました。

### Kiro の Workflows 機能は AI-DLC のレビューと補助を止める

Kiro IDE の **Workflows** 機能（Settings > **Kiro Agent > Workflows: Enabled**、または **Enable Workflows** コマンド）は、作業をバックグラウンドのワークフローとして実行します。これが on の間、チャットは AI-DLC がレビューと補助に使うサブエージェントツールを失います。`aidlc` エージェントではそれらは動かず、メインのチャットが自分でその作業をします。Default エージェントではそれらはバックグラウンドで動き、チャットのターンはそれらが終わる前に終わり、それらが実行する各コマンドは **Approval needed in agent-aidlc-...** パネルで尋ね、Kiro は `/aidlc` の依頼を AI-DLC ではなく自身のワークフローへ渡すことがあります。Workflows は、あなたが on にしない限り off です。

この切り替えは、すべてのプロジェクトに対する Kiro の設定です。Kiro はそれをユーザー設定からしか読まないので、ワークスペースの `.vscode/settings.json` の値は何もしません。これが on で、このコンピューターでまだ答えていないときは、AI-DLC は off にするかを一度だけ尋ねます。`aidlc config` の間か、最初の Kiro IDE チャットでです。`aidlc config --yes` は推奨の答えを取り、off にします。はいと答えると、AI-DLC はその一つの設定だけを変えます。そのあと、開いているチャットがそれを拾うように、コマンドパレット（Ctrl+Shift+P）から **Developer: Reload Window** を実行してください。いいえと答えると on のままで、AI-DLC は二度と尋ねません。

後から変えるには、Kiro Workflows を off または on に戻すようエージェントに頼むか、次を実行します。

```bash
aidlc config trust --kiro-workflows off --yes   # or: on
```

Kiro 自身の **Disable Workflows** と **Enable Workflows** コマンドも同じことをします。`/aidlc --doctor` は、Workflows が on の間と、Kiro の設定ファイルに AI-DLC が読み進められないエラーがある間（Kiro はそこから Workflows を on と読むことがあります。次のチャットが一度伝えます。直すべきはそのファイルのエラーです）、警告を出します。

Kiro CLI には独自の Workflows 切り替えがあります（`/settings` > Features > **Workflows**。Kiro CLI の設定 `~/.kiro/settings/cli.json` の `chat.enableWorkflows`）。これが on の間、Kiro CLI は `aidlc` エージェントから両方のサブエージェントツールを取り上げるので、Kiro CLI のチャットでは AI-DLC のレビューと補助が動きません。その "Workflows: sub-agent tool" 設定でも戻りません（Kiro CLI 2.31.1 と 2.32.0 で計測）。Kiro CLI のチャットはこの切り替えをあなた自身の Kiro CLI 設定からしか読まないので、プロジェクトの `.kiro/settings/cli.json` の値では off になりません。AI-DLC はこれについても同じように、別個の答えとして尋ねます。`aidlc config` の間か、最初の Kiro CLI チャットで一度だけです。`aidlc config --yes` は推奨の答えを取り、off にします。AI-DLC は Kiro CLI 自身の `kiro-cli settings` コマンドでこれを変えます。そのあと Kiro CLI を終了し、`kiro-cli --v3` を再び起動してください。後から変えるには、エージェントに頼むか、次を実行します。

```bash
aidlc config trust --kiro-cli-workflows off --yes   # or: on
```

`/aidlc --doctor` は、これが on の間、警告を出します。

### Windows で Kiro のターミナルが Command Prompt のとき

Kiro IDE は、エージェントのコマンドを既定のターミナルプロファイルで実行します。それが **Command Prompt** のとき、Kiro がコマンドの返答を AI-DLC に渡すのは、そのコマンドが 1 秒以内に終わったときだけです（Command Prompt にはシェル統合がないので、Kiro はコマンドを送ってから 1 秒後に結果を読み、どの実行にも終了コード -1 を表示します）。AI-DLC の手順の多くはもっと時間がかかります。そのため Command Prompt では、AI-DLC のどのコマンドもまず `AI-DLC reply: aidlc/.aidlc-sessions/replies/<id>.txt` という 1 行を出力し、返答をターミナルとそのファイルの両方に書きます。Kiro がその行か返答の途中で結果を切ったときは、エージェントはコマンドを再実行するのではなく、ファイルから返答を読みます（最新の 20 件の返答が、git が無視するフォルダに保たれます）。時間のかかるコマンドがまだ終わっていない場合は、エージェントが未完了であることと、Kiro のターミナルパネルで返答を待っている可能性を伝えます。次のターンでも結果が届かなければ、そのことを伝え、コマンドが変更するはずだった箇所を確認します。エージェントが PowerShell の流儀で単一引用符に入れて書いた値は、Command Prompt からは引用符が付いたままの複数の語として届きます。AI-DLC はそれらを一つの値につなぎ直します。それでも手順には余分なターンがかかるので、Kiro 自身も PowerShell を勧めています。

Kiro のターミナルが Command Prompt で、このコンピューターでまだ答えていないときは、AI-DLC は PowerShell に設定するかを一度だけ尋ねます。`aidlc config` の間か、最初の Kiro IDE チャットでです。`aidlc config --yes` は推奨の答えを取り、設定します。はいと答えると、AI-DLC はその一つの Kiro の設定（`terminal.integrated.defaultProfile.windows`。すべてのプロジェクトに対するもの）だけを変えます。そのあと、チャットがそれを使うように Kiro を再起動してください。いいえと答えるとそのままで、AI-DLC は二度と尋ねません。

後から設定するには、エージェントに頼むか、次を実行します。

```bash
aidlc config trust --kiro-terminal powershell --yes
```

Kiro 自身の **Terminal: Select Default Profile** コマンドも同じことをします。`/aidlc --doctor` は、Kiro のターミナルが Command Prompt の間、警告を出します。

ターミナルが Command Prompt の間、Kiro IDE のどのチャットにも、そのターミナルがどう振る舞うかと、頼まれたときに PowerShell を設定する方法が伝えられるので、どのチャットでも "set Kiro's terminal to PowerShell" を実行できます。Command Prompt のままにした場合、手順の返答が初めて失われたときに、エージェントは何が起きたかと、PowerShell ならそれを避けられることを一度伝えます。二度とは尋ねません。

### Windows で Kiro の PowerShell のシェル統合が動かないとき

Kiro の PowerShell ターミナルは、起動時に Kiro が読み込むシェル統合スクリプトを通じて、コマンドの終了を Kiro に伝えます。このスクリプトが読み込まれないと、ターミナルは Command Prompt と同じように動きます。コマンドが成功しても終了コードは常に -1 と表示され、Kiro が渡すのはコマンドの最初の約 1 秒間の出力だけです。PowerShell の実行ポリシーが原因の一つです。`Restricted` または `AllSigned` は署名のない Kiro のスクリプトをメッセージなしで止めます。Kiro の `terminal.integrated.shellIntegration.enabled` が無効な場合も同じです。

AI-DLC は自身のコマンドでこの状態を検出します。このターミナルでは、`aidlc/` フォルダがあるプロジェクトでエージェントが AI-DLC コマンドを実行すると、Command Prompt と同じく最初に `AI-DLC reply:` の行を表示し、そのファイルに返答を保存します。出力をパイプに渡す場合、この行は表示されません。その行や返答の途中で結果が切れた場合、エージェントはファイルから続きを読みます。各チャットの初回に、エージェントはシェル統合なしでターミナルが動いていることを一行で伝え、そのまま依頼を続けます。Kiro のターミナルで `aidlc doctor` を実行すると、`Kiro terminal` の警告と変更方法が表示されます。チャットで入力する `/aidlc --doctor` はターミナルの外で動くため、この状態は検出できません。

確認するには、Kiro の PowerShell ターミナルで次を実行します。Windows PowerShell と PowerShell 7 のポリシーは別々です。

```powershell
Get-ExecutionPolicy -List
$ExecutionContext.SessionState.LanguageMode
```

`MachinePolicy` または `UserPolicy` が設定されている場合や、言語モードが `FullLanguage` 以外の場合（組織のアプリケーション制御）は、組織が管理しているので IT チームに問い合わせてください。`Process` が設定されている場合は、Kiro が起動元から設定を引き継いでいます。スタートメニューから Kiro を起動してください。有効なポリシーが `CurrentUser` または `LocalMachine` の `Restricted` か `AllSigned` の場合は、自分のアカウントで Kiro のスクリプトを読み込めるようにしてから、Kiro を再起動できます。

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

このポリシーはコンピューターのセキュリティ設定であり、AI-DLC が変更することはありません。

### Windows でコマンドカードが "dministrator: ...powershell.exe" で終わる

Windows では、Kiro IDE のコマンドカードが `dministrator: C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe` のような行で、一度か二度終わることがあります。これはターミナルウィンドウのタイトルで、Kiro が出力を表示するときに先頭が切れたものです。コマンドがしたことや、AI-DLC が記録することは変わりません。

Kiro の設定に `"terminal.integrated.windowsUseConptyDll": false` を足していた場合は、それを取り除いて Kiro を再起動してください。それがあると Kiro がコマンド出力を折り返し、Code Generation が止まることがあります。

### Kiro のメモリが古い AI-DLC の助言を持っている

Kiro IDE はメモリをプロジェクトの外、ホームフォルダの下の `.kiro/memories/memories.db`（Windows では `%USERPROFILE%\.kiro\memories\memories.db`）に保存し、開いたすべてのワークスペースへ読み込むことがあります。以前の AI-DLC 実行中にエージェントが保存したメモリには、そのプロジェクトと版にしか合わず、他の場所では誤りか危険な診断や回避策が入っていることがあります。`record-human-turn` のようなフックコマンドを手で実行する、`AIDLC_SKIP_HUMAN_PRESENCE_GUARD=1` を設定する、要約確認を無効にする、Kiro IDE を "sessionless" なハーネスと呼ぶ、といったものです。AI-DLC はエージェントに、そうした助言を決して保存せず、それに従って動かないよう指示していますが、それ以前に保存されたメモリは今も読み込まれます。

エージェントが "per my memory" と言ってこれらのどれかを提案したとき、またはすでに Kiro IDE の中にいるのに "from Kiro IDE" で再開するよう言ったときは:

1. そのメモリを無視し、`/aidlc` が今言うことに従うよう伝えてください。ガードとチェックポイントの切り替えはあなたのものです。エージェントがコマンドを示し、あなたが入力します。
2. その種の助言をするメモリだけを削除します。AI-DLC のフックコマンドを手で実行する、ガードを飛ばす変数を設定する、チェックポイントを無効にする、Kiro IDE を "sessionless" と呼ぶ、すでに Kiro IDE の中にいるのに Kiro IDE から再開するよう言う、というものです。残りは残してください。正確な Kiro IDE のメモ（たとえばステータスラインがないこと）、他の AI-DLC のメモ、`AIDLC_HOOK_DEBUG` のようなデバッグの助言も含みます（メモリの管理方法は Kiro のドキュメントを確認してください）。
3. 何かを削除する前に `memories.db` のコピーを取り、ファイルを直接編集するときは先に Kiro IDE を閉じてください。このファイルは AI-DLC のものだけでなく、Kiro のすべてのメモリを持っています。

## フレームワーク開発者向け

`dist/kiro-ide` は `core/` + `harness/kiro-ide/` から `bun scripts/package.ts kiro-ide` で **生成** されます（コアのコピーで `{{HARNESS_DIR}}` トークンを `.kiro` に置換し、`rules/` → `steering/` へ名前を付け替えます）。出力は無視され、ローカルです。`bun scripts/package.ts --check` は独立した一時ルートで二度ビルドし、結果をバイト比較して CI の決定論ガードとします。手で書く Kiro IDE の面は `harness/kiro-ide/` にあります。オーケストレータスキル（`skills/aidlc/`）、常に読み込まれるアクティブメモリの steering（`steering/`）、コンダクター Markdown（`agents/aidlc-aidlc.md`）、フックアダプタと v2 フック JSON ファイル（`hooks/`）、ペルソナのデリゲート向けシェル拒否（`delegate-shell-deny.ts`）、オンボーディングの fills — 直すのはそれら（または `core/`）であり、生成された `dist/kiro-ide` を手で直してはいけません。

このハーネスが Kiro CLI (V2) ハーネス（`harness/kiro/`）と違うのは 4 点です。コンダクターの面は `/aidlc` スキルと Markdown の `agents/aidlc-aidlc.md` です（`settings/cli.json` はそのエージェントを Kiro CLI の既定にもします）。出荷するのは v2 フック JSON ファイルです（Kiro CLI (V2) ハーネスはエージェント JSON の `hooks` ブロックに頼ります）。常設ルールは、CLI のエージェント resources ではなく、常に読み込まれる steering で先読みします。共有の Kiro 投影はコアペルソナの Claude 専用 `disallowedTools` キーを外します。そのマニフェストは、両ハーネスが足す `tools:` 行に加えて、すべてのペルソナに `permissions.rules` の frontmatter を足します（ステージがインラインで読む各ペルソナは、それらを持たない形でも `.kiro/aidlc-common/personas/<agent>.md` として出荷されます。これはリードが自身のチャットで読むファイルです）。Kiro CLI (V2) ハーネスの agent-v1 JSON は出荷しません。[Porting to a New Harness](../../harness-engineering/09-porting-to-a-new-harness.md) を見てください。

## Kiro CLI (V2)

> [!NOTE]
> Kiro CLI では **Claude Opus 4.8** がいちばん安定します。**有料の Kiro プラン** が必要です。弱いモデルでは、コンダクターがレビュアーによる確認やラーニングの手順など、任意のステージ手順を飛ばしたり、承認ゲートを急いだりすることがあります。Kiro の配布については [このページの前半](#kiro-で-ai-dlc-を動かす) を見てください。

> [!IMPORTANT]
> この節では、Kiro のエンジンを固定しない Kiro CLI (V2) ハーネス（`aidlc config --harness kiro-v2`）を扱います。`kiro-cli --v2` で起動してください（Kiro CLI 2.21.4 以降。それより古い場合は [Kiro CLI (V2) の前提条件](#kiro-cli-v2-の前提条件) を参照）。対話型の `aidlc config` では Kiro CLI (V2) と表示されます。Kiro CLI 2.24.1 以降が検出されると Kiro が既定になり、Kiro CLI (V2) を使うには一覧でその番号を選びます。Kiro CLI 2.24.1 以降で v3 エンジンを使うには、Kiro と表示されるハーネス（`--harness kiro`）を使います。これは Kiro CLI（`kiro-cli --v3` で起動）と Kiro IDE の両方で動きます。既存の Kiro CLI (V2) プロジェクトで `aidlc config --harness kiro` を実行すると、その場で `.kiro/` を切り替え、`aidlc/` を引き継ぎます。ターミナルでは先に確認し、`--yes` を付けると切り替えます。ターミナルがない場合や `--quiet` または `--json` を指定した場合は、変更せず `--yes` 付きのコマンドを表示します。引数なしの `aidlc config` や `--harness kiro-v2` で更新すると、Kiro CLI (V2) のままです。
> AI-DLC 2.11.3 以前と 2026-11-04、2026-11-05 の 2.11.4 プレビューでは、Kiro CLI (V2) は `--harness kiro`、Kiro は `--harness kiro-ide` で、`kiro-v2` は認識されません。これらのリリースでも今回のリリースでも、`--harness kiro-ide` は Kiro を指します。

フレームワークのハーネスの一つです。Kiro CLI (V2) ランタイムは、同じ AI-DLC 方法論を [Kiro CLI](https://kiro.dev/docs/cli/) で実行します。決定論的なコア — ツール、ステージファイル 33、プロトコル、ナレッジ、センサー、スコープ、ルール — はどのハーネスでもバイト共有です。違うのはシェル（スキル、エージェント設定、フック配線、起動）だけです。

ハーネス固有の導入案内は `.kiro/steering/aidlc-onboarding.md` にあり、コンダクターエージェントの `resources` から読み込まれます。ルートの `AGENTS.md` ブロックはハーネス共通で、導入済みの他のハーネスと共有します。エンジンディレクトリはそれぞれ別にする必要があり、Kiro CLI (V2) と Kiro は一つの `.kiro/` を共有できません。

### Kiro CLI (V2) の前提条件

- **Kiro CLI ≥ 2.6**（`kiro-cli --version`）、ログイン済み（`kiro-cli login`）。この節のコマンドは、`--v2` で Kiro CLI を V2 エンジンで始めます。これには Kiro CLI 2.21.4 以降が必要です。それより古い場合は、`kiro-cli chat --help` が一覧するものを見てください。
  - `--agent-engine` がある場合（2.19.2 にはあります）、`--v2` の代わりに `chat --agent-engine v2` を置きます。`kiro-cli --v2 --agent aidlc` は `kiro-cli chat --agent-engine v2 --agent aidlc` になり、`kiro-cli chat --v2 …` は `kiro-cli chat --agent-engine v2 …` になります。
  - それがない場合は、エンジンフラグなしの `kiro-cli chat` で始めます（たとえば `kiro-cli chat --agent aidlc`）。
- **bun** は、ソース／開発用の `dist/` 投影を生成または実行する場合、または版付きの手動コピーのランタイムを使う場合にだけ必要です。ネイティブ導入は自己完結です。

### Kiro CLI (V2) のインストール

#### Kiro CLI (V2) のネイティブチャネル（推奨）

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
```

インストーラは、リリースのメタデータ、実行ファイル、全ハーネスのランタイムアーカイブを、公開された SHA-256 チェックサムに対して検証します。入れたランタイムに Bun、Node.js、Git は不要です。ハーネスの選択は `aidlc config` で行います。

Windows では `install.ps1` をダウンロードし、その PowerShell ウィンドウで `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force` を実行してスクリプトの実行を許可し、`& $installer` で起動します。アカウントの範囲、User PATH への自動登録、`-NoModifyPath` については [Windows でのインストール](../18-install-and-lifecycle.md#windows-powershell) を見てください。エアギャップのパッケージでは、Windows で同じ `Set-ExecutionPolicy` を実行したうえで、Unix は `install.sh --from <release-directory> --offline`、Windows は `& $installer -From <release-directory> -Offline` です。

`aidlc config` は、最初のチャットセッションの前に Kiro シェルを投影します。それからプロジェクトルートで Kiro を始めてください:

```bash
kiro-cli --v2
```

ネイティブ投影は `aidlc engine *` のエンジンコマンドと、読み取り専用および再有効化のための決まったコマンド（`aidlc doctor`、`aidlc config <section> --show --json`、および後述のセッション開始の項に挙げるもの）を許可します。`.kiro/settings/cli.json` に `chat.defaultAgent: "aidlc"` も出荷するので、エージェントフラグ無しで `/aidlc` が有効です。最初のワークフローの前に、チャットで `/aidlc --doctor` を実行してください。

#### Kiro CLI (V2) の版付きの手動コピー（代替）

特定リリースの `aidlc-copy-runtime-X.Y.Z.tar.gz` を、[Install and Lifecycle: コピー経路](../18-install-and-lifecycle.md#コピー経路) のとおりダウンロードして展開し、`RUNTIME_ROOT` を展開した `runtime/` ディレクトリにします。

```bash
mkdir -p your-project/.kiro your-project/aidlc
# The copy replaces .kiro/settings/cli.json; keep the project's own first.
if [ -f your-project/.kiro/settings/cli.json ] && [ ! -f your-project/cli.json.before-aidlc ]; then
  cp your-project/.kiro/settings/cli.json your-project/cli.json.before-aidlc
fi
# Leave .kiro/settings/mcp.json to config, which merges it.
if kiro_copy="$(mktemp -d)"; then
  cp -R "$RUNTIME_ROOT/kiro/.kiro/." "$kiro_copy/"
  rm -f "$kiro_copy/settings/mcp.json"
  cp -R "$kiro_copy/." your-project/.kiro/
  rm -rf "$kiro_copy"
fi
cp -R "$RUNTIME_ROOT/kiro/aidlc/." your-project/aidlc/    # the workspace shell (spaces/default/memory) — a sibling of .kiro/, not inside it
cd your-project && bun .kiro/tools/aidlc.ts config --from "$RUNTIME_ROOT" --harness kiro-v2
```

この方法で設定したプロジェクトを新しいリリースへ更新するときは、上のブロックを再実行しないでください。コピーをやり直すと、プラグインの選択やセットアップの回答を保存する `.kiro/tools/data/harness.json` と、コピー対象ファイルへの変更が、通知なしで上書きされます。ターミナルではセットアップ時にモデルの質問（Models）が再び表示されます。`RUNTIME_ROOT` を新しいリリースから展開した `runtime/` ディレクトリに設定し、プロジェクトフォルダからセットアップコマンドだけを実行します。

```bash
bun .kiro/tools/aidlc.ts config --from "$RUNTIME_ROOT"
```

プラグインの選択とセットアップの回答を引き継いで、プロジェクトの AI-DLC ファイルをそのリリースに更新します。新しいリリースで配布されなくなった AI-DLC ファイルは削除され、ファイル名が表示されます。変更した AI-DLC ファイルが更新と競合すると、何も変更せずにファイル名を表示します。`--harness` を指定しないと、プロジェクトにある一つのハーネスを更新します。Claude Code など別のハーネスもある場合は、変更せずにハーネスの指定を求めます。プロジェクトが AI-DLC 2.11.4 以降なら `--harness kiro-v2` を、2.11.3 以前か 2026-11-04 または 2026-11-05 の 2.11.4 プレビューなら `--harness kiro` を追加してください。この方法は、AI-DLC 2.11.0 以降でセットアップコマンドを実行したプロジェクトが対象です。2.11.0 で初期化するか尋ねられたら `y` と答え、新しいリリースのツールがセットアップを確認できるよう、もう一度実行します。それより前のリリースからコピーした場合やセットアップコマンドを一度も実行していない場合は、ブロック全体を実行します。そのコピーですべてのプラグインが再び有効になるので、無効にしていたものは再度無効にしてください。

コピーブロックは、`chat.defaultAgent` に `aidlc` を設定する `.kiro/settings/cli.json` を置き換えます。ブロックを実行するたびに AI-DLC のファイルが入ります。自分の Kiro CLI 設定はユーザー単位の `~/.kiro/settings/cli.json` に置いてください。Kiro CLI はそのファイルも読み、プロジェクトのファイルが優先されるのは、そのファイルで設定したキーだけです。プロジェクトの `.kiro/settings/cli.json` に設定があった場合、ブロックは `cli.json.before-aidlc` に保存するので、ユーザー単位のファイルに移せます。以前の実行で保存したコピーがあれば、ブロックを再実行しても上書きしません。ブロックは `settings/mcp.json` を除いた `.kiro/` を一時フォルダ経由でコピーします。プロジェクトの `.kiro/settings/mcp.json` は `config` が処理します。既存のサーバーとそれらに加えた変更を引き継ぎ、未登録の AI-DLC サーバーを無効な状態で追加します。プロジェクトにそのファイルがなければ、AI-DLC のファイルが入ります。

`aidlc/` ディレクトリはワークスペースシェルです。エンジンが読む、あらかじめ組んである `aidlc/spaces/default/memory/` の方法論ツリーを同梱します。`.kiro/` の **兄弟** なので、別途コピーします。ないと `/aidlc --doctor` の "workspace shell ready" 検査に失敗します。

Bun 形のソース投影が要るフレームワーク開発者は、リポジトリを clone し、`bun install --frozen-lockfile` と `bun scripts/package.ts` を実行し、無視されるローカル `dist/kiro/` 出力を代わりに使えます。

出荷の `.gitignore` は、ワークスペースのコミット／無視の分け方を持ちます。ユーザーごとのカーソル（`aidlc/active-space`、`aidlc/spaces/*/intents/active-intent`）とマシンローカルのランタイム（`aidlc/.aidlc-clone-id`、`runtime-graph.json`、センサーキャッシュ、`spaces/*/knowledge/.sources.local.json`）は未追跡のまま、共有の記録 — 方法論メモリ、状態、監査シャード、成果物 — は git に乗ります。最後の行、つまりコピーのセットアップが、それらの行と `AGENTS.md` の AI-DLC 部分を、ファイルの既存の内容のあとへ足します（プロジェクトにファイルがなければ作ります）。これで最初のワークフローの前に AI-DLC 規則が入ります。

そのあと、プロジェクトでセッションを始めます:

```bash
cd your-project && kiro-cli --v2
```

導入は `.kiro/settings/cli.json` に `chat.defaultAgent: "aidlc"` を出荷するので、AI-DLC のコンダクターエージェントが既定で有効です。`/aidlc` はそのまま動きます。**このワークスペース設定は、グローバルに設定した既定エージェントより優先されます。** 自分の既定を残したいなら、その設定を外し、代わりに `kiro-cli --v2 --agent aidlc` を使ってください。

Kiro CLI は、進捗を示さないヘルパー（レビュアー、ペルソナ、Unit のビルダー）を `api.subagentTimeout` 秒で取り消します。既定は 3600 で、AI-DLC はこれを設定しません。起動しないヘルパーがステージを 1 時間止めるなら、自分の Kiro CLI 設定（`~/.kiro/settings/cli.json`。`900` で 15 分）で下げられます。出力は進捗に数えますが、沈黙は数えません。コマンドがそれより長く何も出力しないヘルパーも取り消され、コマンドはそのまま単独で走り続けます。そのため期限は、いちばん長く黙るコマンド（デプロイや、最後にしか出力しないテスト実行）より長く保ってください。

出荷のエージェントはモデルをピンしません。ピンした ID は、そのモデルが利用者の Kiro 導入で有効なときだけ解決します。チャットと、コンダクターがディスパッチするペルソナ 14 体はそれぞれ、セッションモデル、つまり Kiro 設定に保存したモデル（何も保存していなければ Kiro auto）で始まります。`/model` は今いるチャットだけを変えるので、コンダクターはそれに従いますが、ペルソナは保存したモデルで始まったままです。ペルソナも移すには、`/model set-current-as-default` で切り替えを保存するか、`aidlc config models --session-model <id>` でモデルを選んでください。

#### Kiro CLI (V2) のセッションのモデルと effort

Kiro CLI は各 AI-DLC セッションを一つのモデルで実行し、エージェント単位の effort 面を持ちません。そのため AI-DLC は、セッションのモデルと effort を、プロジェクトではなくあなたの **個人の** Kiro 設定（`~/.kiro/settings/cli.json`。Kiro 自身の `/model set-current-as-default` が書くファイル）に置きます。モデルの一覧は Kiro アカウントごとに違い、チームメイトのアカウントにないプロジェクトモデルは、その人が送るすべてのプロンプトを失敗させます。プロジェクトの `chat.modelDefaults` は、プロジェクト内であなたの個人のマップ全体も置き換えてしまうので、同梱の `cli.json` はそれを持ちません。

初回セットアップの手順 2「Session model」は、あなたの Kiro アカウントが提供するモデルを Kiro の順序で、各モデルのクレジット倍率と `preview` または `internal` のタグ付きで並べます。Kiro auto（Kiro 自身の既定で、タスクごとに Kiro がモデルを選ぶ）のもとでは、AI-DLC はモデルを選ぶことを勧めます。そうすれば effort プリセットがそのモデルに効きます。プリセットは対話セッション全体に一つの effort を設定します（Kiro CLI 2.28.0 は `kiro-cli chat --v2 --no-interactive` の実行に保存した effort を適用しないので、そこでは `--effort` を渡してください）:

| プリセット | セッションの effort |
|--------|----------------|
| `minimal` | `low` |
| `balanced` | `medium` |
| `thorough` | `xhigh`（extra-high） |

その段階を持たないモデルには一つ下の段階が適用され、effort 設定を持たないモデルではモデルだけが残ります。推奨既定値が effort を埋めるのは、あなたがそのモデルに effort を保存していない場合だけです。保存済みの effort はそのまま残り、それがプリセットと違うときはセットアップが 1 行でそう伝えます。自分でプリセットを選ぶと（手順 3 または `aidlc config models` で）、あるいは `aidlc config models` でセッションモデルを選ぶと、プリセットの effort が設定されます。エージェントやグループの設定はそれに触れません。`aidlc config models` は後から同じ選択を出し（「1 session model, 2 preset」）、`aidlc config models --session-model <id>` はアカウントの一覧にあるモデルを確認なしで保存します。保存したモデルをアカウントがもう提供していないと、すべてのプロンプトが失敗するので、セットアップはそれを残さず別のモデルを尋ねます。`--dry-run` は個人の Kiro 設定の変更も表示し、何も書きません。Kiro が書き込みを拒んだときは、AI-DLC は何が保存されたかを正確に伝え、`config models` は終了コード 5（対応が必要）で終わります。`aidlc doctor` は実際の設定を検査します。モデルがまだ提供されていること、保存された effort がそのモデルの提供する段階であること（プリセットが記録され、Kiro がそのモデルの effort 段階を一覧する場合）、プロジェクトのファイルがそれを上書きしていないことです。あなたが保存した、プリセットと違う effort はあなたのものです。doctor は警告せずに、プリセットの段階とそれを適用するコマンドを示します。以前のリリースで設定したプロジェクトを更新すると、`.kiro/settings/cli.json` から AI-DLC の古い effort マップ（extra-high の `claude-opus-4.8`）を取り除き、その旨を伝えます。セッションモデルを選ぶには `aidlc config models` を実行してください。1 セッションだけ上書きするには、チャットの `/effort <level>`、または `kiro-cli chat --v2 --effort <level>`（low|medium|high|xhigh|max。古い Kiro CLI については [Kiro CLI (V2) の前提条件](#kiro-cli-v2-の前提条件) を参照）を使います。Kiro IDE は `cli.json` を読みません。

### Kiro CLI (V2) の更新と版のずれ

`aidlc update` はマシンのランタイムを更新し、プロジェクトファイルは変えません。`aidlc doctor` は、選んだエンジンと違うプロジェクトスタンプを出します。ワークフローの実行と実行の間に、更新をプレビューして適用します:

```bash
aidlc config --dry-run
aidlc config
```

config はユーザー所有の内容を残し、ローカルのフレームワーク編集を衝突として出します。ワークフローが開いている間の更新も行われ、開いている仕事が続けられることを伝えます。アップグレードとロールバックは、プロジェクトを変えないので、ワークフロー中でも安全です。

### Kiro CLI (V2) の使い方

プロジェクトで `kiro-cli --v2` を始め、`/aidlc <description>` でコンダクターを起動します。`/aidlc --status` が位置を出し、`/aidlc --config [section]` はセッション内でプロジェクト設定の変更を集めます。`/aidlc --doctor`、`--stage`、`--phase`、`--depth`、`--test-strategy` もすべて動きます。ワークスペースの移動は `/aidlc intent [name]`、`/aidlc space [name]`、`/aidlc space-create <name>` です。ステージごと（`/aidlc-domain-design`）とスコープごと（`/aidlc-feature`）のランナースキルも入っています。

**Kiro が依頼文に加える変更。** Kiro CLI 3.2.0（Linux で計測）の v2 エンジンは、`/aidlc` の後に入力または貼り付けた文章を、AI-DLC に渡す前に変更します。改行、タブ、連続する空白は空白一つにまとめ、`""` や `"open"` のように空の値や語句を囲む二重引用符は外します。短い依頼でも同じです。仕様を貼り付けるとコードのインデントや一部の引用符が失われ、`<document>` のマーカーで囲んでも防げません。ファイルから仕様を読ませるには、プロジェクトに保存し、たとえば `/aidlc Read ./spec.md and build what it describes` のように依頼文でファイル名を指定します（[既存ドキュメントから始める](../02-your-first-workflow.md#既存ドキュメントから始める)）。同じ計測では、後からチャットでスラッシュコマンドを付けずに入力した返答の改行と引用符は保持されました。

status、doctor、help、version、ワークスペース移動のコマンドは、モデルがそれらをワークフローの仕事に変える前に Kiro フックが配送します。子の出力は UTF-8 としてデコードし、端末プロトコル／制御バイトは、そのプレーンテキスト中継の境界だけで取り除きます。普通の Unicode、パス、タブ、改行、エスケープに見えるリテラルはそのままです。

**セッションはプロジェクトルートから始めてください。** ネイティブ導入は、入れた `aidlc engine ...` コマンドと、次に挙げる読み取り専用および再有効化のコマンドを `aidlc ...` として書かれたとおりに実行する場合に限り、事前承認します。ソース／開発コピーが事前承認するのは、プロジェクト相対で実行する AI-DLC 自身のワークフローコマンドだけです。エンジンコマンド（`bun .kiro/tools/aidlc.ts engine ...`）、読み取り専用の `doctor`、`version`、`--version`、`--doctor`（`--verbose` の有無を問わない doctor）、`status`、`--status`、`config --help`、`config --show` と `--json` の有無を問わない `config <section> --show`、`config <section> --help`、`config flags --clear-bypass <switch> --yes` による検査の再有効化、そして AI-DLC のツールスクリプト（`bun .kiro/tools/aidlc-<tool>.ts`）です。ほかの `config` の変更（検査を無効にする操作も含む）、マシンの AI-DLC 導入を変えるコマンド（`use`、`update`、`rollback`、`uninstall`、`system`）とその背後のツールスクリプト（`aidlc-doctor.ts`、`aidlc-init.ts`、`aidlc-lifecycle.ts`、`aidlc-machine-config.ts`）、絶対パス、`KIRO_PROJECT_DIR` 展開、事前承認されていないコマンドを足す行（前置きの `cd`、別のコマンドへのパイプや `&&`）は、引き続き確認を求めます。

**それでも確認を求めるもの。** developer エージェントと `aidlc` エージェントは、プロジェクトファイルを確認なしで書きます。対象は、トップレベルの名前がドットで始まらない、プロジェクト内のあらゆるパスです。並行ビルドでは、ワーカーは Unit のチェックアウト（`.aidlc/worktrees/<unit>/`）へ同じように書きます。そこでのコードと記録は確認なしで通り、チェックアウト自身の `.git`、`.gitignore`、その他のドット項目は確認を求めます。Kiro CLI の v2 エンジンでは、チェックアウトのドットフォルダ（その `.kiro/`、`.github/`）も通り、Unit が着地するまでそのチェックアウトに残ります。`.kiro/`（`aidlc` エージェント自身の `.kiro/sensors/` ファイルを除く）、`.git/`、その他のトップレベルのドット項目への書き込みと、プロジェクト外への書き込みは、引き続き確認を求めます。プロジェクト自身のテストやビルドのコマンド（`bun test`、`npm test`、`pytest` など）、`git push`、再帰的な削除も確認を求めるので、実行前にそれぞれを確認できます。並行ビルドでは、ワーカーとレビュアーはあなたが承認したテストコマンドを AI-DLC 自身の `swarm check` 経由で実行し、これは確認を求めません。並行ビルドのワーカーやレビュアーが確認を求めると、Kiro はその要求を "tool approval pending" の枠にまとめます。そこで (f) **Approve all pending and auto-approve future subagent requests** を選ぶと、後から始まるレビュアーも含め、要求した操作を確認なしで実行できます。Kiro CLI 3.1.0 では、AI-DLC の質問に答えたあとなど、同じチャットでその枠が再び出ることがあります。その場合は (f) をもう一度選べます。メインチャットからの要求はこれまでどおり確認を求め、Kiro はこれについて設定を書きません。

**承認者がいないセッションは、聞かずに止まります。** 事前承認の集合の外は、対話の答えが要ります。`kiro-cli chat --v2 --no-interactive` の下では聞く相手がいないので、Kiro は `non-interactive mode (no user to approve)` でコマンドをそのまま拒否します。ACP では、クライアントが `session/request_permission` に答える必要があります。その要求を無視するクライアントは、権限失敗と見分けが付きません。`--trust-all-tools` は、`git push` や再帰的な削除も含め、すべてのコマンドを確認なしで実行します。包括的なシェルアクセスが許せる、使い捨てサンドボックスの中だけで使ってください。

**どの Kiro CLI エンジンでフックが動くか。** この配布ではフックを `.kiro/agents/aidlc.json` に登録します。`aidlc` エージェントが有効な間、Kiro CLI の v2 エンジンはこのブロックを実行します。ACP 経由でも同じです。`kiro-cli acp` は `kiro-cli --v2` と同じく `chat.defaultAgent` からエージェントを選びます。v3 エンジンで動くのは、Kiro が v3 用に更新したファイルです。更新済みのファイルは v2 エンジンでも引き続き動きます。

Kiro CLI 2.37 以降では、自分の Kiro CLI 設定の `chat.enableAutoAgentUpgrade` が `false` でなければ、v3 で起動すると自動で更新されます（`kiro-cli --v3`、または V3 を選んだあとの引数なしの `kiro-cli`）。`.kiro/agents/` のすべてのエージェント JSON が書き換えられ、隣の `.md` プロンプトはそのままです。元のファイルは `<name>.json.bak` として同じ場所に保存されます。すでにあれば `.json.bak.1` 以降の名前が使われます。`git status` では各エージェント JSON の変更と新しいバックアップが表示されます。これらは Kiro が書いたファイルです。Kiro CLI 3.1.0 ではフォルダを信頼するか確認している間にすでにファイルが変わっており、信頼しないと答えても変更は残り、画面に案内は出ませんでした。更新後は v3 でもフックが動きます。`aidlc doctor --verbose` はこれらのエージェント JSON を利用者の変更とは区別し、Kiro が更新したものとして数えます。更新時は [更新の安全](../18-install-and-lifecycle.md#更新の安全) の例外を除き、Kiro が残した状態を引き継ぎます。元に戻すには、まず `kiro-cli settings chat.enableAutoAgentUpgrade false` を実行します。これで次回の v3 起動時にファイルが再更新されなくなります。各エージェント JSON の最新バックアップ（最大番号の `.json.bak.N`、ほかにない場合は `.json.bak`）の名前を `.json` に戻し、`kiro-cli --v2` で起動します。Kiro が更新していないファイルのフックは v3 では動きません。

この設定が `false` の間は Kiro はファイルを更新しません。Kiro CLI 3.1.0 の `kiro-cli acp --agent-engine v3` でも更新は行われませんでした。ファイルが未更新の v3 セッションや、別のエージェントに切り替えたセッションでは、この配布のフックは動きません。フックがなければ `HUMAN_TURN` の受領記録が残らず、すべての承認と確認が拒否されます。書き込みイベントも残らないため、レビューも拒否されます。

Kiro 自身が出すプロンプト（たとえば、新しい kiro-cli がサブエージェントから応答を受け取ったあとに送る `[SYSTEM] Sub-agent synthesis:` メッセージ）は `HOST_TURN` として記録され、利用者のターンや質問への回答には数えられません。利用者自身のメッセージは文言にかかわらず数えます。どちらかは Kiro のチャット記録で判別し、不明なものは利用者のものとして扱います。
最初のワークフローステージのあとは、`/aidlc --doctor` が "Hooks have never executed" と報告します。それより前は、このプロジェクトで AI-DLC のフックがまだ動いていないと警告し、同じ手順を案内します。別のエージェントを選んでいる場合は、`/agent` と入力して `aidlc` を選び、同じチャットで続けます。一覧に `aidlc` がなければ、ファイルが未更新のまま v3 で動いています。Kiro の起動画面には `agent "aidlc" needs upgrading for this agent engine` と表示され、v3 で再起動するだけでは直りません。AI-DLC の案内に従って次のいずれかを行います。

- `/upgrade-agent` と入力してワークスペースのエージェントを選び、Kiro を終了してこのフォルダで `kiro-cli --v3` を再起動します。このコマンドを入力したチャットは Kiro の既定エージェントのままです。
- Kiro CLI の v3 エンジン用の [Kiro](#kiro-で-ai-dlc-を動かす) 配布に切り替えます。`aidlc config --harness kiro` は、その場で `.kiro/` を切り替えて `aidlc/` を引き継ぎます。ターミナルでは先に確認し、`--yes` を指定すると切り替えます。ターミナルがない場合や `--quiet` または `--json` を指定した場合は、変更せず `--yes` 付きのコマンドを表示します。そのあと `kiro-cli --v3` を起動します。フォルダを信頼するか尋ねられ、中身を知っている場合は **Trust, continue** を選びます。
- Kiro を終了し、このフォルダで `kiro-cli --v2 --agent aidlc` を起動します。

ACP クライアントは `kiro-cli acp --agent-engine v2` を起動します。Kiro に切り替えたあとは、[Kiro のインストール](#インストール) の `.kiro/settings/cli.json` の項に従って起動します。[Kiro CLI のフックが動かない](../15-troubleshooting.md#kiro-cli-のフックが動かない) を参照してください。

#### Kiro CLI (V2) のチャットがいっぱいになってきたら

Kiro はチャットがどれだけいっぱいかをあなたに表示しますが、作業中の AI-DLC にはその数値を渡しません。そこで AI-DLC は、各ターンの終わりに Kiro がそのチャットについて保存する数値を読みます（`~/.kiro/sessions/cli/<chat id>.json`、読み取りのみ）。それが 80% 以上になると、次の承認の質問または Unit チェックポイントに、チャットがどれだけいっぱいかを伝える一行が付き、一時停止して新しいチャットで続けることを提案します。作業の最初のターンですでに半分以上に達し、そのときと同じモデルを使い続けている場合は、同じモデルで新しいチャットを始めても、開始時点で同程度まで埋まります。その場合は新規チャットを提案せず、そのことを伝えます。決めるのはあなたの答えです。ひとりでに一時停止することはなく、その一行は一つのチャットで一度だけ出ます。

この一行が出ないのは、ステージの途中（どのみち尋ねられる質問と一緒にしか出ません）、Kiro がそのチャットの最初のターンを保存する前、このマシンに記録がないチャット、そして Kiro の更新で Kiro の数値の保存方法が変わった場合です。Kiro 自身の数値が上がっていくのが見えたら、同じことを手で行えます。

1. ステージの境界で止めます。承認し、同じ返答の中でいったんここで止めたいと伝えるか、`/aidlc park` と入力します。`/aidlc --status` は `Paused at <stage> (you stopped it); pick it back up with /aidlc --resume` と表示するようになります。
2. `/chat new` と入力して新しいチャットにします。Kiro は古いチャットを残し、`/chat resume` で戻せます。今いるチャットをリセットする `/clear` ではなく、こちらを使ってください。
3. `/aidlc --resume` と入力します。`/aidlc --status` はもう Paused と表示しません。

古いチャットで話し合ったものの、ファイルに書かなかったことは引き継がれません。だからステージの終わりが最適なタイミングです（[ワークフロー途中でのモデル変更](../11-session-management.md#ワークフロー途中でのモデル変更) を参照）。

### Kiro CLI (V2) で違うところ

| 領域 | Claude Code | Kiro CLI (V2) |
|------|-------------|----------|
| ゲートと質問 | `AskUserQuestion` ウィジェット | 番号付きの散文選択肢（番号で返す）。正本は `[Answer]:` タグ付きの questions ファイル |
| ステータスライン | 今のステージ + モデル + コンテキスト % | ない。`/aidlc --status` と、各ゲートの進捗行を使う。いっぱいになってきたチャットについては [Kiro CLI (V2) のチャットがいっぱいになってきたら](#kiro-cli-v2-のチャットがいっぱいになってきたら) を参照 |
| ディスパッチステージ（2.1 パイプライン、2.2 サブエージェント、2.4 モブ、3.5 サブエージェント） | `Task` ツール | Kiro の `subagent` ツール → エージェント設定（ペルソナ 14 体すべてが設定を出荷） |
| Construction スウォーム | 並行 `Task` フロア、任意の ultracode Workflow | サブエージェントの fan-out だけ。`AIDLC_USE_SWARM=1` は no-op と告知する |
| セッション監査イベント | `SESSION_STARTED/RESUMED/ENDED`、`SESSION_COMPACTED` | `SESSION_STARTED` だけ（Kiro にセッション終了／コンパクション前フックはない） |
| 転送ループの強制（Stop フック） | 対話 + ヘッドレス | 対話セッションだけ — `--no-interactive` の実行は stop-hook のブロックを守らない |
| 権限 | `settings.json` の許可リスト | ソース生成の投影: プロジェクト相対で実行する AI-DLC 自身のワークフローコマンド（エンジン、読み取り専用のディスパッチャコマンド、AI-DLC のツールスクリプト）。ネイティブと版付きリリースランタイム: `aidlc engine *`。ほかのシェルコマンドは聞く |
| ウェルカムメッセージ | セッション開始時に `settings.json` の `companyAnnouncements` から描画 | ない — Kiro にウェルカム描画の同等はない。セッション開始フックは再開文脈だけを注入する |
| MCP サーバー | 5 つ出荷（`.mcp.json`: `context7` + AWS 系 4 つ） | 同じ 5 つを `.kiro/settings/mcp.json` に出荷。既定はすべて無効。サーバーごとに `"disabled": false` を立てて有効にする。Kiro では Context7 にキーが要らない。Kiro は設定した HTTP ヘッダ値を、環境プレースホルダを展開せずそのまま送るから。AI-DLC 自身のチャットと委譲ペルソナ 14 体は、前回 config を実行した時点でこのファイルと `~/.kiro/settings/mcp.json` にあったすべてのサーバーを得る。呼び出しのたびに先にあなたに確認する。後から追加したサーバーは、config を再実行すると届く。Kiro CLI の v3 エンジンでは、ペルソナは config を実行しなくても、2 手目からそれらのファイルのすべてのサーバーを得る。 |

それ以外 — 状態機械、監査証跡、インテントのレコードディレクトリ（`aidlc/spaces/<space>/intents/<YYMMDD>-<label>/`）の下の成果物、ラーニングの手順、センサー、スコープ、深度／テスト戦略 — は同じコアを使うため、同じ動作です。ネイティブ導入は `aidlc` 経由で配送し、ソースコピーは `.kiro/tools/` の対応ツールを実行します。

プロジェクトの `aidlc/` ワークスペースはハーネス非依存です。ハーネス間の移動（または両方を並べて実行すること）は、対応はしていますが未テストです。アクティブなワークフローがある状態で衝突するハーネス導入を見つけると、`/aidlc --doctor` が警告します。

### Kiro CLI (V2) のフレームワーク開発者向け

`dist/kiro` は `core/` + `harness/kiro/` から `bun scripts/package.ts kiro` で **生成** されます（コアのコピーで `{{HARNESS_DIR}}` トークンを `.kiro` に置換し、`rules/` → `steering/` へ名前を付け替えます）。出力は無視され、ローカルです。`bun scripts/package.ts --check` は独立した一時ルートで二度ビルドし、結果をバイト比較して CI の決定論ガードとします。手で書く Kiro の面は `harness/kiro/` にあります。オーケストレータスキル（`skills/aidlc/`）、エージェント JSON（`agents/`）、フックアダプタ（`hooks/aidlc-kiro-adapter.ts`）、`settings/cli.json`、`settings/mcp.json`、`onboarding.fills.ts` — 直すのはそれら（または `core/`）であり、生成された `dist/kiro` ではありません。[Porting to a New Harness](../../harness-engineering/09-porting-to-a-new-harness.md) を見てください。ビルドは、それらのエージェント JSON のすべてのフックコマンドに `; exit $LASTEXITCODE` を付け足します（マニフェストの `hookCommandSuffix`）。Kiro CLI は Windows では PowerShell で、それ以外では bash でフックを起動し、この形はどちらでもフックの終了コード 2 を Kiro に返すので、Windows でも拒否がツール呼び出しを止めます。

Claude の双子と並んで、実機の TUI 通しテストがあります。`tests/e2e/t-tui-kiro-intent-capture.serial.test.ts` は出荷の木に対して `kiro-cli chat` をキー入力で駆動します（番号付き散文ゲートは推奨の "1" で答え、ディスク状態で終了します）。オプトインは `AIDLC_KIRO_TUI_LIVE=1` です。tmux、`kiro-cli`、ログイン済みの Kiro セッションがないときは、理由付きでスキップします。

## 次のステップ

導入と起動が済んだら、方法論の説明へ進みます。方法論はどのハーネスでも同じです。ハーネス非依存の章へ進んでください。

- [最初のワークフロー](../02-your-first-workflow.md) — 注釈付きの通し実行。
- [フェーズとステージ](../04-phases-and-stages.md) — 5 フェーズと 33 ステージ。
- [スコープ・深度・テスト戦略](../05-scopes-and-depth.md) — 作業に合う実行範囲の選び方。
- [用語集](../glossary.md) — 用語の定義。

ほかのハーネス: [Codex CLI で AI-DLC を動かす](codex-cli.md) · [Cursor で AI-DLC を動かす](cursor.md) · [ハーネス一覧](README.md)。
