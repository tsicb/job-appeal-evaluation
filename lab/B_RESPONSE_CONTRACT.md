# B｜正式プロンプト・応答契約（初期実装の固定仕様）

## 0. 位置づけ・固定対象
2026-12-04：研究を区切り、B-strengthを正式Bとして採用する。Bは企業理解の最初の開拓者で、Fに発見・根拠・仮説・未確認事項を渡す。Geminiの分析は一回。回答貼付、機械検証、Sheets生成は許容。追加AI整形・64/46原稿診断は行わない。診断を求める場合はA。B-fullと旧Markdownは研究保存のみ、初期UIで方式選択させない。
- 正式採用プロンプト：lab/one-pass-json-strength-v0.2.md、Git blob a6d8a7a36a658bb0ecb1e7fd1332d7060704ae07、7614 JS文字（入力欄込み）。研究用と書かれた見出しも含め本文は変更しない。版表示はアプリで管理する。
- AI応答契約：schema_version=b-json-0.1、variant=strength、complete=true。プロンプト版と契約版は独立。Aのresearch 2.1/response 3.3/final 3.2/GAS request 2.0を流用・変更しない。
- 本書は実装の基準。現行A、F候補、GAS、実帳票を変更したわけではない。新しいGAS要求・帳票セル配置・B用F読取契約は次工程で決める。

## 1. 入力正本と実行記録
アプリが元原稿J（ユーザーが貼った全文）、企業名・求人名・勤務地・雇用形態ヒント・求人/公式/追加URL・混同防止/ターゲット等・比較方式/指定先・重点提案数/文面長・Web調査条件・調査基準日・case_idを持つ。B用の独立した保存名前空間と案件IDを設計し、A状態を上書きしない。プロンプト組立時に空欄をこの入力で置き換える。案件IDはコピーした案件に束縛する。コピー時点の入力と回答貼付後に変更された入力を混同しない。
AIのcaseは照合用・補足。帳票とFにはユーザー入力の正本とAIの案件情報・表記差を区別して保持する。入力にない法人・配属を勝手に正本へ反映しない。case_id完全一致が必須。社名・職種・勤務地・雇用形態はNFKC/空白等の穏当な比較で参考チェック、補足表記の違いを機械的に別案件と断定しない。社名等に明らかな別案件の疑いがある場合は確認を求め、別案件なら生成不可。入力と回答を機械が都合よく書き換えない。
元原稿なしでもWebベースの暫定Bはプロンプト仕様上可。Jを存在しない根拠として使用不可。BのF接続はJ復元可能な帳票に限定する初期方針（元原稿なしは既存A同様にF起動を出さない）。保存する元原稿はAIの引用や要約から復元しない。
方式B、variant、プロンプト搭載版/コピー記録、契約版、推奨設定を記録する。実際のAIモデル/思考レベル/実行版をアプリが確認できない場合、推奨やコピー記録から実行済みと断定しない。

## 2. 必須構造（型表）
ルートは単一オブジェクト。schema_version/variant/case_id/summaryは文字列、case/researchはオブジェクト、sources/benchmarks/strengths/targets/proposals/questionsはオブジェクト配列、sales_storyは文字列配列、completeは真偽値。全14キー必須。diagnosisキーはBには不可。キー順は出力指示でありJSON解析時の停止条件にはしない。
下表は各オブジェクトの必須キーを漏れなく列挙する。記載された配列/特殊型以外は文字列。nullを文字列や配列の代用にしない。

| 場所 | 文字列キー | 文字列配列キー | 特殊型 |
|---|---|---|---|
| case | company, job, location, employment, employment_basis | — | — |
| research | company_status, comparison_status, benchmark_mode, checked_date | limitations | — |
| sources[] | id, entity, scope, title, url, checked_date, published_date, access, limit | facts | — |
| benchmarks[] | id, company, job, location, employment, selected_by, reason, purpose, listing_status, limit | refs | — |
| strengths[] | id, theme, kind, finding, value, use, limit | refs, questions | comparison: object（次行） |
| strengths[].comparison | status, position, reason | benchmarks, refs | — |
| targets[] | id, profile, motivation, eligibility, alternatives, choose, barriers, combination, message, conditions | strengths, benchmarks, refs, questions | — |
| proposals[] | id, type, title, action, draft, reason_effect, sales_bridge | refs, strengths, targets, questions | rank: 正整数、no: nullのみ |
| questions[] | id, question, reason, if_positive, if_other | related | — |

