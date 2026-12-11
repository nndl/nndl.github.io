(function () {
  "use strict";

  var NS = "http://www.w3.org/2000/svg";
  var TC_INPUT = [
    [1, 0, 2],
    [2, 1, 0],
    [0, 1, 1]
  ];
  var DC_INPUT = [
    [0, 0, 0, 0, 0, 0, 0],
    [0, 1, 2, 3, 2, 1, 0],
    [0, 1, 3, 6, 3, 1, 0],
    [0, 1, 4, 8, 4, 1, 0],
    [0, 0, 2, 5, 2, 0, 0],
    [0, 0, 0, 2, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0]
  ];
  var KERNELS = {
    edge: {
      name: "边缘核",
      values: [[0, 1, 0], [1, -4, 1], [0, 1, 0]]
    },
    smooth: {
      name: "平滑核",
      values: [[1 / 9, 1 / 9, 1 / 9], [1 / 9, 1 / 9, 1 / 9], [1 / 9, 1 / 9, 1 / 9]]
    },
    sharp: {
      name: "锐化核",
      values: [[0, -1, 0], [-1, 5, -1], [0, -1, 0]]
    },
    vertical: {
      name: "竖直边缘",
      values: [[1, 0, -1], [2, 0, -2], [1, 0, -1]]
    }
  };

  function format(value) {
    if (Math.abs(value) < 1e-10) return "0";
    return Number(value.toFixed(2)).toString();
  }

  function kernelFor(kind) {
    return KERNELS[kind].values;
  }

  // Scatter-add form of transposed convolution. Each step corresponds to one input cell.
  function transposedResult(input, kernel, stride, padding) {
    var n = input.length, m = kernel.length;
    var size = (n - 1) * stride - 2 * padding + m;
    var steps = [];
    for (var ir = 0; ir < n; ir++) {
      for (var ic = 0; ic < n; ic++) {
        var terms = [];
        for (var kr = 0; kr < m; kr++) {
          for (var kc = 0; kc < m; kc++) {
            var or = ir * stride + kr - padding;
            var oc = ic * stride + kc - padding;
            terms.push({ row: or, col: oc, kr: kr, kc: kc, value: input[ir][ic], weight: kernel[kr][kc], product: input[ir][ic] * kernel[kr][kc] });
          }
        }
        steps.push({ row: ir, col: ic, value: input[ir][ic], terms: terms });
      }
    }
    return { size: size, steps: steps };
  }

  // Standard dilated cross-correlation, retaining coordinates in the padded input grid.
  function dilatedResult(input, kernel, padding, stride, dilation) {
    var n = input.length, m = kernel.length;
    var effective = m + (m - 1) * (dilation - 1);
    var size = Math.floor((n + 2 * padding - effective) / stride) + 1;
    var output = [], steps = [];
    for (var row = 0; row < size; row++) {
      output[row] = [];
      for (var col = 0; col < size; col++) {
        var terms = [], sum = 0;
        for (var kr = 0; kr < m; kr++) {
          for (var kc = 0; kc < m; kc++) {
            var pr = row * stride + kr * dilation;
            var pc = col * stride + kc * dilation;
            var ir = pr - padding, ic = pc - padding;
            var value = ir >= 0 && ir < n && ic >= 0 && ic < n ? input[ir][ic] : 0;
            var product = value * kernel[kr][kc];
            terms.push({ paddedRow: pr, paddedCol: pc, row: ir, col: ic, kr: kr, kc: kc, value: value, weight: kernel[kr][kc], product: product });
            sum += product;
          }
        }
        output[row][col] = sum;
        steps.push({ row: row, col: col, terms: terms, value: sum });
      }
    }
    return { size: size, effective: effective, output: output, steps: steps };
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { transposedResult: transposedResult, dilatedResult: dilatedResult, kernelFor: kernelFor };
  }
  if (typeof document === "undefined") return;

  var root = document.getElementById("convmore");
  if (!root) return;
  function el(id) { return document.getElementById(id); }
  function svgElement(parent, type, attrs, text) {
    var node = document.createElementNS(NS, type);
    Object.keys(attrs).forEach(function (key) { node.setAttribute(key, attrs[key]); });
    if (text !== undefined) node.textContent = text;
    parent.appendChild(node);
    return node;
  }
  function drawGrid(id, size, getValue, getClass, label) {
    var svg = el(id), cell = 26, extent = size * cell;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.setAttribute("viewBox", "-3 -3 " + (extent + 6) + " " + (extent + 6));
    svg.style.maxWidth = (extent + 6) + "px";
    svgElement(svg, "title", {}, label);
    for (var r = 0; r < size; r++) {
      for (var c = 0; c < size; c++) {
        svgElement(svg, "rect", { x: c * cell, y: r * cell, width: cell, height: cell, "class": "cm-cell " + getClass(r, c) });
        svgElement(svg, "text", { x: (c + 0.5) * cell, y: (r + 0.5) * cell, "class": "cm-value" }, getValue(r, c));
      }
    }
    return svg;
  }
  function zeroGrid(size) {
    return Array.from({ length: size }, function () { return Array(size).fill(0); });
  }
  function boolGrid(size) {
    return Array.from({ length: size }, function () { return Array(size).fill(false); });
  }
  function addTerms(accum, touched, steps, count) {
    for (var i = 0; i < count; i++) {
      steps[i].terms.forEach(function (term) {
        if (term.row >= 0 && term.row < accum.length && term.col >= 0 && term.col < accum.length) {
          accum[term.row][term.col] += term.product;
          touched[term.row][term.col] = true;
        }
      });
    }
  }
  function termText(term, prefix) {
    return prefix + "[" + term.kr + "," + term.kc + "]=" + format(term.value) + "×(" + format(term.weight) + ")";
  }

  var tc = { kernel: "edge", stride: 1, padding: 0, done: 0, result: null, timer: null };
  function tcStop() {
    if (tc.timer !== null) window.clearInterval(tc.timer);
    tc.timer = null;
    el("tcRun").textContent = "▶ 自动散射";
  }
  function tcRecompute() {
    tcStop();
    tc.kernel = el("tcKernel").value;
    tc.stride = +el("tcStride").value;
    tc.padding = +el("tcPad").value;
    tc.result = transposedResult(TC_INPUT, kernelFor(tc.kernel), tc.stride, tc.padding);
    tc.done = 0;
    tcRender();
  }
  function tcRender() {
    var result = tc.result, total = result.steps.length;
    var active = Math.max(0, Math.min(tc.done - 1, total - 1)), step = result.steps[active];
    var accum = zeroGrid(result.size), touched = boolGrid(result.size), activeCells = boolGrid(result.size);
    addTerms(accum, touched, result.steps, tc.done);
    step.terms.forEach(function (term) {
      if (term.row >= 0 && term.row < result.size && term.col >= 0 && term.col < result.size) activeCells[term.row][term.col] = true;
    });
    drawGrid("tcInput", TC_INPUT.length, function (r, c) { return TC_INPUT[r][c]; }, function (r, c) {
      return r === step.row && c === step.col ? "cm-active" : "";
    }, "转置卷积输入，蓝框标出当前散射单元");
    drawGrid("tcKernelPlot", 3, function (r, c) { return format(kernelFor(tc.kernel)[r][c]); }, function () { return "cm-kernel-cell"; }, "转置卷积核");
    var out = drawGrid("tcOutput", result.size, function (r, c) { return touched[r][c] ? format(accum[r][c]) : "·"; }, function (r, c) {
      return (activeCells[r][c] ? "cm-output-active " : "") + (touched[r][c] ? "cm-output-ready" : "");
    }, "转置卷积输出，显示已累加的贡献");
    svgElement(out, "rect", { x: (step.col * tc.stride - tc.padding) * 26, y: (step.row * tc.stride - tc.padding) * 26, width: 78, height: 78, "class": "cm-window" });
    el("tcFormula").textContent = "输出边长 = (" + TC_INPUT.length + " − 1) × " + tc.stride + " − 2 × " + tc.padding + " + 3 = " + result.size;
    el("tcOutputSize").textContent = result.size + " × " + result.size + "；每一步把一个输入单元的核贡献写回输出";
    el("tcStat").textContent = "已散射 " + tc.done + " / " + total;
    el("tcProgress").max = total; el("tcProgress").value = tc.done; el("tcProgressValue").textContent = tc.done + " / " + total;
    el("tcStep").disabled = tc.done === total; el("tcBack").disabled = tc.done === 0;
    if (tc.done === 0) {
      el("tcCaption").textContent = "从输入 Z[0,0] 开始。转置卷积把输入值乘以整张核，再按步长散射到输出网格；重叠位置会相加。";
      el("tcCalculation").textContent = "点“单步”处理当前蓝框输入单元。";
    } else {
      el("tcCaption").textContent = "第 " + tc.done + " 步：处理 Z[" + step.row + ", " + step.col + "] = " + format(step.value) + "，蓝格是它在输出中的当前贡献。" + (tc.done === total ? " 所有输入单元都已散射完成。" : "");
      el("tcCalculation").textContent = step.terms.filter(function (term) { return term.row >= 0 && term.row < result.size && term.col >= 0 && term.col < result.size; }).map(function (term) { return termText(term, "K"); }).join(" + ") || "当前核贡献全部落在填充区域。";
    }
  }
  function tcPlay() {
    if (tc.timer !== null) { tcStop(); return; }
    if (tc.done === tc.result.steps.length) tc.done = 0;
    el("tcRun").textContent = "⏸ 暂停";
    tc.timer = window.setInterval(function () {
      tc.done++;
      if (tc.done === tc.result.steps.length) tcStop();
      tcRender();
    }, 600);
  }

  var dc = { kernel: "edge", dilation: 1, stride: 1, padding: 0, done: 0, result: null, timer: null };
  function dcStop() {
    if (dc.timer !== null) window.clearInterval(dc.timer);
    dc.timer = null;
    el("dcRun").textContent = "▶ 自动滑动";
  }
  function dcRecompute() {
    dcStop();
    dc.kernel = el("dcKernel").value;
    dc.dilation = +el("dcDilation").value;
    dc.stride = +el("dcStride").value;
    dc.padding = +el("dcPad").value;
    dc.result = dilatedResult(DC_INPUT, kernelFor(dc.kernel), dc.padding, dc.stride, dc.dilation);
    dc.done = 0;
    dcRender();
  }
  function dcRender() {
    var result = dc.result, total = result.steps.length, active = Math.max(0, Math.min(dc.done - 1, total - 1));
    var step = result.steps[active], padded = DC_INPUT.length + 2 * dc.padding;
    var pr = step.row * dc.stride, pc = step.col * dc.stride, effective = result.effective;
    var selected = boolGrid(padded);
    step.terms.forEach(function (term) { selected[term.paddedRow][term.paddedCol] = true; });
    drawGrid("dcInput", padded, function (r, c) {
      return r < dc.padding || c < dc.padding || r >= DC_INPUT.length + dc.padding || c >= DC_INPUT.length + dc.padding ? "0" : DC_INPUT[r - dc.padding][c - dc.padding];
    }, function (r, c) {
      var pad = r < dc.padding || c < dc.padding || r >= DC_INPUT.length + dc.padding || c >= DC_INPUT.length + dc.padding;
      var inWindow = r >= pr && r < pr + effective && c >= pc && c < pc + effective;
      if (selected[r][c]) return "cm-active";
      if (inWindow) return "cm-hole";
      return pad ? "cm-pad" : "";
    }, "空洞卷积输入，蓝格是参与乘加的位置，灰格是空洞");
    var inputSvg = el("dcInput");
    svgElement(inputSvg, "rect", { x: pc * 26, y: pr * 26, width: effective * 26, height: effective * 26, "class": "cm-window" });
    drawGrid("dcKernelPlot", 3, function (r, c) { return format(kernelFor(dc.kernel)[r][c]); }, function () { return "cm-kernel-cell"; }, "空洞卷积核权重");
    drawGrid("dcOutput", result.size, function (r, c) { return r * result.size + c < dc.done ? format(result.output[r][c]) : "·"; }, function (r, c) {
      var index = r * result.size + c;
      return (index < dc.done ? "cm-output-ready " : "") + (index === active ? "cm-current" : "");
    }, "空洞卷积输出，蓝框标出当前位置");
    el("dcFormula").textContent = "有效核大小 = 3 + 2 × (" + dc.dilation + " − 1) = " + effective + "；输出边长 = ⌊(7 + 2 × " + dc.padding + " − " + effective + ") / " + dc.stride + "⌋ + 1 = " + result.size;
    el("dcInputSize").textContent = "7 × 7，补零后 " + padded + " × " + padded + "；有效感受野 " + effective + " × " + effective;
    el("dcOutputSize").textContent = result.size + " × " + result.size + "；参数量始终为 9";
    el("dcStat").textContent = "已计算 " + dc.done + " / " + total;
    el("dcProgress").max = total; el("dcProgress").value = dc.done; el("dcProgressValue").textContent = dc.done + " / " + total;
    el("dcStep").disabled = dc.done === total; el("dcBack").disabled = dc.done === 0;
    if (dc.done === 0) {
      el("dcCaption").textContent = "点“单步”计算左上角 Y[0, 0]。d = " + dc.dilation + " 时，蓝格是核真正取到的 9 个位置，灰格是跳过的空洞。";
      el("dcCalculation").textContent = "每个输出 = 9 个采样位置与卷积核逐元素相乘，再把乘积相加。";
    } else {
      el("dcCaption").textContent = "第 " + dc.done + " 步：Y[" + step.row + ", " + step.col + "] = " + format(step.value) + "。有效感受野为 " + effective + " × " + effective + "，但参数仍只有 9 个。";
      el("dcCalculation").textContent = step.terms.map(function (term) { return "X[" + term.row + "," + term.col + "]×K[" + term.kr + "," + term.kc + "]"; }).join(" + ") + " = " + format(step.value);
    }
  }
  function dcPlay() {
    if (dc.timer !== null) { dcStop(); return; }
    if (dc.done === dc.result.steps.length) dc.done = 0;
    el("dcRun").textContent = "⏸ 暂停";
    dc.timer = window.setInterval(function () {
      dc.done++;
      if (dc.done === dc.result.steps.length) dcStop();
      dcRender();
    }, 600);
  }

  ["tcKernel", "tcStride", "tcPad"].forEach(function (id) { el(id).addEventListener("change", tcRecompute); });
  ["dcKernel", "dcDilation", "dcStride", "dcPad"].forEach(function (id) { el(id).addEventListener("change", dcRecompute); });
  root.querySelectorAll("[data-tc-preset]").forEach(function (button) {
    button.addEventListener("click", function () {
      var preset = button.getAttribute("data-tc-preset");
      el("tcStride").value = preset === "stride2" ? "2" : "1";
      el("tcPad").value = preset === "same" ? "1" : "0";
      tcRecompute();
    });
  });
  root.querySelectorAll("[data-dc-preset]").forEach(function (button) {
    button.addEventListener("click", function () {
      var preset = button.getAttribute("data-dc-preset");
      el("dcDilation").value = preset === "valid" ? "1" : "2";
      el("dcStride").value = "1";
      el("dcPad").value = preset === "same" ? "2" : "0";
      dcRecompute();
    });
  });
  el("tcRun").addEventListener("click", tcPlay);
  el("tcStep").addEventListener("click", function () { tcStop(); tc.done = Math.min(tc.result.steps.length, tc.done + 1); tcRender(); });
  el("tcBack").addEventListener("click", function () { tcStop(); tc.done = Math.max(0, tc.done - 1); tcRender(); });
  el("tcProgress").addEventListener("input", function (event) { tcStop(); tc.done = +event.target.value; tcRender(); });
  el("tcReset").addEventListener("click", function () { tcStop(); tc.done = 0; tcRender(); });
  el("dcRun").addEventListener("click", dcPlay);
  el("dcStep").addEventListener("click", function () { dcStop(); dc.done = Math.min(dc.result.steps.length, dc.done + 1); dcRender(); });
  el("dcBack").addEventListener("click", function () { dcStop(); dc.done = Math.max(0, dc.done - 1); dcRender(); });
  el("dcProgress").addEventListener("input", function (event) { dcStop(); dc.done = +event.target.value; dcRender(); });
  el("dcReset").addEventListener("click", function () { dcStop(); dc.done = 0; dcRender(); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) { tcStop(); dcStop(); } });

  tcRecompute();
  dcRecompute();
})();
