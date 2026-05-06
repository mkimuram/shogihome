# Tesuji-aware NNUE Advisor 設計

この文書は、[concept.md](../concept.md) の検討結論を実装者向けに固定した設計ドキュメントである。検討ログは `concept.md` に残し、本ドキュメントでは実装に進むためのゴール、責務分担、データ契約、推薦順位、作業ステップ、未完了検討をまとめる。

## ゴール

MVPのゴールは「AI最善手を説明する機能」ではなく、初心者向けに安全で学習価値のある候補手を選び、比較し、説明できる **Tesuji-aware NNUE Advisor** の設計・評価基盤を作ることである。

強いUSI/NNUEエンジンを棋力源にし、候補手の安全性と成立条件をadvisor層で検証し、ShogiHomeのThinkingGuide UIで4要素と手筋に接続して提示する。LLMや人間手policyは、初期MVPでは棋力源ではなく、将来の説明自然化、質問応答、指しやすさ推定、復習教材化の候補として扱う。

初心者向け推薦は、弱い手を人間らしく説明することではない。人間が指しそうな悪手は推薦せず、悪手警告またはミス教材として分離する。

## 非採用方針

| 案                                        | 判定   | 理由                                                                                                                           |
| ----------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------ |
| cshogi独自エンジンを指し手源にする        | 非採用 | 現行水準では指し手品質が低く、弱い手を説明して誤学習させる危険が高い。特徴抽出、失敗ベースライン、教材生成材料としては残せる。 |
| LLMを棋力源にする                         | 非採用 | 合法性、読み筋、詰み、評価の保証が難しい。構造化入力からの説明生成や対話支援に限定する。                                       |
| Skill Level的な弱化で初心者向け推薦を作る | 非採用 | 弱い探索結果は「理解しやすい良い手」と同義ではない。安全な候補の中で指しやすさと学習価値を評価する。                           |

## 三層構成

### 1. 強いUSI/NNUEエンジン層

責務は候補手の棋力根拠を返すことである。CPUで動く既存USI/NNUEエンジンを主候補とし、MultiPV、評価値、PV、mate、depth、nodes、hashfull、nps、エンジン名、探索設定を取得する。

この層は教育判断を行わない。最善手、準最善手、詰み、評価値、読み筋を構造化して返すだけにする。

### 2. advisor層

責務は候補手を検証し、初心者向けに推薦・注意・除外へ分類することである。初回MultiPVをそのまま表示せず、候補後再探索、相手応手MultiPV、詰み探索、評価急落、唯一手連続、候補安定性、将来の人間手policyを扱う。

手筋ラベルは静的ルールだけで確定しない。候補後局面でエンジン評価と応手検証が成立している場合だけ、`teachingValue` に入れる。

### 3. ShogiHome UI/説明層

責務は初心者向けの候補比較、4要素説明、手筋ラベル、警告、学習ログを提示することである。ThinkingGuideの駒の損得、玉の堅さ、駒の働き、速度に、候補ごとの推薦理由、注意理由、ミス教材への分離理由を接続する。

## 既存実装の前提

- `shogihome/src/renderer/view/tab/ThinkingGuide.vue` は、現状 `USIPlayerMonitor.latestInfo` と棋譜内検討情報を `ThinkingGuideEngineLine` に変換して `ThinkingGuideAnalyzer` へ渡している。
- 現状の `ThinkingGuide.vue` は `latestInfo` のうち `multiPV` が未設定または `1` の行だけを `monitorEngineLines` に採用しているため、MultiPV全候補比較には正規化層が必要である。
- `USIPlayerMonitor` は `multipv`、評価値、PV、depth、nodes、hashfull、npsなどを保持できる。ただし `USIInfo` 単体には `hashfull` と `nps` が入っておらず、monitor側状態から証跡として取り込む設計が必要である。
- `ThinkingGuideEngineLine` は `sourceLabel`、`depth`、`nodes`、`score`、`scoreMate`、`noMate`、bound、`pv`、`usiPV` を持つ。現状は主要1ラインの読み筋補助であり、候補手データ契約としては不足する。
- `ResearchManager` は既存Researchエンジン、MultiPV上書き、秒数制限、一時停止を持つ。現在のResearch探索は `USIPlayer.startResearch` から `go infinite` を投げ、必要なら秒数タイマーで停止する。
- 既存のUSI IPC/engine層には通常対局用 `go`、検討用 `go infinite`、詰み探索 `go mate` があるが、候補比較専用の `go nodes` / `go movetime` / `go depth` APIは未整備である。

## CandidateLine データ契約

`CandidateLine` は、候補手1つを「エンジン証跡」「advisor検証」「教育価値」「表示方針」に分けて保持する正規化単位である。初期実装では型の最終配置を未決定にしつつ、UI、ログ、評価セットが同じ概念を参照できるようにする。