列挙値：
- research.company_status / comparison_status：成立、部分成立、未成立。
- sources.scope：対象法人、一般情報、または実在するB ID。access：全体確認、部分確認。
- strengths.kind：強み、訴求機会、弱み・確認機会。
- comparison.status：直接比較、参考比較、比較不能、比較未確認。
- comparison.position：相対的な強み、共通の魅力、弱み、比較未確認。
- proposals.type：原稿改善、条件見直し、ターゲット・選考、商談・素材収集。
列挙値の未知表記は勝手に既存分類へ寄せない。上記は帳票分類の契約。benchmark_modeは入力のAI選定型/人間指定型/併用型と照合し、合理的な暫定方式への変更は理由付き参考チェック。日付は文字列で保持。不明・部分確認を推測補完しない。
case_id、case.company/job、summary、全ID、sources.entity/title/url、各H.theme/finding/value、T.profile、P.title/action、Q.questionは空白のみ不可。sources.factsとH.refsは空配列不可。文字列配列の要素は空白のみ不可。sales_storyは6つの非空文字列を順序保持。draftは広告文案なしなら空文字可。ほかの本文の空欄は型違反ではなく参考チェック（空欄の理由が明らかな場合は不要）。sources/benchmarks/strengths/targets/proposals/questionsの件数にはノルマを設けない。空配列なら未成立/該当なし等の理由をresearch.limitationsに保持し、参考チェックまたは暫定結果表示（空のHは企業強み分析が未成立であることを明示）。件数の不足だけを理由に停止しない。重点提案数・文字数・調査先数は目安。実質内容がない結果を成功品質と表示しない。

## 3. ID・構造化参照
ID形式：SはS＋3桁以上、B/H/T/P/Qは各接頭辞＋2桁以上の十進数字（番号は1以上）。種類別に一意。重複ID、別種類のID、参照先の欠落は停止。通常は連番、Pはrank=1から配列順に連続しPの数字部分と一致すること。他種の連番の欠け・順序差はIDを変更せず参考確認。Jは元原稿ありのときだけ実在する仮想根拠。
| フィールド | 許容参照 |
|---|---|
| benchmarks[].refs | S |
| strengths[].refs | J、対象法人S。一般情報Sは補助としてのみ許容（Jまたは対象法人Sも必要）。他社scopeのSは不可 |
| strengths[].comparison.benchmarks | B |
| strengths[].comparison.refs | S |
| strengths[].questions | Q |
| targets[].strengths / benchmarks / refs / questions | H / B / J・S / Q |
| proposals[].strengths / targets / refs / questions | H / T / J・S / Q |
| questions[].related | H・T・P |
H直下のrefsは中核のため欠落・空・自社根拠なし・他社scopeのみなら停止。比較側refsで補わない。一般情報だけを自社制度根拠にしない。比較SのscopeとBの対応、比較の成立状態と裏付けの不整合、重複参照、Qの逆参照欠落は参考確認。比較未成立で空refs・B配列は許容。根拠なしの優位性や条件差をアプリが断定し直さない。自由文中のIDは引用/範囲表記を含むため初期版で全て強制解析しない。参照の存在は事実の真正性・文章の裏付けを保証しない。

