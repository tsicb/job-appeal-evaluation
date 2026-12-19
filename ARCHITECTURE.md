# 現行アプリの構成・契約

> 最新の本番状態：App v5.29.2 / F v1.1 / GAS v3.13.0・Version23（管理者報告、保存版AUDIT合格）。以下末尾の最新記録を優先。

現行App v5.28.0では通常Geminiの調査v4.1・分析v6.2に固定。以下の比較方式記述は旧版の履歴。最新仕様は末尾の2026-12-01完成記録を優先。

基準：App v5.24.0（2026-11-28）。実装の正本はindex.html。外部サービスのソースや実デプロイは本リポジトリに含まれない。

## 全体の流れ

| STEP | 利用者の操作 | 主な担当 |
|---|---|---|
| 1 | 案件・求人原稿・企業情報を入力 | GitHub Pages |
| 2 | 調査プロンプトをコピーしGeminiで実行 | Gemini（通常Carbon推奨） |
| 3 | 企業調査JSONを貼り付け | アプリで解析・検証 |
| 4 | 分析プロンプトv6.2をコピーし通常Geminiで実行 | 通常Gemini（4 Carbon × 高推奨） |
| 5 | 分析JSONを貼り付け、確認後Sheets作成 | アプリで最終組立・検証、GASで帳票生成 |

アプリは単一HTMLにUI、CSS、JS、プロンプト、評価定義を含む。Geminiは現状ブラウザ上の手動コピー・貼付けで利用し、モデル選択はユーザーがGemini側で行う。APIから自動推論する構成ではない。

## STEP2：調査プロンプト

テンプレートとモードの対応：

| select値 | script ID | 内容 |
|---|---|---|
| normal | researchPromptV41Template | 標準v4.1 |
| v40 | researchPromptV4Template | 比較用v4.0 |
| compare | researchPromptTemplate | 通常Gemini・v3.1 |
| deep | researchPromptTemplate | Deep Research・v3.1 |

currentResearchMethod / updateResearchMethodUi / buildResearchPromptが担当。v4系は求人原稿・URLを含む入力JSONを生成し、置換コールバックで一度だけ変数置換する。旧v3.1は従来fillを使用。conversionPromptTemplateは旧JSON化指示として残存するが通常操作には使わない。

方式選択は保存される。通常モードの旧保存値normalはv4.1へ移行し、旧compare/deepは保持する。方式変更で貼付け済み回答は削除しない。

## STEP3：調査データ

research_schema_version = 2.1。最上位10キー：
research_schema_version, case_id, checked_at, research_scope, entities, sources, coverage, market_contexts, unresolved_items, warnings。

- entities：TARGETを1件、市場参照M01以降の連番、GENERALは任意。
- sources：R001形式のID、entity、URL・取得状態・採用可否・時点・verified_facts。事実はF001形式のID、category、fact、applies_to、evidence_strength、limitations。
- coverage：カテゴリごとの使用・調査済み採用なし・未調査。調査済みであるかはAIの記録に依存する。
- market_contexts：テーマ別の比較対象・比較可能性・制約。
- unresolved_items：商談等で確認すべき質問と理由。
- 調査不能時はresearch_schema_version、case_id、error（code/message）からなるエラー応答を受ける。WEB_RESEARCH_UNAVAILABLEとTARGET_NO_ADOPTED_SOURCEは再調査指示につながる。

parseStructuredResponseは直接JSON、コードフェンス、バランスしたJSON等を探索し、既知の無効エスケープやMarkdown URLを補正する。normalizeResearchResponseは旧2.0と既知のcoverageカテゴリ表記を補正。validateResearchResultで構造・型・ID・許可値等を確認する。validateResearchInputは表示・保存を担う。採用済み成功TARGETソースがない場合などは停止。調査量不足は参考チェック（TARGET_RESEARCH_DEPTH）であり、件数だけで処理を止めない。採用根拠のある市場参照企業が0社の場合も参考チェック。

## STEP4：分析方式（専用Gem／通常Gemini）

proPromptTemplate（v5.11、標準gem）またはanalysisPromptV6Template（v6.0、比較carbon）をbuildProPromptで生成。currentAnalysisMethod / analysisDestination / updateAnalysisMethodUiで方式とコピー先を選ぶ。通常版のみ単一パスの置換を使用し、原稿全文が必須。方式切替で回答を消さず、新規案件・設定リセットではgemへ戻す。調査の構造エラーがあれば生成しない。主な入力ブロック：
ANALYSIS_INPUT / JOB_TEXT / RESEARCH_EVIDENCE_JSON / EVIDENCE_CATALOG_DO_NOT_OUTPUT / ALLOWED_EVIDENCE_REFS / ANALYSIS_CRITERIA_REFERENCE_DO_NOT_OUTPUT。

- canonicalFinalSources：採用かつsuccessの調査ソースを抽出しRnnnをSnnnへ対応づける。事実文字列・ソース制約・confidenceを生成。
- finalSourceLimitations：ソースと事実単位のlimitationsを重複除去して結合。
- allowedEvidenceRefs：JOB_TEXTと採用済みS ID。
- canonicalResearchCoverage：採用済みソースから最終用の根拠種別別coverageを機械生成。
- analysisRowsSkeletons：REQUIRED_NOS、CRITERIA_BY_NO等を参照し雇用形態別の評価No.・定義を渡す。入力の雇用形態ヒントがなければ両区分を渡す。

原稿記載判定はJOB_TEXTに基づき、外部調査の発見を原稿の記載あり判定に混ぜない。

分析応答response_schema_version 3.3の最上位12キー（現行プロンプト指定）：
response_schema_version, case_id, employment_type, employment_basis_quote, analysis_rows, strength_items, strength_overall_note, summary, sales_talks, story_talks, unresolved_items, warnings。

従来方式の詳細な出力契約は現行GemのKnowledge（gem_response_schema_v3.3_minimal.txt）にも依存。通常版では必要な出力契約を第7節に自己完結させる。原稿訴求重要度は未提供。修正・レビュー指示は共通化し、最初の応答契約に従って回答を生成した同じチャットで実行する。

### v5.22.0の分析方式追加

STEP4のselect値はgem（標準、proPromptTemplate v5.11）、carbon（analysisPromptV6Template v6.0）、carbon61（analysisPromptV61Template v6.1）。通常版は同じ入力変数14種類・同じ応答3.3契約・同じコピー先を使う。analysisVersionが表示用の版を選択する。保存値carbonは旧比較版のまま維持し、carbon61を明示選択する。新規案件・設定リセットは従来どおりgemへ戻る。通常版は原稿全文を必須とする。

v6.1は意味分類・確認済み事実と追加確認の分離・根拠の出所/時点/範囲・因果と比較の留保継承を強化。v6.0および旧テンプレート、最終JSON組立・検証・GAS要求は変更しない。

## STEP5：最終組立・判定

parseStructuredResponse → validateProEnvelope → normalizeProResponse → validateGeminiResult → augmentFinalValidation → finalQualityState の流れ。現行3.3の簡略応答から、固定値・評価定義・根拠カタログ等をアプリで復元し、最終JSON 3.2へ組み立てる。旧3.2形式は互換読込。

最終判定は、処理継続不可（blocking / red）、見直し推奨（reviewErrors）、参考チェック（warnings）、問題なし（green）を区別。amberでは確認しつつSheets作成へ進める場合がある。停止条件はFINAL_BLOCKING_CODESとisFinalBlockingIssueを参照。STEP3の全構造エラー停止とは区別する。