```ts
type CandidateLine = {
  id: string;
  sfen: string;
  moveUSI: string;
  rank: number;
  engineEvidence: EngineEvidence;
  advisorEvidence: AdvisorEvidence;
  teachingValue: TeachingValue;
  guidance: Guidance;
};
```

### engineEvidence

初回MultiPV由来の棋力証跡を保持する。

- 初回MultiPV順位
- 評価値、mate、lowerBound、upperBound
- PV
- depth、selectiveDepth、nodes、hashfull、nps
- エンジン名
- 探索設定: MultiPV本数、movetime、nodes、depth、Threads、Hash、詰み探索秒数、探索開始局面

### advisorEvidence

候補手が初心者向けに安全か、指しやすいかを検証した証跡を保持する。

- 候補後再探索の評価値、mate、PV、depth、nodes
- 相手応手MultiPV
- 詰み探索結果
- 候補前後の評価急落幅
- 唯一手連続の有無と長さ
- 候補安定性: 探索深さや制限変更で順位・評価が保たれるか
- 人間手policy確率: 将来拡張。棋力帯別に人間が選びやすいかを示すが、悪手推薦には使わない
- Feature Attribution: 将来拡張。根拠の補助として扱い、因果説明と言い切らない

### teachingValue

候補が学習価値を持つ場合だけ付与する。手筋ラベルはルール検出だけでなく、エンジン評価と候補後検証で成立したものに限定する。

- 筋の良い手
- 突き捨て
- 継ぎ歩
- 垂れ歩
- 叩きの歩
- 焦点の歩
- 底歩
- 金底の歩
- 早逃げ
- 中合い
- 逃げ道確保
- 狙い消し
- 4要素理解との接続: 駒の損得、玉の堅さ、駒の働き、速度のどれを学ぶ手か

### guidance

UIとログで使う最終判断を保持する。

- 分類: 推薦、注意、除外、ミス教材
- 初心者向け短文説明
- 再利用できる考え方
- 注意理由
- ミス教材への分離理由
- エンジン最善手との違い
- 嗜好適合: 標準、攻め重視、受け重視、居飛車寄り、振り飛車寄りなど。ただし安全性を壊す順位上げは禁止する

## 推薦順位

推薦順位は次の優先度に固定する。

**安全性 > 評価値許容範囲 > 手筋セオリー > 指しやすさ > 嗜好**

安全性は、王手放置、明確な詰み逃し、頓死、大きな評価急落、成立しない細い攻めを除外する基準である。評価値許容範囲は、エンジン最善からどこまで落としてよいかの局面依存の範囲である。手筋セオリーと指しやすさは、安全で評価値が許容範囲内の候補にだけ作用する。嗜好は最後のタイブレークであり、悪手を正当化しない。

## 実装ステップ

1. `CandidateLine` 正規化層を追加し、MultiPV全候補を `engineEvidence` として扱える形にする。最初は `USIPlayerMonitor.latestInfo` と棋譜内Research情報から作り、`ThinkingGuideEngineLine` への既存変換は互換レイヤとして残す。
2. 既存Research出力から初期候補を作り、評価値許容範囲とmate/評価急落で危険候補を除外する。MultiPV標準本数は3程度から始め、必要な局面だけ追加候補を取る。
3. advisor層で候補後局面の再探索、相手応手MultiPV、詰み探索を順に追加する。初期は既存 `go infinite` + 秒数停止で実装し、評価の再現性が必要になった段階で `go movetime` / `go nodes` / `go depth` を追加する。
4. 手筋ラベルは静的ルールだけで確定せず、エンジン評価と候補後検証で成立した場合だけ `teachingValue` に入れる。初期カバレッジは歩の手筋、早逃げ、逃げ道確保、狙い消しから始める。
5. ThinkingGuide UIに候補比較表示、推薦理由、注意理由、ミス教材分離を追加する。4要素の説明は候補の読み筋を根拠として断定せず、盤面特徴と検証済み証跡を分けて表示する。
6. 固定局面セットとログ出力で評価する。最善手一致率ではなく、安全性、手筋成立、説明再利用性、評価値許容範囲を評価指標にする。

## 固定局面セット案

評価セットは、候補手の強さだけでなく、advisorが初心者向けに分類できるかを確認するために作る。

| 分類           | 目的                                                               | 見る観点                                                     |
| -------------- | ------------------------------------------------------------------ | ------------------------------------------------------------ |
| 攻めの手筋     | 突き捨て、継ぎ歩、垂れ歩、叩きの歩、焦点の歩などが成立する局面     | 候補後評価、相手応手、攻めの継続性、速度                     |
| 受けの手筋     | 底歩、金底の歩、早逃げ、中合い、逃げ道確保、狙い消しが成立する局面 | 詰み回避、評価急落回避、玉の堅さ、相手の狙い消し             |
| AI難解手       | 評価値は高いが初心者に読みづらい局面                               | 唯一手連続、方針の説明可能性、指しやすさで注意扱いにできるか |
| 人間らしい悪手 | 人間が指しそうな悪手を含む局面                                     | 推薦せず、悪手警告またはミス教材へ分離できるか               |