## 4. JSON入力・補正・停止・参考チェック
生回答を現在の作業セッションで保持し、検証対象は解析したコピー。単一の完全なJSONを受け付ける。外側のBOM・空白、回答全体を囲む単一のjsonコードフェンスだけは安全な表記除去の対象とする（本文の文字列は変更しない）。複数JSON・途中停止・末尾推測補完・不正escapeの一括修復・欠けた根拠の創作は不可。
URL補正：JSON解析後、sources[].urlの値に限定。前後空白を除き、通常のhttp/httpsのURLを検査する。Markdownの[URL](URL)が文字列全体に一致し、両URLが完全一致し、通常URLとして解釈できる場合だけ外側のMarkdown記号を除去。URLを再エンコード・デコード・追跡除去・書換しない。認証情報入り・制御文字・空白・不正/非http(s)スキームはクリック可能リンクとしない。表示とリンク先が異なる場合も自動選択しない。非空の不正/曖昧URLは原文を保持し参考チェック、帳票/画面では文字列としてのみ表示。HTTP(S)リンクを実際に取得・到達性検査する処理は初期不要。重複URLはIDをまとめず警告。自由文中のMarkdownやURLは一括置換しない。
- 停止（error）：JSON不成立、root/必須キー・型・主要内容不成立、契約版/variant違い、completeがtrueでない、case_id不一致、diagnosis混入、ID破損/重複/構造化参照先欠落、必須H直接根拠不成立、J実在なし、提案rank不成立、契約上の列挙値違反。帳票作成ボタンを無効。エラー箇所を表示し、ユーザーによる正当な修正や別試行は可能だが追加AIを通常フローの必須操作にしない。
- 自動補正（normalized）：同一URLのMarkdown外装除去、入力全体の安全な外装除去。補正箇所/件数を表示、元回答保持。これだけで生成を止めない。
- 参考チェック（warning）：一方向のみのQ参照、曖昧なURL、本文の空欄、範囲や時点の不一致の疑い、調査未成立/部分成立、比較根拠不足、社名/募集条件表記差、未知の追加キー、目安件数/文字数逸脱等。重要な別案件疑いを除き生成を一律停止しない。未確認事項を帳票/Fにも引き継ぐ。逆参照は補完しない。未知キーを勝手に正式帳票へ展開しない（生回答を作業中に保持し、無視するキーは明示）。
検証器の結果は「構造検証合格/停止」「参考チェック」「安全補正」の区別。AIの調査成立ステータスを独立して表示。自動検証は出典の内容や法令適合、広告掲載可否を保証しない。Sheets書込・HTML表示時はすべての自由文を文字列データ扱いし、数式・HTML実行や任意リンクの自動遷移を防ぐ。GAS側でも検証を再実施する設計とし、ブラウザだけを信頼しない。詳細な輸送/容量/認証は次工程に限定して設計する。

## 5. 帳票化とFへの引き継ぎ（契約上の不変条件）
既存Aの帳票思想とデザインを踏襲するがBの分析をAのNo.へ変換しない。評価サマリー、貴社の採用競争力・強み分析、採用戦略・ターゲット分析、社内商談準備、社内実行条件・参照ソース、必要時確認メモ。A/B識別はファイル名・サマリー・内部方式メタデータ、旧A一括変更なし。元原稿J、全Sとfacts・limit、B条件と制約、全Hと直接/比較参照、T/P/Q/商談ストーリー、調査制約、検証参考メモを人間が読む帳票として保持する。安易な短縮・事実/留保の消失を避ける。元JSONの新規永続保存・Properties全文保存・別履歴台帳を前提にしない。
FはBの帳票から方式を識別し、上記の必要材料と正本Jを共通BASEに組み立てる。診断なしは正規仕様、診断不足として扱わない。未確認事項・比較の限界・原稿との差・発見を引き継ぎ、未確認条件を確定に格上げしない。既存F v1.0プロンプトと自由相談の運用を維持。A/B個別の帳票読取、再分析リンク方式識別、認証は実装時に検証する。

## 6. 研究結果と固定判断
製造系のB-full v0.1は途中停止でJSON不成立。集中型v0.1は完走/解析成功（S15、H7、参照164）、全7件H直下refs欠落。販売系v0.2は23877文字、S12/確認事実26/B2/H6/T3/P5/Q5/商談6、完全JSON・complete=true、必須構造と6件H直接根拠、184件構造化参照が成立。URL全12件は同一URLのMarkdown外装で安全補正可能、Q逆参照欠落1件は参考確認。添付実回答に対するローカルの契約照合で確認。v0.1は必須型欠落7件で停止、fullはJSON解析停止。実回答は公開repoへ登録しない。これは実機検証器/GASの試験ではない。
有益な発見は、仕事の魅力と応募障壁の表裏、地域限定職での昇格機会の確認、同一企業別雇用形態への応募分散仮説、条件比較を超えた価値と商談の問い。比較先の具体性も改善。ただし別案件・少数試行であり一般完走率・品質因果・速度の優位は未実証。外部出典の独立再調査なし。全社実績からの安定性推論、個人事例の一般化、給与改定を昇給とみなす等の注意は残る。これを根拠に細かなプロンプト再改良を繰り返さず、v0.2を固定し初期実装に進む。
次工程：B専用JSON解析・検証・安全補正の純粋関数と合成回帰試験（必要なら実回答をローカルのみで照合）→B帳票設計→画面/生成/認証→B帳票からF→A/B/F導線・隔離実機・承認付き本番反映。A/F既存候補を壊さない。本番書込・同期・デプロイなし。

