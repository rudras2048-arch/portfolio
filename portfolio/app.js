window.__PORTFOLIO_CONTENT__ = (function() {
  try {
    var el = document.getElementById('portfolio-content-data');
    return el ? JSON.parse(el.textContent) : {};
  } catch (e) {
    return {};
  }
})();

(function () {
  var content = window.__PORTFOLIO_CONTENT__ || {};
  window.__CANVAS_ENGINE = {
    active: false,
    reduced: window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false
  };

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // 1. Navigation Drawer
  var menuBtn = document.getElementById('menuToggle');
  var navDrawer = document.getElementById('navDrawer');
  function setNavOpen(open) {
    if (!menuBtn || !navDrawer) return;
    navDrawer.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    navDrawer.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (open) navDrawer.removeAttribute('inert');
    else navDrawer.setAttribute('inert', '');
  }
  if (menuBtn && navDrawer) {
    menuBtn.addEventListener('click', function () {
      setNavOpen(!navDrawer.classList.contains('is-open'));
    });
    navDrawer.querySelectorAll('a, button').forEach(function (el) {
      el.addEventListener('click', function () { setNavOpen(false); });
    });
  }

  // 2. Scroll Observer for vertical rails and footer cells
  var observed = document.querySelectorAll('[data-observe]');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });
    observed.forEach(function (el) { io.observe(el); });
  } else {
    observed.forEach(function (el) { el.classList.add('in-view'); });
  }

  // 3. Recruiter Mode Drawer
  var rmToggle = document.getElementById('rm-toggle');
  var rmDrawer = document.getElementById('rm-summary-drawer');
  var rmClose = document.getElementById('rm-close-btn');
  var lastRmOpener = null;

  function openRecruiterDrawer(opener) {
    if (!rmDrawer) return;
    lastRmOpener = opener || document.activeElement;
    rmDrawer.hidden = false;
    rmDrawer.setAttribute('aria-hidden', 'false');
    if (rmToggle) rmToggle.setAttribute('aria-expanded', 'true');
    if (rmClose) rmClose.focus();
  }

  function closeRecruiterDrawer() {
    if (!rmDrawer || rmDrawer.hidden) return;
    rmDrawer.hidden = true;
    rmDrawer.setAttribute('aria-hidden', 'true');
    if (rmToggle) rmToggle.setAttribute('aria-expanded', 'false');
    if (lastRmOpener && typeof lastRmOpener.focus === 'function') lastRmOpener.focus();
  }

  if (rmToggle) rmToggle.addEventListener('click', function () { openRecruiterDrawer(rmToggle); });
  document.querySelectorAll('[data-open-recruiter="true"]').forEach(function (btn) {
    btn.addEventListener('click', function () { openRecruiterDrawer(btn); });
  });
  if (rmClose) rmClose.addEventListener('click', closeRecruiterDrawer);

  var rmCopyBtn = document.getElementById('rm-copy-email-btn');
  var rmCopyText = document.getElementById('rm-copy-email-text');
  if (rmCopyBtn) {
    rmCopyBtn.addEventListener('click', function () {
      var email = (content.personal && content.personal.email) || 'rudra.s26042@csds.rishihood.edu.in';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).catch(function () {});
      }
      if (rmCopyText) {
        rmCopyText.textContent = 'Copied!';
        setTimeout(function () { rmCopyText.textContent = 'Copy Email'; }, 1800);
      }
    });
  }

  // 4. Lightbox (#fr-lightbox)
  var lightbox = document.getElementById('fr-lightbox');
  var lbClose = document.getElementById('fr-lightbox-close');
  var lbImg = document.getElementById('fr-lightbox-img');
  var lbCaption = document.getElementById('fr-lightbox-caption');
  var lbTitle = document.getElementById('fr-lightbox-title');
  var lastLbOpener = null;

  function openLightbox(src, caption, title, opener) {
    if (!lightbox || !lbImg) return;
    lastLbOpener = opener || document.activeElement;
    lbImg.src = src;
    lbImg.alt = caption || title || 'Evidence';
    if (lbCaption) lbCaption.textContent = caption || '';
    if (lbTitle) lbTitle.textContent = title || 'Field Evidence';
    if (typeof lightbox.showModal === 'function') lightbox.showModal();
    if (lbClose) lbClose.focus();
  }

  if (lbClose && lightbox) {
    lbClose.addEventListener('click', function () {
      lightbox.close();
      if (lastLbOpener && typeof lastLbOpener.focus === 'function') lastLbOpener.focus();
    });
    lightbox.addEventListener('close', function () {
      if (lastLbOpener && typeof lastLbOpener.focus === 'function') lastLbOpener.focus();
    });
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.fr-inspect-btn');
    if (btn) {
      openLightbox(
        btn.getAttribute('data-asset-src') || 'assets/rudra-pitch-portrait.jpg',
        btn.getAttribute('data-asset-caption') || '',
        btn.getAttribute('data-comp-title') || 'Field Evidence',
        btn
      );
    }
  });

  // 5. Case Study Modal (#cs-modal)
  var csModal = document.getElementById('cs-modal');
  var csClose = document.getElementById('cs-modal-close');
  var csKicker = document.getElementById('cs-modal-kicker');
  var csBody = document.getElementById('cs-modal-body');
  var lastModalOpener = null;

  function openCompModal(compId, opener) {
    var comp = (content.competitions || []).find(function (c) { return c.id === compId; });
    if (!comp || !csModal || !csBody) return;
    lastModalOpener = opener || document.activeElement;
    if (csKicker) csKicker.textContent = (comp.host || '') + ' · ' + (comp.date || '');

    var fin = comp.financials || {};
    var breakdownHtml = '';
    if (Array.isArray(fin.service_breakdown) && fin.service_breakdown.length > 0) {
      breakdownHtml = '<div class="dialog-copy-block"><h4>Unit Economics Breakdown</h4>' +
        '<p>Seed: ₹' + fin.starting_capital_inr + ' → Ending Fund: ₹' + fin.ending_fund_inr + ' (' + escapeHtml(fin.multiplier) + ' in ' + fin.time_window_minutes + ' mins · ₹' + fin.total_costs_inr + ' cost)</p>' +
        '<ul style="margin-top:8px; padding-left:18px;">' +
        fin.service_breakdown.map(function (item) {
          return '<li><strong>' + escapeHtml(item.name) + '</strong>: ₹' + item.revenue_inr + ' — ' + escapeHtml(item.mechanism) + '</li>';
        }).join('') + '</ul></div>';
    }

    var proofHtml = '';
    if (comp.proof && comp.proof.url) {
      proofHtml = '<div class="dialog-proof-row">' +
        '<button type="button" class="fr-inspect-btn" data-asset-src="' + escapeHtml(comp.proof.url) + '" data-asset-caption="' + escapeHtml(comp.proof.caption) + '" data-comp-title="' + escapeHtml(comp.title) + '">Inspect Field Photo ↗</button>' +
        '<span>' + escapeHtml(comp.proof.caption || '') + '</span></div>';
    }

    var story = comp.story || {};
    csBody.innerHTML =
      '<h2 class="dialog-title" id="cs-modal-title">' + escapeHtml(comp.title) + '</h2>' +
      '<p class="dialog-sub">' + escapeHtml(comp.placement) + ' · ' + escapeHtml(comp.event) + '</p>' +
      '<div class="dialog-grid">' +
        '<div class="dialog-cell"><span class="dialog-cell-lbl">Host</span><span class="dialog-cell-val">' + escapeHtml(comp.host) + '</span></div>' +
        '<div class="dialog-cell"><span class="dialog-cell-lbl">Outcome</span><span class="dialog-cell-val">' + escapeHtml(comp.placement) + '</span></div>' +
        '<div class="dialog-cell"><span class="dialog-cell-lbl">Role</span><span class="dialog-cell-val">' + escapeHtml((comp.team && (comp.team.rudra_role || comp.team.role)) || 'Lead') + '</span></div>' +
      '</div>' +
      (story.setup ? '<div class="dialog-copy-block"><h4>Context &amp; Execution</h4><p>' + escapeHtml(story.setup) + ' ' + escapeHtml(story.key_decision || '') + '</p></div>' : '') +
      (story.result ? '<div class="dialog-copy-block"><h4>Verified Outcome</h4><p>' + escapeHtml(story.result) + '</p></div>' : '') +
      breakdownHtml +
      proofHtml;

    if (typeof csModal.showModal === 'function') csModal.showModal();
    if (csClose) csClose.focus();
  }

  function openVentureModal(venId, opener) {
    var ven = (content.ventures || []).find(function (v) { return v.id === venId; });
    if (!ven || !csModal || !csBody) return;
    lastModalOpener = opener || document.activeElement;
    if (csKicker) csKicker.textContent = ven.category || 'Venture';

    var extraInteractive = '';
    if (ven.id === 'krama' && typeof window.KramaMath === 'object') {
      var res = window.KramaMath.analyzeAttendance(17, 25, 0.75);
      extraInteractive = '<div class="calc-box"><h4>Live Attendance Recovery Calculator (Bunkr)</h4>' +
        '<div class="calc-controls">' +
          '<div class="calc-field"><label for="kr-att">Attended</label><input id="kr-att" type="number" min="0" value="17" style="width:90px"></div>' +
          '<div class="calc-field"><label for="kr-tot">Total Held</label><input id="kr-tot" type="number" min="1" value="25" style="width:90px"></div>' +
        '</div>' +
        '<div class="calc-result" id="kr-out">Current: ' + res.percentageFormatted + ' — Need ' + res.recoveryNeeded + ' consecutive classes to hit 75%.</div></div>';
    } else if (ven.id === 'tathya') {
      var benchEl = document.getElementById('tathya-benchmark-data');
      var bench = {};
      try { bench = benchEl ? JSON.parse(benchEl.textContent) : {}; } catch (e) {}
      var samples = Array.isArray(bench.samples) ? bench.samples : [];
      extraInteractive = '<div class="calc-box" id="tathya-workbench">' +
        '<h4>Real tiktoken Benchmark: Matched Minimal Pairs (GPT-4o o200k_base &amp; GPT-4 cl100k_base)</h4>' +
        '<p style="font-size:13px; margin-top:4px;">Pre-computed with OpenAI tiktoken across lexically matched pairs. Punjabi Gurmukhi splits 1.73x on GPT-4o; Devanagari dialects stay near 1.00x–1.14x in count while splitting dialect markers (म्हारी, सैं, खातिर, कवन) inside words.</p>' +
        '<div class="tathya-tabs" id="tathya-sample-tabs">' +
        samples.map(function (s, idx) {
          return '<button type="button" class="tathya-tab' + (idx === 0 ? ' is-active' : '') + '" data-sample-idx="' + idx + '">' + escapeHtml(s.dialect.split(' ')[0]) + ' (' + escapeHtml(s.id.split('-')[1]) + ')</button>';
        }).join('') +
        '</div>' +
        '<div class="tathya-tabs" id="tathya-enc-tabs">' +
          '<button type="button" class="tathya-tab is-active" data-enc="o200k_base">GPT-4o (o200k_base)</button>' +
          '<button type="button" class="tathya-tab" data-enc="cl100k_base">GPT-4 (cl100k_base)</button>' +
        '</div>' +
        '<div id="tathya-bench-view"></div>' +
        '<div class="calc-controls" style="flex-direction:column; align-items:stretch; margin-top:14px;">' +
          '<div class="calc-field"><label for="tf-input">Custom String Byte &amp; Grapheme Inspector (live browser check, not LLM BPE)</label><input id="tf-input" type="text" value="म्हारी सरकार की लाडो योजना के के फायदे सैं?" style="width:100%"></div>' +
        '</div>' +
        '<div class="calc-result" id="tf-out"></div></div>';
    }

    csBody.innerHTML =
      '<h2 class="dialog-title" id="cs-modal-title">' + escapeHtml(ven.id === 'krama' ? 'Bunkr' : ven.name) + '</h2>' +
      '<p class="dialog-sub">' + escapeHtml(ven.status_detail || ven.badge) + '</p>' +
      '<div class="dialog-copy-block"><h4>Problem</h4><p>' + escapeHtml(ven.problem || '') + '</p></div>' +
      '<div class="dialog-copy-block"><h4>Architecture &amp; Notes</h4><p>' + escapeHtml(ven.thesis || '') + '</p></div>' +
      (ven.repo_url ? '<div class="dialog-proof-row"><a class="fr-inspect-btn" href="' + escapeHtml(ven.repo_url) + '" target="_blank" rel="noopener">Open Repository ↗</a></div>' : '') +
      extraInteractive;

    if (ven.id === 'krama' && typeof window.KramaMath === 'object') {
      var attEl = document.getElementById('kr-att');
      var totEl = document.getElementById('kr-tot');
      var outEl = document.getElementById('kr-out');
      function updateKrama() {
        var a = parseInt(attEl.value, 10) || 0;
        var t = Math.max(1, parseInt(totEl.value, 10) || 1);
        if (a > t) a = t;
        var r = window.KramaMath.analyzeAttendance(a, t, 0.75);
        outEl.textContent = r.isEligible
          ? 'Current: ' + r.percentageFormatted + ' (Eligible) — Can skip up to ' + r.safeSkipBuffer + ' classes safely.'
          : 'Current: ' + r.percentageFormatted + ' — Need ' + r.recoveryNeeded + ' consecutive classes to reach 75%.';
      }
      attEl.addEventListener('input', updateKrama);
      totEl.addEventListener('input', updateKrama);
    }

    if (ven.id === 'tathya') {
      var benchEl2 = document.getElementById('tathya-benchmark-data');
      var bench2 = {};
      try { bench2 = benchEl2 ? JSON.parse(benchEl2.textContent) : {}; } catch (e) {}
      var samples2 = Array.isArray(bench2.samples) ? bench2.samples : [];
      var activeSampleIdx = 0;
      var activeEnc = 'o200k_base';
      var viewEl = document.getElementById('tathya-bench-view');

      function renderTokensHtml(tokens) {
        return tokens.map(function (t) {
          return '<span class="tathya-chip"><span>' + escapeHtml(t.text) + '</span><span class="tathya-chip--id">#' + t.id + '</span></span>';
        }).join('');
      }

      function renderBench() {
        if (!viewEl || !samples2[activeSampleIdx]) return;
        var s = samples2[activeSampleIdx];
        var enc = s.encodings && s.encodings[activeEnc];
        if (!enc) return;
        viewEl.innerHTML =
          '<p style="font-size:12px; margin-top:10px;"><strong>Match Note:</strong> ' + escapeHtml(s.controlled_note) + ' · <strong>Ratio: ' + enc.ratio.toFixed(2) + 'x</strong> (' + enc.dialect_count + ' vs ' + enc.standard_count + ' tokens)</p>' +
          '<div class="tathya-pair-grid">' +
            '<div class="tathya-pane">' +
              '<div class="tathya-pane-head"><span>' + escapeHtml(s.dialect) + '</span><span>' + enc.dialect_count + ' tokens</span></div>' +
              '<div style="font-size:14px;">' + escapeHtml(s.prompt) + '</div>' +
              '<div class="tathya-chips">' + renderTokensHtml(enc.dialect_tokens || []) + '</div>' +
            '</div>' +
            '<div class="tathya-pane">' +
              '<div class="tathya-pane-head"><span>Standard Hindi (matched)</span><span>' + enc.standard_count + ' tokens</span></div>' +
              '<div style="font-size:14px;">' + escapeHtml(s.standard_hindi) + '</div>' +
              '<div class="tathya-chips">' + renderTokensHtml(enc.standard_tokens || []) + '</div>' +
            '</div>' +
          '</div>';
      }

      document.querySelectorAll('#tathya-sample-tabs .tathya-tab').forEach(function (tab) {
        tab.addEventListener('click', function () {
          activeSampleIdx = parseInt(tab.getAttribute('data-sample-idx'), 10) || 0;
          document.querySelectorAll('#tathya-sample-tabs .tathya-tab').forEach(function (b) { b.classList.remove('is-active'); });
          tab.classList.add('is-active');
          renderBench();
        });
      });

      document.querySelectorAll('#tathya-enc-tabs .tathya-tab').forEach(function (tab) {
        tab.addEventListener('click', function () {
          activeEnc = tab.getAttribute('data-enc') || 'o200k_base';
          document.querySelectorAll('#tathya-enc-tabs .tathya-tab').forEach(function (b) { b.classList.remove('is-active'); });
          tab.classList.add('is-active');
          renderBench();
        });
      });

      renderBench();

      var tfIn = document.getElementById('tf-input');
      var tfOut = document.getElementById('tf-out');
      function updateTathya() {
        var val = tfIn.value || '';
        var bytes = typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(val).length : val.length;
        var graphemes = typeof Intl !== 'undefined' && Intl.Segmenter ? Array.from(new Intl.Segmenter('hi', { granularity: 'grapheme' }).segment(val)).length : Array.from(val).length;
        tfOut.textContent = graphemes + ' graphemes · ' + bytes + ' UTF-8 bytes';
      }
      if (tfIn && tfOut) {
        tfIn.addEventListener('input', updateTathya);
        updateTathya();
      }
    }

    if (typeof csModal.showModal === 'function') csModal.showModal();
    if (csClose) csClose.focus();
  }

  document.querySelectorAll('.fr-view-details-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      openCompModal(btn.getAttribute('data-comp-id'), btn);
    });
  });

  document.querySelectorAll('.venture-trigger').forEach(function (btn) {
    btn.addEventListener('click', function () {
      openVentureModal(btn.getAttribute('data-venture-id'), btn);
    });
  });

  if (csClose && csModal) {
    csClose.addEventListener('click', function () {
      csModal.close();
      if (csBody) csBody.innerHTML = '';
      if (lastModalOpener && typeof lastModalOpener.focus === 'function') lastModalOpener.focus();
    });
    csModal.addEventListener('close', function () {
      if (csBody) csBody.innerHTML = '';
      if (lastModalOpener && typeof lastModalOpener.focus === 'function') lastModalOpener.focus();
    });
  }

  // 5b. Updated Full Resume Modal (#resume-modal)
  var resumeModal = document.getElementById('resume-modal');
  var resumeClose = document.getElementById('resume-modal-close');
  var resumeCopyBtn = document.getElementById('resume-copy-btn');
  var lastResumeOpener = null;

  function openResumeModal(opener) {
    if (!resumeModal) return;
    if (navDrawer && navDrawer.classList.contains('is-open') && typeof setNavOpen === 'function') {
      setNavOpen(false);
    }
    lastResumeOpener = opener || document.activeElement;
    if (typeof resumeModal.showModal === 'function' && !resumeModal.open) {
      resumeModal.showModal();
    }
    if (resumeClose) resumeClose.focus();
  }

  document.querySelectorAll('[data-open-resume="true"]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      openResumeModal(btn);
    });
  });

  if (resumeClose && resumeModal) {
    resumeClose.addEventListener('click', function () {
      resumeModal.close();
      if (lastResumeOpener && typeof lastResumeOpener.focus === 'function') lastResumeOpener.focus();
    });
    resumeModal.addEventListener('close', function () {
      if (lastResumeOpener && typeof lastResumeOpener.focus === 'function') lastResumeOpener.focus();
    });
  }

  if (resumeCopyBtn && resumeModal) {
    resumeCopyBtn.addEventListener('click', function () {
      var sheet = resumeModal.querySelector('.rs-sheet');
      var plain = sheet ? sheet.innerText.replace(/\n{3,}/g, '\n\n').trim() : '';
      if (plain && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(plain).catch(function () {});
      }
      resumeCopyBtn.textContent = 'Copied!';
      setTimeout(function () { resumeCopyBtn.textContent = 'Copy Text'; }, 1800);
    });
  }

  // 6. Command Palette (#cmd-palette)
  var cmdPalette = document.getElementById('cmd-palette');
  var cmdTrigger = document.getElementById('cmd-palette-trigger');
  var cmdClose = document.getElementById('cmd-palette-close');
  var cmdInput = document.getElementById('cmd-palette-input');

  function openCmdPalette() {
    if (!cmdPalette) return;
    if (typeof cmdPalette.showModal === 'function' && !cmdPalette.open) cmdPalette.showModal();
    if (cmdInput) { cmdInput.value = ''; cmdInput.focus(); }
  }

  if (cmdTrigger) cmdTrigger.addEventListener('click', openCmdPalette);
  if (cmdClose && cmdPalette) cmdClose.addEventListener('click', function () { cmdPalette.close(); });

  if (cmdInput) {
    cmdInput.addEventListener('input', function () {
      var q = cmdInput.value.toLowerCase();
      document.querySelectorAll('#cmd-palette-list .cmd-palette-item').forEach(function (item) {
        item.style.display = item.textContent.toLowerCase().includes(q) ? 'flex' : 'none';
      });
    });
  }

  document.querySelectorAll('#cmd-palette-list .cmd-palette-item').forEach(function (item) {
    item.addEventListener('click', function () {
      var cmd = item.getAttribute('data-cmd');
      if (cmdPalette && cmdPalette.open) cmdPalette.close();
      if (cmd === 'recruiter') openRecruiterDrawer(cmdTrigger);
      else if (cmd === 'ventures') location.hash = '#ventures';
      else if (cmd === 'competitions') location.hash = '#competitions';
      else if (cmd === 'experience') location.hash = '#experience';
      else if (cmd === 'krama-calc') openVentureModal('krama', cmdTrigger);
      else if (cmd === 'tathya-lab') openVentureModal('tathya', cmdTrigger);
      else if (cmd === 'email') {
        var email = (content.personal && content.personal.email) || 'rudra.s26042@csds.rishihood.edu.in';
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(email).catch(function () {});
      }
      else if (cmd === 'github') window.open('https://github.com/rudras2048-arch', '_blank', 'noopener');
      else if (cmd === 'resume-sheet') openResumeModal(cmdTrigger);
      else if (cmd === 'resume') window.open('assets/rudra-sharma-resume.pdf', '_blank', 'noopener');
    });
  });

  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (cmdPalette && cmdPalette.open) cmdPalette.close();
      else openCmdPalette();
    } else if (e.key === 'Escape') {
      if (rmDrawer && !rmDrawer.hidden) closeRecruiterDrawer();
      if (navDrawer && navDrawer.classList.contains('is-open')) setNavOpen(false);
    }
  });
})();
  
