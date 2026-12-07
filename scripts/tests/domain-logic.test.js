#!/usr/bin/env node
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const KramaMath = require('../../templates/demo/krama-math.js');
const TathyaTokenizer = require('../../templates/demo/tathya-tokenizer.js');

test('KramaMath: canonical 17/25 recovery equals 68.0% and 7 classes', () => {
  const result = KramaMath.analyzeAttendance(17, 25, 0.75);
  assert.equal(result.percentageFormatted, '68.0%');
  assert.equal(result.recoveryNeeded, 7);
  assert.equal(result.isEligible, false);
  assert.equal(KramaMath.classesToRecover(17, 25, 0.75), 7);
  assert.ok(((17 + 7) / (25 + 7)) >= 0.75);
  assert.ok(((17 + 6) / (25 + 6)) < 0.75);
});

test('KramaMath: boundary conditions and buffer math', () => {
  // Exact 75% (15 / 20)
  assert.equal(KramaMath.classesToRecover(15, 20, 0.75), 0);
  assert.equal(KramaMath.safeSkipBuffer(15, 20, 0.75), 0);

  // 20 / 25 = 80% -> can safely skip 1 class (20 / 26 = 76.92% >= 75%, 20 / 27 = 74.07% < 75%)
  assert.equal(KramaMath.safeSkipBuffer(20, 25, 0.75), 1);

  // Exact recovery step (18 / 25 = 72% -> 21 / 28 = 75%)
  assert.equal(KramaMath.classesToRecover(18, 25, 0.75), 3);

  // Zero attended -> 10 total at 75% requires 30 classes (30/40 = 0.75)
  assert.equal(KramaMath.classesToRecover(0, 10, 0.75), 30);
});

test('KramaMath: rejects invalid attendance inputs', () => {
  assert.throws(() => KramaMath.classesToRecover(-1, 10), /Invalid attendance inputs/);
  assert.throws(() => KramaMath.classesToRecover(11, 10), /Invalid attendance inputs/);
  assert.throws(() => KramaMath.classesToRecover(5, 0), /Invalid attendance inputs/);
  assert.throws(() => KramaMath.classesToRecover(5.5, 10), /Invalid attendance inputs/);
  assert.throws(() => KramaMath.classesToRecover(5, 10, 1), /Invalid attendance inputs/);
});

test('TathyaTokenizer: lossless round-trip and separate byte/token/grapheme counts', () => {
  const samples = [
    { dia: 'म्हारी सरकार की लाडो योजना के के फायदे सैं?', std: 'हमारी सरकार की लाडो योजना के क्या लाभ हैं?' },
    { dia: 'ਸਰਕਾਰੀ ਹਸਪਤਾਲ ਵਿਚ ਪਰਚੀ ਕਟਵਾਉਣ ਦਾ ਕੀ ਤਰੀਕਾ ਹੈ?', std: 'सरकारी अस्पताल में पर्ची कटवाने का क्या तरीका है?' },
    { dia: 'ई राशन कार्ड बनावे खातिर कवन कवन कागजात चाहीं?', std: 'यह राशन कार्ड बनवाने के लिए कौन-कौन से दस्तावेज चाहिए?' }
  ];

  for (const s of samples) {
    const diaRes = TathyaTokenizer.encode(s.dia);
    const stdRes = TathyaTokenizer.encode(s.std);

    // Lossless encode -> decode bijection
    assert.equal(TathyaTokenizer.decode(diaRes.tokenIds), s.dia);
    assert.equal(TathyaTokenizer.decode(stdRes.tokenIds), s.std);

    // Exact UTF-8 byte length check
    assert.equal(diaRes.utf8Bytes, Buffer.byteLength(s.dia, 'utf8'));
    assert.equal(stdRes.utf8Bytes, Buffer.byteLength(s.std, 'utf8'));

    // Token array matches ID array matches scalar count
    assert.equal(diaRes.tokens.length, diaRes.tokenCount);
    assert.equal(diaRes.tokenIds.length, diaRes.tokenCount);

    // Manak Hindi produces fewer BPE tokens than dialect/Gurmukhi queries under Hindi-biased BPE
    assert.ok(diaRes.tokenCount > stdRes.tokenCount, `Expected higher token count for dialect: ${diaRes.tokenCount} <= ${stdRes.tokenCount}`);
  }
  const punjabiRes = TathyaTokenizer.encode('ਸਰਕਾਰੀ ਹਸਪਤਾਲ ਵਿਚ ਪਰਚੀ ਕਟਵਾਉਣ ਦਾ ਕੀ ਤਰੀਕਾ ਹੈ?');
  assert.ok(punjabiRes.byteFallbackCount > 0, 'Expected raw UTF-8 byte fallbacks on Gurmukhi script');
});