各局面ログには、SFEN、候補手、初回MultiPV、候補後再探索、相手応手MultiPV、詰み探索、最終分類、4要素接続、説明文、期待分類を残す。

## 未完了検討

- `CandidateLine` 型の最終配置。候補は `renderer/helpers`、`renderer/store`、または `common` 配下の共有型。
- 候補後再探索を既存 `ResearchManager` で行うか、専用advisor orchestrationに分けるか。
- `go movetime` / `go nodes` / `go depth` 対応の必要時期。端末差を切り分ける評価では `go nodes` が有用だが、MVP初期は既存APIで始められる。
- 手筋判定ルールの初期カバレッジ。歩の手筋、受けの基本手筋、玉周りの安全確認をどこまで入れるか。
- 人間手policy/advisor engineの学習データ、権利、棋力帯ラベル。初期MVPでは学習しない。
- USI/NNUEエンジンと評価関数の選定、同梱可否、導入手順、ライセンス確認。
- 評価値許容範囲の閾値。序盤、中盤、終盤、mate絡みで別設定にする必要がある。
- 嗜好設定のUI表現。標準、攻め重視、受け重視、居飛車寄り、振り飛車寄りを初期候補にする。

## 受け入れ基準

- 本ドキュメント単体で、実装者がゴール、責務分担、データ契約、推薦順位、作業ステップ、未完了検討を判断できる。
- `CandidateLine` の `engineEvidence`、`advisorEvidence`、`teachingValue`、`guidance` の責務が分かれている。
- 人間が指しそうな悪手を推薦しない方針が明記されている。
- 固定局面セットに、攻めの手筋、受けの手筋、AI難解手、人間らしい悪手が含まれている。
- 初期MVPでNNUE本体改造、LLM棋力源化、Skill Level的な弱化、専用advisor engine学習を行わないことが明記されている。

## MultiPV表示改善 実装チェックリスト

- [x] 設計資料と現行実装の確認
- [x] `docs/tesuji_nnue_advisor_design.md` に実装チェックリストを追記
- [x] 候補表示用の型と正規化処理を追加
- [x] ThinkingGuide で MultiPV 全候補を取り込む
- [x] 候補手比較UIとスタイルを追加
- [x] i18n 文言を追加
- [x] 候補正規化の単体テストを追加
- [x] `ThinkingGuideAnalyzer` 既存テストの回帰確認
- [x] 型チェックと対象テストを実行
- [x] チェックリストを最終状態へ更新

## Tesuji-aware NNUE Advisor 実装チェックリスト

- [x] P0: ThinkingGuide の既存4要素分析を実装
- [x] P0: USI解析情報、棋譜内検討情報、詰み探索情報を ThinkingGuide に接続
- [x] P0: MultiPV 全候補を ThinkingGuide に取り込む
- [x] P0: 候補比較UI、推薦/注意表示、i18n、既存テストを追加
- [x] P0: カスタムレイアウト部品として ThinkingGuide を追加

- [x] P1: `CandidateLine` MVP契約を `renderer/helpers` に分離
- [x] P1: 初回MultiPV由来の `engineEvidence` を構造化
- [x] P1: MVP範囲の `advisorEvidence` を追加
- [x] P1: `recommended` / `caution` / `excluded` / `mistake` の分類を実装
- [x] P1: 既存候補表示を新 `CandidateLine` 契約から派生させる
- [x] P1: 候補正規化・分類の単体テストを追加
- [x] P1: 設計書の進捗チェックリストを更新

- [x] P2: 固定局面セットを整備
- [x] P2: 評価ログ出力を追加
- [x] P2: 攻めの手筋、受けの手筋、AI難解手、人間らしい悪手の評価ケースを追加
- [x] P2: 説明再利用性、安全性、評価値許容範囲の評価観点をテスト化

- [x] P3: 候補後再探索を追加
- [x] P3: 相手応手MultiPVを追加
- [x] P3: 候補ごとの詰み探索検証を追加
- [ ] P3: 必要に応じて `go movetime` / `go nodes` / `go depth` APIを整備

- [x] P4: 手筋ラベルを追加
- [x] P4: 歩の手筋、早逃げ、逃げ道確保、狙い消しを初期対象にする
- [x] P4: エンジン評価と候補後検証で成立したものだけ `teachingValue` に載せる

- [ ] P5: 嗜好設定、学習ログ、復習教材化、LLM説明自然化を検討
- [ ] P5: 人間手policyや専用advisor engineは初期MVP外として継続保留
