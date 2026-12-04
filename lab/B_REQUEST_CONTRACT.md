# B第5工程A｜画面・生成要求契約（候補）

Bは独立 b.html。現行A/index.htmlとFは不変。プロンプト v0.2本文（固定blob a6d8a7a36a658bb0ecb1e7fd1332d7060704ae07）の案件情報欄以降のみ置換。入力確定時に暗号学的乱数case-b-32hexを発行、元原稿は未加工、入力オブジェクトをfreeze、画面入力をロック。再コピーは同一スナップショット。編集を選ぶと確定解除・検証無効化、既存回答は保持して新IDでは拒否。新規案件は確認後B画面内のみ消去。原稿なしはURL起点を必須とし暫定分析、F起動なし。標準はAI選定/重点5/100字/公式優先+補足/JST日付。URLなし公式不明を許容。画面は保存なし（ページを閉じる/更新すると消えることを明記）、生回答保持はページ内のみ、A保存領域には触れない。自動コピー不可なら手動。Geminiは外部新規チャットに一度送信。回答変更で検証無効、構造/参考/補正、集計・総括を文字列表示。企業名差のみ明示確認待ち。実際に別法人なら同一確認しない。表示上の確認ボックスは未接続でありGAS側でも別途契約検証必要。

## 生成要求 b-request-1.0（接続前の固定候補）
b-app.jsのbuildRequest(snapshot, raw, confirmedCompany, now, cryptoProvider, validator) は確定inputと生回答を同一検証器で再検証し、構造合格かつ社名確認条件を満たす場合のみ作成。request_id=req-b-32hex、callback_token=64hex（別乱数）。attemptは同一送信再試行に使う不変のpayload文字列・ID・token。requestFields(attempt,key)でフォーム用のキーを組立。mode=b_create, b_payload=JSON文字列, access_key, callback_token, callback_origin=https://tsicb.github.io, response_mode=json。Aのpayloadパラメータは一切送らない。旧GAS parseWebRequest_はb_payloadを解釈しない。実通信は未実装で現在のUIの生成ボタンは常にdisabled。旧AにB要求を送らない。
payload:
- schema_version=b-request-1.0, analysis_route=B, report_version=b-report-1.0, request_id, case_id, created_at (ISO), app_version=B 0.1, prompt_version=0.2, prompt_prepared_at (コピー準備時記録、実AI実行保証なし), company_identity_confirmed (社名差の明示確認のみ), input, raw_response。
- input は case_id, target_company_name, job_title, work_location, employment_type_hint, job_url, target_company_url, additional_company_urls, entity_notes, target_persona, benchmark_mode, designated_benchmarks（1行1社・指定者/理由/URLの自由記載をそのまま保持）, comparison_focus, web_research_mode, research_date, job_text（原文）, no_official_website(boolean), proposal_count(integer), proposal_length(integer)。接続キーをpayloadに含めない。
- raw_responseは元の貼付全文、サーバ側で同じb-response.js契約を再検証し、警告・URL補正を生成時に確定する。送信時の入力とcase_id一致を再確認。クライアントの合格フラグを信頼しない。未知キー・型・サイズ・社名差確認はサーバで検証。元JSON永続保存不要。B帳票はb-report-1.0に従い文字列RAW等で保存。既存の直近重複防止・結果ポーリングと容量整理を再利用する候補（B ID名前空間、成功結果のroute照合、同一試行ID/tokenを維持、結果不明時に新IDで安易に再送しない）。B専用受付が完成してから送信・結果ポーリングを接続する。実際のGASリクエスト/結果形式、認証/サーバ側冪等処理/タイムアウト/再分析・Fリンクは第5工程B以降。既存GASを本工程で変更しない。
- 実AIモデルは推奨表示のみ、デプロイ・本番書込・接続設定変更なし。公開repoに実案件/原稿/回答/秘密値を登録しない。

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

## 2026-12-04：第7工程・A/B/F共通導線・B再分析候補
- Private GAS候補v3.11.0 commit e1a35d05182ba071b573fd27fa5cac6402991b4c。新規A/B帳票を【A】【B】で明示（旧ファイル名・旧Aリンクは保持）。Bの再分析リンク b.html?resume=...&token=... とFリンクを別行生成。b_resume POSTは既存Fと同じ認証/固定origin/nonce/出力フォルダ/token照合を使い、b-resume-1.0/B/b-report-1.0/inputのみ返す。元入力のみ（旧分析/旧案件ID/要求ID/tokenなし）。JなしURL起点もB再分析可、F不可。既存A/Fの読取維持。新規台帳なし。
- analysis.htmlに方式選択の案内を新設。index.htmlは既存A入口・JS・プロンプト・保存/再分析を変更せず、ヘッダー直後に方式ナビだけ追加。A/B/Fは新規タブで開く（未保存B/F作業の消失防止）。B/Fは開発候補明記。Fのリンク解析はB再分析URLも許容。
- B画面では再分析リンクのresume/tokenを検証しURL queryを履歴から除去、明示的な読み取り操作で入力復元。GAS接続キー欄をSTEP1前へ移し、再分析時も共通利用。同じB通信クライアントでread-only POST/45秒、固定origin/iframe/nonce照合、JSONPポーリングなし。入力型/許可項目/版を検証してから一括反映、調査基準日も前回値（確認を促す）、以前の回答は破棄。プロンプト準備時に新しいcase IDを発行。旧帳票は変更しない。B対応GAS版を3.11.0に更新、ENABLED=false維持。再分析も無効状態では送信しない。実際のブラウザ/認証/Sheetsは次工程。
- 合成試験追加：B通信7件、Bアプリ2件、Fリンク1件。GAS62件含めCI確認予定。次は第8工程の実機検証・承認付き本番反映。実案件・接続キー・トークンを登録しない。