| 契約 | 現行値 |
|---|---|
| 企業調査JSON | 2.1 |
| 分析応答 | 3.3 |
| 最終分析JSON | 3.2 |
| ruleset_version | 2026-08-04-v1 |
| analysis_policy_version | 2026-08-31-v5 |
| evaluation_table_schema_version | 1.1 |
| GAS要求schema_version | 2.0 |

## GAS・Google Sheets

gasRequestObjectで要求を組み立てる。case_id、request_id、作成時刻、案件入力、検証済み分析データ、確認事項等を既存契約で渡す。現行の評価資料由来メタデータにgem_knowledgeが含まれる。作成要求IDを保持し、非同期の結果照会を行う。既存のGAS WebアプリURL、認証・接続確認、帳票テンプレート、評価資料は現行運用に依存する。

認証情報や接続先の詳細はここに複製しない。GASの実装・デプロイ・Script Properties・Sheetsの現行状態は別途確認が必要。文書やクライアントの確認だけで実サービスの成功を保証しない。Gem非依存化時も、可能な限りこの契約を維持する。

## ブラウザ状態・回帰確認

- localStorage KEY: job_appeal_prompt_maker_v5_3（OLD_KEYSによる旧保存読込あり）。state/save/readStored/load。
- sessionStorage RETURN_GUIDE_KEY: job_appeal_return_target_v1。Geminiから戻ったときの案内。
- 新規案件はresetResearch(true)とresetFinal(true)で両回答をクリアし新case_idを採番。接続設定は維持。
- 既存案件の再読込・再分析リンク・結果照会・設定リセット等に影響する変更時は、実ブラウザで状態遷移を確認する。
- 別版を同じPages originで運用する場合、保存キーを流用しない。旧キーの自動移行も意図なく実施しない。

## 今後の構成（未実装）

2段階版のSTEP4には専用Gemに依存しない完全プロンプトの比較検証モードを実装済み。実回答を比較し、標準方式への移行可否を判断する。Skillは必要性が判明した場合の代替候補。現行Gemの指示・Knowledgeの棚卸し、公開可否確認、比較試験を先行する。API自動化や調査・分析の一括処理は別工程。単に通常Geminiへのリンクを変更するだけでは、Gem非依存化の完了とはしない。


### v5.23.0のSTEP5意味判定

criterionPatternMatchesの既存判定にNo.13/53/65の限定的な補完を追加。bonusExcerptContextMatchesはjob_excerptのみSTEP1原稿全文の見出しと照合し、一意で直下にある支給額・月数の記載を認識する。interviewChoiceMatchesは面接形式の選択表現、burdenReductionMechanismMatchesは具体的な負担軽減・ログ管理と残業防止を認識。既存ルール定数、他No.、issueコード/レベル、停止条件は維持する。原稿なしや曖昧な文脈では従来判定。意味や事実の完全な保証ではない。全プロンプト・応答契約・正規化/最終組立/GAS要求は変更しない。


### v5.24.0のSTEP5参照・引用判定

警告パスのanalysis_rows[i]は0始まりの位置、analysis_rows[No.N]は評価No.を意味する。issueAnalysisRow / issueNo / resolveIssuePathValueで解決し、finalIssueActualValues・issueActualExpression・humanFinalIssue・groupIssuesForDisplay・gasRequestObjectのquality_reviewで対象を統一。パスから実値を優先し、別行を二重表示しない。GAS要求の構造とllm_resultは維持する。

jobExcerptMatchesは連続引用に加え、独立した行「［別箇所からの引用］」（半角括弧も許容）で区切った各断片を原稿全文と照合する。装飾だけの罫線を除外し、区切りなしの離れた引用は推測で補完しない。v6.1の引用指示と任意レビュー指示にこの契約を明記。応答3.3構造は変更しない。specificTaskDetailsMatchはNo.50の既存判定に、異なる具体作業種類の非重複2箇所以上を追加。旧ルール・他No.・重大度は維持。意味・事実の完全な検証ではない。

## v5.25.0 通常Gemini方式への統一（2026-11-29）

- 利用者合意：再現性検証に先立ち、STEP2は通常Carbon × 高・調査v4.1、STEP4は通常Carbon × 高・分析v6.1を標準固定。画面の方式選択、専用Gemへのリンク、旧比較プロンプト・旧JSON化入口を撤去。旧版はGit履歴に保存。Gemini側のモデル・思考レベルは手動選択、アプリからの強制設定ではない。STEP4は調査とは別の新規チャット、STEP3/5の修正は元のチャット。
- 現行調査v4.1・分析v6.1のテンプレート本文を完全維持。評価基準・判定ルール・最終JSON/応答契約・GAS要求2.0（既存evaluation_sourceのgem_knowledge値を含む）・再分析リンク処理不変。新規調査/分析の送信は原稿全文必須（URLのみ/旧fallback文字列は案内）、既存回答の読込・検証は従来どおり。保存キー維持、旧方式設定は読込時に無視し、固定方式値を保存。案件ID・回答・接続・既存要求情報は保持。新規案件/設定リセットで旧モード復帰なし。
- 本番GAS v3.7.1/Version19・自動整理運用は変更なし。今回の実装対象は公開アプリのみ。静的・模擬検証：JS構文、DOM参照、現行テンプレート完全一致、実プロンプト生成の旧v4.1/v6.1との一致、旧保存方式20組で固定化/入力回答・接続・要求保持、URLのみ/旧fallbackで新規送信抑止、主要契約/検証/再分析関数同一。模擬環境は表示・回答検証・URL APIをstub化した保存/生成試験。実ブラウザ・Pages配信・Gemini実回答・実Sheetsは今回未確認。
- 次工程：異なる企業・職種で固定v4.1/v6.1の通常利用を確認。品質/発見性/操作負担/実帳票を評価し、必要な問題だけ対処。2段階版の区切り後、一括版研究。旧比較方式・GAS履歴台帳の再開は不要。

## v5.25.1 表示文言

STEP2はDeep Researchを使用しない旨、STEP4は専用Gemを使用しない旨を明示する。プロンプト・実行ロジック・契約はv5.25.0と同一。

## v5.26.0 分析v6.2

出力効率化のみ。応答3.3・評価基準・根拠契約・最終JSON3.2・GAS要求2.0は不変。重点外の提案は短文化、重点の文面長設定と独立した企業分析・勝ち筋は維持。調査v4.1、GAS・帳票、保存と再分析は従来どおり。詳しくはHANDOVER.mdのv5.26.0節。

## v5.27.0 検証責務

STEP5では全No.のキーワード不在による意味不一致判定、研修/資格の特定表現警告、強みテーマ数の下限目安警告を廃止。構造・原文照合・根拠正本・明示的な不整合と限定的な参考チェックを維持。自然言語の意味・魅力・適用範囲はGeminiと利用者の判断に委ねる。調査v4.1・分析v6.2・応答契約・GASは不変。

## v5.28.0 任意の実行条件記録

GAS request2.0のinput.execution_metadataは送信時のApp・搭載プロンプト版、案件内直近コピー記録、推奨設定を記録する任意フィールド。回答の実際の生成版や実行モデルを証明しない。旧データ・旧サーバー互換。分析・調査・検証・最終JSON3.2は不変。

## 2026-12-01：2段階方式の完成（App v5.28.0固定）

