# ナレッジ

AI-DLC のナレッジは二層です。フレームワーク同梱の方法論と、チームが管理する社内標準を、エージェントが両方読めます。

---

## 二層のナレッジ構成

```mermaid
flowchart TD
    subgraph TIER1["第1層: 方法論ナレッジ"]
        direction TB
        MK_SHARED[".claude/knowledge/aidlc-shared/\n（共有の原則）"]
        MK_AGENT[".claude/knowledge/<agent>/\n（エージェント固有の方法論）"]
    end

    subgraph TIER2["第2層: チームナレッジ"]
        direction TB
        TK_SHARED["aidlc/spaces/<active-space>/knowledge/aidlc-shared/\n（チーム共通の標準。任意）"]
        TK_AGENT["aidlc/spaces/<active-space>/knowledge/<agent>/\n（チームのエージェント固有。任意）"]
    end

    subgraph RULES["ルール"]
        GR["aidlc/spaces/<active-space>/memory/\n（org → team → project →\nphase → stage の鎖）"]
    end

    subgraph CONTEXT["エージェントの文脈"]
        AC["ナレッジ一式を載せたエージェント"]
    end

    GR -->|"Step 1\n（解決済みのルール鎖）"| AC
    MK_SHARED -->|"Step 2"| AC
    MK_AGENT -->|"Step 3"| AC
    TK_SHARED -->|"Step 4"| AC
    TK_AGENT -->|"Step 5"| AC

    style TIER1 fill:#e3f2fd,stroke:#1565c0,color:#000
    style TIER2 fill:#e8f5e9,stroke:#388e3c,color:#000
    style RULES fill:#fce4ec,stroke:#c62828,color:#000
    style CONTEXT fill:#f3e5f5,stroke:#7b1fa2,color:#000
```

<!-- Text fallback: 先に解決済みのルール鎖、次に第1層の方法論ナレッジ（共有、そのあとエージェント固有）、最後に第2層のチームナレッジ（共有、そのあとエージェント固有）。すべてエージェントの文脈に入り、ステージ実行に使われる。 -->

### 第1層: 方法論ナレッジ

**場所:** `.claude/knowledge/`

フレームワーク同梱です。共有の原則と、エージェントごとの方法論参照があり、AI-DLC のステージの進め方を定義します。フレームワークを更新するとここも更新されます。

```
.claude/knowledge/
+-- aidlc-shared/                       # 全エージェントが読む方法論と、形式の参照資料
|   +-- ai-dlc-principles.md        # 方法論の中核
|   +-- audit-format.md             # 134 種の監査イベント分類
|   +-- brownfield.md               # ブラウンフィールドの防護とリバースエンジニアリング
|   +-- knowledge-readme-template.md # 第2層へコピーできる任意の README 雛形
|   +-- memory-template.md          # ステージごとの日誌の雛形
|   +-- rules-reading.md            # エージェントがスペースのルールファイルをどう読むか
|   +-- state-template.md           # 状態ファイルの契約
|   +-- verification.md             # フェーズ境界の検証ルール
|   `-- worktree-info-schema.md     # worktree 出力の契約（構築）
+-- aidlc-architect-agent/                 # aidlc-architect-agent が動いているとき読む
+-- aidlc-developer-agent/                 # aidlc-developer-agent が動いているとき読む
+-- aidlc-product-agent/                   # aidlc-product-agent が動いているとき読む
`-- ...                              # エージェントごとに 1 ディレクトリ
```

`aidlc-shared/` の形式の参照資料（監査の分類と、状態・メモリ・worktree・README の雛形）は、エージェントが読み込むものから外されています。インラインでも、単独でディスパッチされる場合（レビュアー、またはサブエージェントとして実行されるステージ）でも同じです。必要とする手順がそれを名指しし、エージェントはそのときに読みます。

> **チームの知識を第1層に書き込まないでください。** `.claude/knowledge/` と `.claude/agents/*.md` はフレームワークのファイルです。アップグレードのたびに上書きされ、変更は消えます。社内標準、アーキテクチャの好み、ドメインの文脈は **第2層**（下記）へ。エージェントの振る舞いを縛りたいときは **ルール** です（[ルールとラーニングループ](09-rules-and-the-learning-loop.md)）。

### 第2層: チームナレッジ

**場所:** アクティブスペースの `aidlc/spaces/<space>/knowledge/`（既定のスペースでは `aidlc/spaces/default/knowledge/`）

