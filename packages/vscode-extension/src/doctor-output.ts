import { stripVTControlCharacters } from "node:util";
import compatibility from "../data/doctor-compatibility.json";
import { translateDoctorText } from "./doctor-messages-ja.ts";

export type NativeDoctorCheck = {
  section: "machine" | "project" | "framework" | "other";
  status: "ok" | "warn" | "fail";
  label: string;
  fix?: string;
  originalLabel: string;
  originalFix?: string;
  translated: boolean;
  fixTranslated?: boolean;
};

export type NativeDoctorReport = {
  version: string;
  executedAt: string;
  outcome: "ok" | "warning" | "failed" | "unavailable";
  summary: string;
  checks: NativeDoctorCheck[];
  counts: { passed: number; warnings: number; failed: number } | null;
  rawOutput: string;
  unparsedOutput: string[];
  /** Informational recovery output; these rows are not diagnostic check counts. */
  parkedAttempts?: string[];
};

export type DoctorCommandResult = {
  code: number;
  stdout: string;
  stderr: string;
  failure?: "timeout" | "spawn" | "aborted" | "buffer" | "signal";
};

// The offline gate validates the evidence behind each release entry.
const formats: Record<string, { formatId: string }> = compatibility.releases;
const MAX_PARSE_LENGTH = 2 * 1024 * 1024;
const MAX_PARSE_LINES = 20_000;
const SECTION_ORDER = ["machine", "project", "framework"] as const;
const FAILURE_SUMMARIES = {
  timeout: "診断が制限時間内に完了しませんでした。取得できた原文を確認してください。",
  spawn: "診断コマンドを起動できませんでした。実行環境を確認してください。",
  aborted: "診断を中止しました。必要に応じて再実行してください。",
  buffer: "診断の出力が上限を超えたため、処理を中止しました。取得できた原文を確認してください。",
  signal: "診断コマンドが途中で終了しました。取得できた原文を確認してください。",
} satisfies Record<NonNullable<DoctorCommandResult["failure"]>, string>;

function sectionFor(line: string): NativeDoctorCheck["section"] | undefined {
  if (line === "Machine") return "machine";
  if (/^Project(?: \(.+\))?$/.test(line)) return "project";
  if (line === "Framework integrity") return "framework";
  return undefined;
}

/** 原文を残したまま既知の文言を翻訳し、未対応の項目には原文確認の案内を付ける。 */
function translateCheck(check: NativeDoctorCheck): void {
  const label = translateDoctorText(check.originalLabel, "label");
  check.label = label ?? "日本語訳が未対応の診断項目です。原文を確認してください。";
  check.translated = label !== null;
  if (check.originalFix !== undefined) {
    const fix = translateDoctorText(check.originalFix, "fix");
    check.fix = fix ?? "日本語訳が未対応の対処方法です。原文を確認してください。";
    check.fixTranslated = fix !== null;
  }
}

/**
 * verbose 出力の項目と集計を照合し、日本語表示用の結果を返す。
 * 不完全な出力や実行失敗は正常と判定せず、原文と取得できた項目を保持する。
 */
export function parseDoctorOutput(
  result: DoctorCommandResult,
  version: string,
  executedAt = new Date().toISOString(),
): NativeDoctorReport {
  return parseDoctorFormat(
    result,
    version,
    formats[version.trim().replace(/^v/, "")]?.formatId,
    executedAt,
  );
}