- 完成基準: App v5.28.0（実行コードコミット 869f3a9cbbd8c274683984ebc2a5dd6bd0116640）、GAS v3.7.2／Version 20（2026-11-30 23:38 JST、利用者報告・実帳票で稼働確認）、通常Gemini 4 Carbon×高を推奨、調査v4.1・分析v6.2固定。実際のモデル/回答生成版は未取得、コピー履歴は帳票に区別して記録。Property15分自動整理は既存仕様維持。
- 調査v4.1は事務系非正規・製造系正社員・販売サービス系正社員で実回答を確認。分析v6.2は製造系・販売サービス系正社員の2案件で完走（調査12ソース30事実／19ソース40事実）。前者64行22提案・重点5・強み6・勝ち筋2方向・追加確認6、v5.27.0再判定で見直し0/参考0/停止0。後者64行18提案・重点5・強み6・勝ち筋2方向・商談5＋6段階・追加確認6、見直し0/参考1/停止0。調査のwww有無参考1、分析の肯定的意味づけ参考1は許容。v6.1非正規の検証結果はv6.2の実機試験と混同しない。全件完走を保証する統計ではない。
- 最新GASで新規案件の実帳票5タブ・集計一致・64行・19ソース・順位・追加質問・注意事項・実行条件版記録・見出し復元・強み区分変更・後続データ位置を読み取り確認。掲載対象外の参考1により確認メモなしは仕様。再分析リンクの実動作は利用者より問題なしと報告。全セルの画面視認性・全外部事実独立照合は未検証。学歴/転勤/実残業/給与内訳/他地域制度の適用範囲等は商談で確認。警告ゼロや記載率は採用魅力の絶対評価ではない。
- 2段階版の機能開発を完了し、通常運用へ移行。実務上の支障がない限りプロンプト・検証・GAS/Propertyを追加改修しない。旧台帳研究は凍結。次は一括分析方式の研究（操作削減、探索の深さ、事実の境界、分析品質、出力完走性、既存帳票契約との整合を比較）。現行の二本柱と2段階版を比較基準として残す。新方式の実装や本番標準変更は未承認・未着手。
- 本更新は文書のみ。個別企業名、実案件原稿・回答、帳票ID、接続情報を公開repoに保存しない。GAS側の同期基準はVersion20へ更新し、保存版独立照合は次回read-only PRECHECK（未実施、合わなければ停止）。

## 2026-12-04：F専用ページ候補 0.1
- followup.html / followup.js / followup-page.jsを追加。通常Aのindex.html・保存キー・復元処理・F v1.0本文不変。既存再分析リンクの手動貼付と将来のfollowup.html?resume=...&token=...を受付、直リンクのqueryを履歴から除去。現行A保存値から接続キーのみ参照、未設定なら当ページ限りの手入力。接続URLは同一originのindex.htmlの固定設定から厳密抽出し、任意接続先・旧保存URLは使用しない。Fの新規永続保存なし。読み取りは明示ボタン、POST mode=followup_read、生成用payloadなし。固定origin、乱数nonce、iframe自身/子孫と限定したApps Script送信origin照合、45秒待ち、中止、異常/対象変更時の旧データ無効化。実GASのsandbox origin/親子関係・応答到達は未検証。
- 取得内容の案件・件数・構造を確認し、J/BASEと自由相談/任意追加情報/Web可否をF v1.0本文に追加、コピー/手動コピー/TXT保存・Geminiリンク。BASEを文字列として扱う。キー・トークン・内部IDをプロンプトの追加項目として出力しない。既存A・帳票は更新しない。社内思考材料と明示、出力自動保存なし。候補ページは公開repoだが実案件・接続先の固定ID・鍵・privateソースなし。既存indexの公開設定を重複させない。初期は開発候補表示、GAS本番20のままでは読み取り成功しない。
- tests/followup-ui.test.cjs / no-GAS CIを追加。構文、入力リンク/接続先、保存読取、POST項目、送信元/相関、応答形式、プロンプト本文一致/情報保持、DOM参照と永続保存なしを試験。CI結果は別途確認。実ブラウザ/Pages配信/実GAS/クリップボード動作未確認。次は新規帳票リンクの限定実装と隔離実機通信・認証確認、既存Aの回帰、承認付き同期前read-only PRECHECK。既存帳票一括変更・本番デプロイなし。B試用方針維持。

### F画面の追加安全策
- 候補初版 d8e70530cb2f410e7b704bc403ce971c2f2a6f9b、no-GAS CI run 47253433031 success（構文・37単体/静的ケース）。index.htmlとF v1.0のblobは基準一致。別案件のリンク入力/対象クリアで前の相談・追加情報・生成済みプレビューもクリアし、他案件情報の誤混入を防止。実画面コードをDOM/通信/保存/Clipboard模擬で動かす追加ライフサイクル試験を登録。実ブラウザ・実通信・本番導入は未実施。

## 2026-12-04：Fの新規帳票起動リンク候補
- Private GAS v3.8.0候補へ新規生成帳票の評価サマリー7行目のF専用リンクを追加。実テンプレートと旧帳票の既存7行目を読み取り、A7の既存再分析リンク・URL・行高を保持し、D7の従来説明領域をFリンク、H7を社内利用案内に変更。行・列・タブ・帳票契約の追加なし。保存原稿あり、正規AページURL、妥当な帳票ID/トークンの場合のみFリンクを生成。対象外/元原稿なしは従来表示。接続キーはURLに含めない。既存帳票一括変更なし。Fの旧帳票手動入口は維持。公開側のindex・Fページ・プロンプト本文は変更しない。
- Private候補の19合成試験合格、Node URL解析1件を含むCIを追加。公開側F 0.1の単体37・ライフサイクル模擬CI run 47253660579 successと同じ起動URL契約。実機リンク表示、GAS sandbox通信、認証、実ブラウザ、実生成は未検証。F開発候補と本番Aを混同しない。次は隔離実機試験の対象・接続方法を確認し、必要な最小試験を行う。本番read-only PRECHECK後、同期/デプロイは別途承認、復旧Version20。現行App v5.28.0/GAS v3.7.2/Version20維持。Bは別工程、元JSON/新規台帳不要。

## 2026-12-04：Bの優先順位を更新・一発JSONの研究候補
- 利用者合意：AI実行1回が必須、回答貼付/検証/Sheets生成操作は許容。完走性・信頼性・企業強み分析の品質を優先、支障があれば網羅原稿診断を完全に省略しAへ委ねる。Bも帳票化しA/Bを識別、Fから発展可能にする。以前の「試用後に帳票検討」「全64/46維持優先」はこの方針に更新する。
- [B_JSON_DESIGN.md](lab/B_JSON_DESIGN.md)に共通データ契約・帳票候補・比較試験・採用条件を記載。総合一括型one-pass-json-full-v0.1.md、企業強み集中型one-pass-json-strength-v0.1.mdを新設。共通根拠/強み/比較/戦略/商談、fullのみ診断64/46。入力正本と調査原則を継承、JSON単一回答、未確認留保、同じ事実の重複抑制。B v1.1 Markdownは不変。構造例JSON構文・共通ルート・評価基準66/64/46一致を確認。入力長 full 14734 JS字、strength 6998 JS字。実AI・帳票化・検証器・F B対応は未実装。
- 次は同一案件・同一入力条件で両案を別新規Geminiチャットへ各1回投入し比較する。fullが失敗/企業強み品質低下なら診断を守る反復をせず集中型を優先。強み件数で評価しない。研究終了後に採用候補の契約・B画面/Sheets/F接続を開発。FのA起点候補は維持し隔離実機検証は別途。本番A/GAS/既存帳票への変更なし、公開repoに案件データを含めない。