/* SHARED DOMAIN ENGINES (KramaMath + TathyaTokenizer) */
/**
 * ============================================================================
 * KRAMA ATTENDANCE RECOVERY CALCULUS — SHARED DOMAIN MODULE
 * Single pure calculation engine powering UI widgets, CLI, & unit tests.
 * ============================================================================
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.KramaMath = factory();
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /**
   * Computes attendance percentage (0..100).
   * @param {number} attended
   * @param {number} total
   * @returns {number}
   */
  function calculatePercentage(attended, total) {
    if (!Number.isInteger(attended) || !Number.isInteger(total) || attended < 0 || total <= 0 || attended > total) {
      throw new Error('Invalid attendance inputs');
    }
    return (attended / total) * 100;
  }

  /**
   * Computes exact consecutive classes required to reach target ratio (default 0.75).
   * Formula: ceil((target * total - attended) / (1 - target))
   * Example: (17, 25, 0.75) -> 7 (24 / 32 = 75.0%)
   * @param {number} attended
   * @param {number} total
   * @param {number} [target=0.75]
   * @returns {number}
   */
  function classesToRecover(attended, total, target) {
    var tgt = typeof target === 'number' ? target : 0.75;
    if (
      !Number.isInteger(attended) ||
      !Number.isInteger(total) ||
      attended < 0 ||
      total <= 0 ||
      attended > total ||
      !(tgt > 0 && tgt < 1)
    ) {
      throw new Error('Invalid attendance inputs');
    }
    if (attended / total >= tgt) {
      return 0;
    }
    return Math.ceil((tgt * total - attended - 1e-12) / (1 - tgt));
  }

  /**
   * Computes maximum consecutive classes that can be missed while remaining >= target.
   * @param {number} attended
   * @param {number} total
   * @param {number} [target=0.75]
   * @returns {number}
   */
  function safeSkipBuffer(attended, total, target) {
    var tgt = typeof target === 'number' ? target : 0.75;
    if (
      !Number.isInteger(attended) ||
      !Number.isInteger(total) ||
      attended < 0 ||
      total <= 0 ||
      attended > total ||
      !(tgt > 0 && tgt < 1)
    ) {
      throw new Error('Invalid attendance inputs');
    }
    if (attended / total < tgt) {
      return 0;
    }
    return Math.max(0, Math.floor((attended - tgt * total + 1e-12) / tgt));
  }

  /**
   * Returns complete structured status & plain-English advice for Krama UI / CLI.
   * @param {number} attended
   * @param {number} total
   * @param {number} [target=0.75]
   */
  function analyzeAttendance(attended, total, target) {
    var tgt = typeof target === 'number' ? target : 0.75;
    var percentage = calculatePercentage(attended, total);
    var recoveryNeeded = classesToRecover(attended, total, tgt);
    var skipBuffer = safeSkipBuffer(attended, total, tgt);
    var targetPctLabel = (tgt * 100).toFixed(1) + '%';

    var advice;
    if (recoveryNeeded > 0) {
      advice = 'Attend next ' + recoveryNeeded + ' consecutive class' + (recoveryNeeded === 1 ? '' : 'es') + ' to recover ' + targetPctLabel + '.';
    } else if (skipBuffer > 0) {
      advice = 'Safe buffer: can skip ' + skipBuffer + ' class' + (skipBuffer === 1 ? '' : 'es') + ' while staying ≥' + targetPctLabel + '.';
    } else {
      advice = 'On ' + targetPctLabel + ' threshold — attend next class to build margin.';
    }

    return {
      attended: attended,
      total: total,
      target: tgt,
      percentage: percentage,
      percentageFormatted: percentage.toFixed(1) + '%',
      isEligible: percentage >= tgt * 100 - 1e-9,
      recoveryNeeded: recoveryNeeded,
      skipBuffer: skipBuffer,
      advice: advice
    };
  }

  return {
    calculatePercentage: calculatePercentage,
    classesToRecover: classesToRecover,
    safeSkipBuffer: safeSkipBuffer,
    analyzeAttendance: analyzeAttendance
  };
}));