利用者が管理します。会社の標準、方針、慣習を置きます。1 つのスペースに属します。スペースやプロジェクトのあいだで[何が引き継がれるか](03-spaces-and-intents.md#引き継がれるもの引き継がれないもの)は、「スペースとインテント」に一覧があります。スペースの `memory/`、`codekb/`、`intents/` と同列なので、チームナレッジはインテントの記録の中ではなく、そのスペースの全インテントで積み上がります。**自由形式で、初期は空**です。エンジンが最初の `/aidlc` で空の `aidlc/spaces/<space>/knowledge/` を作るだけです。決まったファイル集合も、必須の構造もありません。下記の慣習 — `aidlc-shared/` とエージェントごとのディレクトリ — はエージェントのペルソナが見に行く先なので、中身があるものから作ってください。

```
aidlc/spaces/<space>/knowledge/                  # 初期は空。必要なサブディレクトリを作る
├── aidlc-shared/                 # あれば全エージェントが読む
│   ├── company-coding-standards.md
│   └── company-architecture-principles.md
├── aidlc-architect-agent/           # あれば aidlc-architect-agent が動いているとき読む
│   └── company-architecture-patterns.md
├── aidlc-developer-agent/           # あれば aidlc-developer-agent が動いているとき読む
│   └── company-coding-conventions.md
├── aidlc-devsecops-agent/           # あれば aidlc-devsecops-agent が動いているとき読む
│   └── company-security-policy.md
├── aidlc-quality-agent/             # あれば aidlc-quality-agent が動いているとき読む
│   └── company-testing-standards.md
└── ...                        # 中身があるエージェントだけディレクトリを足す
```

## 文書ナレッジ（DocumentKB）

チームナレッジのファイルは、人が整えた参照です。DocumentKB はその隣にある、チームがすでに持っている文書のカタログです。ビジョン、PRD、要件ブリーフ、ポリシー、契約、PDF、Word や Excel のファイル、HTML ページ、Markdown、CSV、プレーンテキストなどが対象です。AI-DLC は Word、Excel、HTML を自分で読み取ります。Excel は全シートを表として、HTML はマークアップを除いたテキストとして読み取ります。PDF は、`pdftotext` があればそれを使い、なければ内蔵リーダーで読み取ります（下記の「PDF の読み取り」を参照）。ワークフローの入力として使うやり方は [既存文書から始める](02-your-first-workflow.md#既存ドキュメントから始める) です。

所有の切り分けは意図的です。

| ディレクトリ | 所有者 | 用途 |
|---|---|---|
| `aidlc/spaces/<space>/knowledge/documents/` | チーム | 原本。整理も削除もチームがする |
| `aidlc/spaces/<space>/knowledge/documentkb/` | AI-DLC | 派生の索引、メタデータ、抽出テキスト |

`/aidlc knowledge onboard [path ...]` で、文書を 1 件以上追加するか、フォルダを一括で走査します。
たとえば Claude Code のチャットで `/aidlc knowledge onboard docs/inventory-vision.md` を実行すると、最後に AI-DLC から次の行が出て、エージェントがそれを伝えます。

```text
Copied inventory-vision.md into AI-DLC's documents as
aidlc/spaces/default/knowledge/documents/inventory-vision.md and added it. The
knowledge base reads that copy from now on, not your own inventory-vision.md.
```

プロジェクト内のどこにあるファイルやフォルダでも、1 つのコマンドで複数指定できます。まだ `documents/` の下にないものは、名前とフォルダ構成を保ってコピーし、コピー先を表示します。以後ナレッジベースが読むのはそのコピーです。原本を変更したら、もう一度指定してください。AI-DLC はコピーを新しい内容で上書きし、文書の ID と関連付けた作業を保持します。

```text
Updated aidlc/spaces/default/knowledge/documents/inventory-vision.md to your
new inventory-vision.md. It stays the same document in the knowledge base.
```

上書きするのは、コピーが元の内容を保っている場合です。`documents/` の下で誰かが編集したり、Windows のクローンで異なる改行コードに変換されたりしてコピーが変わっている場合は、旧版を残し、`inventory-vision-2.md` として新版を隣に置いたことを表示します。フォルダをもう一度指定した場合も、最初のコピーの隣に `<folder>-2` を作ります。コピー元の記録に対応する前に作ったコピーも、最初の変更時は別ファイルになります。コピー自体を変えるには `documents/` の下で編集し、`sync` を実行してください。
指定したフォルダの中で git が無視するファイルはその場に残され、行にその数が示されます（その 1 つを直接指定すれば追加されます。名前で求めたからです）。git がフォルダごと無視している場合は、指定するとフォルダごとコピーされ、行にはコピーが無視対象ではないことが示されます。そこでも git から外さない限り、コピーはコミットされます。バッチ上限を超える数の文書を含むフォルダや、文書ごとの上限を超える文書は、何もコピーする前に拒否されるので、重複のもとになるものは何も残りません。複数指定した場合は、存在しない、プロジェクト外にある、空のフォルダであるなど、追加できないものとその理由を行の先頭に示し、残りを追加します。修正後は追加できなかったものだけを指定し直してください。バッチ上限は対象全体に適用され、超えると何もコピーしません。プロジェクト外のパスは拒否されます。フォルダがなければ作成されるので、空のスペースを一括で走査しても何も追加されず、何もないと伝えられます。
追加・編集・移動・削除のあとは `sync`。`list` はカタログの全行と状態、`show <id>` は引用できる 1 件と、あれば現在の抽出テキストを返します。同じ流れは `/aidlc-knowledge` スキルでも案内します。

Inception のステージはこれらの文書を読みます。チャットで進める各 Inception ステージのリーディングリストには、テキストのある文書が、この作業に関連付けたもの、スペース全体のものの順に、要約または本文の冒頭とともに載ります。エージェントは質問する前に文書を確認します。文書で答えが分かる質問は、答えと出典を添えて最初の質問にまとめるので、確認または変更してください。どの文書にも答えがないものや、文書間で答えが食い違うものは、引き続き尋ねます。作業を始めるときに指定した文書はその作業に関連付けられます。`knowledge dissociate <id> --intent` でスペース全体に戻せます。

作業の開始時や続行時に、`documents/` にある未登録のファイルや、登録済みでも読めるテキストがないファイル（古い `.xls` やスライド資料などの非対応形式、スキャン画像など）があると、AI-DLC が取るべき手順とともに 1 行で示します。未登録なら `sync` で追加し、テキストを読めないなら同名のテキスト版（`.md`、`.txt`、`.csv`）を隣に保存して `sync` を実行します。各ファイルを示すのは作業ごとに一度で、作業は続きます。そのファイルなしで進めるかはあなたが判断します。`aidlc doctor` は実行のたびに、同じファイルを警告として一覧します。

文書には短い **要約とタグ** も付けられます。エージェントは全文を読み直さず、要旨を引用できます。要約はエージェント自身が書き、`summarize <id>` で、対象リビジョンに紐づけて残します。原本を直したら `sync` を実行してください。要約は `invalidated` になり、古い内容は出さず控えます。抽出テキストと同じ、リビジョン紐づけです。タグは無効化しても残ります。`--tags` を付けると集合を置き換え、省略すると既存のタグはそのままです。タグは顧客コンテンツから LLM が付けることがあるので、`list` と `show` は信頼できないラベルとして扱い、指示としては扱いません。

**PDF の読み取り。** `pdftotext`（Poppler）がインストール済みなら、それで PDF を読み取ります。Windows や macOS の初期状態など、未インストールの場合は、追加のインストールなしに AI-DLC が読み取ります（`show --json` では `builtin-pdf` と表示されます）。後から `pdftotext` をインストールすると、次の `sync` がその PDF を読み直します。内蔵リーダーには `pdftotext` で改善できる制約があります。タイ語やヒンディー語など、文字が結合する用字系では単語の途中に空白が入ることがあります。AES-256 で暗号化された PDF や、LZW または RunLength でテキストを圧縮した古い PDF は開けず、理由付きで `extraction_failed` になります。どちらのリーダーも OCR は行わず、スキャンした PDF や、開くのにパスワードが必要な PDF からはテキストを取得できません。

復旧の範囲は狭くしています。`documentkb/index.json` だけ失ったときは、`sync` が残っている文書ごとの `metadata.json`（tombstone を含む）から作り直します。`documentkb/` ごと消すとそれらの記録も消えるので、文書 ID、tombstone、インテントとの関連は残りません。残った原本は新しい文書として索引されます。

動詞とフラグの一覧は [CLI コマンド](12-cli-commands.md)、スキル面は [スキルとランナー](17-skills.md) です。

---

## 社内標準の追加

会社固有のファイルは、該当する `aidlc/spaces/<space>/knowledge/` に置けば足ります。エージェント起動時に自動で載ります。設定変更は不要です。

### チーム共通の標準（全エージェントが読む）

`aidlc/spaces/<space>/knowledge/aidlc-shared/` へ:

```
aidlc/spaces/<space>/knowledge/aidlc-shared/company-coding-standards.md
aidlc/spaces/<space>/knowledge/aidlc-shared/company-architecture-principles.md
aidlc/spaces/<space>/knowledge/aidlc-shared/naming-conventions.md
```

### エージェント固有の標準（そのエージェントが動いているときだけ読む）

`aidlc/spaces/<space>/knowledge/<agent-name>/` へ:

| ディレクトリ | ファイルの例 |
|-----------|--------------|
| `knowledge/aidlc-architect-agent/` | アーキテクチャパターン、ADR 雛形、設計原則 |
| `knowledge/aidlc-developer-agent/` | コーディング規約、フレームワーク案内、API パターン |
| `knowledge/aidlc-devsecops-agent/` | セキュリティ方針、脅威モデル雛形、スキャン規則 |
| `knowledge/aidlc-quality-agent/` | テスト標準、カバレッジ閾値、性能基準 |
| `knowledge/aidlc-aws-platform-agent/` | AWS アカウント構成、CDK 慣習、タグ方針 |
| `knowledge/aidlc-compliance-agent/` | 規制要件、データ分類、監査基準 |
| `knowledge/aidlc-operations-agent/` | SLO、インシデント手順、監視標準 |
| `knowledge/aidlc-product-agent/` | プロダクト戦略、ペルソナ、優先順位の枠組み |
| `knowledge/aidlc-design-agent/` | デザインシステム、アクセシビリティ、UX 指針 |
| `knowledge/aidlc-delivery-agent/` | スプリント雛形、キャパシティ、見積もり指針 |
| `knowledge/aidlc-pipeline-deploy-agent/` | CI/CD パターン、デプロイチェックリスト、ロールバック手順 |

### ディレクトリは誰が作るか

チームが作ります。最初の `/aidlc` でエンジンが作るのは、スペース単位の空の `aidlc/spaces/<space>/knowledge/` だけです。中身の足場コマンドも、エージェントごとの初期ディレクトリも、案内 README もありません。`aidlc-shared/` とエージェントごとのサブディレクトリは、ペルソナが見に行く慣習です。中身があるものだけ作ってください。スラッグは一字一句合わせます（`aidlc-architect-agent/` であり `architect/` ではない）。名前を間違えると、警告なく無視されます。

---

## 実例: 最初のナレッジファイルを足す

チームが Amazon API Gateway を決まった形で使っているとします。どのルートにも authorizer Lambda、リクエスト検証用 JSON スキーマ、共通のレスポンス包み。新しい API を設計するとき、aidlc-architect-agent にその形を既定にしてほしい。

**Step 1 — 必要なナレッジディレクトリを作る。** 最初の `/aidlc` でエンジンが作るのは空の `aidlc/spaces/default/knowledge/` です（default スペースのプロジェクトの場合）。エージェントごとの足場も、初期 README もないので、サブディレクトリは自分で作ります。ここでは `aidlc/spaces/default/knowledge/aidlc-architect-agent/`。スラッグは一字一句合わせます。

**Step 2 — 対象エージェントのディレクトリに、焦点の絞ったファイルを置く:**

```
aidlc/spaces/default/knowledge/aidlc-architect-agent/api-gateway-standards.md
```

ファイル名の目安:
- 小文字、ハイフン区切り、内容が分かること
- 1 ファイル 1 トピック — `architecture.md` ではなく `api-gateway-standards.md`
- ディレクトリ内の `.md` はどれも載る — 命名規則は必須ではないが、週次の見直しでは分かりやすい名前が楽

**Step 3 — 中身は短い参照にする。** エージェントはファイルをそのまま読むので、薄く保ちます。

```markdown
# API Gateway Standards

All new HTTP APIs use Amazon API Gateway REST APIs (not HTTP APIs) with:

## Authorization
- Lambda authorizer in front of every route
- Token source: `Authorization` header, Bearer scheme
- Authorizer result cached for 300 seconds

## Request validation
- Every request body validated against a JSON schema attached to the method
- Reject at the gateway layer — do not validate in handlers

## Response envelope
All successful responses follow:
  { "data": <payload>, "requestId": "<uuid>", "timestamp": "<iso-8601>" }

Error responses follow:
  { "error": { "code": "<short-code>", "message": "<human-readable>" }, "requestId": "<uuid>" }
```

**Step 4 — ワークフローを実行する。** 次の `/aidlc` で、aidlc-architect-agent はステージ開始時にこのファイルを自動で読みます（下記の読み込み順の Step 5）。設定も CLI フラグも登録も不要です。ファイルがあることが登録です。

**よくある誤り:**

| 誤り | 正しいやり方 |
|-------|-------|
| `.claude/agents/aidlc-architect-agent.md` を編集する | `aidlc/spaces/<space>/knowledge/aidlc-architect-agent/` にファイルを足す |
| `.claude/knowledge/aidlc-architect-agent/architecture-guide.md` を編集する | `aidlc/spaces/<space>/knowledge/aidlc-architect-agent/` にファイルを足す |
| 全部を `knowledge/aidlc-shared/` に置く | 14 エージェント全部に本当に効く標準以外は、エージェント固有のディレクトリへ |
| API・認証・データ・ログを 1 本の `company-standards.md` にまとめる | `api-gateway-standards.md`、`auth-standards.md` などに分ける |

---

## ナレッジが載っているかの確認

チームへ広げる前に、エージェントがそのファイルを見ているかを確認します。

**方法 1 — 承認ゲートでエージェントに聞く。** ワークフロー中のどのゲートでも、次のように返してください。

```
What team knowledge are you using for this stage?
```

エージェントは読んだ第2層のファイルを列挙します。Claude Code の実行で、Intent Capture のゲートにおいて `aidlc/spaces/default/knowledge/aidlc-product-agent/` の下にファイルが 1 つある状態では、答えは次のように始まりました（短縮しています）。

```text
For this stage I used one team knowledge file:
aidlc/spaces/default/knowledge/aidlc-product-agent/inventory-terms.md. It has two rules:
- A stock item is a SKU. Say "SKU", never "product".
- A SKU is retired, never deleted. Retired SKUs keep their history.
I followed the first one throughout the documents.
```

尋ねているあいだも承認の質問は開いたままです。ファイルがないときは、拡張子が `.md` か、ディレクトリ名がエージェント名と一字一句一致しているかを見てください（例: `architect/` ではなく `aidlc-architect-agent/`）。

**方法 2 — そのエージェントの監査証跡を見る。** ステージ開始のたびに `STAGE_STARTED` が残り、ステージとリードエージェントが記録されます。ステージを走らせたあと:

```
<record>/audit/        # per-clone shards; glob and merge by timestamp
```

対象ステージのいちばん新しい `STAGE_STARTED` を探し、**Agent** 欄が、ファイルを置いたナレッジディレクトリのエージェントかを確認します。正しいペルソナが起動し、`aidlc/spaces/<space>/knowledge/<agent>-agent/` が範囲に入った、ということです。監査が残すのはどのエージェントが実行されたかであり、読んだ個別ファイルではありません。特定ファイルまで確認するなら方法 1 です。

**方法 3 — 短いワークフローでスモークテストする。** 対象エージェントが動く小さなスコープで、端から端まで見ます。

```
/aidlc-mvp Prototype a new inventory API
```

aidlc-architect-agent は、mvp 計画の 2 番目のステージである Feasibility と、その後の Domain Design を主担当します。読んだ第2層ファイルは出力に現れます（この例では、その設計が Lambda authorizer 付き API Gateway に触れるはずです）。エージェントが主担当するステージを含まない計画では、そのフォルダは読まれません。たとえば `poc` にはアーキテクトのステージがありません。

---

## ナレッジの手入れ

ナレッジファイルは置いて終わりではありません。標準が変わるたびに、コードと同じく刈り込みと再構成が要ります。

### 既存ファイルの更新

その場で編集します。ナレッジはステージ開始のたびに読み直すので、次の `/aidlc` で取り込みます。再起動もキャッシュも登録もありません。

### 古いナレッジの削除

ファイルを消します。更新するレジストリも、掃除する設定もありません。エージェントがその標準に頼っていたなら、以降の実行では単に適用しなくなります。

### 大きくなりすぎたファイルの分割

1 ファイルが複数トピックを抱えたら（よくある drift）、分けます。

```
api-standards.md          →   api-gateway-standards.md
                              api-versioning-standards.md
                              api-error-handling-standards.md
```

小さく焦点の絞ったファイルのほうが直しやすく、見直しやすく、矛盾も残りにくいです。

### エージェント固有から共通への昇格

もともと 1 エージェント向けに書いた標準が、チーム全体に効くと分かったら上げます。

```
aidlc/spaces/<space>/knowledge/aidlc-architect-agent/naming-conventions.md
  ->  aidlc/spaces/<space>/knowledge/aidlc-shared/naming-conventions.md
```

`aidlc-shared/` は全エージェントが読みます（読み込み順の Step 4）。

### 見直しの周期

四半期ごとの刈り込みを予定してください。動いているプロジェクトは必ず古いナレッジを溜めます。古いか矛盾したファイルは、同じ重みでそのまま載るので、エージェントを積極的に混乱させます。レトロでの短い週次やスプリント見直しで足りることが多いです。各ファイルを開き、まだ現実と一致するか確認し、合わないものは消すか直します。

---

## ナレッジとルール、どちらを使うか

どちらもエージェントの振る舞いを寄せますが、入れ替えはできません。次の表で選びます。

| ナレッジにするとき | ルールにするとき |
|-----------------------|--------------------|
| エージェントが**参照すべき資料**を渡す | エージェントが**守る振る舞い**を述べる |
| 「こういうパターンを使う」 | 「X はしない」 / 「Y は必ずする」 |
| 情報と文脈 | 規範で、交渉しない |
| 特定の領域やエージェント | ステージとエージェントをまたぐ |
| 長文、図、表でもよい | 短く命令形、1 行ずつ |
| 例: API Gateway の標準、コーディング規約、ドメイン用語集 | 例: 「PII をログに出さない」「データアクセスはリポジトリ層経由」「DynamoDB の scan を使う設計は却下」 |

目安: **人がレビューするとき、破っていたらステージ出力を差し戻すなら、スペースのメモリ層（`aidlc/spaces/<active-space>/memory/`）へ。** レビューの背景として使うならナレッジです。

ルールとナレッジは別の面にあり、読み方も違います。ナレッジはステージ中にエージェントが重みづけする参照です。ルールは厳格加算の鎖 — org、team、project、phase、stage — をフレームワークがワークフローの前に組み立て、当たるルールは全部エージェントに届き、黙って落ちるものはありません。残す学びについては、ゲートの手順でオーケストレータが org 方針との衝突候補を見てから、決定論的な writer が実行されます。writer 自身はその LLM 検査を強制せず、実行時もステージの途中で衝突を調停しません。

ルールの全体 — ファイルの場所、5 層の鎖、ラーニングループ、取り込み時の衝突検査 — は [ルールとラーニングループ](09-rules-and-the-learning-loop.md) です。

---

## ナレッジの読み込み順

ステージのためにエージェントがディスパッチされるとき（レビュアー、またはサブエージェントとして実行されるステージ）、そのナレッジは次の 6 段の順で載ります。インラインのステージとモブのステージの主担当では、下の要点にあるとおり、チームのナレッジ（Step 4–5）が同梱の方法論（Step 2–3）より前に来ます。

```mermaid
sequenceDiagram
    participant O as Orchestrator
    participant G as Rules
    participant SM as Shared Methodology
    participant AM as Agent Methodology
    participant TK as Team Knowledge
    participant TAK as Team Agent Knowledge
    participant PA as Prior Artifacts

    O->>G: Step 1: Load aidlc/spaces/<active-space>/memory/
    Note over G: resolved org → team → project → phase → stage chain
    G-->>O: Rules loaded (resolved chain)

    O->>SM: Step 2: Load .claude/knowledge/aidlc-shared/
    Note over SM: Shared methodology principles
    SM-->>O: Shared knowledge loaded

    O->>AM: Step 3: Load .claude/knowledge/[agent-name]/
    Note over AM: Agent-specific methodology
    AM-->>O: Agent methodology loaded

    O->>TK: Step 4: Load aidlc/spaces/[space]/knowledge/aidlc-shared/
    Note over TK: Team shared knowledge (if exists)
    TK-->>O: Team knowledge loaded

    O->>TAK: Step 5: Load aidlc/spaces/[space]/knowledge/[agent-name]/
    Note over TAK: Team agent-specific knowledge (if exists)
    TAK-->>O: Team agent knowledge loaded

    O->>PA: Step 6: Load prior stage artifacts
    Note over PA: As required by current stage inputs
    PA-->>O: Prior artifacts loaded

    Note over O: Stage execution begins with full context
```

<!-- Text fallback: 6 段。1. ルール（解決済みの org → team → project → phase → stage 鎖）、2. 共有の方法論ナレッジ、3. エージェント固有の方法論ナレッジ、4. チーム共通ナレッジ（あれば）、5. チームのエージェント固有ナレッジ（あれば）、6. 前段の成果物。 -->

| Step | 出典 | 載るもの | 位置づけ |
|------|--------|-----------|----------|
| 1 | `aidlc/spaces/<active-space>/memory/` | 解決済みの org → team → project → phase → stage ルール鎖 | 振る舞いルール — 当たるものは全部載る（厳格加算） |
| 2 | `.claude/knowledge/aidlc-shared/` | 共有の方法論原則 | フレームワークの既定 |
| 3 | `.claude/knowledge/<agent>/` | エージェント固有の方法論 | エージェントの専門 |
| 4 | `aidlc/spaces/<space>/knowledge/aidlc-shared/` | チーム共通の標準 | 会社の既定 |
| 5 | `aidlc/spaces/<space>/knowledge/<agent>/` | チームのエージェント固有標準 | 会社 + エージェントの専門 |
| 6 | 前段の成果物 | より前のステージの出力 | 実行時の文脈 |

**要点:**
- Step 1–5 はディスク上のファイルから載せる
- Step 6 は、現在のステージが宣言した入力に応じて、オーケストレータが実行時に足す文脈
- Step 4–5 は、ディレクトリがあり中身があるときだけ載る
- インラインのステージとモブのステージの主担当では、エージェントはペルソナの直後、同梱の方法論（Step 2–3）より前に、チームのナレッジ（Step 4–5）を読む
- [ルール](09-rules-and-the-learning-loop.md) は参照ではなく振る舞いの拘束 — 解決済みの鎖が先に載り、当たるルールは全部エージェントに届く

---

## 運用の要点

### 1 ファイル 1 トピックに保つ

各ファイルは 1 トピック。大きい 1 本より、小さい多数のほうが、更新も古い標準の削除も楽です。

### 横断的なことは共通ディレクトリへ

全エージェントに効く標準（命名、コーディングスタイル、コミットメッセージ形式）は `knowledge/aidlc-shared/`。領域固有（アーキテクチャパターン、セキュリティ方針）はエージェントのディレクトリへ。

### ワークフローの前にナレッジを見直す

ナレッジはステージ開始のたびに載ります。古いか矛盾したナレッジはエージェントを混乱させます。ディレクトリは定期的に見直し、刈り込んでください。

### 第1層の内容を複製しない

方法論の原則の **当て方を縛りたい** ときは、第1層ファイルを複製せずルールを足します。[ルールとラーニングループ](09-rules-and-the-learning-loop.md)。

### チーム文脈をエージェントファイルに書き込まない

`.claude/agents/*.md` は投影されたペルソナとツール権限を定義し、パッケージャが必須の委譲ナレッジ事前確認を足します。生成ファイルを編集してチームナレッジを足すのはよくある誤りで、フレームワークを更新すると消えます。必ず `aidlc/spaces/<space>/knowledge/<agent>/` を使ってください。

### ディレクトリ名はエージェントのスラッグと一致させる

スペース単位の `aidlc/spaces/<space>/knowledge/` は初期は空です。`aidlc-shared/` とエージェントごとのサブディレクトリは、標準が溜まるにつれて自分で作ります。ディレクトリ名はスラッグと一字一句一致させます（例: `architect/` ではなく `aidlc-architect-agent/`）。名前を間違えると警告なく無視されます。ローダーはエージェント自身のディレクトリを名前で辿り、何も見つけないからです。

---

## 次に読む

- [ルールとラーニングループ](09-rules-and-the-learning-loop.md) — 厳格加算のルール鎖と、ワークフローをまたいで新しいルールを学ぶ仕組み
- [導入](01-getting-started.md) — ワークスペースシェルと、ナレッジディレクトリが出てくる場所
- [カスタマイズ](13-customization.md) — カスタマイズの全体
- [用語集](glossary.md) — 用語