## 2026-12-04：B集中型の採用方針・v0.2候補
- 利用者合意：BはAの工数削減版という側面に加え、企業理解の最初の開拓者、Fの初期値となる成果物の作成が重要。Aは総合診断＋企業強み、Bは一発の企業魅力発見・戦略・商談準備、FはA/Bの既存成果物から自由相談で発展。Bは完走性・信頼性・発見性を優先し、全項目原稿診断は正式候補から除外。必要ならAへ。BもSheets化し、A/B由来を識別しFに接続。新規台帳・追加AI整形なし。
- 同一製造系案件・同日・各1回の試験：full v0.1は約20930字でP01途中停止、S17・H5・T3、診断/質問/商談未出力、不正なURLエスケープもあり。strength v0.1は25929字、JSON無修復解析、complete=true、S15/事実35/B2/H7/T3/P5/Q4/商談6。H直下refsが全7件欠落（比較refsは存在）、全15URLがMarkdown二重表記。構文成立と契約適合は別。前者を保留し集中型を採用候補に絞る。1回ずつの探索的比較であり停止原因/品質優位/実測時間/外部ソース独立検証は未確定。
- 有益な発見：高賞与と少残業の反面の月次収入障壁、家族・生活支援制度の組合せ、郊外通勤価値の再解釈、企業の事業構造・公的育成実績。比較具体性はfullの方が良好（集中型の一部比較先は法人/職種未特定・別求人数値）。集中型でも設備と低残業の因果、拠点投資と雇用/転勤保証、通勤負担、全社値の部門置換、有給と所定休日の単純合算等の過剰断定が残る。事実の発見・仮説・確認条件を分け、Fに渡す論点を保持する。
- one-pass-json-strength-v0.2.mdを追加（7614 JS字、v0.1 6998字）。契約b-json-0.1/variant=strength/ルート・配列の意味は維持。H直下refsをid直後へ、必須・非空・自社根拠と比較根拠の区別を明記。通常URL単独、別求人の条件差、後段文案/商談/分岐での留保を補強。初期開拓とFへの土台を目的に追加。評価No/診断復活、件数ノルマ、構造追加、追加AI指示なし。構造例JSONと入力テンプレ一致を機械確認。v0.1/full/Markdown・F v1.0は保存。
- 次は既にA/B Markdownで研究した販売・サービス系の保存原稿を別の新規Geminiチャットへ一発投入（通常Carbon×高推奨、AI選定・重点5/100字・公式優先+補足）。先行回答/期待する発見は渡さない。完走/JSON/H直下refs/URL/参照整合・発見性/比較/留保を確認。対象職種も変えるためv0.2改善の因果は断定しない。必要なら同一製造系再試験を1回だけ行う。十分ならB正式契約・帳票/画面・FのB接続へ進み、研究のための反復を増やさない。今回アプリ/GAS/既存帳票の更新なし、公開repoに実案件/原稿/回答/接続情報を置かない。

## 2026-12-04：B正式プロンプト・応答契約固定（研究一区切り）
- B-strength v0.2を正式Bの初期実装基準に固定。既存ファイル lab/one-pass-json-strength-v0.2.md（blob a6d8a7a36a658bb0ecb1e7fd1332d7060704ae07、7614 JS字）本文不変。B-full/Markdown/旧集中型を研究保存、UIで方式選択させない。診断が必要ならA。Bは一発企業理解・発見・商談/Fの初期値。追加AI整形なし、Sheets生成あり。
- 販売系v0.2実回答：23877字、完全JSON、S12/事実26/B2/H6/T3/P5/Q5/商談6、H直下refs 6/6、構造化参照184件欠落なし。12 URLの同一Markdown外装は安全補正、Q逆参照欠落1件は参考チェック。ローカルの型/参照/URL照合で重大構造エラー0。v0.1はH refs欠落7件、fullは解析不可。実回答非公開。実AIの一般成功率・改善因果・外部事実の独立検証は未実証。企業理解・商談仮説は有益、過剰断定には注意。研究のための追加試験を必須にせず実用化へ。
- [B_RESPONSE_CONTRACT.md](lab/B_RESPONSE_CONTRACT.md) に正式応答契約b-json-0.1/strength、必須型・ID/参照、停止/自動補正/参考チェック、元原稿Jの正本、方式識別、帳票/Fの情報保持を記録。片方向参照は補完せず警告、同一URL外装だけ補正、異なる/不正URLは原文のまま非クリック。調査未成立/件数少だけでは停止しない。次はB専用の純粋JSON検証器・合成回帰試験。実装後に帳票設計、B画面・GAS、B→F、共通導線、隔離実機検証。既存A・F・GAS・本番帳票は変更なし。追加台帳や元JSON永続保存は前提にしない。

## 2026-12-04：B第3工程・応答検証器候補
- 独立 b-response.js（BResponse / CommonJS）に parseBResponse(raw,input), normalizeSourceUrl, isSafeUrl を実装。inputはコピー時点のcase_id/target_company_name/job_title/job_text必須、任意work_location/employment_type_hint/benchmark_mode/proposal_count/proposal_length。ok=構造成立、canGenerate=構造成立かつ企業名の確認待ちなし、requiresCaseConfirmation、data（停止時null）、errors/warnings/normalized（code/path/message）、counts、linkableSourceIds。入力・生回答・A/F状態は変更せず、未知キーは警告して正式dataにコピーしない。社名差は確認待ち（後のUIで同一法人を確認、別案件は拒否）、職種/勤務地/雇用形態の表記差は参考。ID・直接根拠・参照・分類・完了・順位・6段階など契約チェック、調査不足・件数・片方向参照・非クリックURLは参考。URLはHTTP(S)の保守的なASCIIホスト形式のみ許可、認証情報や制御文字等拒否、未対応形式は原文保持/非クリック。利用可能な環境ではネイティブURL解析も使用。HTML/Sheets文字列化は書込側で実装、GAS再検証は未実装。
- tests/b-response.test.cjs と no-GAS CIを新設。合成試験 B response tests: 64 PASS（V8モジュール実行、URLグローバルなしの環境）。添付の実回答2件を同じコードへ直接投入（公開repoに原文や実案件データは登録しない）。元原稿は存在フラグ相当の非空値でJ参照存在を検証、事実本文との照合は未実施。v0.2 ok/canGenerate=true、重大エラー0、補正12、参考5、S12/事実26/B2/H6/T3/P5/Q5/商談6、構造化参照184。v0.1はH直下refs欠落7件で停止。GitHub ActionsのNode実行は別途結果確認。
- 次工程はB帳票設計（人間が読め、J/S/B/H/T/P/Q/制約・メモを欠落なくFへ復元する構造）。その後B画面/GAS再検証・生成・F接続。現行index.html、F候補、固定v0.2、Private GAS、本番帳票は不変。外部再調査、AI品質判定、実ブラウザ/Sheets/GAS通信は未実施。追加AI実行・履歴台帳なし。