test('Cash Rush financials preserve 8.85x multiple vs 785% profit vs separate prize', () => {
  const contentPath = path.resolve(__dirname, '../../content/content.json');
  const content = JSON.parse(fs.readFileSync(contentPath, 'utf8'));
  const cashRush = content.competitions.find(c => c.id === 'cash-rush');
  assert.ok(cashRush, 'cash-rush entry missing');
  const f = cashRush.financials;
  assert.equal(f.starting_capital_inr + f.total_service_revenue_inr - f.total_costs_inr, f.ending_fund_inr);
  assert.equal((f.ending_fund_inr / f.starting_capital_inr).toFixed(2) + 'x', f.multiplier);
  assert.equal(Math.round(((f.ending_fund_inr - f.starting_capital_inr) / f.starting_capital_inr) * 100), 785);
  assert.equal(f.cash_prize_inr, 7000);
});

test('Content JSON: verified Krama/bunkr link, Flow State stack, Turn the Coat, and zero TBD/SIMULATED PREVIEW bloat', () => {
  const contentPath = path.resolve(__dirname, '../../content/content.json');
  const raw = fs.readFileSync(contentPath, 'utf8');
  const content = JSON.parse(raw);

  assert.equal(raw.includes('SIMULATED PREVIEW'), false, 'SIMULATED PREVIEW label bloat should be removed');
  assert.equal(/\bTBD\b/.test(raw), false, 'Placeholder TBD strings should be pruned from content.json');

  const krama = content.ventures.find(v => v.id === 'krama');
  assert.ok(krama, 'krama venture missing');
  assert.equal(krama.repo_url, 'https://github.com/rudras2048-arch/bunkr');
  assert.equal(raw.includes('SQLite'), false, 'Krama should match bunkr JS/MV3 stack, not SQLite');

  const flowState = content.ventures.find(v => v.id === 'flow-state');
  assert.ok(flowState, 'flow-state venture missing');
  assert.ok(flowState.status_detail.includes('Python + native OS webview'));

  const stratum = content.ventures.find(v => v.id === 'stratum');
  assert.ok(stratum, 'stratum venture missing');
  assert.equal(stratum.evidence_url, null);

  const turnTheCoat = content.competitions.find(c => c.id === 'dcrust-turn-the-coat');
  assert.ok(turnTheCoat, 'dcrust-turn-the-coat missing');
  assert.ok(turnTheCoat.title.includes('Turn the Coat'));
});

test('Tathya benchmarks: verified tiktoken o200k_base & cl100k_base controlled minimal pairs', () => {
  const tathyaPath = path.resolve(__dirname, '../../data/tathya.json');
  const bench = JSON.parse(fs.readFileSync(tathyaPath, 'utf8'));
  assert.equal(bench.dataset, 'tathya-tiktoken-controlled-pairs');
  assert.ok(Array.isArray(bench.samples) && bench.samples.length >= 4);
  for (const s of bench.samples) {
    assert.ok(s.encodings.o200k_base.dialect_tokens.length === s.encodings.o200k_base.dialect_count);
    assert.ok(s.encodings.cl100k_base.standard_tokens.length === s.encodings.cl100k_base.standard_count);
  }
  const lado = bench.samples.find(s => s.id === 'haryanvi-lado');
  assert.ok(lado.prompt.includes('फायदे') && lado.standard_hindi.includes('फायदे'), 'Haryanvi Lado pair must control lexical content words');
  assert.equal(lado.encodings.o200k_base.ratio, 1.14);
  const punjabi = bench.samples.find(s => s.id === 'punjabi-hospital');
  assert.equal(punjabi.encodings.o200k_base.ratio, 1.73);
});
