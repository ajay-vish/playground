/* ASK Kids Learning Studio — Timeline Logger, Preflight Validator & Sidecar JSON Export
 * Works identically across all 5 activities so every exported video emits an accurate,
 * verified sidecar JSON listing pairs/questions, chapter timestamps, cursor used, and asset IDs.
 */
(function (global) {
  'use strict';

  const ASKKids = (global.ASKKids = global.ASKKids || {});
  const core = ASKKids.core;

  let executedTimeline = [];
  let timelineRunStartMs = 0;
  let timelineRunEndMs = 0;
  let lastPreflightReport = null;

  function isCleanCaptureActive() {
    const st = ASKKids.state;
    if (!st) return false;
    return Boolean((st.exportMode || st.isRecording) && !st.showUIInCapture);
  }

  function resetTimeline() {
    executedTimeline = [];
    timelineRunStartMs = 0;
    timelineRunEndMs = 0;
  }

  function markRunStart() {
    timelineRunStartMs = performance.now();
    timelineRunEndMs = 0;
  }

  function markRunEnd() {
    if (timelineRunStartMs > 0 && timelineRunEndMs <= timelineRunStartMs) {
      timelineRunEndMs = performance.now();
    }
  }

  function elapsedMs() {
    if (!timelineRunStartMs) return 0;
    return Math.max(0, Math.round(performance.now() - timelineRunStartMs));
  }

  function logEntry(partial) {
    const startMs = partial.startMs != null ? partial.startMs : elapsedMs();
    const entry = Object.assign({
      index: executedTimeline.length + 1,
      activity: (ASKKids.state && ASKKids.state.activity) || 'coloring',
      token: '',
      displayLabel: '',
      spokenScript: '',
      colorName: null,
      colorHex: null,
      cursorStyle: ASKKids.cursor ? ASKKids.cursor.getStyle() : 'hand-marker',
      assetId: '',
      assetType: 'text',
      assetVerified: true,
      startMs,
      endMs: startMs,
      chapterTimestamp: core.formatTimeMMSS(startMs / 1000)
    }, partial);
    if (!entry.chapterTimestamp) {
      entry.chapterTimestamp = core.formatTimeMMSS((entry.startMs || 0) / 1000);
    }
    executedTimeline.push(entry);
    return entry;
  }

  function finishEntry(entry, extra = {}) {
    if (!entry) return;
    entry.endMs = Math.max(entry.startMs || 0, elapsedMs());
    Object.assign(entry, extra);
  }

  function getTimeline() {
    return executedTimeline.slice();
  }

  function validateSingleItem(rawItem) {
    const tok = String(rawItem.token || '').toUpperCase();
    const spec = rawItem.assetSpec || core.resolveRawAssetSpec(rawItem.assetRaw || '', rawItem.displayLabel || tok);
    const rawSpoken = String(rawItem.spokenScript || '');
    const sanitizedSpoken = core.sanitizeTtsText(rawSpoken, tok);
    const issues = [];
    let severity = 'pass';

    // Asset check (skip if purely text-based token like a letter/number card)
    if (rawItem.requiresAsset !== false) {
      if (spec.type === 'missing' || !spec.value) {
        issues.push('Missing asset / placeholder fallback');
        severity = 'block';
      } else if (core.FORBIDDEN_ASSET_MAP[tok] && core.FORBIDDEN_ASSET_MAP[tok].includes(spec.raw)) {
        issues.push(`Forbidden/wrong icon "${spec.raw}" for ${tok}`);
        severity = 'block';
      } else if (spec.type === 'emoji' && core.detectGlyphBlank(spec.value)) {
        issues.push(`Emoji "${spec.value}" appears blank/tofu in this browser font`);
        severity = 'block';
      }
    }

    // TTS pronunciation guardrails
    if (!sanitizedSpoken) {
      issues.push('Empty TTS phrase');
      severity = 'block';
    } else {
      const rule = core.TTS_PRONUNCIATION_DICT[tok];
      if (rule && Array.isArray(rule.forbiddenPatterns)) {
        for (const pat of rule.forbiddenPatterns) {
          if (pat.test(rawItem.basePhrase || '') || pat.test(rawSpoken)) {
            issues.push(`TTS mismatch (expected "${rule.spoken}")`);
            severity = 'block';
          }
        }
      }
      if (/\b([a-zA-Z]{2,})\s+\1\b/i.test(rawSpoken)) {
        issues.push('Duplicate/stuttered word detected in TTS script');
        if (severity === 'pass') severity = 'warn';
      }
      if (/\btill\s+color\b/i.test(rawSpoken)) {
        issues.push('ASR ambiguity: "till" detected (standardize to "Teal")');
        severity = 'block';
      }
    }

    return {
      token: tok || rawItem.displayLabel || 'ITEM',
      assetId: rawItem.requiresAsset === false ? `text:${tok}` : spec.id,
      assetType: rawItem.requiresAsset === false ? 'text' : spec.type,
      assetSpec: spec,
      displayLabel: rawItem.displayLabel || tok,
      spokenScript: sanitizedSpoken,
      rawSpoken,
      severity,
      issues
    };
  }

  function runPreflightValidation(tokensOverride = null) {
    const activityObj = ASKKids.getActiveActivity ? ASKKids.getActiveActivity() : null;
    const rawItems = (activityObj && typeof activityObj.getPreflightItems === 'function')
      ? activityObj.getPreflightItems(tokensOverride)
      : [];

    const items = [];
    let blockingCount = 0;
    let warningCount = 0;

    for (const raw of rawItems) {
      const res = validateSingleItem(raw);
      if (res.severity === 'block') blockingCount++;
      else if (res.severity === 'warn') warningCount++;
      items.push(res);
    }

    // Color TTS ASR ambiguity check
    const colorIssues = [];
    for (const c of core.ALL_COLORS) {
      const rule = core.COLOR_TTS_DICT[c.name];
      if (rule && rule.forbiddenPatterns) {
        for (const pat of rule.forbiddenPatterns) {
          if (pat.test(core.getSpokenColorPhrase(c.name))) {
            colorIssues.push(`Color "${c.name}" triggers forbidden TTS pattern`);
            blockingCount++;
          }
        }
      }
    }

    const report = {
      checkedAt: new Date().toISOString(),
      activity: (ASKKids.state && ASKKids.state.activity) || 'coloring',
      mode: (ASKKids.state && ASKKids.state.mode) || 'ABC',
      queueLength: items.length,
      blockingCount,
      warningCount,
      ok: blockingCount === 0,
      colorIssues,
      items
    };
    lastPreflightReport = report;
    updatePreflightBanner(report);
    return report;
  }

  function updatePreflightBanner(report) {
    const banner = document.getElementById('preflight-banner');
    const textEl = document.getElementById('preflight-banner-text');
    if (!banner || !textEl) return;
    if (isCleanCaptureActive() || !report || (report.blockingCount === 0 && report.warningCount === 0)) {
      banner.classList.add('hidden');
      return;
    }
    const parts = [];
    if (report.blockingCount) parts.push(`${report.blockingCount} blocking`);
    if (report.warningCount) parts.push(`${report.warningCount} warning`);
    const firstProblem = report.items.find((it) => it.issues.length);
    const sample = firstProblem ? ` (e.g. ${firstProblem.token}: ${firstProblem.issues[0]})` : '';
    textEl.textContent = `⚠️ Preflight found ${parts.join(', ')} issue(s)${sample}`;
    banner.classList.remove('hidden');
  }

  function getLastPreflightReport() {
    return lastPreflightReport;
  }

  function buildExportSidecar() {
    const st = ASKKids.state || {};
    const activityObj = ASKKids.getActiveActivity ? ASKKids.getActiveActivity() : null;
    const activityId = st.activity || 'coloring';
    const executed = executedTimeline.slice();

    let sourceItems = executed;
    if (!sourceItems.length && activityObj && typeof activityObj.getPreflightItems === 'function') {
      const planned = activityObj.getPreflightItems();
      sourceItems = planned.map((p, i) => {
        const spec = p.assetSpec || core.resolveRawAssetSpec(p.assetRaw || '', p.displayLabel || p.token);
        return {
          index: i + 1,
          activity: activityId,
          token: String(p.token || ''),
          displayLabel: p.displayLabel || p.token,
          spokenScript: core.sanitizeTtsText(p.spokenScript || '', p.token),
          colorName: null,
          colorHex: null,
          cursorStyle: ASKKids.cursor ? ASKKids.cursor.getStyle() : 'hand-marker',
          assetId: p.requiresAsset === false ? `text:${p.token}` : spec.id,
          assetType: p.requiresAsset === false ? 'text' : spec.type,
          assetVerified: p.requiresAsset === false ? true : spec.type !== 'missing',
          startMs: 0,
          endMs: 0,
          chapterTimestamp: '00:00'
        };
      });
    }

    const firstTok = sourceItems.length ? sourceItems[0].token : '';
    const lastTok = sourceItems.length ? sourceItems[sourceItems.length - 1].token : '';
    const actualDurationMs = (timelineRunEndMs > timelineRunStartMs)
      ? Math.round(timelineRunEndMs - timelineRunStartMs)
      : (executed.length ? Math.round(executed[executed.length - 1].endMs || 0) : 0);

    const rangeLabel = (activityId === 'coloring' || activityId === 'christmas-abcd')
      ? (firstTok && lastTok ? (firstTok === lastTok ? firstTok : `${firstTok}-${lastTok}`) : (activityId === 'christmas-abcd' ? `A-${st.christmasStopAfter || 'Z'}` : (st.mode || 'ABC')))
      : `${activityId}-${sourceItems.length}`;

    const chapters = sourceItems.map((it) => ({
      timestamp: it.chapterTimestamp || core.formatTimeMMSS((it.startMs || 0) / 1000),
      startMs: it.startMs || 0,
      endMs: it.endMs || it.startMs || 0,
      label: it.token ? `${it.token} — ${it.displayLabel}` : it.displayLabel
    }));

    const isPortrait = (global.innerHeight || 720) > (global.innerWidth || 1280);
    const aspectLabel = isPortrait ? '9:16' : '16:9';
    const extraMeta = (activityObj && typeof activityObj.getActivityMeta === 'function')
      ? (activityObj.getActivityMeta() || {})
      : {};

    return Object.assign({
      brand: core.BRAND_NAME,
      app: core.APP_NAME,
      exportedAt: new Date().toISOString(),
      activity: activityId,
      mode: activityId === 'coloring' ? (st.mode || 'ABC') : activityId,
      aspect: aspectLabel,
      resolution: `${global.innerWidth || 1280}x${global.innerHeight || 720}`,
      cursorUsed: ASKKids.cursor ? ASKKids.cursor.getStyle() : 'hand-marker',
      cursorSize: ASKKids.cursor ? ASKKids.cursor.getSizeKey() : 'medium',
      thinkTimeSec: Number(st.thinkTimeSec != null ? st.thinkTimeSec : 1.5),
      range: {
        start: firstTok,
        end: lastTok,
        label: rangeLabel,
        itemCount: sourceItems.length,
        executed: executed.length > 0
      },
      durationMs: actualDurationMs,
      durationSec: Number((actualDurationMs / 1000).toFixed(2)),
      settings: {
        activity: activityId,
        mode: st.mode,
        matchPreset: st.matchPreset,
        font: st.font,
        borderStyle: st.borderStyle,
        bgTheme: st.bgTheme,
        bgPattern: st.bgPattern,
        batchSize: st.batchSize,
        autoSpeed: st.autoSpeed,
        thinkTimeSec: Number(st.thinkTimeSec != null ? st.thinkTimeSec : 1.5),
        cursorStyle: ASKKids.cursor ? ASKKids.cursor.getStyle() : 'hand-marker',
        cursorSize: ASKKids.cursor ? ASKKids.cursor.getSizeKey() : 'medium',
        spellEnabled: Boolean(st.spellEnabled),
        announceColor: Boolean(st.announceColor),
        exportMode: Boolean(st.exportMode),
        showUIInCapture: Boolean(st.showUIInCapture),
        christmasStopAfter: st.christmasStopAfter || 'Z',
        christmasAutoEnd: Boolean(st.christmasAutoEnd !== false),
        christmasHoldSec: Number(st.christmasHoldSec != null ? st.christmasHoldSec : 1.0),
        christmasZoom: Boolean(st.christmasZoom !== false)
      },
      chapters,
      spokenScript: sourceItems.map((it) => ({
        token: it.token,
        timestamp: it.chapterTimestamp || '00:00',
        displayLabel: it.displayLabel,
        spoken: it.spokenScript,
        color: it.colorName
      })),
      verifiedAssets: sourceItems.map((it) => ({
        token: it.token,
        assetId: it.assetId,
        assetType: it.assetType,
        verified: Boolean(it.assetVerified)
      })),
      timeline: sourceItems,
      preflightOk: lastPreflightReport ? Boolean(lastPreflightReport.ok) : true
    }, extraMeta);
  }

  function downloadSidecarJson(filenameBase = null) {
    const sidecar = buildExportSidecar();
    const tag = `${sidecar.activity}-${sidecar.mode}`.toLowerCase();
    const base = filenameBase || `ask-kids-${tag}-${sidecar.range.label || 'export'}-${Date.now()}`;
    const blob = new Blob([JSON.stringify(sidecar, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${base}.sidecar.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    if (!isCleanCaptureActive() && ASKKids.showToast) {
      ASKKids.showToast('Sidecar JSON exported!');
    }
    return sidecar;
  }

  ASKKids.timeline = {
    isCleanCaptureActive,
    resetTimeline,
    markRunStart,
    markRunEnd,
    elapsedMs,
    logEntry,
    finishEntry,
    getTimeline,
    runPreflightValidation,
    updatePreflightBanner,
    getLastPreflightReport,
    buildExportSidecar,
    downloadSidecarJson
  };
})(window);