## 2026-12-04：B第3工程・応答検証器候補
- 独立 b-response.js（BResponse / CommonJS）に parseBResponse(raw,input), normalizeSourceUrl, isSafeUrl を実装。inputはコピー時点のcase_id/target_company_name/job_title/job_text必須、任意work_location/employment_type_hint/benchmark_mode/proposal_count/proposal_length。ok=構造成立、canGenerate=構造成立かつ企業名の確認待ちなし、requiresCaseConfirmation、data（停止時null）、errors/warnings/normalized（code/path/message）、counts、linkableSourceIds。入力・生回答・A/F状態は変更せず、未知キーは警告して正式dataにコピーしない。社名差は確認待ち（後のUIで同一法人を確認、別案件は拒否）、職種/勤務地/雇用形態の表記差は参考。ID・直接根拠・参照・分類・完了・順位・6段階など契約チェック、調査不足・件数・片方向参照・非クリックURLは参考。URLはHTTP(S)の保守的なASCIIホスト形式のみ許可、認証情報や制御文字等拒否、未対応形式は原文保持/非クリック。利用可能な環境ではネイティブURL解析も使用。HTML/Sheets文字列化は書込側で実装、GAS再検証は未実装。
- tests/b-response.test.cjs と no-GAS CIを新設。合成試験 B response tests: 64 PASS（V8モジュール実行、URLグローバルなしの環境）。添付の実回答2件を同じコードへ直接投入（公開repoに原文や実案件データは登録しない）。元原稿は存在フラグ相当の非空値でJ参照存在を検証、事実本文との照合は未実施。v0.2 ok/canGenerate=true、重大エラー0、補正12、参考5、S12/事実26/B2/H6/T3/P5/Q5/商談6、構造化参照184。v0.1はH直下refs欠落7件で停止。GitHub ActionsのNode実行は別途結果確認。
- 次工程はB帳票設計（人間が読め、J/S/B/H/T/P/Q/制約・メモを欠落なくFへ復元する構造）。その後B画面/GAS再検証・生成・F接続。現行index.html、F候補、固定v0.2、Private GAS、本番帳票は不変。外部再調査、AI品質判定、実ブラウザ/Sheets/GAS通信は未実施。追加AI実行・履歴台帳なし。

## 2026-12-04：B第4工程・帳票設計
- 第3工程CI run 47297567103 success、Node構文/64合成ケース合格。第4工程は lab/B_REPORT_LAYOUT.md と lab/b-report-layout-v1.0.json を新設。帳票契約b-report-1.0（応答b-json-0.1/strengthは不変）。A実帳票の基本情報・3行固定・社内区分・商談6段階を読取確認。Bはサマリー先頭、企業強みH、採用戦略T/提案P、社内商談P/Q/6段階、社内実行条件/元原稿/比較B/出典S、必要時確認メモ。3列縦ブロックと固定SECTION/ID/ラベルで詳細を保存し、元JSON別保存なし。A/B識別、原稿診断なし、Fリンク/再分析リンク別行、社内タブはACLではない。配色・列幅は設計候補、実機調整可。
- 販売系v0.2の実回答とA保存原稿（1601 JS字）を現行検証器に投入、S12/事実26/B2/H6/T3/P5/Q5/商談6、184参照、エラー0、URL補正12、参考5。対応表のメモリ内セル行展開/復元で正規化JSON全既知値・配列順一致、再検証合格。実データ/IDは公開repoに保存しない。実GAS/Sheets書込・リンク・文字列化・J長文分割・実画面は未検証。既存A・F・v0.2・検証器・Private GAS・実帳票変更なし。
- 次はB画面と生成要求契約/GAS候補実装。既存認証・再利用の仕組みを活かし、方式を明示してB専用生成、既存Aを維持。FのB読取・導線・隔離実機は後工程。追加台帳・元JSON永続保存なし。