/** Candidate validation can exercise a known grammar without declaring a new release supported. */
export function parseDoctorFormat(
  result: DoctorCommandResult,
  version: string,
  formatId: string | undefined,
  executedAt = new Date().toISOString(),
): NativeDoctorReport {
  const rawOutput = result.stderr
    ? `${result.stdout}${result.stdout ? (result.stdout.endsWith("\n") ? "\n" : "\n\n") : ""}[標準エラー出力]\n${result.stderr}`
    : result.stdout;
  const report: NativeDoctorReport = {
    version,
    executedAt,
    outcome: "unavailable",
    summary: "診断結果を読み取れませんでした。原文を確認してください。",
    checks: [],
    counts: null,
    rawOutput,
    unparsedOutput: [],
  };
  const fallback = (summary: string): NativeDoctorReport => {
    report.summary = result.failure ? FAILURE_SUMMARIES[result.failure] : summary;
    report.unparsedOutput = rawOutput.trim() ? [rawOutput] : [];
    return report;
  };
  if (formatId !== "human-v1") {
    return fallback(
      `AI-DLC ${version} の診断形式はまだ日本語表示に対応していません。原文を確認してください。`,
    );
  }
  if (rawOutput.length > MAX_PARSE_LENGTH) {
    return fallback("診断結果が大きいため解析できませんでした。原文を確認してください。");
  }
  const lines = stripVTControlCharacters(result.stdout).replace(/\r\n?/g, "\n").split("\n");
  if (lines.length > MAX_PARSE_LINES) {
    return fallback("診断結果の行数が多いため解析できませんでした。原文を確認してください。");
  }

  let sawHeader = false;
  let section: NativeDoctorCheck["section"] = "other";
  let sectionCount = 0;
  let malformed = false;
  let footer: { failed: number; warnings: number } | undefined;
  let activeCheck: NativeDoctorCheck | undefined;
  let activeFix: NativeDoctorCheck | undefined;
  let inParkedAttempts = false;
  const finishCheck = (): void => {
    if (activeCheck && activeCheck.status !== "ok" && !activeCheck.originalFix?.trim()) {
      malformed = true;
    }
    activeCheck = undefined;
    activeFix = undefined;
  };

  for (const line of lines) {
    if (!line.trim()) {
      activeFix = undefined;
      continue;
    }
    if (line === "AI-DLC doctor" && !sawHeader && sectionCount === 0) {
      sawHeader = true;
      continue;
    }
    if (
      sawHeader &&
      sectionCount === 0 &&
      !footer &&
      /^Project folder for this report: .+ \(not the folder you ran doctor from\)\.$/.test(line)
    ) {
      continue;
    }
    const nextSection = sectionFor(line);
    if (nextSection && sawHeader && !footer) {
      finishCheck();
      if (SECTION_ORDER[sectionCount] !== nextSection) malformed = true;
      section = nextSection;
      inParkedAttempts = false;
      sectionCount++;
      continue;
    }
    if (
      line === "Parked attempts" &&
      section === "project" &&
      sectionCount === 2 &&
      !footer &&
      !inParkedAttempts
    ) {
      finishCheck();
      inParkedAttempts = true;
      report.parkedAttempts = [];
      continue;
    }
    if (inParkedAttempts) {
      const entry = /^ {2}ok +(.+) \/ (.+) \(repo (.+), age (\d+|unknown) days, mode (.+)\)$/.exec(
        line,
      );
      const restored = /^ {8}restored checkout: (present|absent) - (.+)$/.exec(line);
      const command = /^ {8}(restore|purge): (.+)$/.exec(line);
      const unavailable =
        /^ {8}(restore|purge) display unavailable: (.+); use (restore|purge)_operation from --json$/.exec(
          line,
        );
      const text = entry
        ? `保留した試行: ${entry[1]} / ${entry[2]}（リポジトリ ${entry[3]}、経過日数 ${entry[4]}、方式 ${entry[5]}）`
        : restored
          ? `復元先: ${restored[1] === "present" ? "存在します" : "未作成"} - ${restored[2]}`
          : command
            ? `${command[1] === "restore" ? "復元" : "破棄"}コマンド: ${command[2]}`
            : unavailable
              ? `コマンド表示不可（原文: ${unavailable[2]}）。--json の ${unavailable[3]}_operation を確認してください。`
              : null;
      if (text && (entry || report.parkedAttempts?.length)) report.parkedAttempts?.push(text);
      else report.unparsedOutput.push(line);
      continue;
    }
    const total = /^(\d+) problems?, (\d+) warnings?\.$/.exec(line);
    if (total && !footer && sawHeader) {
      finishCheck();
      footer = { failed: Number(total[1]), warnings: Number(total[2]) };
      if (!Number.isSafeInteger(footer.failed) || !Number.isSafeInteger(footer.warnings)) {
        malformed = true;
      }
      continue;
    }
    if (
      (line === "Warnings are advisory - if everything works, ignore them." &&
        footer &&
        footer.warnings > 0) ||
      (line === "Your install is ready." && footer?.failed === 0 && footer.warnings === 0)
    ) {
      continue;
    }
    const row = /^ {2}(ok|warn|fail) +(.+)$/.exec(line);
    if (row && sawHeader && section !== "other" && !footer) {
      finishCheck();
      const originalLabel = row[2]?.trim() ?? "";
      // Non-verbose aggregate rows do not identify the individual checks.
      if (!originalLabel || /^(?:all )?\d+ checks passed$/.test(originalLabel)) {
        malformed = true;
        report.unparsedOutput.push(line);
        continue;
      }
      activeCheck = {
        section,
        status: row[1] as NativeDoctorCheck["status"],
        label: "",
        originalLabel,
        translated: false,
      };
      report.checks.push(activeCheck);
      continue;
    }
    const fix = /^ {8}fix: ?(.*)$/.exec(line);
    if (fix && activeCheck && activeCheck.originalFix === undefined && !footer) {
      if (activeCheck.status === "ok") malformed = true;
      activeCheck.originalFix = fix[1] ?? "";
      activeFix = activeCheck;
      continue;
    }
    // The renderer interpolates remedies verbatim, including unindented newlines.
    // A blank line ends the remedy; unfamiliar status rows must remain unparsed.
    if (activeFix && !fix && !/^ {2}\S+ +/.test(line) && !footer) {
      activeFix.originalFix += `\n${line}`;
      continue;
    }
    activeFix = undefined;
    report.unparsedOutput.push(line);
  }
  finishCheck();
  for (const check of report.checks) translateCheck(check);
  if (result.stderr.trim()) report.unparsedOutput.push(`[標準エラー出力]\n${result.stderr}`);

  const counts = { passed: 0, warnings: 0, failed: 0 };
  for (const check of report.checks) {
    if (check.status === "ok") counts.passed++;
    else if (check.status === "warn") counts.warnings++;
    else counts.failed++;
  }
  const complete =
    sawHeader &&
    sectionCount === SECTION_ORDER.length &&
    footer !== undefined &&
    report.checks.length > 0 &&
    !malformed;
  const countsMatch = footer?.failed === counts.failed && footer.warnings === counts.warnings;
  if (complete && countsMatch) report.counts = counts;

  if (result.failure) {
    report.summary = FAILURE_SUMMARIES[result.failure];
  } else if (!complete) {
    report.summary = "診断結果が不完全、または未対応の形式です。原文を確認して再実行してください。";
  } else if (!countsMatch) {
    report.summary = "診断項目と集計の件数が一致しません。原文を確認してください。";
  } else if (result.code !== 0 && counts.failed === 0) {
    report.summary = `診断コマンドが終了コード ${result.code} で終了しました。原文を確認してください。`;
  } else {
    const untranslated = report.checks.some(
      (check) => !check.translated || check.fixTranslated === false,
    );
    report.outcome = counts.failed > 0 ? "failed" : counts.warnings > 0 ? "warning" : "ok";
    report.summary = `正常 ${counts.passed} 件、要確認 ${counts.warnings} 件、問題あり ${counts.failed} 件です。`;
    if (report.unparsedOutput.length > 0) {
      if (report.outcome === "ok") report.outcome = "warning";
      report.summary += " 解析できない出力があります。原文を確認してください。";
    }
    if (untranslated) {
      if (report.outcome === "ok") report.outcome = "warning";
      report.summary += " 日本語訳が未対応の項目があります。各項目の原文を確認してください。";
    }
  }
  return report;
}

