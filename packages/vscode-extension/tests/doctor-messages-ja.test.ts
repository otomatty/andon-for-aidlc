import { describe, expect, it } from "vitest";
import { translateDoctorText } from "../src/doctor-messages-ja.ts";

describe("translateDoctorText", () => {
  it("translates v2.9.0 provider and copy-channel remedies without dropping commands", () => {
    expect(
      translateDoctorText("Providers: harness-managed model access; no answer needed", "label"),
    ).toContain("回答は不要");
    for (const remedy of [
      "Install Bun, then add its install directory to the Windows User or Machine PATH, not only a shell profile.",
      "Install Bun, then add ~/.bun/bin to the login-independent environment used by the harness, not only .zshrc or .bash_profile.",
    ]) {
      expect(
        translateDoctorText(
          "This project is a copy-channel projection, so its hooks run through Bun; a native install runs them through the aidlc command instead. " +
            remedy,
          "fix",
        ),
      ).toContain("手動コピー");
    }
    for (const command of [
      "aidlc config --harness cursor",
      "bun .cursor/tools/aidlc.ts config --harness cursor --from <the runtime/cursor/ root you copied from, or a checkout's dist/cursor/ tree>",
    ]) {
      expect(
        translateDoctorText(
          `run \`${command}\` in the project root to recreate the harness tree and workspace shell`,
          "fix",
        ),
      ).toContain(command);
      expect(
        translateDoctorText(
          `Run ${command} to restore the complete cursor projection, including sibling directories.`,
          "fix",
        ),
      ).toContain(command);
    }
    expect(
      translateDoctorText(
        "This project is a copy-channel projection, so its hooks run through Bun; a native install runs them through the aidlc command instead. Unknown future remedy.",
        "fix",
      ),
    ).toBeNull();
  });
  it.each([
    ["budget-entries", "directory entries", "ディレクトリ内の項目数", "250000", "件"],
    ["budget-directories", "directories", "ディレクトリ数", "100000", "件"],
    ["budget-symlinks", "symlinks", "シンボリックリンク数", "100000", "件"],
    ["budget-files", "files", "ファイル数", "250000", "件"],
    ["budget-bytes", "bytes of source", "ソースの容量", "4294967296", "バイト"],
  ])(
    "translates the %s source limit with its path and count",
    (code, unit, label, count, suffix) => {
      expect(
        translateDoctorText(
          `Workspace source boundary binds: no (${code} at packages/生成物: more than ${count} ${unit})`,
          "label",
        ),
      ).toBe(
        `ワークスペースのソース識別: packages/生成物 で${label}が上限 ${count} ${suffix}を超えています`,
      );
    },
  );

  it("translates missing source failure reasons and known symlink failures", () => {
    expect(
      translateDoctorText("Workspace source boundary binds: no (no reason was recorded)", "label"),
    ).toBe("ワークスペースのソース識別: 失敗しました。理由の記録はありません");
    expect(
      translateDoctorText(
        "Workspace source boundary binds: no (symlink-loop at src/shared: the symlink loops or its chain cannot be read)",
        "label",
      ),
    ).toBe(
      "ワークスペースのソース識別: src/shared のシンボリックリンクが循環しているか、参照先を読み取れません",
    );
  });

  it.each([
    [
      "dangling-symlink at src/shared: a registered source path resolves through a symlink whose target is missing",
      "登録済みのソースパス src/shared が経由するシンボリックリンクの参照先がありません",
    ],
    [
      "external-symlink at service-a/src/shared: a registered source path leaves the project through a symlink and comes back inside it",
      "登録済みのソースパス service-a/src/shared は、シンボリックリンクでプロジェクト外を経由して内部に戻ります",
    ],
    [
      "excluded-path at .git/hooks: a registered source path resolves into the framework shell or a hard-excluded directory",
      "登録済みのソースパスの実体 .git/hooks は、フレームワークのシェルまたは必ず除外されるディレクトリの配下にあります",
    ],
  ])("explains a known source boundary failure: %s", (failure, explanation) => {
    expect(translateDoctorText(`Workspace source boundary binds: no (${failure})`, "label")).toBe(
      `ワークスペースのソース識別: ${explanation}`,
    );
  });

  it("marks OS/parser details as original text and preserves punctuation and Windows paths", () => {
    const detail = "EACCES: permission denied, scandir 'C:\\Users\\開発者\\My Project (copy)'";
    expect(
      translateDoctorText(
        `Workspace source boundary binds: no (unreadable at service-a/src: the directory could not be listed: ${detail})`,
        "label",
      ),
    ).toBe(
      `ワークスペースのソース識別: service-a/src のディレクトリの一覧を取得できません。詳細（原文）: ${detail}`,
    );
    const parserDetail = 'Unexpected token "}", invalid JSON (line 2)';
    expect(
      translateDoctorText(
        `Workspace source boundary binds: no (registered-sources-invalid at .aidlc-source-paths.json: .aidlc-source-paths.json could not be parsed: ${parserDetail})`,
        "label",
      ),
    ).toBe(
      `ワークスペースのソース識別: .aidlc-source-paths.json の .aidlc-source-paths.json を解析できません。詳細（原文）: ${parserDetail}`,
    );
  });

  it("preserves the JSON-quoted invalid registered path", () => {
    const registered = JSON.stringify('../日本語\\"file.ts');
    expect(
      translateDoctorText(
        `Workspace source boundary binds: no (registered-sources-invalid at .aidlc-source-paths.json: registered source path ${registered} must be a relative path inside the project without "." or ".." segments)`,
        "label",
      ),
    ).toBe(
      `ワークスペースのソース識別: .aidlc-source-paths.json に登録したソースパス ${registered} は、"." や ".." を含まないプロジェクト内の相対パスにしてください`,
    );
  });
  it.each([
    [
      "Windows uninstall recovery: no pending continuations",
      "Windows のアンインストール復旧: 保留中の後処理はありません",
    ],
    [
      "Plugins: no AIDLC plugins installed",
      "プラグイン: AI-DLC プラグインはインストールされていません",
    ],
    ["Models: recorded policy is expressible", "モデル: 保存されたポリシーを適用できます"],
    [
      "Agent filename/name consistency: all agent files match declared names",
      "エージェント名: すべてのファイル名が宣言された名前と一致しています",
    ],
    ["Update: update cache is absent", "更新確認: キャッシュがありません"],
    ["Update: binary 2.8.0, latest 2.8.1", "更新確認: 使用中 2.8.0、最新 2.8.1"],
    ["Update: binary 2.8.1 is latest", "更新確認: 2.8.1 は最新です"],
    ["Plugins: 1 require sync - host:outdated", "プラグイン: 1 件の同期が必要です: host:outdated"],
    [
      "Plugins: 2 need attention - sample-one:conflict, host:current",
      "プラグイン: 2 件の確認が必要です: sample-one:conflict, host:current",
    ],
    ["Models: 2 policy issue(s)", "モデル: ポリシーに 2 件の問題があります"],
    [
      "Harness CLI: optional cursor is not installed",
      "実行環境の CLI: 任意の cursor はインストールされていません",
    ],
    [
      "Harness CLI: codex 0.144.0 is below 0.145.0",
      "実行環境の CLI: codex 0.144.0 は必要なバージョン 0.145.0 より古いです",
    ],
    ["Providers: 2 unmet item(s)", "プロバイダー: 2 件の未完了項目があります"],
    [
      "Scope validation: 12 scopes valid (47 advisories)",
      "スコープ検証: 12 件が有効です。注意事項 47 件",
    ],
    [
      "Schema validation: 33/33 stages validated",
      "スキーマ検証: 33 ステージのうち 33 件が正常です",
    ],
    [
      "Schema validation: 2 of 33 stage(s) failed",
      "スキーマ検証: 33 ステージのうち 2 件が失敗しました",
    ],
    [
      "Orphan stage files: 2 graph entries have no file on disk",
      "ステージファイル: グラフの 2 件に対応するファイルがありません",
    ],
    ["Stale branches: 3 drift", "古いブランチ: 3 件の不一致があります"],
    ["Orphan worktrees: check failed", "対応のない作業ツリー: 検査に失敗しました"],
    ["Rule drift: check failed", "ルールの不一致: 検査に失敗しました"],
    [
      "Paired sensor coverage: 2/3 guardrails paired (4 feedforward-only)",
      "ルールとセンサーの対応: 3 件のうち 2 件が対応済みです。事前指示のみ 4 件",
    ],
    ["Practices staleness: affirmed 1 day ago", "開発手順の確認時期: 1 日前に確認済みです"],
    [
      "Practices staleness: affirmed 35 days ago (advisory: > 30 days; consider re-running practices-discovery)",
      "開発手順の確認時期: 35 日前で、30 日を超えています。practices-discovery での再確認を検討してください",
    ],
    [
      'Hook "aidlc-state-sync" has not fired in over 4h.',
      "フック「aidlc-state-sync」は 4 時間以上実行されていません。",
    ],
    [
      "[state-audit-drift] Audit recorded WORKFLOW_COMPLETED but state Status=In Progress.",
      "[state-audit-drift] 監査には WORKFLOW_COMPLETED がありますが、状態は Status=In Progress です。",
    ],
    [
      '[gate-unresolved] Stage "stage-123abcd" has an unresolved approval gate.',
      "[gate-unresolved] ステージ「stage-123abcd」に未解決の承認があります。",
    ],
    [
      "runtime-graph.json is older than its authored stage inputs.",
      "runtime-graph.json が元のステージ定義より古くなっています。",
    ],
  ])("translates a core diagnostic: %s", (source, expected) => {
    expect(translateDoctorText(source, "label")).toBe(expected);
  });

  it("preserves Windows paths, Japanese filenames and version values", () => {
    const path = "C:\\Users\\開発者\\My Project\\aidlc.settings.json";
    expect(translateDoctorText(`Settings project: ${path} is invalid`, "label")).toBe(
      `プロジェクト設定: ${path} は不正です`,
    );
    expect(
      translateDoctorText(
        `Windows uninstall recovery: 2 pending and 1 invalid continuation(s): ${path}`,
        "label",
      ),
    ).toBe(`Windows のアンインストール復旧: 保留中 2 件、不正な後処理 1 件: ${path}`);
    const bin = "C:\\Users\\開発者\\.bun\\bin\\bun.exe";
    expect(
      translateDoctorText(`Runtime hook PATH: bun -> ${bin} (non-interactive baseline)`, "label"),
    ).toBe(`フックの PATH: bun → ${bin}。非対話実行の環境で利用できます`);
    expect(
      translateDoctorText("Project runtime stamp: 2.8.0; selected engine: 2.8.1", "label"),
    ).toBe("プロジェクトのランタイム情報: 2.8.0、選択中のエンジン: 2.8.1");
  });

  it("uses a neutral file-check label for both passing and failing checks", () => {
    expect(translateDoctorText("settings.json present", "label")).toBe("settings.json の存在確認");
    expect(translateDoctorText("hooks.json present (hook wiring)", "label")).toBe(
      "hooks.json の存在確認: フックの登録",
    );
    expect(
      translateDoctorText(
        "rules/aidlc-phase-ideation.mdc present (Ideation phase rule (agent-decided read instruction))",
        "label",
      ),
    ).toBe(
      "rules/aidlc-phase-ideation.mdc の存在確認: 構想フェーズのルール。エージェントの判断で読み込みます",
    );
  });

  it.each([
    ["run `aidlc config`", "`aidlc config` を実行してください"],
    [
      "run `aidlc config --unpin` or write one release version id",
      "`aidlc config --unpin` を実行するか、リリースのバージョン ID を一つ記載してください",
    ],
    [
      "run `aidlc config --unpin` or write one strict semver",
      "`aidlc config --unpin` を実行するか、厳密なセマンティックバージョンを一つ記載してください",
    ],
    [
      "run `bun .claude/tools/aidlc.ts doctor --verbose`, correct the named condition, then rerun `bun .claude/tools/aidlc.ts doctor`",
      "`bun .claude/tools/aidlc.ts doctor --verbose` を実行し、表示された問題を修正してから `bun .claude/tools/aidlc.ts doctor` を再実行してください",
    ],
    [
      "run `aidlc config --force` to restore .claude/settings.json from the installed runtime",
      "`aidlc config --force` を実行し、インストール済みランタイムから .claude/settings.json を復元してください",
    ],
    [
      "restore .claude/settings.json from git, or re-copy `dist/claude/.claude/settings.json` from the aidlc-workflows checkout",
      "Git から .claude/settings.json を復元するか、aidlc-workflows の作業ディレクトリから `dist/claude/.claude/settings.json` をコピーし直してください",
    ],
    [
      "Configure the provider in Cursor and select it for the active chat session.",
      "Cursor でプロバイダーを設定し、現在のチャットセッションで選択してください。",
    ],
    [
      "The workflow is waiting at an approval gate. Resolve it with `/aidlc` (answer the open question / approve or reject the stage), then continue.",
      "ワークフローは承認待ちです。`/aidlc` で未回答の質問に答えるか、ステージを承認または却下してから続行してください。",
    ],
    [
      "No compiled runtime graph. Re-run `aidlc engine graph compile`. If it never appears, the rebuild-stage-graph hook is not firing on this harness.",
      "コンパイル済みの実行時グラフがありません。`aidlc engine graph compile` を再実行してください。生成されない場合、この実行環境で rebuild-stage-graph フックが動作していません。",
    ],
    [
      "A state write was lost after the audit event landed. Set Status=Completed in aidlc-state.md, or restart the workflow if the state is otherwise inconsistent.",
      "監査イベントの記録後に状態の保存が失われています。aidlc-state.md に Status=Completed を設定してください。ほかにも状態の不整合がある場合は、ワークフローを再開してください。",
    ],
  ])("translates a remedy without changing commands: %s", (source, expected) => {
    expect(translateDoctorText(source, "fix")).toBe(expected);
  });

  it("preserves punctuation and metacharacters inside a command", () => {
    const command = 'bun "C:\\My Project\\診断.ts" --path "$HOME" --literal $(value)';
    expect(translateDoctorText(`run \`${command}\``, "fix")).toBe(
      `\`${command}\` を実行してください`,
    );
  });

  it("translates complete multiline and joined remedies only when every part is known", () => {
    const first = "run `aidlc config`";
    const second = "run `aidlc doctor`";
    expect(translateDoctorText(`${first}\n${second}`, "fix")).toBe(
      "`aidlc config` を実行してください\n`aidlc doctor` を実行してください",
    );
    expect(translateDoctorText(`${first}\r\n\r\n${second}`, "fix")).toBe(
      "`aidlc config` を実行してください\r\n\r\n`aidlc doctor` を実行してください",
    );
    expect(translateDoctorText(`${first}; ${second}`, "fix")).toBe(
      "`aidlc config` を実行してください; `aidlc doctor` を実行してください",
    );
    expect(translateDoctorText(`${first}\nPlugin's unknown follow-up action`, "fix")).toBeNull();
    expect(translateDoctorText(`${first}; Plugin's unknown follow-up action`, "fix")).toBeNull();
  });

  it.each([
    "Custom plugin: database credentials have expired",
    "Workspace source boundary binds: 4eae264319b7 plus an unknown explanation",
    "Workspace source boundary binds: no (budget-files at src: a future failure explanation)",
    "Workspace source boundary binds: no (future-code at src: unexpected detail)",
    "Workspace source boundary binds: no (unreadable at src: a future failure explanation)",
    "Workspace source boundary binds: no (dangling-symlink at src: a future failure explanation)",
    "Workspace source boundary binds: no (registered-sources-invalid at src: a future failure explanation)",
    "Models: 1 policy issue(s) - cursor: a future policy issue",
    "Update: some future update failure",
    "Plugins: 1 require sync - plugin:ready plus a new English explanation",
    "settings.json present (a future configuration purpose)",
    "settings.json present (constructor)",
    "constructor: check failed",
    "Plugin-specific check: check failed",
    "[custom-plugin] Unknown plugin report",
    '[custom-plugin] [gate-unresolved] Stage "stage-a" has an unresolved approval gate.',
    "Stage graph present but malformed",
    'Hook "aidlc-check" has not fired in over 4h. Additional unknown explanation.',
    "__proto__",
    "",
  ])("keeps unknown text available for an explicit original-text fallback: %s", (source) => {
    expect(translateDoctorText(source, "label")).toBeNull();
  });

  it("does not confuse labels with remedies", () => {
    expect(translateDoctorText("Models: recorded policy is expressible", "fix")).toBeNull();
    expect(translateDoctorText("run `aidlc config`", "label")).toBeNull();
    expect(translateDoctorText("Unknown new remedy", "fix")).toBeNull();
  });

  it("keeps authored policy prose untranslated instead of claiming a prefix translation is complete", () => {
    expect(
      translateDoctorText(
        'Rule drift: 1 team/project rule(s) overlap org policy (review for contradiction): aidlc/spaces/default/memory/team.md ## Way of Working <-> org "We use **trunk-based development**."',
        "label",
      ),
    ).toBeNull();
    expect(
      translateDoctorText("Workspace records: not a git repo - nothing to commit", "label"),
    ).toBe("ワークスペースの記録: Git リポジトリではないため、コミット対象はありません");
  });

  it("translates every v2.11.0 diagnostic, including rows the captures do not reach", () => {
    const labels: [string, string][] = [
      ["AIDLC hooks have not run in this project yet", "まだ一度も実行されていません"],
      ["AI-DLC files: not checked, no record of what AI-DLC wrote", "確認していません"],
      ["Plugins: none in this project", "このプロジェクトにはありません"],
      ["Hooks last fired: record-human-turn 2026-10-09T04:21:35Z", "record-human-turn 2026-10-09T04:21:35Z"],
      [
        "Multi-harness install detected (.claude + .cursor, all on 2.11.0) with an active workflow - supported but untested; keep all trees at the same framework version",
        ".claude + .cursor（すべて 2.11.0）",
      ],
      [
        "Harness trees on different releases: Claude Code (.claude) 2.11.0, Cursor (.cursor) 2.10.0 (the project is pinned to 2.11.0) - a workflow can behave differently depending on which tool runs it",
        "Claude Code (.claude) 2.11.0, Cursor (.cursor) 2.10.0（プロジェクトの固定バージョンは 2.11.0）",
      ],
      [
        "Runtime hook PATH: bun is on this shell's PATH (/home/me/.bun/bin/bun) but not on the system-wide PATH",
        "/home/me/.bun/bin/bun",
      ],
      [
        "Windows uninstall recovery: 1 pending, 0 failed, and 2 invalid continuation(s)",
        "保留中 1 件、失敗 0 件、不正な後処理 2 件",
      ],
      [
        "Update: You're on 2.12.0, newer than the latest stable 2.11.0. To go back to stable 2.11.0: aidlc update --channel stable. To keep getting previews: aidlc config --channel preview.",
        "aidlc config --channel preview",
      ],
      ["Flags: 1 check switched off", "1 件の検査"],
      ["Flags: 3 checks switched off", "3 件の検査"],
      [
        "AI-DLC files: 2 changed in this project, so `aidlc config` keeps them and stops (.claude/x.md, .claude/y.md)",
        "`aidlc config`",
      ],
      [
        "[stage-state-audit-drift] aidlc-state.md shows code-generation as not started, but the audit log shows it completed.",
        "[stage-state-audit-drift] aidlc-state.md では code-generation が未着手",
      ],
      [
        "[current-stage-not-started] aidlc-state.md names build-and-test as the current stage but shows it as not started.",
        "build-and-test が現在のステージ",
      ],
      ["Session model: claude-opus-4.7, from your personal Kiro settings", "claude-opus-4.7"],
    ];
    for (const [source, expected] of labels) {
      const translated = translateDoctorText(source, "label");
      expect(translated, source).not.toBeNull();
      expect(translated, source).toContain(expected);
    }
    const fixes: [string, string][] = [
      [
        "add --verbose to see the details, correct the named condition, then run doctor again",
        "--verbose",
      ],
      [
        'Set "disableAllHooks": false in this project\'s .claude/settings.local.json; it works in the same chat.',
        '"disableAllHooks": false',
      ],
      [
        "This is expected before your first Codex chat in this folder. If you already started one, type /hooks in Codex, press t to trust all, then press Esc, and run doctor again.",
        "/hooks",
      ],
      [
        "This is expected before your first opencode chat in this folder. If you already started one, quit opencode and start it again with just `opencode` in /work/日本語 project, then run doctor again.",
        "/work/日本語 project",
      ],
      [
        "run `bun .claude/tools/aidlc.ts engine orchestrate next` as its own command; it hands the current step out again, and an approval that still matches is kept",
        "`bun .claude/tools/aidlc.ts engine orchestrate next`",
      ],
      [
        "The resolve output is corrupt. Re-run the resolve step (`$aidlc` will recompute the plan), or remove .aidlc-engine/plan.json to force a fresh resolve.",
        "`$aidlc`",
      ],
      [
        "AI-DLC in this project runs on Bun (the installed aidlc command does not need it). Install Bun, then add ~/.bun/bin to the PATH Claude Code starts with (a file in /etc/paths.d), not only .zshrc or .bash_profile.",
        "Claude Code の起動時の PATH（a file in /etc/paths.d）",
      ],
      [
        "The workflow refuses to finish build-and-test while it shows as not started. If build-and-test is the stage you are working on, edit aidlc-state.md: change `- [ ] build-and-test` to `- [-] build-and-test`. Otherwise set Current Stage to the stage the workflow is actually on.",
        "change `- [ ] build-and-test` to `- [-] build-and-test`",
      ],
    ];
    for (const [source, expected] of fixes) {
      const translated = translateDoctorText(source, "fix");
      expect(translated, source).not.toBeNull();
      expect(translated, source).toContain(expected);
    }
  });

  it("translates every v2.11.1 diagnostic, including rows the captures do not reach", () => {
    const labels: [string, string][] = [
      ["Update: not checked yet (run `aidlc update --check` to check)", "`aidlc update --check`"],
      [
        "active space method copy current (aidlc/active-memory/ holds aidlc/spaces/default/memory/)",
        "aidlc/spaces/default/memory/",
      ],
      [
        "active space method copy is behind aidlc/spaces/team-a/memory/ (org.md, team.md); your chats read that copy",
        "（org.md, team.md）",
      ],
      ["Plugin marketplace: /home/me/.local/share/aidlc/plugins", "/home/me/.local/share/aidlc/plugins"],
      [
        "Plugin marketplace: not created yet; run `aidlc use 2.11.1` to create it at C:\\Users\\me\\AppData\\Local\\aidlc\\plugins",
        "C:\\Users\\me\\AppData\\Local\\aidlc\\plugins",
      ],
      [
        "Plugin marketplace: /p holds files AI-DLC did not write, so updates do not refresh it: notes.txt, x/",
        "notes.txt, x/",
      ],
      ["Plugin marketplace: /p lists the plugins of AI-DLC 2.11.0, not 2.11.1", "AI-DLC 2.11.0"],
      ["Plugin marketplace: /p lists the plugins of AI-DLC an earlier release, not 2.11.1", "以前のリリース"],
      [
        "agents/aidlc.json or agents/aidlc-aidlc.md present (conductor wiring)",
        "agents/aidlc-aidlc.md",
      ],
      ["Stale branches: 0 observed (git is not installed)", "git がインストールされていません"],
      [
        "Your replies are not being recorded: 1 step or approval so far and no message of yours on record",
        "1 件",
      ],
      [
        "Your replies are not being recorded: 4 steps or approvals so far and no message of yours on record",
        "4 件",
      ],
      [
        "AI-DLC files: unchanged since AI-DLC wrote them, apart from 2 agent files Kiro upgraded for its 3.0 engine",
        "2 件",
      ],
      ["Plugins: 1 require sync; team-x paused: needs base-y, which is off", "team-x は一時停止中"],
      [
        "Plugins: composed state is current; team-x paused: needs base-y, which is off - team-x:paused",
        "team-x:paused",
      ],
      [
        "Plugins: focus 0.1.0 in this project (no host plugin list to compare versions with)",
        "focus 0.1.0",
      ],
      [
        "Kiro Workflows is on, so AI-DLC's reviews and helpers do not run in your Kiro IDE chats",
        "Kiro Workflows",
      ],
      ["Kiro terminal: Git Bash", "Git Bash"],
      ["Kiro terminal: C:\\Users\\me\\settings.json could not be read as JSONC", "JSONC"],
      [
        "AI-DLC hook aidlc-review-freeze is switched off in Kiro's Agent Hooks: reviewed work is not protected",
        "aidlc-review-freeze",
      ],
      [
        "AI-DLC hooks switched off in Kiro's Agent Hooks: aidlc-session-start (your first prompt starts the session instead); aidlc-old (it no longer runs)",
        "aidlc-old（実行されなくなります）",
      ],
      [
        "Request folder: files in aidlc/.aidlc-request-text/ hold your own requests (2 that git tracks, 1 not ignored)",
        "git が追跡しているもの 2 件",
      ],
      [
        "Workspace records: 3 uncommitted change(s) under aidlc/ (advisory - the shared records travel by git; commit & push them so teammates get them once the request folder steps below are done)",
        "3 件",
      ],
      [
        "Session model: claude-opus-4.7 runs at extra-high effort, which claude-opus-4.7 does not offer",
        "extra-high",
      ],
      [
        "Session model: claude-opus-4.7 at extra-high effort (thorough), from your personal Kiro settings",
        "extra-high（thorough）",
      ],
      [
        "Session model: m1 at low effort, from your personal Kiro settings; the thorough preset asks for extra-high (`aidlc config models --session-model m1` applies it)",
        "`aidlc config models --session-model m1`",
      ],
      [
        'Your opencode setting asks before every shell command; in this project AI-DLC\'s permission rules replace that short form. To keep asking, write it as "bash": {"*": "ask"} in ~/.config/opencode/opencode.json.',
        '"bash": {"*": "ask"}',
      ],
      [
        'Your opencode settings ask before every shell command and refuse every file edit; in this project AI-DLC\'s permission rules replace those short forms. To keep them, write them as "bash": {"*": "ask"} and "edit": {"*": "deny"} in ~/a.json.',
        "ファイル編集を毎回拒否",
      ],
    ];
    for (const [source, expected] of labels) {
      const translated = translateDoctorText(source, "label");
      expect(translated, source).not.toBeNull();
      expect(translated, source).toContain(expected);
    }
    const fixes: [string, string][] = [
      ["run `aidlc engine plugin sync`", "`aidlc engine plugin sync`"],
      [
        "ask the agent to set Kiro's terminal to PowerShell, or run `aidlc config trust --kiro-terminal powershell` (a Kiro setting for all your projects); then restart Kiro",
        "`aidlc config trust --kiro-terminal powershell`",
      ],
      [
        "ask the agent to turn Kiro Workflows off, or run `aidlc config trust --kiro-workflows off` (a Kiro setting for all your projects); then run Developer: Reload Window from the Command Palette",
        "Developer: Reload Window",
      ],
      ["fix the error in C:\\Users\\me\\settings.json", "C:\\Users\\me\\settings.json"],
      [
        'turn aidlc-review-freeze back on under Kiro\'s Agent Hooks, or set "enabled": true in .kiro/hooks/aidlc-review-freeze.json',
        ".kiro/hooks/aidlc-review-freeze.json",
      ],
      ["run `aidlc use 2.11.1`; it names anything that stops the refresh", "`aidlc use 2.11.1`"],
      [
        "make aidlc/active-memory/ writable in the project root (it is AI-DLC's git-ignored copy; remove what is there if it is not a plain folder of files), then run /aidlc or `aidlc engine space switch default`",
        "`aidlc engine space switch default`",
      ],
      [
        "add the line `aidlc/.aidlc-request-text/` to the project folder's .gitignore, and check no later rule of yours un-ignores it, then in the project folder, take the tracked ones out of git, keeping the files: `git rm --cached -r -f -- aidlc/.aidlc-request-text/`, then commit and push the removal and the .gitignore change",
        "`git rm --cached -r -f -- aidlc/.aidlc-request-text/`",
      ],
      [
        "run `aidlc config models`, or choose one in Kiro with /model, then /model set-current-as-default to save it",
        "/model set-current-as-default",
      ],
      [
        "run `aidlc config models --session-model m1`, or choose an effort in Kiro with /effort",
        "/effort",
      ],
      [
        "The plan question is asked as usual, and the build starts without a check of the project's files. Repair the source boundary: add the offending path to the exclude list in .aidlc-source-paths.json, declare real source under an excluded directory in its paths list, or remove the broken symlink; then run next.",
        ".aidlc-source-paths.json",
      ],
    ];
    for (const [source, expected] of fixes) {
      const translated = translateDoctorText(source, "fix");
      expect(translated, source).not.toBeNull();
      expect(translated, source).toContain(expected);
    }
  });

  it("translates the 2.11.3 Doctor lines and still translates the older forms", () => {
    const hooksTail =
      "AI-DLC cannot run (audit, state sync, sensors, and stage-graph rebuild are all silently skipped even though the hook files are present)";
    const hooksEm = `Hooks DISABLED via "disableAllHooks": true in .claude/settings.local.json — ${hooksTail}`;
    const hooksHyphen = `Hooks DISABLED via "disableAllHooks": true in .claude/settings.local.json - ${hooksTail}`;
    const hooksJa = translateDoctorText(hooksEm, "label");
    expect(hooksJa).not.toBeNull();
    expect(hooksJa).toContain(".claude/settings.local.json");
    expect(translateDoctorText(hooksHyphen, "label")).toBe(hooksJa);

    const kept: [string, "label" | "fix", string[]][] = [
      [
        'settings/cli.json sets "chat.agentEngine": "v3" and "chat.defaultAgent": "aidlc" (Kiro CLI hooks run only on v3: start it with `kiro-cli --v3`)',
        "label",
        ["`kiro-cli --v3`"],
      ],
      [
        'This is expected before your first Kiro CLI chat in this folder. If you already started one, type /agent and pick aidlc; if Kiro says agent "aidlc" needs upgrading for this agent engine, quit Kiro and start it again in this folder with: kiro-cli --v2 --agent aidlc (Kiro CLI 2.21.4 or later; for an older one, see the AI-DLC Kiro CLI guide). Then run doctor again.',
        "fix",
        ["kiro-cli --v2 --agent aidlc", "2.21.4"],
      ],
      [
        "This is expected before your first chat message here. If you already sent one, trust this folder in Kiro IDE: choose Trust Folder & Continue when Kiro asks whether you trust it, or select Manage on the Restricted Mode banner, then Trust. Then run Developer: Reload Window from the Command Palette (Ctrl+Shift+P, or Cmd+Shift+P on macOS), send a message and run doctor again. If AI-DLC was installed while Kiro IDE was open, quit Kiro IDE fully and reopen it instead: it keeps the PATH it started with, so its hooks cannot find aidlc, and Reload Window does not change that. In Kiro CLI, quit Kiro and start `kiro-cli` again in this folder.",
        "fix",
        ["`kiro-cli`"],
      ],
      [
        "This is expected before your first chat message here. If you already sent one, trust this folder in Kiro IDE: choose Trust Folder & Continue when Kiro asks whether you trust it, or select Manage on the Restricted Mode banner, then Trust. Then run Developer: Reload Window from the Command Palette (Ctrl+Shift+P, or Cmd+Shift+P on macOS), send a message and run doctor again. If AI-DLC was installed while Kiro IDE was open, quit Kiro IDE fully and reopen it instead: it keeps the PATH it started with, so its hooks cannot find aidlc, and Reload Window does not change that. In Kiro CLI, quit Kiro and start `kiro-cli --v3` again in this folder (if Kiro asks whether you trust this workspace and you know what is in this folder, choose 'Trust, continue').",
        "fix",
        ["`kiro-cli --v3`"],
      ],
      ["Install or upgrade opencode to 1.18.29 or later; OpenCode 2 works too.", "fix", ["1.18.29"]],
    ];
    for (const [source, kind, tokens] of kept) {
      const translated = translateDoctorText(source, kind);
      expect(translated, source).not.toBeNull();
      for (const token of tokens) expect(translated, source).toContain(token);
    }

    expect(translateDoctorText("Kiro ignore sources: none present", "label")).toBe(
      "Kiro の除外設定: ありません",
    );
    expect(
      translateDoctorText("Kiro ignore sources: none hide .kiro/ (3 file(s) checked)", "label"),
    ).toBe("Kiro の除外設定: .kiro/ を隠す設定はありません（3 件のファイルを確認）");
    expect(translateDoctorText("Kiro IDE ignore sources: none present", "label")).toBe(
      "Kiro IDE の除外設定: ありません",
    );
    expect(
      translateDoctorText("Kiro IDE ignore sources: none hide .kiro/ (3 file(s) checked)", "label"),
    ).toBe("Kiro IDE の除外設定: .kiro/ を隠す設定はありません（3 件のファイルを確認）");
  });

  it("translates the 2.11.4 and 2.11.5 Doctor lines and still translates the older forms", () => {
    const records =
      "Workspace records: 2 uncommitted change(s) under aidlc/ (advisory - the shared records travel by git; ";
    const trust =
      "Native command trust: host hooks and permission entries select the installed `aidlc` command";
    const cliRestart = "then quit Kiro and start `kiro-cli --v3` again in this folder";
    const rulePath = "aidlc/spaces/default/memory/team.md";
    const pluginMissing =
      "installed plugin missing from your host's list; if you composed it from its folder, it keeps working and needs nothing; otherwise reinstall it in your host, or run `aidlc engine plugin sync --prune-missing` to remove it and everything it added to this project";
    const uninstall =
      "resolve the reported problem, then run `& 'C:\\Program Files\\aidlc.exe' uninstall --purge` to retry";
    const uninstallTail =
      "; a cleanup that stopped before removing files is planned again from what is on disk";
    const discard = "aidlc engine worktree discard --slug <slug> --intent <record> --space <space>";
    const instruction = "Codex reads AGENTS.override.md";
    const rows: [string, "label" | "fix", string][] = [
      [
        records +
          "commit & push so teammates get them: `git add aidlc/`, `git commit`, `git push`)",
        "label",
        "`git add aidlc/`、`git commit`、`git push`",
      ],
      [records + "commit & push so teammates get them)", "label", "コミットしてプッシュ"],
      [
        records +
          "commit & push so teammates get them: `git add aidlc/ && git commit && git push`)",
        "label",
        "`git add aidlc/ && git commit && git push`",
      ],
      ...(
        ["request folder", "forwarding latch", "request folder and forwarding latch"] as const
      ).flatMap((blocker): [string, "label" | "fix", string][] => {
        const name = {
          "request folder": "依頼フォルダー",
          "forwarding latch": "依頼の転送記録",
          "request folder and forwarding latch": "依頼フォルダーと依頼の転送記録",
        }[blocker];
        return [
          [
            records +
              `commit & push them so teammates get them once the ${blocker} steps below are done)`,
            "label",
            name,
          ],
          [`do the ${blocker} steps below first; then this row names the commit`, "fix", name],
        ];
      }),
      [
        "AI-DLC hook aidlc-guard-tool-call is switched off: the approved plan, reviewed work and AI-DLC's records are not protected",
        "label",
        "承認した計画",
      ],
      [
        "AI-DLC hook aidlc-guard-tool-call is switched off in Kiro's Agent Hooks: the approved plan, reviewed work and AI-DLC's records are not protected",
        "label",
        "Kiro の Agent Hooks",
      ],
      [
        "AI-DLC hooks switched off: aidlc-session-start (your first prompt starts the session instead); aidlc-after-shell (it no longer runs)",
        "label",
        "aidlc-after-shell（実行されなくなります）",
      ],
      [
        "AI-DLC hooks switched off in Kiro's Agent Hooks: aidlc-session-start (your first prompt starts the session instead)",
        "label",
        "Kiro の Agent Hooks",
      ],
      [
        `in Kiro CLI, change "enabled": false to true in .kiro/hooks/aidlc-guard-tool-call.kiro.hook, ${cliRestart}; in Kiro IDE, turn aidlc-guard-tool-call back on under Agent Hooks`,
        "fix",
        "`.kiro/hooks/aidlc-guard-tool-call.kiro.hook`",
      ],
      [
        `in Kiro CLI, change "enabled": false to true in their .kiro/hooks/ files, ${cliRestart}; in Kiro IDE, turn them back on under Agent Hooks`,
        "fix",
        "`.kiro/hooks/`",
      ],
      [
        'turn aidlc-guard-tool-call back on under Kiro\'s Agent Hooks, or set "enabled": true in .kiro/hooks/aidlc-guard-tool-call.kiro.hook',
        "fix",
        '"enabled": true',
      ],
      [
        'turn them back on under Kiro\'s Agent Hooks, or set "enabled": true in their .kiro/hooks/ files',
        "fix",
        ".kiro/hooks/",
      ],
      [
        "This is expected before your first Kiro CLI chat in this folder. If you already started one, type /agent and pick aidlc; if aidlc is not in that list, type /upgrade-agent and choose the workspace agents, then quit Kiro and start `kiro-cli --v3` again in this folder; or, to switch this project to Kiro, quit Kiro, run `bun .kiro/tools/aidlc.ts config --harness kiro` in a terminal in this folder and, once it has finished, start `kiro-cli --v3`; or quit Kiro and start it again in this folder with: kiro-cli --v2 --agent aidlc (Kiro CLI 2.21.4 or later; for an older one, see the AI-DLC Kiro CLI guide). Then run doctor again.",
        "fix",
        "`bun .kiro/tools/aidlc.ts config --harness kiro`",
      ],
      [
        `Instruction file: block present, user content preserved; framework-owned file intact; ${instruction} instead of AGENTS.md`,
        "label",
        "フレームワーク管理ファイルも正常です",
      ],
      [
        `Instruction file: hand-modified - conflict (AGENTS.md); block or file missing (.codex/AGENTS.md); ${instruction}, which has no AI-DLC block; AI-DLC keeps its block in AGENTS.md`,
        "label",
        "ブロックまたはファイルがありません",
      ],
      [
        `Instruction file: ${instruction}, whose AI-DLC block is not the current one; AI-DLC keeps its block in AGENTS.md`,
        "label",
        "AI-DLC のブロックが最新ではありません",
      ],
      [
        `Instruction file: ${instruction}, whose AI-DLC:agents markers are unmatched or duplicated; AI-DLC keeps its block in AGENTS.md`,
        "label",
        "`AI-DLC:agents`",
      ],
      ["Instruction file: hand-modified - conflict (AGENTS.md)", "label", "AGENTS.md"],
      ["Instruction file: block or file missing (AGENTS.md)", "label", "AGENTS.md"],
      ["Instruction file: framework-owned file intact", "label", "管理ファイルは正常です"],
      [
        "to keep your version, move AGENTS.md somewhere else, then run `aidlc config` to recreate it; if you want Codex to read it too, copy the AI-DLC:agents block from AGENTS.md into AGENTS.override.md, keeping your own text",
        "fix",
        "`AGENTS.override.md`",
      ],
      [
        "if you want Codex to read it too, run `bun .codex/tools/aidlc.ts config` to write AI-DLC's block to AGENTS.md, then copy it into AGENTS.override.md, keeping your own text",
        "fix",
        "`bun .codex/tools/aidlc.ts config`",
      ],
      [
        "if you want Codex to read the current one, replace the AI-DLC block and any unmatched or duplicate AI-DLC:agents markers in AGENTS.override.md with the block from AGENTS.md, keeping your own text",
        "fix",
        "`AI-DLC:agents`",
      ],
      [
        "if you want Codex to read the current one, run `aidlc config` to write AI-DLC's block to AGENTS.md, then replace the AI-DLC block and any unmatched or duplicate AI-DLC:agents markers in AGENTS.override.md with it, keeping your own text",
        "fix",
        "`aidlc config`",
      ],
      [trust, "label", "`aidlc`"],
      [
        trust +
          "; your Claude Code settings also allow every Bash command without asking (`Bash` in .claude/settings.json)",
        "label",
        "確認なしで許可",
      ],
      [
        "if no background subagent is actually running, delete aidlc/.aidlc-subagent-inflight yourself. Stale or malformed entries never authorize the Stop hook, but the ledger should not linger.",
        "fix",
        "`aidlc/.aidlc-subagent-inflight`",
      ],
      [
        "if no background subagent is actually running, delete it ('rm aidlc/.aidlc-subagent-inflight'). Stale or malformed entries never authorize the Stop hook, but the ledger should not linger.",
        "fix",
        "'rm aidlc/.aidlc-subagent-inflight'",
      ],
      [
        "A proposed plan change is waiting for the person's answer (approve, edit or reject)",
        "label",
        "承認、編集、却下",
      ],
      ["answer the proposed plan change in the chat that shows it", "fix", "チャットで回答"],
      [
        "Left over from an earlier AI-DLC version and no longer read: aidlc/.aidlc-compose-pending (safe to delete)",
        "label",
        "`aidlc/.aidlc-compose-pending`",
      ],
      ["delete aidlc/.aidlc-compose-pending", "fix", "`aidlc/.aidlc-compose-pending`"],
      [
        "Compose marker present (aidlc/.aidlc-compose-pending, under 1h old, fresh)",
        "label",
        "1 時間未満",
      ],
      ["Compose marker present (aidlc/.aidlc-compose-pending, 26h old, stale)", "label", "26 時間"],
      [
        "if no in-flight compose gate is actually pending, delete it ('rm aidlc/.aidlc-compose-pending') or resolve the pending gate. A stale marker no longer disables the Stop hook, but it should not linger.",
        "fix",
        "rm aidlc/.aidlc-compose-pending",
      ],
      [
        `Inspect unrecognised names and unknown intent ownership. Recognised state files have no owning Bolt Refs entry or WORKTREE_DISCARDED row. Recover via '${discard}' (idempotent).`,
        "fix",
        discard,
      ],
      [
        `1 unmatched (no audit trail): bolt-example; 1 cleanup-orphan (merge/discard landed, dir persists): bolt-other. Inspect the owning intent, then remove via '${discard}'.`,
        "fix",
        "bolt-other",
      ],
      [
        "state files for example exist but slug not in Bolt Refs and no WORKTREE_DISCARDED row. Recover via 'aidlc-worktree discard --slug <slug>' (idempotent).",
        "fix",
        "aidlc-worktree discard --slug <slug>",
      ],
      [
        uninstall + " (or reinstall if that command no longer runs)" + uninstallTail,
        "fix",
        "`& 'C:\\Program Files\\aidlc.exe' uninstall --purge`",
      ],
      [
        uninstall + " (or reinstall if that command is gone)" + uninstallTail,
        "fix",
        "再インストール",
      ],
      [
        "the last uninstall stopped and its record is gone or unreadable: run `aidlc uninstall` or the installer; either one clears the listed files",
        "fix",
        "`aidlc uninstall`",
      ],
      [
        "keep the listed journal, cleanup script, and fence for inspection; see Troubleshooting",
        "fix",
        "Troubleshooting",
      ],
      [
        "Forwarding latch: aidlc/.aidlc-forwarding-latch holds the words of a request of yours (1 that git tracks, 2 not ignored, 3 taken out of git, not committed yet)",
        "label",
        "git から外したが未コミットのもの 3 件",
      ],
      [
        "add the line `aidlc/.aidlc-forwarding-latch` to the project folder's .gitignore, and check no later rule of yours un-ignores it, then in the project folder, take it out of git, keeping the file: `git rm --cached -f -- aidlc/.aidlc-forwarding-latch`, then commit and push the removal and the .gitignore change",
        "fix",
        "`git rm --cached -f -- aidlc/.aidlc-forwarding-latch`",
      ],
      [
        "Workspace .gitignore: no managed block yet (advisory - run `aidlc system workspace-sync` once you declare repos)",
        "label",
        "宣言したら",
      ],
      [
        "Workspace .gitignore: managed block missing (advisory - run `aidlc system workspace-sync` to generate it)",
        "label",
        "`aidlc system workspace-sync`",
      ],
      [
        "Workspace .gitignore: managed block stale vs repos.json (advisory - run `aidlc system workspace-sync` to regenerate it)",
        "label",
        "生成し直してください",
      ],
      [
        "Workspace repos: 2 manifest/disk drift (advisory - declared but not cloned [backend] - run `aidlc system workspace-sync`; on disk but not in repos.json [frontend] - add them to repos.json so the declared set matches what the runtime discovers (they already work at runtime; this only keeps clone/sync accurate))",
        "label",
        "ディスク上にありますが",
      ],
      ["Agent models: in Kiro CLI's model list", "label", "モデル一覧にあります"],
      [
        "Agent models: not checked against Kiro CLI's model list (Kiro did not answer)",
        "label",
        "応答しなかった",
      ],
      [
        "Agent aidlc's model claude-sonnet is not in Kiro CLI's model list; Kiro runs an agent whose model it does not offer on your chat's model",
        "label",
        "`claude-sonnet`",
      ],
      [
        "run `bun .kiro/tools/aidlc.ts config models --harness kiro --agent aidlc --model <id>` with a model from `kiro-cli chat --list-models`; `bun .kiro/tools/aidlc.ts config models --harness kiro --show` shows where its model is set",
        "fix",
        "`kiro-cli chat --list-models`",
      ],
      [
        "Kiro terminal: this terminal runs without Kiro's shell integration, so every command shows exit code -1 and output after its first second is cut off (AI-DLC keeps its own replies in a file)",
        "label",
        "終了コード -1",
      ],
      [
        "check that Kiro's setting `terminal.integrated.shellIntegration.enabled` is on and that Kiro's terminal is PowerShell with no extra arguments in its profile (Kiro may not start it in other terminals), then restart Kiro",
        "fix",
        "`terminal.integrated.shellIntegration.enabled`",
      ],
      [
        "in Kiro's PowerShell terminal, run `Get-ExecutionPolicy -List` and `$ExecutionContext.SessionState.LanguageMode`: when MachinePolicy or UserPolicy is set, or the language mode is not FullLanguage, your organization manages it; when Process is set, Kiro took it from where it was started: start Kiro from the Start menu instead; when the policy in effect comes from CurrentUser or LocalMachine and is Restricted or AllSigned, `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` there lets Kiro's script load; then restart Kiro",
        "fix",
        "`Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`",
      ],
      [
        'Registered repo "backend" has no folder in the workspace: Reverse Engineering would analyse the whole workspace under its name',
        "label",
        "`backend`",
      ],
      [
        'restore or clone "backend" into the workspace folder; if this work no longer covers it, `aidlc engine intent remove-repo backend`',
        "fix",
        "`aidlc engine intent remove-repo backend`",
      ],
      [
        "This project is in an iCloud Drive folder; sync can change files AI-DLC checks",
        "label",
        "iCloud Drive",
      ],
      ["move it out of the synced folder or pause sync for it", "fix", "同期を一時停止"],
      [
        "do what the row says for each file, then run `bun .claude/tools/aidlc.ts knowledge sync`",
        "fix",
        "`bun .claude/tools/aidlc.ts knowledge sync`",
      ],
      [
        "State Version: 7 (AI-DLC brings this record up to 8 at its next step)",
        "label",
        "この記録を 8 に更新",
      ],
      [
        "State Version: 8 (brought up from 7 on 2026-11-20; the record as it was is aidlc/original state.md)",
        "label",
        "`aidlc/original state.md`",
      ],
      [
        "This plan was set up with a newer AI-DLC, and this computer has 2.11.5. To carry on: `aidlc update`, then `aidlc config --harness claude --yes` in this project.",
        "fix",
        "`aidlc update`",
      ],
      [
        "This plan was set up with AI-DLC 2.12.0 or newer, and this project has AI-DLC 2.11.5, copied in by hand. To carry on, get the copy runtime of AI-DLC 2.12.0 or newer (aidlc-copy-runtime-<version>.tar.gz and its .sha256, from the releases on GitHub) into one folder, then run `bun .claude/tools/aidlc.ts config --harness claude --from <that file>` in this project.",
        "fix",
        "AI-DLC 2.12.0 以降",
      ],
      [
        "This plan was set up with AI-DLC 2.12.0 or newer, and this project is pinned to AI-DLC 2.11.5 in .aidlc-version. To carry on, pin it to the release your teammate uses with `aidlc config --pin <that version> --yes`; the pin changes for everyone on the project.",
        "fix",
        "`.aidlc-version`",
      ],
      [
        "This plan was set up with a newer AI-DLC, and this computer has 2.11.5 from Homebrew. To carry on: brew upgrade aidlc, then `aidlc config --harness claude --yes` in this project.",
        "fix",
        "`brew upgrade aidlc`",
      ],
      [
        "This plan was set up with a newer AI-DLC, and this computer has 2.11.5 from Nix. To carry on: upgrade aidlc through Nix, then `aidlc config --harness claude --yes` in this project.",
        "fix",
        "Nix で `aidlc` を更新",
      ],
      [
        "Plugin command: sample's command 'plan' is not added: AI-DLC's own plan command has that name.",
        "label",
        "AI-DLC 自身のコマンド",
      ],
      [
        "Plugin command: sample's command 'plan' is not added: the plan plan has that name.",
        "label",
        "計画と同じ名前",
      ],
      [
        "Plugin command: sample's command 'plan' is not added: the other plugin's command has that name.",
        "label",
        "プラグイン other",
      ],
      [
        ".claude/settings.json is missing from this project, so Claude Code runs none of AI-DLC's hooks here. In a terminal in this folder, run `aidlc config --harness claude` to put back AI-DLC's hooks (your own hooks are kept), then exit Claude Code and start it again in this folder, and type /aidlc.",
        "fix",
        "`aidlc config --harness claude`",
      ],
      [
        ".claude/settings.json in this project does not register AI-DLC's hooks, so Claude Code runs none of them here. In a terminal in this folder, run `bun .claude/tools/aidlc.ts config --harness claude --from <the runtime/claude root you copied from>` to put back AI-DLC's hooks (your own hooks are kept), then exit Claude Code and start it again in this folder, and type /aidlc.",
        "fix",
        "--from <the runtime/claude root you copied from>",
      ],
      [
        "Claude Code cannot read this project's .claude/settings.json because it is not valid JSON, so it runs none of AI-DLC's hooks here. Correct the file, then exit Claude Code and start it again in this folder, and type /aidlc.",
        "fix",
        "有効な JSON",
      ],
      [
        "This is expected before your first chat message here. If you already sent one in Kiro CLI, quit Kiro and start `kiro-cli --v3` again in this folder (if Kiro asks whether you trust this workspace and you know what is in this folder, choose 'Trust, continue'), then send a message and run doctor again. If you sent it in Kiro IDE, trust this folder there: choose Trust Folder & Continue when Kiro asks whether you trust it, or select Manage on the Restricted Mode banner, then Trust. Then run Developer: Reload Window from the Command Palette (Ctrl+Shift+P, or Cmd+Shift+P on macOS), send a message and run doctor again. If AI-DLC was installed while Kiro IDE was open, quit Kiro IDE fully and reopen it instead: it keeps the PATH it started with, so its hooks cannot find aidlc, and Reload Window does not change that.",
        "fix",
        "`kiro-cli --v3`",
      ],
      [
        "run `aidlc config --force` to restore .kiro/agents/aidlc.json from the installed runtime (Kiro CLI (V2)) or run `aidlc config --force` to restore .kiro/agents/aidlc-aidlc.md from the installed runtime (Kiro IDE and Kiro CLI v3)",
        "fix",
        "Kiro CLI (V2) では",
      ],
      [
        "restore .kiro/agents/aidlc.json from git, or re-copy `dist/kiro/.kiro/agents/aidlc.json` from the aidlc-workflows checkout (Kiro CLI (V2)) or restore .kiro/agents/aidlc-aidlc.md from git, or re-copy `dist/kiro-ide/.kiro/agents/aidlc-aidlc.md` from the aidlc-workflows checkout (Kiro IDE and Kiro CLI v3)",
        "fix",
        "`dist/kiro-ide/.kiro/agents/aidlc-aidlc.md`",
      ],
      [pluginMissing, "fix", "そのまま使える"],
      [`${pluginMissing}; ${pluginMissing}`, "fix", "そのまま使える"],
      [
        `sample: rules missing from ${rulePath}; sample: rules in ${rulePath} differ from the plugin's; other: rules in ${rulePath} cannot be read (EACCES) - correct any sidecar or target issue named above, then re-run \`/aidlc plugin sync\` (or \`aidlc engine plugin sync\` with the plugin root environment set). Hook-carrying hosts retry sync on the next session start.`,
        "fix",
        "プラグインルートを示す環境変数",
      ],
      [
        `sample: stage measure; sample: rules in ${rulePath} cannot be read (${rulePath}: unpaired plugin fragment for sample) - correct any sidecar or target issue named above, then re-run \`aidlc compose sample\`. Hook-carrying hosts retry sync on the next session start.`,
        "fix",
        "開始・終了マーカーが対になっておらず",
      ],
    ];
    for (const [source, kind, expected] of rows) {
      expect(translateDoctorText(source, kind), source).toContain(expected);
    }
  });

  it("translates every product and path-list shape in the untracked setup warning", () => {
    for (const product of [
      "Claude Code",
      "Cursor",
      "Codex CLI",
      "GitHub Copilot",
      "opencode",
      "Kiro CLI",
      "Kiro",
    ]) {
      for (const paths of [
        ".gitignore",
        ".claude/ and .gitignore",
        ".vscode/settings.json, .github/ and .gitignore",
      ]) {
        const source = `git does not track AI-DLC's setup for ${product} in this project yet: ${paths}. Commit them so teammates who use ${product} get the same setup.`;
        expect(translateDoctorText(source, "label")).toBe(
          `このプロジェクトの ${product} 用 AI-DLC 設定は、まだ git で追跡されていません（\`${paths}\`）。${product} を使うチームメンバーにも同じ設定が届くよう、これらをコミットしてください。`,
        );
      }
    }
  });

  it("translates unread document groups with punctuation and escaped quotes in names", () => {
    const header =
      "Documents AI-DLC's knowledge base cannot read yet in aidlc/spaces/default/knowledge/documents/: ";
    const sentences = [
      [
        String.raw`"first. \"and\" next.md" is not in the knowledge base yet.`,
        "まだ登録されていません",
      ],
      ['"a.md", "b.md" and "c.md" changed since they were added.', "登録後に変更"],
      [
        'The knowledge base has no reader for "story.epub": save it as .md, .txt or .csv beside it.',
        "`.csv`",
      ],
      [
        '"report.xlsx" was added before AI-DLC could read Word, Excel and HTML files.',
        "Word、Excel、HTML",
      ],
      ['"paper.pdf" was added before AI-DLC could read a PDF without pdftotext.', "`pdftotext`"],
      [
        'The program set up to read "paper-a.pdf" and "paper-b.pdf" is not installed on this computer: install it, or save each as .md beside the original.',
        "プログラムをインストール",
      ],
      ['"broken.docx" could not be read: save it again, or as .md beside it.', "保存し直す"],
      [
        '"scan1.pdf" and 2 more have no text to read, as with a scanned page: save a text version as .md beside each.',
        '"scan1.pdf" ほか 2 件',
      ],
    ] as const;
    const source = header + sentences.map(([sentence]) => sentence).join(" ");
    const translated = translateDoctorText(source, "label");
    for (const [, expected] of sentences) expect(translated).toContain(expected);
    expect(translated).toContain(String.raw`"first. \"and\" next.md"`);
    expect(translateDoctorText(source + " Unknown reason.", "label")).toBeNull();
  });

  it("keeps native and copy-channel commands in the 2.11.5 remedies", () => {
    for (const invoke of ["aidlc", "bun .claude/tools/aidlc.ts"]) {
      const remedies = [
        [`Run ${invoke} config flags again to reapply the recorded default scope.`, "config flags"],
        [`Restore .claude/settings.json, then rerun ${invoke} config flags.`, "config flags"],
        [
          `Install the plugin or rerun ${invoke} config project with the installed plugin set.`,
          "config project",
        ],
        [`Repair .mcp.json, then rerun ${invoke} config project.`, "config project"],
        [
          `Run ${invoke} config project --mcp defaults to reapply consented entries.`,
          "config project --mcp defaults",
        ],
        [
          `Run ${invoke} config project --mcp none to remove framework-owned MCP entries.`,
          "config project --mcp none",
        ],
        [
          `Run ${invoke} config providers again to reapply the recorded answer to .claude/settings.json.`,
          "config providers",
        ],
        [
          `Restore the selected harness configuration files, then rerun ${invoke} config providers.`,
          "config providers",
        ],
        [
          `run ${invoke} system workspace-sync, which adds "settings": { "chat.agent.maxRequests": 200 } to workspace.code-workspace, or add it yourself; below 100, VS Code stops a long stage to ask "Continue to iterate?" and the chat waits until someone answers`,
          "system workspace-sync",
        ],
      ] as const;
      for (const [source, command] of remedies) {
        expect(translateDoctorText(source, "fix"), source).toContain(`\`${invoke} ${command}\``);
      }
    }
  });
});
