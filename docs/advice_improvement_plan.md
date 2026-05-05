# 思考ガイド精度向上の次フェーズ計画

## Summary

- 完了済み:
    - 4要素抽出、比較表示、簡易アドバイス生成は実装済み。
    - force / slow / prepare / counter / defend / avoid-race の方針カテゴリ分岐は導入済み。
    - attackDefenseBalance と attackContinuity は方針分岐へ投入済み。
    - policy.reasonFactors はUIチップとして表示済み。
    - USI解析の評価値・PV初手は engineReference として、理由文とは分離して表示済み。
    - 方針カテゴリの実戦ベースラインテストは追加済み。
- 未完了:
    - attackDefenseBalance / attackContinuity の入力特徴がまだ粗い。
    - 玉の堅さは、囲い名・守備ネットワーク・厚み・広さの分離が未完成。
    - 働きは、攻め・守り・遊び駒・ライン・打ち込み余地の説明粒度がまだ不足。
    - 速度は、PV上の王手継続や攻めの切れやすさの抽出が未完成。
    - 実戦局面セットによる回帰評価がまだ薄い。

## Key Changes

1. まず attackContinuity の精度を上げる。
    - 現在の攻め枚数・打ち込み候補に加えて、敵玉周辺への利き、王手候補、詰めろ候補、持ち駒投入後の継続候補を統合する。
    - strong / normal / thin / none / unknown の判定理由を表示可能な中間情報として保持する。
    - force と prepare の境界をこの値で安定させる。
2. 次に attackDefenseBalance を説明可能にする。
    - 攻め側・守備側の働きスコア差だけでなく、守備駒枚数、攻め駒枚数、遊び駒、敵玉への近さを反映する。
    - attack-heavy / defense-heavy / balanced / thin の根拠を reasonFactors と理由文へ接続する。
    - counter / slow / prepare の誤分岐を減らす。
3. 玉の安全度を分解して、方針分岐に使う。
    - ownSolid、ownThick、ownThin の元になる特徴を整理する。
    - 囲いテンプレートはまず美濃・穴熊・矢倉・舟囲い・銀冠に限定する。
    - 「堅い」は force / counter の後押し、「厚い」は slow の後押し、「薄い」は avoid-race / defend の後押しに使う。
4. 実戦ベースラインを増やす。
    - 各カテゴリにつき最低2局面、合計12局面以上を固定する。
    - 期待値は category、confidence、reasonFactors、主要な理由文の一部まで確認する。
    - 調整時はこのベースラインを壊さないことを条件にする。

## Public Interfaces

- 既存の ThinkingGuidePolicy.reasonFactors と engineReference は維持する。
- 必要に応じて内部型だけ追加する。
    - 例: attackContinuityReason、attackDefenseBalanceReason、kingShapeTags
- UIの公開表示は大きく変えず、既存の理由チップと比較行へ根拠を追加する。
- エンジン評価値は結論理由に直接混ぜず、引き続き参考情報として扱う。

## Test Plan

- src/tests/renderer/helpers/thinking_guide.spec.ts に以下を追加する。
    - 攻めが続く駒損局面は counter または force になる。
    - 攻めが細い駒損局面は prepare になる。
    - 駒得だが玉が薄い局面は avoid-race になる。
    - 駒得で攻め継続が弱い局面は slow または prepare になる。
    - 玉が堅く攻めがある局面は force 寄りになる。
    - 厚い玉で攻めが細い局面は slow 寄りになる。
- 実装後に実行する確認:
    - npx vue-tsc --noEmit
    - npx vitest run src/tests/renderer/helpers/thinking_guide.spec.ts
    - npm test

## Assumptions

- 次の実装対象はUI刷新ではなく、方針精度の改善を優先する。
- 深い必至判定や厳密なゼット判定は今回も対象外にする。
- エンジンPVは補助情報として使い、PVだけで force / defend を断定しない。
- 既存UIの構成は維持し、根拠の見え方だけを増やす。