/**
 * 診断カードを持たない画面向けに、各項目と対処方法をログ用のテキストにする。
 * 未翻訳の文言には原文を添え、解析不能・実行失敗時には取得した原文全体を表示する。
 * 要約は呼び出し元が既に表示しているため、ここでは重複させない。
 */
export function formatDoctorDetailsForLog(report: NativeDoctorReport): string {
  const statuses = { ok: "正常", warn: "要確認", fail: "問題あり" } as const;
  const lines: string[] = [];
  if (report.parkedAttempts?.length) lines.push("保留した試行:", ...report.parkedAttempts);
  for (const check of report.checks) {
    lines.push(`[${statuses[check.status]}] ${check.label}`);
    if (!check.translated) lines.push(`  項目の原文: ${check.originalLabel}`);
    if (check.fix) lines.push(`  対処方法: ${check.fix}`);
    if (check.fixTranslated === false && check.originalFix)
      lines.push(`  対処方法の原文: ${check.originalFix}`);
  }
  if (report.outcome === "unavailable") {
    lines.push(report.rawOutput ? `診断の原文:\n${report.rawOutput}` : "診断の原文はありません。");
  } else if (report.unparsedOutput.length > 0) {
    lines.push(`解析できない出力の原文:\n${report.unparsedOutput.join("\n")}`);
  }
  return lines.join("\n");
}