## 2026-12-04：B第4工程・帳票設計
- 第3工程CI run 47297567103 success、Node構文/64合成ケース合格。第4工程は lab/B_REPORT_LAYOUT.md と lab/b-report-layout-v1.0.json を新設。帳票契約b-report-1.0（応答b-json-0.1/strengthは不変）。A実帳票の基本情報・3行固定・社内区分・商談6段階を読取確認。Bはサマリー先頭、企業強みH、採用戦略T/提案P、社内商談P/Q/6段階、社内実行条件/元原稿/比較B/出典S、必要時確認メモ。3列縦ブロックと固定SECTION/ID/ラベルで詳細を保存し、元JSON別保存なし。A/B識別、原稿診断なし、Fリンク/再分析リンク別行、社内タブはACLではない。配色・列幅は設計候補、実機調整可。
- 販売系v0.2の実回答とA保存原稿（1601 JS字）を現行検証器に投入、S12/事実26/B2/H6/T3/P5/Q5/商談6、184参照、エラー0、URL補正12、参考5。対応表のメモリ内セル行展開/復元で正規化JSON全既知値・配列順一致、再検証合格。実データ/IDは公開repoに保存しない。実GAS/Sheets書込・リンク・文字列化・J長文分割・実画面は未検証。既存A・F・v0.2・検証器・Private GAS・実帳票変更なし。
- 次はB画面と生成要求契約/GAS候補実装。既存認証・再利用の仕組みを活かし、方式を明示してB専用生成、既存Aを維持。FのB読取・導線・隔離実機は後工程。追加台帳・元JSON永続保存なし。

## 2026-12-04：B第5工程A・独立画面と生成要求候補
- b.html / b-page.css / b-page.js / b-app.js、lab/B_REQUEST_CONTRACT.mdを追加。固定v0.2の案件欄だけを置換。B専用乱数案件ID、入力確定/再コピー/編集解除/新規、正本J非改変、Gemini一発、現行B検証器で構造/参考/補正と集計/総括表示、法人表記差の確認待ち。生回答・入力はページ内、保存なしと明記。A保存領域・F・既存indexは不変。追加AIなし。
- b-request-1.0 / b-report-1.0、mode=b_create、b_payload（旧Aのpayloadとは別）、req-b-32hex/callback token64hex、確定inputと生回答を再検証して要求生成。アクセスキーはフォーム外側のみ。UIのSheets作成はGAS未接続のため常時disabled。今回ネットワークは固定プロンプトfetchのみ。次はPrivate GAS側受付・独立再検証・b-report-1.0生成、既存短期結果再利用の接続、UI送信・結果取得、隔離実機。実GAS/Sheets/Pages配信/ブラウザ動作未確認。本番変更なし。
- 合成テスト・no-GAS Node CIを追加。固定prefixと元原稿保持をV8で確認、以前の販売系回答の既存検証器直接投入も合格（元原稿の存在のみ）。Node CI結果は別途確認。実データ非公開。

## 2026-12-04：B第5工程B・GAS生成候補完了
- Private側候補v3.9.0（commit 71921684a4a71e874ba448438429eba400a5d154、Code.gs blob 026b969809e81e9d03ea72f558c382a59d406233）。B専用受付b_create/b_payload、固定origin・64hex token、既存接続キー・受付有効・サイズ・要求/入力/生回答再検証、独立b-report-1.0生成。Aのreq-b-誤受付防止、既存短期結果管理にB用route/case/request/token照合を追加、追加台帳/元JSON永続保存なし。公開検証器・レイアウトの固定版を候補に取り込み。A/F既存実装・manifest維持。
- B専用の新規Sheetsを既存月フォルダへ格納、【B】命名、5〜6タブ、全値を文字列RichText、許可URLのみ明示リンク、出力後の値・式・リンク・タブ順照合、失敗時に新規ファイルのみ廃棄試行。Jは2万UTF-16単位以下の連続チャンク。他の45000字超セルは停止。再分析/Fのリンクは接続前案内のみ。実共有範囲・行高・文字列/リンク挙動は実機で確認。
- no-GAS CI run 47300792991 success（新B合成36件と既存全ステップ）。公開Bアプリから組立てた合成要求IDで、既存販売系実回答をサーバ候補へ投入（元case_idのみ試験ID、J存在フラグ、企業/求人/勤務地は回答の値を使用した構造試験）。S12/事実26/B2/H6/T3/P5/Q5/商談6、184参照、URL補正12、参考3、6タブ行計画。実GAS/Sheets/Drive/Propertiesは操作なし。実案件非登録。
- 5Cの通信契約：既存response_mode=jsonに加えhtmlを指定すると専用固定originへのJOB_APPEAL_B_RESULT（nonce=callback_token、result）を返す。早期認証/検証エラーは直接応答で、結果ポーリング用Propertyを作らない。結果照会は既存mode=result、req-b ID/token。受信時にorigin/iframe祖先/nonce/route/request/caseの必要な照合。進行中・通信不明は同一attempt維持、既存結果確認を優先、失敗時の新規生成は自動で行わない。GAS応答を受け取れない旧Version20に対し作成成功と表示しない。次はB画面に接続・認証・結果取得と再試行を実装（実稼働化は別途承認付き同期・デプロイ後）。A/F導線・B→Fは後工程。現行公開b.htmlの作成ボタンは無効のまま。本番v3.7.2/Version20不変。

## 2026-12-04：B第5工程C・接続・作成結果候補
- b-transport.js追加、b.html/b-page.jsへ接続欄・作成/同一要求結果確認/明示再送/待機終了・成果物リンクを組込。リリースゲートENABLED=false固定（URL/保存値で有効化不可）、現時点ではGAS接続もキー読取も行わない。有効化は承認付き対応GAS導入・隔離確認の工程で行う。A/index・F・固定v0.2・b-app.js/応答検証器・Private GAS不変。
- 有効化後は同一origin index.htmlから既存接続先をFの既存純粋helperで抽出、A保存キーは読取のみ（手入力可）、現行auth POST/JSONPを再利用しGAS app_version=3.9.0・authenticated/web_app_enabledを確認。将来GAS版を進める際は対応版リスト更新が必要。接続キーはフォームPOSTのみ、URL/追加ストレージに保持しない。B生成はb_create/b_payload・response_mode=html、固定origin/iframe祖先/nonce/route/ID/case/版の照合、既存mode=resultによるJSONPで結果補完。成功URLはDocs/Drive正規host/path/ID照合。早期拒否は固定分類、通信不明/処理中/not_found/deniedを成功・未作成とは扱わない。追加の認証台帳なし。
- 同一attempt（固定payload/ID/token）をページ内で保持、生成後の入力・回答編集/二重クリックを防止。結果不明は結果確認を優先、手動確認後に同一attempt再送のみ許容、再送直後の古い失敗pollは進行中を観測するまで採用しない。自動再送/新ID発行なし。待機終了はサーバ取消ではない。ページ更新/新規案件で確認情報が消えるため警告、永続化は追加しない。認証45秒/結果待機420秒/手動照会45秒の候補値、実機で調整。完了後は新規案件で次へ。
- tests/b-transport.test.cjs 23ケース、既存b-app/b-response回帰を無GAS CIで実施。模擬DOM・時計・フォーム・JSONP・メッセージの試験で実通信ではない。実機通信/iframe sandbox/結果時間/アクセス設定は未検証。B→F/再分析・A/B/F導線・隔離実機・承認付き同期/デプロイが残る。現行本番Version20に変更なし。