/**
 * ============================================================================
 * TATHYA REFERENCE BYTE-LEVEL BPE & GRAPHEME MICROSCOPE (v0.2 Client-Side)
 * ============================================================================
 * Honest, deterministic, lossless UTF-8 Byte-Pair Encoding implementation.
 * Token IDs 0..255 = raw UTF-8 bytes (byte-level fallback).
 * Token IDs 256+   = formal Manak Hindi (Devanagari) & Latin vocabulary stems
 *                    showing algorithmically why standard web-Hindi vocabularies
 *                    merge formal Hindi cleanly while fracturing colloquial
 *                    Haryanvi/Bhojpuri markers and Gurmukhi into byte/subword pieces.
 * Separately measures Token Count, Token IDs, Grapheme Clusters, & UTF-8 Bytes.
 * ============================================================================
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TathyaTokenizer = factory();
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function utf8Encode(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(str));
    }
    if (typeof Buffer !== 'undefined') {
      return Array.from(Buffer.from(str, 'utf8'));
    }
    var utf8 = unescape(encodeURIComponent(str));
    var out = [];
    for (var i = 0; i < utf8.length; i++) {
      out.push(utf8.charCodeAt(i));
    }
    return out;
  }

  function utf8Decode(bytes) {
    if (typeof TextDecoder !== 'undefined') {
      try {
        return new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(bytes));
      } catch (e) {}
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(bytes).toString('utf8');
    }
    return bytes.map(function (b) { return String.fromCharCode(b); }).join('');
  }

  function countGraphemes(str) {
    var input = String(str || '');
    if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
      try {
        var seg = new Intl.Segmenter('hi', { granularity: 'grapheme' });
        var n = 0;
        var it = seg.segment(input)[Symbol.iterator]();
        while (!it.next().done) n++;
        return n;
      } catch (e) {}
    }
    return Array.from(input).length;
  }

  // Build ordered BPE vocabulary (0..255 raw bytes, 256+ UTF-8 character/word merges).
  // Formal Manak Hindi / common civic stems appear at high frequency rank (lower ID).
  // No raw Gurmukhi or regional colloquial words ('म्हारी', 'सैं', 'खातिर', 'कवन', 'चाहीं', 'ਪਰਚੀ')
  // are added as whole-word merges, mimicking a Manak-Hindi/Web-corpus biased BPE model.
  var CORPUS_MERGE_TERMS = [
    // Core Devanagari matras / common syllables & frequent Manak Hindi civic corpus tokens
    'क', 'र', 'स', 'म', 'न', 'त', 'ल', 'प', 'ह', 'व', 'य', 'ज', 'द', 'ग', 'ब', 'च', 'त', 'श',
    'ा', 'ी', 'ि', 'े', 'ो', 'ु', 'ू', 'ै', 'ं', '्', '?', ' ',
    'का', 'के', 'की', 'को', 'में', 'से', 'ने', 'पर', 'है', 'हैं', 'और', 'यह', 'वह', 'क्या', 'कैसे',
    'लिए', 'के लिए', 'हम', 'हमारी', 'सरकार', 'लाडो', 'योजना', 'लाभ', 'फायदे',
    'सरकारी', 'अस्पताल', 'पर्ची', 'कटवाने', 'तरीका', 'राशन', 'कार्ड', 'बनवाने',
    'कौन', 'कौन-कौन', 'दस्तावेज', 'चाहिए', 'स्वास्थ्य', 'आवेदन', 'जिला', 'मंजूरी',
    'अधिकारी', 'नागरिक', 'सेवा', 'पोर्टल', 'खाता', 'पंजीकरण', 'सत्यापन',
    // Common ASCII/English tokens so mixed queries work cleanly
    'the', 'is', 'for', 'and', 'in', 'to', 'of', 'with', 'status', 'check', 'LLM', 'eval'
  ];

  function buildVocab() {
    var merges = []; // { leftId, rightId, newId, bytes }
    var pairRank = Object.create(null); // "leftId:rightId" -> { rank, newId }
    var idToBytes = [];
    var termToId = Object.create(null);

    for (var b = 0; b < 256; b++) {
      idToBytes[b] = [b];
    }

    var nextId = 256;
    function internMerge(leftId, rightId) {
      var key = leftId + ':' + rightId;
      if (pairRank[key]) return pairRank[key].newId;
      var newId = nextId++;
      var mergedBytes = idToBytes[leftId].concat(idToBytes[rightId]);
      idToBytes[newId] = mergedBytes;
      var rank = merges.length;
      merges.push({ leftId: leftId, rightId: rightId, newId: newId, bytes: mergedBytes });
      pairRank[key] = { rank: rank, newId: newId };
      return newId;
    }

    // Deduplicate terms cleanly and train sequential merges left-to-right per term
    var seen = Object.create(null);
    for (var i = 0; i < CORPUS_MERGE_TERMS.length; i++) {
      var term = CORPUS_MERGE_TERMS[i];
      if (!term || seen[term]) continue;
      seen[term] = true;
      var seq = utf8Encode(term);
      // Apply already-learned merges first so compound words merge into existing subwords
      seq = applyLearnedMerges(seq, pairRank);
      while (seq.length > 1) {
        var mergedId = internMerge(seq[0], seq[1]);
        seq = [mergedId].concat(seq.slice(2));
        if (seq.length > 1) {
          seq = applyLearnedMerges(seq, pairRank);
        }
      }
      if (seq.length === 1) {
        termToId[term] = seq[0];
      }
    }

    return {
      idToBytes: idToBytes,
      pairRank: pairRank,
      mergesCount: merges.length,
      vocabSize: nextId
    };
  }

  function applyLearnedMerges(ids, pairRank) {
    var seq = ids.slice();
    while (seq.length >= 2) {
      var bestRank = Infinity;
      var bestIdx = -1;
      var bestNewId = -1;
      for (var i = 0; i < seq.length - 1; i++) {
        var key = seq[i] + ':' + seq[i + 1];
        var entry = pairRank[key];
        if (entry && entry.rank < bestRank) {
          bestRank = entry.rank;
          bestIdx = i;
          bestNewId = entry.newId;
        }
      }
      if (bestIdx === -1) break;
      var nextSeq = [];
      for (var j = 0; j < seq.length; j++) {
        if (j === bestIdx) {
          nextSeq.push(bestNewId);
          j++; // skip j+1
        } else {
          nextSeq.push(seq[j]);
        }
      }
      seq = nextSeq;
    }
    return seq;
  }

  var VOCAB = buildVocab();

  /**
   * Splits input text along whitespace/punctuation pre-token chunks (preserving spaces & order)
   * then applies Byte-Level BPE over each chunk's UTF-8 bytes so spaces never merge across words
   * unless explicitly present in vocabulary (like "के लिए").
   */
  function pretokenize(text) {
    var str = String(text || '');
    if (!str) return [];
    // Keep exact substring losslessly by separating whitespace runs and non-whitespace tokens
    var parts = str.match(/\s+|[^\s?।!.,;:]+|[?।!.,;:]+/g);
    return parts || [str];
  }

  function formatHexBytes(bytes) {
    return bytes.map(function (b) {
      return (b < 16 ? '0' : '') + b.toString(16).toUpperCase();
    }).join(' ');
  }

  /**
   * Encodes arbitrary string into real BPE tokens + separate byte & grapheme telemetry.
   * @param {string} inputText
   */
  function encode(inputText) {
    var text = String(inputText || '');
    var rawBytesAll = utf8Encode(text);
    var chunks = pretokenize(text);
    var tokenIds = [];
    var tokens = [];
    var byteFallbackCount = 0;

    for (var c = 0; c < chunks.length; c++) {
      var chunkStr = chunks[c];
      // Preserve single space tokens cleanly without displaying empty boxes
      var rawBytes = utf8Encode(chunkStr);
      var mergedIds = applyLearnedMerges(rawBytes, VOCAB.pairRank);

      for (var m = 0; m < mergedIds.length; m++) {
        var tid = mergedIds[m];
        var tBytes = VOCAB.idToBytes[tid];
        var decoded = utf8Decode(tBytes);
        var isWhitespace = /^\s+$/.test(chunkStr);
        var isRawByte = !isWhitespace && tid < 256 && tBytes[0] >= 0x80;
        if (isRawByte) {
          byteFallbackCount++;
        }
        var isMultiPiece = !isWhitespace && mergedIds.length > 1;
        var isFragmented = isRawByte || isMultiPiece || decoded.indexOf('\uFFFD') !== -1;
        var displayText = decoded === ' ' ? '␠' : (decoded.indexOf('\uFFFD') !== -1 ? '<0x' + formatHexBytes(tBytes) + '>' : decoded);

        tokenIds.push(tid);
        tokens.push({
          id: tid,
          text: displayText,
          rawText: decoded,
          hexBytes: formatHexBytes(tBytes),
          byteLength: tBytes.length,
          isByteFallback: isRawByte,
          isFragmented: isFragmented,
          isWhitespace: isWhitespace
        });
      }
    }

    var tokenCount = tokenIds.length;
    var utf8Bytes = rawBytesAll.length;
    var graphemeCount = countGraphemes(text);

    return {
      engine: 'tathya-bpe-v0.2',
      vocabSize: VOCAB.vocabSize,
      text: text,
      tokens: tokens,
      tokenIds: tokenIds,
      tokenCount: tokenCount,
      graphemeCount: graphemeCount,
      utf8Bytes: utf8Bytes,
      hexBytePreview: formatHexBytes(rawBytesAll.slice(0, 12)) + (rawBytesAll.length > 12 ? ' …' : ''),
      byteFallbackCount: byteFallbackCount,
      bytesPerToken: tokenCount > 0 ? Number((utf8Bytes / tokenCount).toFixed(2)) : 0
    };
  }

  /**
   * Decodes token IDs back to exact UTF-8 string (proves lossless bijection).
   * @param {number[]} tokenIds
   */
  function decode(tokenIds) {
    var allBytes = [];
    for (var i = 0; i < tokenIds.length; i++) {
      var b = VOCAB.idToBytes[tokenIds[i]];
      if (b) {
        for (var j = 0; j < b.length; j++) allBytes.push(b[j]);
      }
    }
    return utf8Decode(allBytes);
  }

  return {
    engine: 'tathya-bpe-v0.2',
    vocabSize: VOCAB.vocabSize,
    mergesCount: VOCAB.mergesCount,
    utf8Encode: utf8Encode,
    countGraphemes: countGraphemes,
    encode: encode,
    decode: decode
  };
}));