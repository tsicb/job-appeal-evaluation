# B第5工程A｜画面・生成要求契約（候補）

Bは独立 b.html。現行A/index.htmlとFは不変。プロンプト v0.2本文（固定blob a6d8a7a36a658bb0ecb1e7fd1332d7060704ae07）の案件情報欄以降のみ置換。入力確定時に暗号学的乱数case-b-32hexを発行、元原稿は未加工、入力オブジェクトをfreeze、画面入力をロック。再コピーは同一スナップショット。編集を選ぶと確定解除・検証無効化、既存回答は保持して新IDでは拒否。新規案件は確認後B画面内のみ消去。原稿なしはURL起点を必須とし暫定分析、F起動なし。標準はAI選定/重点5/100字/公式優先+補足/JST日付。URLなし公式不明を許容。画面は保存なし（ページを閉じる/更新すると消えることを明記）、生回答保持はページ内のみ、A保存領域には触れない。自動コピー不可なら手動。Geminiは外部新規チャットに一度送信。回答変更で検証無効、構造/参考/補正、集計・総括を文字列表示。企業名差のみ明示確認待ち。実際に別法人なら同一確認しない。表示上の確認ボックスは未接続でありGAS側でも別途契約検証必要。

## 生成要求 b-request-1.0（接続前の固定候補）
b-app.jsのbuildRequest(snapshot, raw, confirmedCompany, now, cryptoProvider, validator) は確定inputと生回答を同一検証器で再検証し、構造合格かつ社名確認条件を満たす場合のみ作成。request_id=req-b-32hex、callback_token=64hex（別乱数）。attemptは同一送信再試行に使う不変のpayload文字列・ID・token。requestFields(attempt,key)でフォーム用のキーを組立。mode=b_create, b_payload=JSON文字列, access_key, callback_token, callback_origin=https://tsicb.github.io, response_mode=json。Aのpayloadパラメータは一切送らない。旧GAS parseWebRequest_はb_payloadを解釈しない。実通信は未実装で現在のUIの生成ボタンは常にdisabled。旧AにB要求を送らない。
payload:
- schema_version=b-request-1.0, analysis_route=B, report_version=b-report-1.0, request_id, case_id, created_at (ISO), app_version=B 0.1, prompt_version=0.2, prompt_prepared_at (コピー準備時記録、実AI実行保証なし), company_identity_confirmed (社名差の明示確認のみ), input, raw_response。
- input は case_id, target_company_name, job_title, work_location, employment_type_hint, job_url, target_company_url, additional_company_urls, entity_notes, target_persona, benchmark_mode, designated_benchmarks（1行1社・指定者/理由/URLの自由記載をそのまま保持）, comparison_focus, web_research_mode, research_date, job_text（原文）, no_official_website(boolean), proposal_count(integer), proposal_length(integer)。接続キーをpayloadに含めない。
- raw_responseは元の貼付全文、サーバ側で同じb-response.js契約を再検証し、警告・URL補正を生成時に確定する。送信時の入力とcase_id一致を再確認。クライアントの合格フラグを信頼しない。未知キー・型・サイズ・社名差確認はサーバで検証。元JSON永続保存不要。B帳票はb-report-1.0に従い文字列RAW等で保存。既存の直近重複防止・結果ポーリングと容量整理を再利用する候補（B ID名前空間、成功結果のroute照合、同一試行ID/tokenを維持、結果不明時に新IDで安易に再送しない）。B専用受付が完成してから送信・結果ポーリングを接続する。実際のGASリクエスト/結果形式、認証/サーバ側冪等処理/タイムアウト/再分析・Fリンクは第5工程B以降。既存GASを本工程で変更しない。
- 実AIモデルは推奨表示のみ、デプロイ・本番書込・接続設定変更なし。公開repoに実案件/原稿/回答/秘密値を登録しない。