- 5C追加確認：初回CI 47302506073 success（通信23件）。結果照会の中止/処理中観測は再送許可の照会完了と扱わず、完了失敗または処理中観測のない照会タイムアウトのみ手動確認付き再送判断へ（いずれも未作成を保証しない）。再表示時の旧接続準備応答も無効化。通信合成4件追加、計27件。リリースゲートfalse・Private GAS不変。最終CIは再確認する。

## 2026-12-04：第6工程・B→F共通発展分析候補
- Private GAS候補v3.10.0 commit e003df30e1b882bf28a0bbe7e185b37ae71ee200。既存F認証/フォルダ/トークンを維持し、Bサマリーの構造からB専用読取を選択。B帳票の固定SECTION/ID/ラベル・元原稿チャンク・保存件数・実値/数式・参照を再検証。生成時に件数/原稿文字数等の小さなメタデータとF起動リンクを追加。元JSON・新規台帳なし。Bの再分析リンクは次工程。A読取を維持。現在のB帳票から復元する方式で、意味上の事実認定や同文字数の編集検知を保証しない。
- 公開Fは既存schema_version=1.0のA応答とanalysis_route=Bを分岐。Bのinput/分析結果/確認メモ/制約・件数をBResponseで再検証、内部ID・認証項目のキーを拒否。F UIで方式を表示、Bの原稿診断は対象外、ターゲット/比較/質問数を追加。固定F v1.0の指示本文は不変、入力資料説明のみBに対応。J/BASE/USER/追加Web選択を維持。F出力の貼付や保存は不要。B通信対応版は3.10.0に変更、リリースゲートfalseのまま。新しい本番GAS/Sheets操作なし。
- B生成→読取のPrivate合成54件と既存回帰CI 47303448370 success。公開FのB対応合成13件追加、既存A回帰。Node CIで確認。実機・本番同期/デプロイは未実施。次はB再分析（元入力復元）・A/B/F導線整備、隔離実機。公開repoに実案件/トークン/キーは保存しない。

## 2026-12-04：第7工程・A/B/F共通導線・B再分析候補
- Private GAS候補v3.11.0 commit e1a35d05182ba071b573fd27fa5cac6402991b4c。新規A/B帳票を【A】【B】で明示（旧ファイル名・旧Aリンクは保持）。Bの再分析リンク b.html?resume=...&token=... とFリンクを別行生成。b_resume POSTは既存Fと同じ認証/固定origin/nonce/出力フォルダ/token照合を使い、b-resume-1.0/B/b-report-1.0/inputのみ返す。元入力のみ（旧分析/旧案件ID/要求ID/tokenなし）。JなしURL起点もB再分析可、F不可。既存A/Fの読取維持。新規台帳なし。
- analysis.htmlに方式選択の案内を新設。index.htmlは既存A入口・JS・プロンプト・保存/再分析を変更せず、ヘッダー直後に方式ナビだけ追加。A/B/Fは新規タブで開く（未保存B/F作業の消失防止）。B/Fは開発候補明記。Fのリンク解析はB再分析URLも許容。
- B画面では再分析リンクのresume/tokenを検証しURL queryを履歴から除去、明示的な読み取り操作で入力復元。GAS接続キー欄をSTEP1前へ移し、再分析時も共通利用。同じB通信クライアントでread-only POST/45秒、固定origin/iframe/nonce照合、JSONPポーリングなし。入力型/許可項目/版を検証してから一括反映、調査基準日も前回値（確認を促す）、以前の回答は破棄。プロンプト準備時に新しいcase IDを発行。旧帳票は変更しない。B対応GAS版を3.11.0に更新、ENABLED=false維持。再分析も無効状態では送信しない。実際のブラウザ/認証/Sheetsは次工程。
- 合成試験追加：B通信7件、Bアプリ2件、Fリンク1件。GAS62件含めCI確認予定。次は第8工程の実機検証・承認付き本番反映。実案件・接続キー・トークンを登録しない。

## 2026-12-05：第8.4a合格・B本番試用ゲート有効化
- Private GAS v3.11.0、既存デプロイVersion21（管理者報告）、SYNC run 47507921285 は192試験・前後照合合格。隔離A/B実帳票合格。管理者の実ブラウザ試験：A接続、旧A帳票→F読取、Fプロンプト生成/コピーの3項目すべて成功。実案件情報・キー・リンクtokenは記録しない。
- Bの公開通信ゲート ENABLED=true（対応GAS 3.11.0の認証必須、接続先・origin・nonce・ID照合・明示操作・同一attemptの既存制約を維持）。試用表示に変更。Aの変更はナビ文言のみ、Fは案内文言のみ。固定B/Fプロンプト・検証器・GAS・AのJS・データ構造・既存帳票を変更しない。通信試験の期待ゲートをtrueへ変更し、明示falseの送信遮断試験を維持。
- 次は公開Pages反映確認後、B接続→実案件1件（Jあり）でGeminiの固定B-strength v0.2→回答検証→本番帳票1件→B帳票Fリンク→Fコピー→B再分析リンクの入力復元（新しいAI実行・帳票生成不要）。既存Aの新規作成回帰は通常業務の1件で確認。B生成・BからのF/再分析の実通信、長文の帳票視認性、実分析品質、Pages反映、CIはこのコミット時点では未確認。B試用停止時はゲートfalseへ戻し新規ページからの通信を止める（開いた旧タブは閉じる。GAS側API自体の無効化ではない）。A/Fを含むWebアプリ全体の復旧はVersion20へ戻す。

## 2026-12-07：F発展 第5.1a工程・思考エンジン候補実装
- followup-modes.js（未接続の純粋関数）と tests/followup-modes.test.cjs を追加。4方式、研究v0.1由来auto指示、6レンズ、A/B候補抽出、既存F検証再利用、J/BASE保持、任意sales_memoの検証/除外/未取得確認、memo_version能力指定、v1.1生成を実装。新規ネットワーク/保存なし。旧F本体・プロンプト・A/B入口・GAS版/本番帳票不変。合成試験を実行、Node CI追加。実ブラウザ/実AI/GASメモ取得未検証。第5.1aは第5.1の一部で、次は第5.1b（F画面候補・自動読取・コピー導線）と5.1c（A/B切替・入力引継ぎ）。全候補は本番未接続を維持。個別案件/秘密値非登録。

## 2026-12-07：F発展 第5.1b工程・新操作画面候補
- followup-preview.html / followup-preview-page.js を追加（通常入口・帳票リンク未接続）。既存F読取とv1.1思考エンジンを使用。候補直リンク（既存F形式へ正規化）/有効な旧リンクモーダル、query除去後の保存キー利用・自動読取1回、接続/読込/失敗/再試行、4方式・候補/レンズ・任意入力、メモ件数/本文/除外/未取得確認、コピー＋Gemini（同期に空タブ確保、opener切断、コピー成功後固定URLへ、失敗時手動手段）、TXT、状態変更時のプレビュー失効、対象変更/再読込/ページ離脱の情報消去。旧GASはメモ未取得の確認で続行可。Fは読取のみ、保存/生成要求なし。候補ページは公開コード・noindex、認証を代替するものではない。実案件・秘密値非登録。
- tests/followup-preview.test.cjs に合成DOM/通信/Clipboard/ポップアップ試験を追加、CIへ接続。実ブラウザ・実GAS・実AIは未確認。既存A/B/F本番入口・固定プロンプト・GAS・帳票は無変更。次は5.1c A/B切替・入力引継ぎ候補。5.2でメモread/write、5.3で隔離実機検証。候補を本番入口に接続しない。

