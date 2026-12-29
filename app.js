(() => {
  "use strict";

  const STORAGE_KEY = "pateDet_state_v2";
  const LOG_KEY = "pateDet_batches_v1";
  const THEME_KEY = "pateDet_theme_v1";

  const VALID_VIEWS = ["dinh-luong", "quy-trinh", "bao-quan", "nhat-ky"];
  const HASH_ALIASES = {
    "tinh-dinh-luong": "dinh-luong",
    "cong-thuc": "quy-trinh",
  };

  const INGREDIENTS = [
    {
      key: "breast",
      name: "Thịt ức gà",
      shortName: "Ức gà",
      role: "Đạm nạc nền, mềm ngọt dễ tiêu hóa",
      color: "#d97757",
      unit: "g",
    },
    {
      key: "salmon",
      name: "Vụn cá hồi",
      shortName: "Cá hồi",
      role: "Omega-3 (EPA/DHA) dưỡng ẩm da & bóng lông",
      color: "#ee9672",
      unit: "g",
    },
    {
      key: "shrimp",
      name: "Tôm tươi bóc vỏ",
      shortName: "Tôm tươi",
      role: "Đạm ít béo, giàu taurine & dậy hương kích thích ăn",
      color: "#e56b55",
      unit: "g",
    },
    {
      key: "pork",
      name: "Nạc thăn heo",
      shortName: "Nạc heo",
      role: "Đạm đổi vị thơm ngọt (bắt buộc hấp chín 100%)",
      color: "#c46d87",
      unit: "g",
    },
    {
      key: "heart",
      name: "Tim gà",
      shortName: "Tim gà",
      role: "Giàu taurine tự nhiên (tim, mắt, da lông)",
      color: "#b83227",
      unit: "g",
    },
    {
      key: "yolk",
      name: "Lòng đỏ trứng gà chín",
      shortName: "Lòng đỏ trứng",
      role: "Vitamin A động vật, biotin & lecithin tạo độ mềm mịn",
      color: "#e0a82e",
      unit: "g",
    },
    {
      key: "pumpkin",
      name: "Bí đỏ",
      shortName: "Bí đỏ",
      role: "Chất xơ hòa tan hỗ trợ tiêu hóa & đẩy búi lông",
      color: "#c96f1b",
      unit: "g",
    },
    {
      key: "water",
      name: "Nước hấp / nước ấm sạch",
      shortName: "Nước hấp",
      role: "Giữ kết cấu pate mềm mịn mướt & bù nước",
      color: "#4d94ba",
      unit: "ml",
    },
  ];

  // 4 researched silky-smooth ("mềm mịn") formulas — USDA + UC Davis + AAFCO modeled
  // Using cooked egg yolk (8%) to exceed 5,000 IU/kg DM preformed Vitamin A without liver,
  // and 10–12% broth/water for soft, creamy, lickable pate texture (not dry/stiff, not watery).
  const PRESETS = [
    {
      id: "ga_cahoi",
      name: "Vị Gà Cá Hồi",
      desc: "Chữ ký dưỡng lông · mềm mịn, dễ ăn nhất",
      heroKey: "breast",
      lastSelectedId: "ga_cahoi",
      ratios: { breast: 36, salmon: 12, shrimp: 0, pork: 0, heart: 28, yolk: 8, pumpkin: 6, water: 10 },
    },
    {
      id: "ca_hoi",
      name: "Vị Cá Hồi",
      desc: "Đậm Omega-3 mượt lông · béo thơm tự nhiên",
      heroKey: "salmon",
      ratios: { breast: 22, salmon: 30, shrimp: 0, pork: 0, heart: 24, yolk: 8, pumpkin: 6, water: 10 },
    },
    {
      id: "tom",
      name: "Vị Tôm (mix gà)",
      desc: "Ít béo, giàu taurine · dậy mùi cho mèo kén ăn",
      heroKey: "shrimp",
      ratios: { breast: 32, salmon: 0, shrimp: 22, pork: 0, heart: 22, yolk: 8, pumpkin: 6, water: 10 },
    },
    {
      id: "heo",
      name: "Vị Heo (mix gà)",
      desc: "Nạc thăn đổi vị · tăng ẩm 12% mềm mượt không khô",
      heroKey: "pork",
      ratios: { breast: 14, salmon: 0, shrimp: 0, pork: 34, heart: 26, yolk: 8, pumpkin: 6, water: 12 },
    },
  ];

  function build500gFromRatios(ratios) {
    const out = {};
    INGREDIENTS.forEach((ing) => {
      out[ing.key] = Math.round(((Number(ratios[ing.key]) || 0) * 500) / 100);
    });
    return out;
  }

  const DEFAULT_STATE = {
    activeView: "dinh-luong",
    mode: "total", // 'total' | 'anchor' | 'custom'
    totalWeight: 500,
    anchorKey: "breast",
    anchorValue: 250,
    presetId: "ga_cahoi",
    lastFlavorId: "ga_cahoi",
    ratios: { ...PRESETS[0].ratios },
    customAmounts: build500gFromRatios(PRESETS[0].ratios),
    yolkWeight: 20,
    portionSize: 100,
    checkedSteps: {},
  };

  let state = loadState();
  let batches = loadBatches();
  let toastTimer = null;
  let clearConfirmTimer = null;

  // ============ STORAGE ============
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      const merged = {
        ...structuredClone(DEFAULT_STATE),
        ...parsed,
        ratios: { ...DEFAULT_STATE.ratios, ...(parsed.ratios || {}) },
        customAmounts: { ...DEFAULT_STATE.customAmounts, ...(parsed.customAmounts || {}) },
        checkedSteps: { ...(parsed.checkedSteps || {}) },
      };
      if (![16, 20, 23].includes(Number(merged.yolkWeight))) {
        merged.yolkWeight = 20;
      }
      return merged;
    } catch {
      return structuredClone(DEFAULT_STATE);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  function normalizeLegacyBatchAmounts(amounts) {
    const out = {};
    INGREDIENTS.forEach((ing) => {
      out[ing.key] = Number(amounts?.[ing.key]) || 0;
    });
    if (!out.yolk && amounts?.egg) {
      out.yolk = Number(amounts.egg) || 0;
    }
    return out;
  }

  function loadBatches() {
    try {
      const raw = localStorage.getItem(LOG_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map((b) => ({
        ...b,
        amounts: normalizeLegacyBatchAmounts(b.amounts),
      }));
    } catch {
      return [];
    }
  }

  function saveBatches() {
    try {
      localStorage.setItem(LOG_KEY, JSON.stringify(batches));
    } catch {
      // Ignore storage quota errors
    }
  }

  // ============ HELPERS ============
  const $ = (id) => document.getElementById(id);

  function clamp(num, min, max) {
    if (!Number.isFinite(num)) return min;
    return Math.min(max, Math.max(min, num));
  }

  function round1(num) {
    return Math.round(num * 10) / 10;
  }

  function fmtNum(val) {
    const rounded = Math.round(val);
    return rounded.toLocaleString("vi-VN");
  }

  function fmtYolkCount(grams, yolkWeight) {
    if (grams <= 0 || yolkWeight <= 0) return "0 lòng đỏ";
    const count = grams / yolkWeight;
    if (Math.abs(count - Math.round(count)) < 0.1) {
      return `${Math.round(count)} lòng đỏ`;
    }
    return `~${count.toFixed(1).replace(".", ",")} lòng đỏ`;
  }

  function fmtFeedingDays(totalGrams) {
    if (totalGrams <= 0) return "Nhập khối lượng để ước tính";
    const minDays = Math.max(1, Math.round(totalGrams / 160));
    const maxDays = Math.max(minDays, Math.round(totalGrams / 110));
    if (minDays === maxDays) return `~${minDays} ngày ăn xen kẽ`;
    return `~${minDays}–${maxDays} ngày ăn xen kẽ`;
  }

  function ratioSum(ratios) {
    return INGREDIENTS.reduce((sum, ing) => sum + (Number(ratios[ing.key]) || 0), 0);
  }

  function getNormalizedRatios(ratios) {
    const sum = ratioSum(ratios);
    if (sum <= 0) return { ...PRESETS[0].ratios };
    const out = {};
    INGREDIENTS.forEach((ing) => {
      out[ing.key] = ((Number(ratios[ing.key]) || 0) / sum) * 100;
    });
    return out;
  }

  function showToast(msg) {
    const el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-show"), 2400);
  }

  function getActivePresetObj() {
    return (
      PRESETS.find((p) => p.id === state.presetId) ||
      PRESETS.find((p) => p.id === state.lastFlavorId) ||
      PRESETS[0]
    );
  }

  function activePresetName() {
    if (state.presetId === "custom_ratio") {
      return `${getActivePresetObj().name} (tùy chỉnh %)`;
    }
    const found = PRESETS.find((p) => p.id === state.presetId);
    return found ? found.name : "Tỉ lệ tùy chỉnh";
  }

  function getCurrentTargetRatios() {
    return getNormalizedRatios(state.ratios);
  }

  function createMiniRatioBar(pctMap) {
    const bar = document.createElement("span");
    bar.className = "preset-mini-bar";
    bar.setAttribute("aria-hidden", "true");
    INGREDIENTS.forEach((ing) => {
      const pct = Math.max(0, Number(pctMap[ing.key]) || 0);
      if (pct <= 0) return;
      const seg = document.createElement("i");
      seg.style.width = `${pct}%`;
      seg.style.background = ing.color;
      bar.appendChild(seg);
    });
    return bar;
  }

  // ============ 4-BRANCH SPA VIEW ROUTER ============
  function resolveHashView() {
    const raw = (window.location.hash || "").replace(/^#/, "").trim();
    if (!raw) return null;
    if (VALID_VIEWS.includes(raw)) return raw;
    if (HASH_ALIASES[raw]) return HASH_ALIASES[raw];
    return null;
  }

  function switchView(viewId, { updateHash = true, scrollTop = true } = {}) {
    const target = VALID_VIEWS.includes(viewId) ? viewId : "dinh-luong";
    state.activeView = target;
    saveState();

    document.querySelectorAll(".view-screen").forEach((sec) => {
      const isMatch = sec.dataset.view === target;
      sec.hidden = !isMatch;
      sec.classList.toggle("is-active", isMatch);
    });

    document.querySelectorAll("[data-view-tab]").forEach((btn) => {
      const isMatch = btn.dataset.viewTab === target;
      btn.classList.toggle("is-current", isMatch);
      if (isMatch) {
        btn.setAttribute("aria-current", "page");
      } else {
        btn.removeAttribute("aria-current");
      }
    });

    if (updateHash) {
      const desiredHash = `#${target}`;
      if (window.location.hash !== desiredHash) {
        history.replaceState(null, "", desiredHash);
      }
    }

    if (scrollTop) {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }

  // ============ THEME TOGGLE ============
  function syncThemeButton() {
    const btn = $("btnThemeToggle");
    if (!btn) return;
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    btn.setAttribute("aria-pressed", isDark ? "true" : "false");
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Ignore
    }
    syncThemeButton();
  }

  // ============ ANCHOR SELECT POPULATION ============
  function ensureValidAnchorKey() {
    const norm = getCurrentTargetRatios();
    if ((norm[state.anchorKey] || 0) <= 0) {
      const preset = getActivePresetObj();
      if ((norm[preset.heroKey] || 0) > 0) {
        state.anchorKey = preset.heroKey;
      } else {
        const firstActive = INGREDIENTS.find((ing) => ing.key !== "water" && (norm[ing.key] || 0) > 0);
        state.anchorKey = firstActive ? firstActive.key : "breast";
      }
      state.anchorValue = state.anchorKey === "yolk" ? 2 : 250;
    }
  }

  function renderAnchorSelectOptions() {
    const select = $("anchorKeySelect");
    if (!select) return;
    ensureValidAnchorKey();
    const norm = getCurrentTargetRatios();
    select.innerHTML = "";

    INGREDIENTS.forEach((ing) => {
      if (ing.key === "water") return;
      const pct = norm[ing.key] || 0;
      if (pct <= 0) return;
      const opt = document.createElement("option");
      opt.value = ing.key;
      opt.textContent =
        ing.key === "yolk"
          ? `Lòng đỏ trứng gà (tính theo cái · ${round1(pct)}%)`
          : `${ing.name} (${round1(pct)}%)`;
      select.appendChild(opt);
    });

    select.value = state.anchorKey;
  }

  // ============ CALCULATION ENGINE ============
  function computeAmounts() {
    const norm = getCurrentTargetRatios();
    const amounts = {};
    let total = 0;

    if (state.mode === "total") {
      total = clamp(Number(state.totalWeight) || 0, 0, 50000);
      INGREDIENTS.forEach((ing) => {
        amounts[ing.key] = (total * norm[ing.key]) / 100;
      });
    } else if (state.mode === "anchor") {
      ensureValidAnchorKey();
      const key = state.anchorKey;
      const pct = norm[key];
      const rawVal = clamp(Number(state.anchorValue) || 0, 0, 50000);
      const anchorGrams = key === "yolk" ? rawVal * state.yolkWeight : rawVal;
      total = pct > 0 ? (anchorGrams / pct) * 100 : 0;
      INGREDIENTS.forEach((ing) => {
        amounts[ing.key] = (total * norm[ing.key]) / 100;
      });
    } else {
      INGREDIENTS.forEach((ing) => {
        const val = clamp(Number(state.customAmounts[ing.key]) || 0, 0, 50000);
        amounts[ing.key] = val;
        total += val;
      });
    }

    const actualPcts = {};
    INGREDIENTS.forEach((ing) => {
      actualPcts[ing.key] = total > 0 ? (amounts[ing.key] / total) * 100 : 0;
    });

    return { amounts, total, actualPcts, targetPcts: norm };
  }

  function buildFeedback(calc) {
    const items = [];
    const { total, actualPcts, amounts } = calc;

    if (total <= 0) {
      items.push({
        level: "warn",
        text: "Nhập khối lượng lớn hơn 0 để hệ thống bắt đầu chia tỉ lệ nguyên liệu.",
      });
      return items;
    }

    const rawRatioSum = ratioSum(state.ratios);
    if (state.mode !== "custom" && Math.abs(rawRatioSum - 100) > 0.5) {
      items.push({
        level: "warn",
        text: `Tổng tỉ lệ % đang là ${round1(rawRatioSum)}% — hệ thống tự quy đổi về 100%. Bạn có thể mở mục Tùy chỉnh tỉ lệ % để bấm chuẩn hóa.`,
      });
    }

    const mainMeatPct =
      actualPcts.breast + actualPcts.salmon + actualPcts.shrimp + actualPcts.pork;
    if (mainMeatPct < 38) {
      items.push({
        level: "warn",
        text: `Tổng nhóm đạm thịt/cá/tôm đang ở mức ${round1(mainMeatPct)}% — hơi thấp, nên giữ tổng đạm chính quanh 45–54%.`,
      });
    }

    if (actualPcts.salmon > 34) {
      items.push({
        level: "warn",
        text: `Vụn cá hồi chiếm ${round1(actualPcts.salmon)}% (khá béo) — dễ ngán hoặc làm mèo đi phân mềm. Nên giữ cá hồi ≤ 30% và bắt buộc hấp chín kỹ (khử thiaminase).`,
      });
    }

    if (actualPcts.shrimp > 28) {
      items.push({
        level: "warn",
        text: `Tôm chiếm ${round1(actualPcts.shrimp)}% (hơi cao) — dễ làm bã pate và tăng natri tự nhiên. Nên giữ tôm quanh 18–24% mix cùng ức gà để pate mềm mượt.`,
      });
    }

    if (amounts.pork > 0) {
      items.push({
        level: "ok",
        text: "Lưu ý Vị Heo: Chỉ dùng nạc thăn/đùi lọc sạch mỡ và hấp chín kỹ 100% (ngừa hoàn toàn virus Aujeszky). Đã giữ ẩm ~12% để pate mềm mịn không bị khô đặc.",
      });
    }

    if (amounts.shrimp > 0) {
      items.push({
        level: "ok",
        text: "Lưu ý Vị Tôm: Bóc sạch vỏ, đầu, chỉ lưng (không dùng tôm ngâm muối) và dán nhãn rõ 'Có hải sản' cho khách có mèo cơ địa nhạy cảm.",
      });
    }

    if (actualPcts.heart < 18) {
      items.push({
        level: "danger",
        text: `Tim gà đang ở mức ${round1(actualPcts.heart)}% (hơi thấp) — nên giữ 22–28% để đảm bảo nguồn taurine tự nhiên cho mèo.`,
      });
    }

    if (actualPcts.pumpkin > 10) {
      items.push({
        level: "warn",
        text: `Bí đỏ chiếm ${round1(actualPcts.pumpkin)}% (hơi nhiều) — mèo là động vật ăn thịt bắt buộc, chỉ nên giữ bí đỏ quanh 5–7%.`,
      });
    }

    if (actualPcts.water < 7) {
      items.push({
        level: "warn",
        text: `Nước hấp chỉ ${round1(actualPcts.water)}% — khi để tủ mát pate sẽ khá đặc. Nếu muốn kết cấu mềm mịn mướt chuẩn Pate Đẹt, hãy giữ nước hấp quanh 10–12%.`,
      });
    } else if (actualPcts.water > 20) {
      items.push({
        level: "warn",
        text: `Nước hấp chiếm ${round1(actualPcts.water)}% — kết cấu pate sẽ thiên về súp loãng (giảm về 10–14% nếu muốn mềm mịn sánh kem).`,
      });
    }

    const hasIssue = items.some((i) => i.level === "warn" || i.level === "danger");
    if (!hasIssue && amounts.pork === 0 && amounts.shrimp === 0) {
      items.push({
        level: "ok",
        text: "Tỉ lệ chuẩn nghiên cứu kết cấu mềm mịn: đủ đạm, taurine (tim gà), Omega-3 (cá hồi), Vitamin A & biotin (lòng đỏ chín, không cần gan) và chất xơ (bí đỏ).",
      });
    }

    return items;
  }

  function iconSvg(level) {
    if (level === "ok") {
      return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`;
    }
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`;
  }

  // ============ BASELINE SUMMARY BOX ============
  function renderBaselineBox() {
    const preset = getActivePresetObj();
    const titleEl = $("baselineFlavorTitle");
    const sumEl = $("baselineFlavorSummary");
    if (titleEl) {
      titleEl.textContent = `${preset.name} · 500g chuẩn`;
    }
    if (sumEl) {
      const sample = build500gFromRatios(preset.ratios);
      const parts = INGREDIENTS.filter((ing) => sample[ing.key] > 0).map(
        (ing) => `${sample[ing.key]}${ing.unit} ${ing.shortName.toLowerCase()}`
      );
      sumEl.textContent = parts.join(" · ");
    }
  }

  // ============ RENDER CONTROLS ============
  function selectFlavorPreset(preset) {
    state.presetId = preset.id;
    state.lastFlavorId = preset.id;
    state.ratios = { ...preset.ratios };
    if (state.mode === "custom") {
      state.customAmounts = build500gFromRatios(preset.ratios);
      renderCustomInputs();
    }
    ensureValidAnchorKey();
    saveState();
    renderBaselineBox();
    renderPresetButtons();
    renderRatioSliders();
    renderAnchorSelectOptions();
    syncModeUI();
    renderResults();
  }

  function renderPresetButtons() {
    const grid = $("presetGrid");
    if (!grid) return;
    grid.innerHTML = "";

    PRESETS.forEach((preset) => {
      const isActive = state.presetId === preset.id;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "preset-btn" + (isActive ? " is-active" : "");
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");

      const top = document.createElement("div");
      top.className = "preset-btn-top";

      const title = document.createElement("strong");
      title.textContent = preset.name;

      const check = document.createElement("span");
      check.className = "preset-check";
      check.setAttribute("aria-hidden", "true");
      check.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;

      top.append(title, check);

      const desc = document.createElement("span");
      desc.textContent = preset.desc;

      const miniBar = createMiniRatioBar(preset.ratios);

      btn.append(top, desc, miniBar);
      btn.addEventListener("click", () => selectFlavorPreset(preset));
      grid.appendChild(btn);
    });
  }

  function renderRatioSliders() {
    const wrap = $("ratioSliders");
    if (!wrap) return;
    wrap.innerHTML = "";

    INGREDIENTS.forEach((ing) => {
      const row = document.createElement("div");
      row.className = "ratio-row";

      const label = document.createElement("label");
      label.setAttribute("for", `ratio-num-${ing.key}`);
      label.style.display = "inline-flex";
      label.style.alignItems = "center";
      label.style.gap = "7px";
      const dot = document.createElement("span");
      dot.className = "dot";
      dot.style.background = ing.color;
      label.append(dot, document.createTextNode(ing.shortName));

      const range = document.createElement("input");
      range.type = "range";
      range.min = "0";
      range.max = "70";
      range.step = "1";
      range.value = String(state.ratios[ing.key] || 0);
      range.setAttribute("aria-label", `Thanh trượt tỉ lệ % ${ing.name}`);

      const num = document.createElement("input");
      num.type = "number";
      num.id = `ratio-num-${ing.key}`;
      num.min = "0";
      num.max = "100";
      num.step = "1";
      num.value = String(state.ratios[ing.key] || 0);

      const onChange = (rawVal) => {
        const val = clamp(Number(rawVal) || 0, 0, 100);
        state.ratios[ing.key] = val;
        state.presetId = "custom_ratio";
        range.value = String(Math.min(70, val));
        num.value = String(val);
        saveState();
        updateRatioSumBadge();
        renderPresetButtons();
        renderAnchorSelectOptions();
        renderResults();
      };

      range.addEventListener("input", () => onChange(range.value));
      num.addEventListener("input", () => onChange(num.value));

      row.append(label, range, num);
      wrap.appendChild(row);
    });

    updateRatioSumBadge();
  }

  function updateRatioSumBadge() {
    const sum = round1(ratioSum(state.ratios));
    const badge = $("ratioSumBadge");
    if (!badge) return;
    badge.textContent = `Tổng: ${sum}%`;
    badge.classList.toggle("is-warn", Math.abs(sum - 100) > 0.5);
  }

  function renderCustomInputs() {
    const grid = $("customInputsGrid");
    if (!grid) return;
    grid.innerHTML = "";
    const norm = getCurrentTargetRatios();

    INGREDIENTS.forEach((ing) => {
      const box = document.createElement("div");
      box.className = "custom-field";

      const label = document.createElement("label");
      label.setAttribute("for", `custom-${ing.key}`);
      const left = document.createElement("span");
      left.style.display = "inline-flex";
      left.style.alignItems = "center";
      left.style.gap = "6px";
      const dot = document.createElement("span");
      dot.className = "dot";
      dot.style.background = ing.color;
      left.append(dot, document.createTextNode(ing.shortName));

      const target = document.createElement("span");
      target.className = "target-note";
      target.textContent = `Chuẩn ${Math.round(norm[ing.key])}%`;
      label.append(left, target);

      const wrap = document.createElement("div");
      wrap.className = "input-wrap";

      const input = document.createElement("input");
      input.id = `custom-${ing.key}`;
      input.className = "num-input num-input--has-unit";
      input.type = "number";
      input.min = "0";
      input.max = "20000";
      input.step = "5";
      input.inputMode = "numeric";
      input.value = String(Math.round(state.customAmounts[ing.key] || 0));

      const unit = document.createElement("span");
      unit.className = "input-unit";
      unit.textContent = ing.unit;

      input.addEventListener("input", () => {
        state.customAmounts[ing.key] = clamp(Number(input.value) || 0, 0, 20000);
        saveState();
        renderResults();
      });

      wrap.append(input, unit);
      box.append(label, wrap);
      grid.appendChild(box);
    });
  }

  function renderAnchorQuickChips() {
    const wrap = $("quickAnchorChips");
    if (!wrap) return;
    wrap.innerHTML = "";

    const isYolk = state.anchorKey === "yolk";
    const options = isYolk
      ? [
          { val: 2, label: "2 lòng đỏ" },
          { val: 3, label: "3 lòng đỏ" },
          { val: 4, label: "4 lòng đỏ" },
          { val: 6, label: "6 lòng đỏ" },
        ]
      : [
          { val: 150, label: "150g" },
          { val: 250, label: "250g" },
          { val: 350, label: "350g" },
          { val: 500, label: "500g" },
          { val: 1000, label: "1kg" },
        ];

    options.forEach((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip chip--sm" + (Number(state.anchorValue) === opt.val ? " is-active" : "");
      btn.textContent = opt.label;
      btn.addEventListener("click", () => {
        state.anchorValue = opt.val;
        $("anchorValueInput").value = String(opt.val);
        saveState();
        renderAnchorQuickChips();
        renderResults();
      });
      wrap.appendChild(btn);
    });
  }

  function syncModeUI() {
    document.querySelectorAll(".mode-tab").forEach((tab) => {
      const active = tab.dataset.mode === state.mode;
      tab.setAttribute("aria-selected", active ? "true" : "false");
      tab.setAttribute("tabindex", active ? "0" : "-1");
    });
    document.querySelectorAll(".mode-panel").forEach((panel) => {
      panel.classList.toggle("is-active", panel.id === `panel-${state.mode}`);
    });

    renderAnchorSelectOptions();
    $("totalWeightInput").value = String(state.totalWeight);
    $("anchorKeySelect").value = state.anchorKey;
    $("anchorValueInput").value = String(state.anchorValue);
    $("eggWeightSelect").value = String(state.yolkWeight);
    $("portionInput").value = String(state.portionSize);

    updateAnchorUnitUI();
    updateQuickTotalChips();
    updateQuickPortionChips();
  }

  function updateAnchorUnitUI() {
    const isYolk = state.anchorKey === "yolk";
    $("anchorUnit").textContent = isYolk ? "cái" : "g";
    $("anchorValueLabel").textContent = isYolk ? "Số lòng đỏ đang có" : "Số gram đang có";
    $("anchorValueInput").step = isYolk ? "1" : "10";
    renderAnchorQuickChips();
  }

  function updateQuickTotalChips() {
    document.querySelectorAll("#quickTotalChips .chip").forEach((chip) => {
      chip.classList.toggle("is-active", Number(chip.dataset.total) === Number(state.totalWeight));
    });
  }

  function updateQuickPortionChips() {
    document.querySelectorAll("#quickPortionChips .chip").forEach((chip) => {
      chip.classList.toggle("is-active", Number(chip.dataset.portion) === Number(state.portionSize));
    });
  }

  // ============ RENDER RESULTS ACROSS ALL 4 VIEWS ============
  function renderCompositionBar(calc) {
    const bar = $("compositionBar");
    if (!bar) return;
    bar.innerHTML = "";
    INGREDIENTS.forEach((ing) => {
      const pct = calc.total > 0 ? calc.actualPcts[ing.key] : 0;
      if (pct <= 0) return;
      const span = document.createElement("span");
      span.style.width = `${pct}%`;
      span.style.background = ing.color;
      span.title = `${ing.shortName}: ${round1(pct)}%`;
      bar.appendChild(span);
    });
  }

  function getDisplayedIngredients(calc) {
    const active = INGREDIENTS.filter((ing) => calc.amounts[ing.key] > 0.05);
    return active.length > 0 ? active : INGREDIENTS.filter((ing) => (calc.targetPcts[ing.key] || 0) > 0);
  }

  function renderResults() {
    const calc = computeAmounts();
    const { amounts, total, actualPcts, targetPcts } = calc;
    const activeIngredients = getDisplayedIngredients(calc);

    const totalFormatted = `${fmtNum(total)}g`;
    $("outputTotalWeight").textContent = totalFormatted;
    $("donutTotalLabel").textContent = totalFormatted;

    const portionSize = clamp(Number(state.portionSize) || 100, 20, 1000);
    let portionText = "0 phần";
    let approxPortions = 0;
    if (total > 0) {
      const portions = total / portionSize;
      approxPortions = Math.max(1, Math.round(portions));
      const isWhole = Math.abs(portions - Math.round(portions)) < 0.08;
      const countStr = isWhole ? `${Math.round(portions)}` : `~${portions.toFixed(1).replace(".", ",")}`;
      portionText = `${countStr} phần × ${fmtNum(portionSize)}g`;
    }
    $("outputPortions").textContent = portionText;

    const feedingHintEl = $("outputFeedingHint");
    if (feedingHintEl) {
      feedingHintEl.textContent = fmtFeedingDays(total);
    }

    const formulaLabel = state.mode === "custom" ? "Tự cân thực tế" : activePresetName();
    $("outputPresetName").textContent = formulaLabel;

    // Cross-view context pills
    const cookBatchEl = $("cookBatchSummary");
    if (cookBatchEl) {
      cookBatchEl.textContent = `${totalFormatted} · ${formulaLabel}`;
    }

    const storageBatchEl = $("storageBatchSummary");
    if (storageBatchEl) {
      storageBatchEl.textContent = `${totalFormatted} · ${portionText}`;
    }

    const storagePlanEl = $("storageDynamicPlan");
    if (storagePlanEl) {
      if (approxPortions <= 0) {
        storagePlanEl.innerHTML =
          "<strong>Gợi ý chia hộp:</strong> Hãy nhập khối lượng mẻ ở nhánh Định lượng để xem gợi ý chia ngăn mát &amp; ngăn đông.";
      } else if (approxPortions <= 3) {
        storagePlanEl.innerHTML = `<strong>Gợi ý cho mẻ ${totalFormatted} (${approxPortions} hộp × ${fmtNum(portionSize)}g):</strong> Lượng pate vừa đủ ăn ngắn ngày — có thể để toàn bộ ở <strong>ngăn mát (0–4°C)</strong> và dùng hết trong 2–3 ngày.`;
      } else {
        const fridgeCount = 2;
        const freezeCount = approxPortions - fridgeCount;
        storagePlanEl.innerHTML = `<strong>Gợi ý cho mẻ ${totalFormatted} (~${approxPortions} hộp × ${fmtNum(portionSize)}g):</strong> Giữ <strong>${fridgeCount} hộp ở ngăn mát</strong> cho 2–3 ngày đầu, cấp đông ngay <strong>${freezeCount} hộp còn lại ở -18°C</strong> để giữ trọn độ tươi mềm mịn.`;
      }
    }

    // View 4 Save Batch preview
    const savePreviewEl = $("saveFormPreview");
    if (savePreviewEl) {
      savePreviewEl.textContent = `${totalFormatted} · ${formulaLabel} (${portionText})`;
    }
    const saveTagsEl = $("saveFormIngTags");
    if (saveTagsEl) {
      saveTagsEl.innerHTML = "";
      activeIngredients.forEach((ing) => {
        const tag = document.createElement("span");
        tag.className = "log-tag";
        tag.textContent = `${ing.shortName}: ${fmtNum(amounts[ing.key])}${ing.unit}`;
        saveTagsEl.appendChild(tag);
      });
    }

    // Update target notes inside custom inputs
    document.querySelectorAll("#customInputsGrid .custom-field").forEach((box, idx) => {
      const ing = INGREDIENTS[idx];
      const note = box.querySelector(".target-note");
      if (note && ing) note.textContent = `Chuẩn ${Math.round(targetPcts[ing.key])}%`;
    });

    renderCompositionBar(calc);

    // Feedback alerts
    const feedbackEl = $("feedbackList");
    feedbackEl.innerHTML = "";
    buildFeedback(calc).forEach((item) => {
      const div = document.createElement("div");
      div.className = `feedback-item feedback-item--${item.level}`;
      div.innerHTML = `${iconSvg(item.level)}<span></span>`;
      div.querySelector("span").textContent = item.text;
      feedbackEl.appendChild(div);
    });

    // View 1 Ingredient output list & View 2 Kitchen prep tray
    const listEl = $("ingredientOutputList");
    const prepEl = $("kitchenPrepList");
    const prepSubEl = $("prepTraySub");
    const prepNoteEl = $("kitchenPrepNote");
    listEl.innerHTML = "";
    if (prepEl) prepEl.innerHTML = "";

    if (prepSubEl) {
      prepSubEl.textContent = `Bày sẵn đủ ${activeIngredients.length} món của ${formulaLabel} trước khi bật bếp hấp`;
    }
    if (prepNoteEl) {
      const safetyBits = ["Tuyệt đối không nêm muối hay gia vị."];
      if (amounts.salmon > 0) safetyBits.push("Miết tay kỹ vụn cá hồi để nhặt sạch xương dăm.");
      if (amounts.shrimp > 0) safetyBits.push("Tôm bóc sạch vỏ & rút chỉ lưng, không dùng tôm ngâm muối.");
      if (amounts.pork > 0) safetyBits.push("Thịt heo lọc sạch mỡ và bắt buộc hấp chín kỹ 100%.");
      prepNoteEl.innerHTML = `<strong>Nhắc nhanh an toàn:</strong> ${safetyBits.join(" ")}`;
    }

    activeIngredients.forEach((ing) => {
      const val = amounts[ing.key];
      const pct = actualPcts[ing.key];
      const diff = pct - targetPcts[ing.key];

      const row = document.createElement("div");
      row.className = "ing-row";

      const dot = document.createElement("span");
      dot.className = "dot";
      dot.style.background = ing.color;

      const info = document.createElement("div");
      info.className = "ing-info";

      const nameLine = document.createElement("div");
      nameLine.className = "ing-name";
      nameLine.appendChild(document.createTextNode(ing.name));

      const pctChip = document.createElement("span");
      pctChip.className =
        "ing-pct-chip" + (state.mode === "custom" && Math.abs(diff) > 4 ? " is-off" : "");
      pctChip.textContent = `${round1(pct)}%`;
      if (state.mode === "custom" && Math.abs(diff) > 4) {
        pctChip.title = `Lệch ${diff > 0 ? "+" : ""}${round1(diff)}% so với công thức vị đang chọn`;
      }
      nameLine.appendChild(pctChip);

      const role = document.createElement("div");
      role.className = "ing-role";
      role.textContent = ing.role;

      info.append(nameLine, role);

      const amt = document.createElement("div");
      amt.className = "ing-amount";
      const strong = document.createElement("strong");
      strong.textContent = `${fmtNum(val)}${ing.unit}`;
      amt.appendChild(strong);

      if (ing.key === "yolk") {
        const sub = document.createElement("span");
        sub.textContent = fmtYolkCount(val, state.yolkWeight);
        amt.appendChild(sub);
      } else if (ing.key === "water") {
        const sub = document.createElement("span");
        sub.textContent = "nước hấp + bù ấm (mềm mịn)";
        amt.appendChild(sub);
      }

      row.append(dot, info, amt);
      listEl.appendChild(row);

      if (prepEl) {
        const pRow = document.createElement("div");
        pRow.className = "prep-row";

        const pLeft = document.createElement("span");
        pLeft.className = "prep-row-left";
        const pDot = document.createElement("span");
        pDot.className = "dot";
        pDot.style.background = ing.color;
        pLeft.append(pDot, document.createTextNode(ing.name));

        const pRight = document.createElement("span");
        pRight.className = "prep-row-right";
        pRight.textContent =
          ing.key === "yolk"
            ? `${fmtNum(val)}g (${fmtYolkCount(val, state.yolkWeight)})`
            : `${fmtNum(val)}${ing.unit}`;

        pRow.append(pLeft, pRight);
        prepEl.appendChild(pRow);
      }
    });

    renderDonutChart(calc, activeIngredients);
    renderSteps(calc);
  }

  function renderDonutChart(calc, activeIngredients) {
    const svg = $("donutSvg");
    const legend = $("donutLegend");
    if (!svg || !legend) return;
    svg.innerHTML = "";
    legend.innerHTML = "";

    const r = 46;
    const cx = 60;
    const cy = 60;
    const circumference = 2 * Math.PI * r;

    const svgNS = "http://www.w3.org/2000/svg";
    const bg = document.createElementNS(svgNS, "circle");
    bg.setAttribute("cx", String(cx));
    bg.setAttribute("cy", String(cy));
    bg.setAttribute("r", String(r));
    bg.setAttribute("fill", "none");
    bg.setAttribute("class", "donut-track");
    bg.setAttribute("stroke-width", "18");
    svg.appendChild(bg);

    let offset = 0;
    activeIngredients.forEach((ing) => {
      const pct = calc.total > 0 ? calc.actualPcts[ing.key] : 0;
      if (pct > 0) {
        const dash = (pct / 100) * circumference;
        const circle = document.createElementNS(svgNS, "circle");
        circle.setAttribute("cx", String(cx));
        circle.setAttribute("cy", String(cy));
        circle.setAttribute("r", String(r));
        circle.setAttribute("fill", "none");
        circle.setAttribute("stroke", ing.color);
        circle.setAttribute("stroke-width", "18");
        circle.setAttribute("stroke-dasharray", `${dash} ${circumference}`);
        circle.setAttribute("stroke-dashoffset", String(-offset));
        svg.appendChild(circle);
        offset += dash;
      }

      const lRow = document.createElement("div");
      lRow.className = "legend-row";
      const left = document.createElement("span");
      left.className = "legend-left";
      const dot = document.createElement("span");
      dot.className = "dot";
      dot.style.background = ing.color;
      left.append(dot, document.createTextNode(ing.shortName));

      const val = document.createElement("span");
      val.className = "legend-val";
      val.textContent = `${round1(pct)}%`;
      lRow.append(left, val);
      legend.appendChild(lRow);
    });
  }

  function renderSteps(calc) {
    const a = calc.amounts;
    const total = calc.total;
    const portionSize = clamp(Number(state.portionSize) || 100, 20, 1000);
    const portions = total > 0 ? Math.max(1, Math.round(total / portionSize)) : 0;
    const yolkTxt = `${fmtNum(a.yolk)}g (${fmtYolkCount(a.yolk, state.yolkWeight)})`;

    const prepBullets = [];
    if (a.heart > 0) {
      prepBullets.push(
        `<strong>Tim gà</strong> <span class="qty-inline">${fmtNum(a.heart)}g</span>: bổ đôi, rửa sạch máu đông bên trong, lọc bỏ mỡ thừa và cuống mạch cứng để pate xay ra thật mịn.`
      );
    }
    if (a.breast > 0) {
      prepBullets.push(
        `<strong>Thịt ức gà</strong> <span class="qty-inline">${fmtNum(a.breast)}g</span>: lọc bỏ da mỡ (nếu có), thái miếng vừa để hấp nhanh chín mềm.`
      );
    }
    if (a.pork > 0) {
      prepBullets.push(
        `<strong>Nạc thăn heo</strong> <span class="qty-inline">${fmtNum(a.pork)}g</span>: <strong>lọc sạch mỡ bạc nhạc, thái lát mỏng</strong> để lúc hấp chín thấu hoàn toàn vào tận tâm.`
      );
    }
    if (a.salmon > 0) {
      prepBullets.push(
        `<strong>Vụn cá hồi</strong> <span class="qty-inline">${fmtNum(a.salmon)}g</span>: <strong>miết tay kiểm tra thật kỹ để nhặt sạch xương dăm và vảy cá</strong> còn sót.`
      );
    }
    if (a.shrimp > 0) {
      prepBullets.push(
        `<strong>Tôm tươi bóc vỏ</strong> <span class="qty-inline">${fmtNum(a.shrimp)}g</span>: <strong>bóc sạch vỏ, đầu và rút chỉ lưng</strong>, rửa sạch để ráo (tránh tôm đông lạnh có ngâm muối).`
      );
    }
    if (a.pumpkin > 0) {
      prepBullets.push(
        `<strong>Bí đỏ</strong> <span class="qty-inline">${fmtNum(a.pumpkin)}g</span>: gọt sạch vỏ, bỏ ruột hạt, cắt lát mỏng.`
      );
    }

    const steamBullets = [];
    const baseMeats = [];
    if (a.breast > 0) baseMeats.push("ức gà");
    if (a.pork > 0) baseMeats.push("nạc thăn heo");
    if (a.heart > 0) baseMeats.push("tim gà");
    if (a.pumpkin > 0) baseMeats.push("bí đỏ");

    if (a.pork > 0) {
      steamBullets.push(
        `Xếp ${baseMeats.join(", ")} vào tô sứ sâu lòng (để hứng trọn phần nước ngọt tiết ra), hấp cách thủy <strong>20–25 phút cho chín kỹ 100%</strong> (tuyệt đối không để thịt heo còn hồng tái nhằm loại bỏ hoàn toàn virus <em>Aujeszky</em> và ký sinh trùng).`
      );
    } else if (baseMeats.length > 0) {
      steamBullets.push(
        `Xếp ${baseMeats.join(", ")} vào tô sứ sâu lòng (để hứng trọn phần nước ngọt tiết ra), hấp cách thủy <strong>15–20 phút</strong> tới khi chín mềm.`
      );
    }

    if (a.salmon > 0 && a.shrimp > 0) {
      steamBullets.push(
        "<strong>6–8 phút cuối</strong> cho vụn cá hồi và tôm vào hấp chung tới khi <strong>chín hoàn toàn</strong> (giúp khử hết enzyme <em>thiaminase</em> trong cá sống mà thịt vẫn mọng ngọt)."
      );
    } else if (a.salmon > 0) {
      steamBullets.push(
        "<strong>6–8 phút cuối</strong> mới cho vụn cá hồi vào hấp cùng tới khi <strong>chín hoàn toàn</strong> — khử sạch enzyme <em>thiaminase</em> mà vẫn giữ trọn Omega-3 và độ ẩm mềm."
      );
    } else if (a.shrimp > 0) {
      steamBullets.push(
        "<strong>5–7 phút cuối</strong> cho tôm vào hấp chung tới khi tôm chín hồng đều hoàn toàn (không hấp quá lâu từ đầu để thịt tôm không bị khô dai)."
      );
    }

    if (a.yolk > 0) {
      steamBullets.push(
        `<strong>Lòng đỏ trứng gà</strong> <span class="qty-inline">${yolkTxt}</span>: luộc chín kỹ nguyên quả trứng (8–10 phút), bóc vỏ <strong>tách lấy riêng phần lòng đỏ chín</strong>. <em>Lòng đỏ giàu Vitamin A động vật &amp; biotin gấp ~2,8 lần nguyên quả, tạo độ béo mướt mịn mà không lo avidin ở lòng trắng.</em>`
      );
    }

    const labelNote =
      a.salmon > 0 || a.shrimp > 0
        ? "Ghi rõ tên vị, ngày nấu và dòng <strong>“Có hải sản”</strong> trên nắp hộp để khách có mèo nhạy cảm dễ phân biệt."
        : "Ghi rõ tên vị và ngày nấu trên nắp hộp; nhắc khách hâm ấm nhẹ ~35–38°C trước khi cho mèo ăn.";

    const steps = [
      {
        id: "prep",
        label: "Bước 1",
        time: "~10 phút · Sơ chế",
        title: "Làm sạch nguyên liệu — tuyệt đối không nêm muối hay gia vị",
        bullets: prepBullets.length > 0 ? prepBullets : ["Chuẩn bị nguyên liệu theo bảng định lượng."],
      },
      {
        id: "steam",
        label: "Bước 2",
        time: a.pork > 0 ? "20–25 phút · Hấp chín kỹ" : "15–20 phút · Hấp chín",
        title: "Hấp cách thủy trong tô sâu lòng để giữ trọn Taurine & nước ngọt",
        bullets: steamBullets,
      },
      {
        id: "blend",
        label: "Bước 3",
        time: "~5 phút · Xay mềm mịn",
        title: "Xay nhuyễn mướt như kem — kết cấu mềm mịn không khô đặc",
        bullets: [
          "Đợi nguyên liệu nguội bớt (còn ấm nhẹ) rồi cho toàn bộ thịt, lòng đỏ trứng chín, bí đỏ vào máy xay; chắt phần nước ngọt trong tô hấp ra bát đong.",
          `Châm nước ngọt hấp + nước ấm sạch sao cho tổng lượng nước đạt khoảng <span class="qty-inline">${fmtNum(a.water)}ml</span> — tổng mẻ pate đạt <span class="qty-inline">${fmtNum(total)}g</span>.`,
          "Xay theo nhịp ngắt nghỉ tới khi hỗn hợp <strong>mềm mịn, sánh mượt như kem tươi</strong> (nhờ lượng ẩm 10–12% và lòng đỏ trứng, khi trữ mát pate vẫn giữ độ mềm mướt mèo rất dễ liếm chứ không bị khô cứng).",
        ],
      },
      {
        id: "store",
        label: "Bước 4",
        time: "~5 phút · Chia hộp & trữ lạnh",
        title: "Chia khẩu phần nhỏ, làm nguội nhanh & bảo quản lạnh ngay",
        bullets: [
          `Chia đều thành khoảng <span class="qty-inline">${portions} phần × ${fmtNum(portionSize)}g</span> vào hũ kín khí hoặc túi zip ép dẹt.`,
          "Làm nguội nhanh rồi đậy kín cất tủ ngay để tránh oxy hóa chất béo: để ngăn mát (0–4°C) phần ăn trong 2–3 ngày, phần còn lại cấp đông (-18°C).",
          labelNote,
        ],
      },
    ];

    const listEl = $("stepList");
    if (!listEl) return;
    listEl.innerHTML = "";
    let doneCount = 0;

    steps.forEach((step) => {
      const checked = Boolean(state.checkedSteps[step.id]);
      if (checked) doneCount += 1;

      const card = document.createElement("div");
      card.className = "step-card" + (checked ? " is-done" : "");

      const cbId = `step-${step.id}`;
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.className = "step-check";
      cb.id = cbId;
      cb.checked = checked;
      cb.setAttribute("aria-label", `Đánh dấu hoàn thành ${step.label}: ${step.title}`);
      cb.addEventListener("change", () => {
        state.checkedSteps[step.id] = cb.checked;
        saveState();
        renderSteps(computeAmounts());
      });

      const body = document.createElement("div");

      const metaRow = document.createElement("div");
      metaRow.className = "step-meta-row";

      const badge = document.createElement("span");
      badge.className = "step-num";
      badge.textContent = step.label;

      const time = document.createElement("span");
      time.className = "step-time";
      time.textContent = step.time;

      metaRow.append(badge, time);

      const title = document.createElement("h3");
      title.className = "step-title";
      const titleLabel = document.createElement("label");
      titleLabel.setAttribute("for", cbId);
      titleLabel.textContent = step.title;
      title.appendChild(titleLabel);

      const ul = document.createElement("ul");
      ul.className = "step-body";
      step.bullets.forEach((html) => {
        const li = document.createElement("li");
        li.innerHTML = html;
        ul.appendChild(li);
      });

      body.append(metaRow, title, ul);
      card.append(cb, body);
      listEl.appendChild(card);
    });

    $("stepsProgress").textContent = `${doneCount} / ${steps.length} bước hoàn tất`;
    const progressBar = $("stepsProgressBar");
    if (progressBar) {
      progressBar.style.width = `${(doneCount / steps.length) * 100}%`;
    }

    const navStepBadge = $("navStepBadge");
    if (navStepBadge) {
      if (doneCount > 0) {
        navStepBadge.textContent = `${doneCount}/${steps.length}`;
        navStepBadge.hidden = false;
      } else {
        navStepBadge.hidden = true;
      }
    }
  }

  // ============ BATCH LOG ============
  function syncNavBatchCount() {
    const count = batches.length;
    const desktopBadge = $("navBatchCount");
    const mobileBadge = $("mobileBatchCount");
    if (desktopBadge) {
      desktopBadge.textContent = String(count);
      desktopBadge.hidden = count === 0;
    }
    if (mobileBadge) {
      mobileBadge.textContent = String(count);
      mobileBadge.hidden = count === 0;
    }
  }

  function renderBatches() {
    const container = $("logContainer");
    if (!container) return;
    container.innerHTML = "";
    syncNavBatchCount();

    if (batches.length === 0) {
      const empty = document.createElement("div");
      empty.className = "log-empty";
      empty.innerHTML = `
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
          <line x1="8" y1="7" x2="16" y2="7"></line>
          <line x1="8" y1="11" x2="13" y2="11"></line>
        </svg>
        <div><strong>Chưa có mẻ nấu nào được lưu</strong><br/>Điền tên mẻ và ghi chú ở khung bên cạnh rồi bấm "Lưu vào nhật ký" để theo dõi vị bé mèo mê nhất.</div>
      `;
      container.appendChild(empty);
      return;
    }

    const list = document.createElement("div");
    list.className = "log-list";

    batches.forEach((batch) => {
      const item = document.createElement("article");
      item.className = "log-item";

      const top = document.createElement("div");
      top.className = "log-item-top";

      const left = document.createElement("div");
      const title = document.createElement("div");
      title.className = "log-title";
      title.textContent = batch.name;
      const date = document.createElement("div");
      date.className = "log-date";
      date.textContent = `${batch.createdAt} · ${batch.presetName}`;
      left.append(title, date);

      const total = document.createElement("div");
      total.className = "log-total";
      total.textContent = `${fmtNum(batch.total)}g`;
      top.append(left, total);

      const batchTotal = Math.max(1, Number(batch.total) || 1);
      const batchPcts = {};
      INGREDIENTS.forEach((ing) => {
        batchPcts[ing.key] = ((Number(batch.amounts?.[ing.key]) || 0) / batchTotal) * 100;
      });
      const miniBar = createMiniRatioBar(batchPcts);

      const tags = document.createElement("div");
      tags.className = "log-tags";
      INGREDIENTS.forEach((ing) => {
        const amtVal = Number(batch.amounts?.[ing.key]) || 0;
        if (amtVal <= 0) return;
        const tag = document.createElement("span");
        tag.className = "log-tag";
        tag.textContent = `${ing.shortName}: ${fmtNum(amtVal)}${ing.unit}`;
        tags.appendChild(tag);
      });

      item.append(top, miniBar, tags);

      if (batch.note) {
        const note = document.createElement("p");
        note.className = "log-note";
        note.textContent = batch.note;
        item.appendChild(note);
      }

      const actions = document.createElement("div");
      actions.className = "log-actions";

      const loadBtn = document.createElement("button");
      loadBtn.type = "button";
      loadBtn.className = "btn btn-secondary btn-sm";
      loadBtn.textContent = "Nạp lại vào Định lượng";
      loadBtn.addEventListener("click", () => {
        state.mode = "custom";
        INGREDIENTS.forEach((ing) => {
          state.customAmounts[ing.key] = Math.round(batch.amounts?.[ing.key] || 0);
        });
        saveState();
        syncModeUI();
        renderCustomInputs();
        renderResults();
        switchView("dinh-luong");
        showToast(`Đã nạp lại mẻ "${batch.name}"`);
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-danger-ghost btn-sm";
      delBtn.textContent = "Xóa";
      delBtn.addEventListener("click", () => {
        batches = batches.filter((b) => b.id !== batch.id);
        saveBatches();
        renderBatches();
        showToast("Đã xóa mẻ khỏi nhật ký");
      });

      actions.append(loadBtn, delBtn);
      item.appendChild(actions);
      list.appendChild(item);
    });

    container.appendChild(list);
  }

  // ============ COPY SHOPPING LIST ============
  async function copyShoppingList() {
    const calc = computeAmounts();
    const activeIngredients = getDisplayedIngredients(calc);
    const lines = [
      `PATE ĐẸT — Định lượng mẻ ${fmtNum(calc.total)}g (${state.mode === "custom" ? "Tự cân thực tế" : activePresetName()})`,
      "Kết cấu mềm mịn · Không chất bảo quản · Không muối · Không gan",
      "-------------------------",
      ...activeIngredients.map((ing) => {
        const val = fmtNum(calc.amounts[ing.key]);
        const extra =
          ing.key === "yolk" ? ` (${fmtYolkCount(calc.amounts[ing.key], state.yolkWeight)})` : "";
        return `• ${ing.name}: ${val}${ing.unit}${extra} [${round1(calc.actualPcts[ing.key])}%]`;
      }),
      "-------------------------",
      `Chia phần: ~${Math.max(1, Math.round(calc.total / state.portionSize))} phần × ${fmtNum(state.portionSize)}g`,
    ];
    const text = lines.join("\n");

    try {
      await navigator.clipboard.writeText(text);
      showToast("Đã copy đơn nguyên liệu đi chợ!");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      showToast("Đã copy đơn nguyên liệu đi chợ!");
    }
  }

  // ============ WIRE EVENTS ============
  function activateMode(nextMode, focusTab = false) {
    state.mode = nextMode;
    saveState();
    syncModeUI();
    renderResults();
    if (focusTab) {
      const tab = document.querySelector(`.mode-tab[data-mode="${nextMode}"]`);
      if (tab) tab.focus();
    }
  }

  function openLogAndFocus() {
    switchView("nhat-ky");
    setTimeout(() => {
      const input = $("batchNameInput");
      if (input) input.focus();
    }, 80);
  }

  function bindEvents() {
    document.querySelectorAll("[data-view-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchView(btn.dataset.viewTab);
      });
    });

    document.querySelectorAll("[data-goto-view]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        switchView(el.dataset.gotoView);
      });
    });

    window.addEventListener("hashchange", () => {
      const fromHash = resolveHashView();
      if (fromHash && fromHash !== state.activeView) {
        switchView(fromHash, { updateHash: false });
      }
    });

    const themeBtn = $("btnThemeToggle");
    if (themeBtn) {
      themeBtn.addEventListener("click", toggleTheme);
    }

    const baselineBtn = $("btnApplyBaseline");
    if (baselineBtn) {
      baselineBtn.addEventListener("click", () => {
        const preset = getActivePresetObj();
        state.mode = "total";
        state.totalWeight = 500;
        state.presetId = preset.id;
        state.lastFlavorId = preset.id;
        state.ratios = { ...preset.ratios };
        state.customAmounts = build500gFromRatios(preset.ratios);
        state.portionSize = 100;
        saveState();
        renderBaselineBox();
        renderPresetButtons();
        renderRatioSliders();
        renderCustomInputs();
        syncModeUI();
        renderResults();
        showToast(`Đã đặt về mẻ 500g chuẩn của ${preset.name}`);
      });
    }

    const tabs = Array.from(document.querySelectorAll(".mode-tab"));
    tabs.forEach((tab, idx) => {
      tab.addEventListener("click", () => activateMode(tab.dataset.mode, false));
      tab.addEventListener("keydown", (e) => {
        let nextIdx = -1;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          nextIdx = (idx + 1) % tabs.length;
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          nextIdx = (idx - 1 + tabs.length) % tabs.length;
        } else if (e.key === "Home") {
          nextIdx = 0;
        } else if (e.key === "End") {
          nextIdx = tabs.length - 1;
        }
        if (nextIdx >= 0) {
          e.preventDefault();
          activateMode(tabs[nextIdx].dataset.mode, true);
        }
      });
    });

    const stepTotalWeight = (delta) => {
      const current = Number(state.totalWeight) || 500;
      const snapped = Math.round((current + delta) / 10) * 10;
      state.totalWeight = clamp(snapped, 50, 20000);
      $("totalWeightInput").value = String(state.totalWeight);
      saveState();
      updateQuickTotalChips();
      renderResults();
    };

    const btnDown = $("btnStepDown");
    const btnUp = $("btnStepUp");
    if (btnDown) btnDown.addEventListener("click", () => stepTotalWeight(-50));
    if (btnUp) btnUp.addEventListener("click", () => stepTotalWeight(50));

    $("totalWeightInput").addEventListener("input", (e) => {
      state.totalWeight = clamp(Number(e.target.value) || 0, 0, 20000);
      saveState();
      updateQuickTotalChips();
      renderResults();
    });

    document.querySelectorAll("#quickTotalChips .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.totalWeight = Number(chip.dataset.total);
        $("totalWeightInput").value = String(state.totalWeight);
        saveState();
        updateQuickTotalChips();
        renderResults();
      });
    });

    $("anchorKeySelect").addEventListener("change", (e) => {
      const prevKey = state.anchorKey;
      state.anchorKey = e.target.value;
      if (state.anchorKey === "yolk" && prevKey !== "yolk") {
        state.anchorValue = 2;
      } else if (prevKey === "yolk" && state.anchorKey !== "yolk") {
        state.anchorValue = 250;
      }
      $("anchorValueInput").value = String(state.anchorValue);
      updateAnchorUnitUI();
      saveState();
      renderResults();
    });

    $("anchorValueInput").addEventListener("input", (e) => {
      state.anchorValue = clamp(Number(e.target.value) || 0, 0, 20000);
      saveState();
      renderAnchorQuickChips();
      renderResults();
    });

    $("btnCopyFromComputed").addEventListener("click", () => {
      const tempMode = state.mode;
      state.mode = "total";
      const calc = computeAmounts();
      state.mode = tempMode;
      INGREDIENTS.forEach((ing) => {
        state.customAmounts[ing.key] = Math.round(calc.amounts[ing.key]);
      });
      saveState();
      renderCustomInputs();
      renderResults();
      showToast("Đã điền số gram từ mẻ chuẩn");
    });

    $("btnResetCustom").addEventListener("click", () => {
      const preset = getActivePresetObj();
      state.customAmounts = build500gFromRatios(preset.ratios);
      saveState();
      renderCustomInputs();
      renderResults();
      showToast(`Đã đặt lại về 500g ${preset.name}`);
    });

    $("btnNormalizeRatios").addEventListener("click", () => {
      const norm = getNormalizedRatios(state.ratios);
      let running = 0;
      const positiveKeys = INGREDIENTS.map((i) => i.key).filter((k) => norm[k] > 0);
      const lastPositiveKey = positiveKeys[positiveKeys.length - 1] || "water";

      INGREDIENTS.forEach((ing) => {
        if (norm[ing.key] <= 0) {
          state.ratios[ing.key] = 0;
        } else if (ing.key === lastPositiveKey) {
          state.ratios[ing.key] = Math.max(0, Math.round((100 - running) * 10) / 10);
        } else {
          const val = Math.round(norm[ing.key] * 10) / 10;
          state.ratios[ing.key] = val;
          running += val;
        }
      });
      saveState();
      renderRatioSliders();
      renderAnchorSelectOptions();
      renderResults();
      showToast("Đã chuẩn hóa tổng tỉ lệ về 100%");
    });

    $("btnResetRatios").addEventListener("click", () => {
      const preset = getActivePresetObj();
      state.presetId = preset.id;
      state.ratios = { ...preset.ratios };
      ensureValidAnchorKey();
      saveState();
      renderBaselineBox();
      renderPresetButtons();
      renderRatioSliders();
      renderAnchorSelectOptions();
      renderResults();
      showToast(`Đã khôi phục tỉ lệ chuẩn của ${preset.name}`);
    });

    $("eggWeightSelect").addEventListener("change", (e) => {
      state.yolkWeight = Number(e.target.value) || 20;
      saveState();
      renderResults();
    });

    $("portionInput").addEventListener("input", (e) => {
      state.portionSize = clamp(Number(e.target.value) || 100, 20, 1000);
      saveState();
      updateQuickPortionChips();
      renderResults();
    });

    document.querySelectorAll("#quickPortionChips .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.portionSize = Number(chip.dataset.portion);
        $("portionInput").value = String(state.portionSize);
        saveState();
        updateQuickPortionChips();
        renderResults();
      });
    });

    $("btnCopyList").addEventListener("click", copyShoppingList);
    const copyKitchenBtn = $("btnCopyListKitchen");
    if (copyKitchenBtn) copyKitchenBtn.addEventListener("click", copyShoppingList);

    $("btnPrint").addEventListener("click", () => window.print());
    const printKitchenBtn = $("btnPrintKitchen");
    if (printKitchenBtn) printKitchenBtn.addEventListener("click", () => window.print());

    $("btnJumpSave").addEventListener("click", openLogAndFocus);
    const finishToLogBtn = $("btnFinishToLog");
    if (finishToLogBtn) finishToLogBtn.addEventListener("click", openLogAndFocus);

    $("btnResetSteps").addEventListener("click", () => {
      state.checkedSteps = {};
      saveState();
      renderSteps(computeAmounts());
      showToast("Đã làm mới toàn bộ bước nấu");
    });

    $("saveBatchForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const calc = computeAmounts();
      if (calc.total <= 0) {
        showToast("Mẻ nấu đang bằng 0g, chưa thể lưu");
        return;
      }
      const now = new Date();
      const dateStr = now.toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
      const formulaLabel = state.mode === "custom" ? "Tự cân thực tế" : activePresetName();
      const nameVal =
        $("batchNameInput").value.trim() ||
        `${formulaLabel} · ${fmtNum(calc.total)}g (${now.toLocaleDateString("vi-VN")})`;
      const noteVal = $("batchNoteInput").value.trim();

      const amountsRounded = {};
      INGREDIENTS.forEach((ing) => {
        amountsRounded[ing.key] = Math.round(calc.amounts[ing.key]);
      });

      batches.unshift({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: nameVal,
        note: noteVal,
        createdAt: dateStr,
        presetName: formulaLabel,
        total: Math.round(calc.total),
        amounts: amountsRounded,
      });

      saveBatches();
      renderBatches();
      $("batchNameInput").value = "";
      $("batchNoteInput").value = "";
      showToast(`Đã lưu "${nameVal}" vào nhật ký!`);
    });

    $("btnExportLog").addEventListener("click", () => {
      if (batches.length === 0) {
        showToast("Chưa có dữ liệu nhật ký để xuất");
        return;
      }
      const blob = new Blob([JSON.stringify(batches, null, 2)], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `pate-det-nhat-ky-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast("Đã tải file JSON nhật ký mẻ nấu");
    });

    const clearBtn = $("btnClearLog");
    clearBtn.addEventListener("click", () => {
      if (batches.length === 0) {
        showToast("Nhật ký hiện đang trống");
        return;
      }
      if (!clearBtn.classList.contains("is-confirming")) {
        clearBtn.classList.add("is-confirming");
        clearBtn.textContent = "Bấm lần nữa để xóa hết";
        clearTimeout(clearConfirmTimer);
        clearConfirmTimer = setTimeout(() => {
          clearBtn.classList.remove("is-confirming");
          clearBtn.textContent = "Xóa tất cả";
        }, 3500);
        return;
      }
      clearTimeout(clearConfirmTimer);
      clearBtn.classList.remove("is-confirming");
      clearBtn.textContent = "Xóa tất cả";
      batches = [];
      saveBatches();
      renderBatches();
      showToast("Đã xóa toàn bộ nhật ký mẻ nấu");
    });
  }

  // ============ INIT ============
  const initialView =
    resolveHashView() || (VALID_VIEWS.includes(state.activeView) ? state.activeView : "dinh-luong");
  syncThemeButton();
  renderBaselineBox();
  renderPresetButtons();
  renderRatioSliders();
  renderCustomInputs();
  syncModeUI();
  renderResults();
  renderBatches();
  bindEvents();
  switchView(initialView, { scrollTop: false });
})();
