# スコープ

## Classic scope（2.11.5）

新規 Classic は全 33 ステージのうち、Build and Test までの 18 ステージを選びます。Ideation・CI Pipeline・Operation は除外し、既存の記録済みグラフは維持します。深度・テストは Standard、レビューは advisory、Sensors / Learnings / Plan Approval は on、Skeleton / Summary Confirmation / Collaborators は off、Guard Policy は off です。Inception では各ステージで 1 回承認します。Construction を Unit ごとに進める場合は、各 Unit のコード計画と、「Review each checkpoint」ではそのチェックポイントを承認し、チームで担当する Unit は自分のゲートを保ちます。従来の 26 ステージは workshop で選べます。

AIDLC ワークフローのスコープの参照ページです（英語スナップショットの日本語訳）。

詳しくはユーザーガイドの [スコープと深度](../guide/05-scopes-and-depth.md) を参照してください。

## Feature scope

Feature スコープは、Initialization から Operation までの全 33 ステージを含み、深度は Standard です。
