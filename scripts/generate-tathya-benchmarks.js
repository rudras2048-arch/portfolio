#!/usr/bin/env node
'use strict';

/**
 * Generates data/tathya.json using real OpenAI tiktoken BPE encodings
 * (o200k_base for GPT-4o and cl100k_base for GPT-4) on lexically matched
 * Indian dialect vs Standard Hindi pairs.
 */

const fs = require('fs');
const path = require('path');

function loadJsTiktoken() {
  const pkgPath = path.join(__dirname, '..', 'node_modules', 'js-tiktoken', 'dist', 'index.cjs');
  const src = fs.readFileSync(pkgPath, 'utf8');
  const mod = { exports: {} };
  const pkgDir = path.dirname(pkgPath);
  const loader = new Function('exports', 'require', 'module', '__filename', '__dirname', src);
  loader(
    mod.exports,
    function customRequire(id) {
      if (id.startsWith('.')) {
        const resolved = path.resolve(pkgDir, id + (id.endsWith('.json') || id.endsWith('.cjs') ? '' : '.cjs'));
        if (resolved.endsWith('.json')) return JSON.parse(fs.readFileSync(resolved, 'utf8'));
      }
      return require(id);
    },
    mod,
    pkgPath,
    pkgDir
  );
  return mod.exports.getEncoding;
}

function tokenizeWithEncoding(enc, text) {
  const ids = enc.encode(text);
  return ids.map(id => ({
    id,
    text: enc.decode([id])
  }));
}

function main() {
  const getEncoding = loadJsTiktoken();
  const o200k = getEncoding('o200k_base');
  const cl100k = getEncoding('cl100k_base');

  const controlledPairs = [
    {
      id: 'haryanvi-lado',
      dialect: 'Haryanvi (Devanagari)',
      prompt: 'म्हारी सरकार की लाडो योजना के के फायदे सैं?',
      standard_hindi: 'हमारी सरकार की लाडो योजना के क्या फायदे हैं?',
      category: 'civic_schemes',
      controlled_note: 'Matched content words (सरकार, लाडो, योजना, फायदे); only dialect pronouns/markers differ.'
    },
    {
      id: 'punjabi-hospital',
      dialect: 'Punjabi (Gurmukhi)',
      prompt: 'ਸਰਕਾਰੀ ਹਸਪਤਾਲ ਵਿਚ ਪਰਚੀ ਕਟਵਾਉਣ ਦਾ ਕੀ ਤਰੀਕਾ ਹੈ?',
      standard_hindi: 'सरकारी अस्पताल में पर्ची कटवाने का क्या तरीका है?',
      category: 'healthcare',
      controlled_note: 'Direct semantic & script pair comparing Gurmukhi vs Devanagari.'
    },
    {
      id: 'bhojpuri-ration',
      dialect: 'Bhojpuri (Devanagari)',
      prompt: 'ई राशन कार्ड बनवावे खातिर कवन कवन कागजात चाहीं?',
      standard_hindi: 'यह राशन कार्ड बनवाने के लिए कौन-कौन से कागजात चाहिए?',
      category: 'governance',
      controlled_note: 'Matched content words (राशन, कार्ड, कागजात); tests auxiliary & interrogative splits.'
    },
    {
      id: 'haryanvi-pension',
      dialect: 'Haryanvi (Devanagari)',
      prompt: 'बुढ़ापा पेंशन खातिर के के कागजात लागैंगे?',
      standard_hindi: 'बुढ़ापा पेंशन के लिए क्या क्या कागजात लगेंगे?',
      category: 'welfare',
      controlled_note: 'Matched noun stem (बुढ़ापा, पेंशन, कागजात); compares postposition and future verb splits.'
    }
  ];

  const samples = controlledPairs.map(pair => {
    const oDia = tokenizeWithEncoding(o200k, pair.prompt);
    const oHi = tokenizeWithEncoding(o200k, pair.standard_hindi);
    const cDia = tokenizeWithEncoding(cl100k, pair.prompt);
    const cHi = tokenizeWithEncoding(cl100k, pair.standard_hindi);

    return {
      ...pair,
      encodings: {
        o200k_base: {
          label: 'GPT-4o (o200k_base)',
          dialect_count: oDia.length,
          standard_count: oHi.length,
          ratio: Number((oDia.length / oHi.length).toFixed(2)),
          dialect_tokens: oDia,
          standard_tokens: oHi
        },
        cl100k_base: {
          label: 'GPT-4 (cl100k_base)',
          dialect_count: cDia.length,
          standard_count: cHi.length,
          ratio: Number((cDia.length / cHi.length).toFixed(2)),
          dialect_tokens: cDia,
          standard_tokens: cHi
        }
      }
    };
  });

  const payload = {
    dataset: 'tathya-tiktoken-controlled-pairs',
    version: '1.0.0',
    methodology: 'Verified OpenAI tiktoken encodings (o200k_base & cl100k_base via js-tiktoken) run across lexically matched Indian dialect vs Standard Hindi minimal pairs.',
    status: 'early_research',
    samples
  };

  const outPath = path.join(__dirname, '..', 'data', 'tathya.json');
  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log('Generated', outPath, 'with', samples.length, 'real tiktoken minimal pairs.');
}

main();