## 2026-12-07：F発展 第5.1c工程・A/B同一タブ候補
- 実装は非デプロイ開発ブランチ [candidate/ab-workflow](https://github.com/tsicb/job-appeal-evaluation/tree/candidate/ab-workflow)、head 0ec3b50476f3c2440c507f31e4d10672cf275742、main基点 e1ef6573fa69b6a4fc8687162e396e3135cadd1b。巨大なA HTMLの別ファイル複製なし。A/B同位置ボタンと新規入口A/Bのみ、同一タブ遷移。B→A保存済み案件の選択ダイアログ（上書き/保存済み/中止）、生成済み状態消失確認、Aの既存保存を維持するA→B、B専用設定は非転送。共通14項目の厳密型/設定値・2M文字級上限・5分有効の一回限りsessionStorage手渡し、URLはswitch=1のみ、回答/キー/要求/IDを載せない。B→Aは保存状態のSHA-256照合と宛先再読取で意図しない上書き抑止（多重タブ間の原子的排他ではない）。既存Aの保存キー・A/B分析契約・Bの認証ゲートは不変。未確定作成・復元待ちの方式変更、新規案件リセットを制限。Bの確定preflight拒否は切替可能。Aの旧再分析リンクの破壊的適用前確認、AのBFCache復帰時の保存状態再ロード。候補ブランチでのみ実装、mainの既存画面・GAS・帳票は無変更。
- 候補CI run 47677212818 job146169683551 成功：手渡し/DOM構文32、B応答64・アプリ26・通信34、F既存51＋lifecycle1、思考55、候補画面22（計285）。初回run47677101729は旧sessionStorage禁止assertで停止、永続保存/直接送信禁止を残し仕様変更に合わせて更新。機械試験のみ、実ブラウザでのA/B同一タブ・旧A保存衝突・長文引継ぎ・戻る/更新・実通信は第5.3で確認。Bのページ内データは永続化しないため離脱後の復元は保証しない。切替後の競合/期限切れは既存A優先、B側入力の再取得が必要な場合あり。
- 第5.1の候補実装を一区切り。次は第5.2 private GASの案内/営業メモwriterとF読取拡張（REPORT_GUIDE_MEMO_DESIGN.md）、既存Version21維持。新GAS版の互換allowlist準備は必要な段階で候補へ反映。第5.3では候補ブランチを隔離環境で実機検証、承認後にmainへ統合（mainの追記を保持、強制上書きしない）。F新画面は現時点で帳票リンク未接続。実案件/認証情報非登録。

## 2026-12-07：F発展 第5.2工程・GAS案内/営業メモ候補と公開側互換
- Private GASの非デプロイ候補ブランチにv3.12.0（案内タブ・営業メモタブの新規A/B生成、F任意メモ取得、2MB上限・旧帳票互換）実装、無GAS試験220 PASS。既存Version21・本番ソース・manifest・Properties・既存帳票不変。詳細はprivate GAS側HANDOVER参照。
- 公開側candidate/ab-workflow head 1ee0d7c010e2c4b494e1f2731ff7f21027724725：B通信のGAS_VERSIONSを3.11.0/3.12.0両対応、案内gid付き成功応答・新版認証の試験2件を追加。CI47677834739成功、手渡し32、B64/26/36、F52/55/22（計287）。mainの本番コード・既存帳票リンクは未変更。Fの営業メモ能力指定・UIは5.1a/bから維持。
- 次は第5.3：隔離QA実Sheets A/B各1件・旧QA再利用、案内/メモ/復元/再分析/URLの実機検証、A/B同一タブ・新Fの実ブラウザ確認。候補の通常入口反映と本番GAS更新は5.4で別途承認。実案件/秘密値非登録。

## 2026-12-07：F発展 第5.4a工程・統合版と同期対象確定
- release/f-v1.1（7f1a2742a8a9068355b2fad1418d017d7d58bf24）を最新main4fc2bdbから作成し、合格済み候補06eca5cのA/B切替・保存保護・GAS 3.11/3.12互換・F思考/コピー制御を統合。App5.29.0、Aの調査4.1/分析6.2と既存保存キー・B入力/応答契約維持。既存followup.htmlをF1.1入口へ、followup-preview.htmlは同一内容の互換入口。固定lab/followup-analysis-v1.1.mdは候補と見出しのみ差、v1.0/v1.1候補の履歴を残し、旧UI回帰はtests/fixturesへ。既存リンク・GAS URL無変更。mainのPages実行コードは未変更。
- 統合版CI47681595195 test job146183667743 287 PASS、real-browser job146183668038 Chromium10/10 Firefox10/10（正規F入口＋preview別名を含む）、両方Clipboard＋固定代替Gemini遷移成功。ネット遮断・合成データ。Private GAS mainに合格済みv3.12.0ソースを正本化（実GAS同期ではない）、無GAS回帰220 PASS、guarded-syncに案内メモ試験追加。保存版21基準/manifest/認証・Properties・トリガー不変。実GAS未同期・未デプロイ。
- 次は5.4b：公開アプリ先行反映の承認後、releaseの検証済み22ファイルを最新mainへ適用（本追記含め履歴保持、既存mainの上書き/force不可）、CI/Pages反映と旧GAS互換を確認。次にprivateの固定main SHAで既存手動PRECHECK（読取のみ）。PASS確認後に別途承認SYNC、同じ既存Webアプリの保存版更新。旧版21と公開5.28.0を復旧基準とし、既存帳票一括移行なし。実HTTP/実AI/営業試用は本番反映後の確認。実案件/秘密値非登録。

## 2026-12-07：第5.4b 公開アプリ先行反映（利用者承認済み）
- 承認対象はPages公開のみ。release/f-v1.1 7f1a2742の検証済み22ファイルを最新main80071c3へ適用、反映commit ba79134a695c9b892707f1c44bd686bf05c420ec。forceなし、従前docs保持。App5.29.0/F1.1、A/B同一タブ、4思考方式、自動読取、コピー導線、GAS3.11.0/3.12.0両対応。既存URL・保存キー・既存帳票リンク維持。旧公開版の復旧基準80071c3（実行コードv5.28.0）、既存GAS保存版21。
- Pages run47682299641 build/deploy/report-build-status全success。main CI47682300377 test job146185934287 287 PASS、browser job146185934113 Chromium10/10 Firefox10/10、B CI47682300444/F CI47682300375 success。ネット遮断合成通信での旧GAS互換確認。公開URLの直接取得は利用可能なネットワークで失敗し、配信実体の独立照合/実利用者のHTTP確認未実施。デプロイ成功を実通信成功と混同しない。
- 次は5.4c。利用者は通常のPagesを更新しApp5.29.0/A・Bボタン、過去の本番帳票のFリンク（隔離QA帳票は不可）から自動復元を確認。旧GASでは営業メモ未対応表示と除外同意で続行可能。新規帳票生成/実AI実行不要。確認後、private側の固定main SHAで手動GAS guarded source SYNC / PRECHECK（read only）を行う。GitHub接続にはworkflow dispatch機能なし。PRECHECK結果を共有、READY_FOR_APPROVED_SYNC等を確認して別途承認SYNC、既存デプロイ版更新。今回GASの実同期・デプロイ、Properties/トリガー/既存Sheets操作なし。案内/営業メモ新設はGAS更新後の新規帳票のみ。実案件/秘密値非登録。

## 2026-12-07：本番反映 v5.29.0 / F v1.1 / GAS v3.12.0・Version22
- 公開アプリの実利用5項目正常（管理者報告）。GAS PRECHECK 47683567331、SYNC 47684020960 とも220試験合格。同期後HEAD/旧保存版21の独立ソース照合合格。管理者が既存デプロイをVersion22へ更新、HEADの状態確認も合格。既存URL・設定維持を前提とする更新（独立確認は未実施）。
- 新規A/B帳票の案内・営業メモ、F任意メモ取得を本番適用。旧帳票一括移行なし。次は通常営業試用・保存版22 AUDIT後の保守基準更新。新版実HTTP・実AI・新規本番帳票は未確認。

## 2026-12-07：第6.1 保守基準確定
- 保存版22の読取専用AUDITでHEADと保存版22のCode EXACT、manifest FORMAT_ONLY、余分なファイルなし、13試験合格。GAS側の固定同期基準を22へ更新（本番実行コード不変）。
- 管理者報告はHEAD状態ログ・Version22番号。実デプロイURL/実行権限の独立確認と新版実HTTP・実AI・新規本番帳票は未確認。次は第6.2の通常営業試用。追加のSYNC/デプロイ・専用試験帳票は不要。

## 2026-12-11：App v5.29.1｜Fの選択導線とB/Fキー確認
- 利用者の要望によりFの4思考方式を同列化（初期AIおまかせ）、report/lens選択時にラジオ候補を直接展開。帳票候補は強み/重点提案の各先頭5件、全件表示と選択保持（閉じても選択済み追加項目は可視）、6思考レンズに短い説明。切替で入力/選択保持、帳票再読込・対象変更・離脱の既存クリアを維持。正規followup.htmlと互換followup-preview.html同一。
- Aに既設の社内接続キー確認先をB/F入力欄直下から別タブで参照。既存ドキュメントURLを再利用（アクセス権限は従来のDrive設定）、キー値は登録せず、保存/認証仕様変更なし。App表示5.29.1、F指示v1.1・調査4.1・分析6.2・B応答契約・GAS3.12.0/Version22不変。実帳票/Properties/既存URL変更なし。
- 候補 b01b3d9fc73ffd79400458442359807d7bfee980、CI run48694308863：自動290 PASS（既存287＋3）、Chromium11/11・Firefox11/11（計22）。モバイル幅390px、即時展開・選択保持、キー未設定・認証失敗時リンク、旧GAS応答、コピー＋Gemini固定先、拒否時代替手段を合成通信で検証。実ドキュメントの閲覧権限・新版の公開実HTTP/実案件未確認。候補をmainへ反映、Pages/CI配信結果は別途確認。

## 2026-12-12：App v5.29.2｜B帳票の人間向け表示層に対応
- 公開側の変更はb-transport.jsの許容GAS版3.13.0追加と版表示、互換試験のみ。3.11.0/3.12.0引き続き対応。A/B/Fの分析指示・JSON・F UI・保存キー・既存URL不変。Bの新表示9タブと非表示6タブはGAS側で生成、F/再分析のb-report-1.0契約不変。
- 候補1bd1d2b3c842cb14d301e8db9b4ef40912021f7b、CI48930744160: 292回帰試験合格（lifecycle確認を含む）、Chromium11/11・Firefox11/11合成通信試験。隔離実SheetsはGAS側v3.13.0で利用者報告の新旧互換・生成・目視合格。承認に基づき候補をmainへ反映。復旧用の旧main711c21c4f4e90818c58ff874a5b0cfe4b4d4030a、GAS保存版22を維持。
- 公開アプリを先行反映し、利用者が通常URLの版表示、B接続認証と既存本番帳票からFの読み取りを確認する。新規帳票生成や実AIは不要。確認後GASのPRECHECK（読取のみ）、別承認のSYNC・既存デプロイ更新へ。現行GAS v3.12.0/Version22の実行コード・設定・既存帳票は変更しない。公開HTTP実利用、実案件の長文表示、GAS新保存版は未確認。

## 2026-12-12：B帳票改修の本番反映完了・通常運用へ
- App v5.29.2 main f9281172f9556d4400a4b0dbcf1060057938b741、Pages run48936500318 build/deploy/report成功、main CI48936501532 test/real-browser成功。管理者報告：v5.29.2表示、B認証、既存本番帳票F読取は旧GAS3.12.0と組み合わせて正常。
- GAS v3.13.0 / 保存版23への既存Webアプリ更新を管理者報告。同期後独立読戻し、HEAD状態確認、保存版23読取専用AUDIT合格。保守基準23へ更新。A/B/Fの応答・認証・保存・リンク契約は維持。
- 新規Bのみ人間向け表示9タブ＋非表示内部6タブ。内部データをF/再分析に使用、表示用セルの編集は連携されない。追加事実は営業メモへ。非表示はアクセス制限ではない。旧A/Bはそのまま使用。Version22に切り戻した場合は新形式BのF/再分析を一時停止する。
- 隔離実Sheetsで旧帳票互換・新B生成・F/再分析・営業メモ・表示層独立と目視確認済み。新版の公開HTTP・実案件の長文表示/新B生成/F・実AIは通常営業で確認。専用の追加生成試験やSYNCは不要。本更新は記録のみ、公開実行コード不変。実案件・秘密値非登録。


## 2026-12-19　App v5.30.0　A・B共通画面

- index.html は同一画面で分析方式とSTEP1を共有する。Aは調査指示のコピー成功または回答の入力、Bは指示作成で固定。取消で入力と設定を維持し、次の分析で新しい案件IDを使う。作成中と結果不明時は取消・新規・方式切替を止める。通常の b.html は統合画面のBを指定する。旧画面の switch=1 は旧引き継ぎ専用。
- ab-unified.js が設定、方式、確認と送信を管理。旧Aの保存キー job_appeal_prompt_maker_v5_3 と OLD_KEYS を継続する。検証版の保存領域は移さない。B回答はページ内だけ、結果確認用の要求識別情報は同じタブの sessionStorage に保持。別タブによる保存変更を検知したら古いタブの自動保存と新規送信を停止する。
- 接続確認は既存のBTransportで共通化。AとBの作成契約、調査4.1、分析6.2、B指示0.2、F1.1、GAS3.13.0保存版23は維持。FはApp版の表示だけ更新。ab-resume.js で旧A・Bリンクを受け、元方式を選択した未固定の入力へ戻す。Aの詳細設定はブラウザ値、Bの調査日は前回値。旧帳票の書換え不要。
- 合成入力で自動試験292件、入力変換81件とB入力条件4件。tests/ab-f-real-browser.test.cjs でChromium・Firefox各11件。lab/ab-ui-check.cjs、lab/ab-sheets-check.cjs、lab/ab-resume-check.cjs は Playwright で実行し、AB_BROWSER=firefox でも確認する。外部送信は遮断し、作成・復元の通信は模擬。A送信試験では検証後の合成オブジェクトを使用。実AI・新規実帳票・本番GASの実通信は通常利用時に確認。試験用の本番書込みやGAS変更なし。
- 統合前の main は 64d99f89d172043ec149babe6d7f506f6ccd63c6。切戻し時はこの版のフロント一式を基準にする。公開とCIの成否は対象コミットのActions履歴で確認。
