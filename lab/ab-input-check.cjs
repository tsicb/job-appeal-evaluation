'use strict';
const assert = require('node:assert/strict');
const H = require('../mode-handoff.js');
const B = require('../b-app.js');
const inputs = Object.fromEntries(H.fields.map(([a]) => [a, '']));
assert.equal(H.fields.length, 14);
Object.assign(inputs, {targetCompanyName:'架空企業', jobTitle:'架空職種', jobText:'  行1\n行2  ',
  companyUrls:'https://example.org/a\nhttps://example.org/b', noOfficialWebsite:true});
const extra = {benchmark_mode:'AI選定型', designated_benchmarks:'', comparison_focus:'勤務時間', research_date:'2026-12-19'};
const normalize = v => B.normalizeInput(v, 'case-b-' + '1'.repeat(32));
let count = 0;
for (const webMode of ['specified','balanced','broad'])
for (const proposalCount of ['5','7','10'])
for (const textLength of ['50','100','150'])
for (const employmentTypeHint of ['','正社員','非正規（アルバイト・パート・派遣）']) {
  const a = {...inputs, webMode, proposalCount, textLength, employmentTypeHint};
  const b = H.toRoute('B', {...a, gasAccessKey:'synthetic', jsonInput:'unused'});
  assert.equal(Object.keys(b).length, 14);
  assert.deepEqual(H.canonical('B', b), a);
  const restored = normalize({...b, ...extra});
  assert.deepEqual(H.canonical('B', {...restored, proposal_count:String(restored.proposal_count),
    proposal_length:String(restored.proposal_length)}), a);
  count++;
}
const valid = {...H.toRoute('B', {...inputs, webMode:'balanced', proposalCount:'5', textLength:'100'}), ...extra};
assert.doesNotThrow(() => normalize({...valid, job_text:''}));
assert.throws(() => normalize({...valid, job_title:''}), /求人名/);
assert.throws(() => normalize({...valid, job_text:'', additional_company_urls:''}), /起点/);
assert.throws(() => normalize({...valid, target_company_url:'https://example.org'}), /重複/);
console.log(count + ' round trips and 4 B input cases passed');
