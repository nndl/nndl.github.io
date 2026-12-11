(function () {
  "use strict";

  // Deep-learning convolution is cross-correlation: the kernel is not flipped.
  function convolve(input, kernel, padding, stride) {
    var n = input.length, m = kernel.length;
    var size = Math.floor((n + 2 * padding - m) / stride) + 1;
    var output = [], windows = [];
    for (var row = 0; row < size; row++) {
      output[row] = [];
      for (var col = 0; col < size; col++) {
        var terms = [], sum = 0;
        for (var r = 0; r < m; r++) {
          for (var c = 0; c < m; c++) {
            var ir = row * stride + r - padding;
            var ic = col * stride + c - padding;
            var value = ir >= 0 && ir < n && ic >= 0 && ic < n ? input[ir][ic] : 0;
            var product = value * kernel[r][c];
            terms.push({ value: value, weight: kernel[r][c], product: product });
            sum += product;
          }
        }
        output[row][col] = sum;
        windows.push(terms);
      }
    }
    return { size: size, output: output, windows: windows };
  }

  function makeKernel(kind, m) {
    var mid = Math.floor(m / 2);
    return Array.from({ length: m }, function (_, r) {
      return Array.from({ length: m }, function (_, c) {
        if (kind === "blur") return 1 / (m * m);
        if (kind === "edge") return r === mid && c === mid ? m * m - 1 : -1;
        return c - mid;
      });
    });
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { convolve: convolve, makeKernel: makeKernel };
  }
  if (typeof document === "undefined") return;
  var root = document.getElementById("convlab");
  if (!root) return;

  var input = [
    [0, 0, 0, 0, 0, 0, 0],
    [0, 1, 2, 3, 2, 1, 0],
    [0, 1, 3, 6, 3, 1, 0],
    [0, 1, 4, 8, 4, 1, 0],
    [0, 0, 2, 5, 2, 0, 0],
    [0, 0, 0, 2, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0]
  ];
  var N = input.length, kind = "edge", m = 3, padding = 0, stride = 1;
  // done is the number of computed cells. Highlight the last computed cell.
  var done = 0, timer = null, result, kernel;
  var NS = "http://www.w3.org/2000/svg";
  function el(id) { return document.getElementById(id); }
  function format(value) {
    return Math.abs(value) < 1e-10 ? "0" : Number(value.toFixed(2)).toString();
  }
  function weight(value) { return kind === "blur" ? "1/" + (m * m) : format(value); }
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
        svgElement(svg, "rect", {
          x: c * cell, y: r * cell, width: cell, height: cell,
          "class": "conv-cell " + getClass(r, c)
        });
        svgElement(svg, "text", {
          x: (c + 0.5) * cell, y: (r + 0.5) * cell, "class": "conv-value"
        }, getValue(r, c));
      }
    }
    return svg;
  }
  function render() {
    var size = result.size, total = size * size;
    var active = Math.max(0, done - 1);
    var row = Math.floor(active / size), col = active % size;
    var pr = row * stride, pc = col * stride;
    var svg = drawGrid("convInput", N + 2 * padding, function (r, c) {
      return r < padding || c < padding || r >= N + padding || c >= N + padding
        ? "0" : input[r - padding][c - padding];
    }, function (r, c) {
      var pad = r < padding || c < padding || r >= N + padding || c >= N + padding;
      var active = r >= pr && r < pr + m && c >= pc && c < pc + m;
      return (pad ? "conv-pad " : "") + (active ? "conv-input-active" : "");
    }, "输入与零填充，虚线框标出当前窗口");
    svgElement(svg, "rect", {
      x: pc * 26, y: pr * 26, width: m * 26, height: m * 26, "class": "conv-window"
    });
    drawGrid("convKernelPlot", m, function (r, c) {
      return weight(kernel[r][c]);
    }, function () { return "conv-kernel-cell"; }, "卷积核权重");
    drawGrid("convOutput", size, function (r, c) {
      return r * size + c < done ? format(result.output[r][c]) : "·";
    }, function (r, c) {
      var index = r * size + c;
      return "conv-output-cell " + (index < done ? "conv-done " : "") + (index === active ? "conv-current" : "");
    }, "输出特征图，边框标出当前输出位置");
    el("convInputSize").textContent = N + " × " + N + "，补零后 " + (N + 2 * padding) + " × " + (N + 2 * padding);
    el("convWindowPosition").textContent = "窗口左上角：(" + pr + ", " + pc + ")，覆盖 " + m + " × " + m;
    el("convOutputSize").textContent = size + " × " + size;
    el("convStat").textContent = "已计算 " + done + " / " + total;
    el("convProgress").max = total;
    el("convProgress").value = done;
    el("convProgressValue").textContent = done + " / " + total;
    el("convFormula").textContent = "输出边长 = ⌊(" + N + " + 2 × " + padding + " − " + m + ") / " + stride + "⌋ + 1 = " + size;
    el("convStep").disabled = done === total;
    el("convBack").disabled = done === 0;

    var caption = el("convCaption"), calculation = el("convCalculation");
    if (done === 0) {
      caption.textContent = "点“单步”计算左上角 Y[0, 0]。虚线框、卷积核与输出边框一一对应；下标从 0 开始。";
      calculation.textContent = "每个输出 = 对应窗口与卷积核逐元素相乘，再把乘积相加。";
    } else {
      caption.textContent = "第 " + done + " 步：Y[" + row + ", " + col + "] = " + format(result.output[row][col]) +
        (done === total ? "。所有位置已算完；拖动进度可回看任意一步。" : "。下一步向右移动 " + stride + " 格，行尾再换行。");
      calculation.textContent = result.windows[active].map(function (term) {
        return term.value + " × (" + weight(term.weight) + ")";
      }).join(" + ") + " = " + format(result.output[row][col]) + (kind === "blur" ? "（结果保留两位小数）" : "");
    }
  }
  function stop() {
    if (timer !== null) clearInterval(timer);
    timer = null;
    el("convRun").textContent = "▶ 自动运行";
  }
  function reset() { stop(); done = 0; render(); }
  function recompute() {
    stop();
    kind = el("convKernel").value;
    m = +el("convSize").value;
    padding = +el("convPad").value;
    stride = +el("convStride").value;
    kernel = makeKernel(kind, m);
    result = convolve(input, kernel, padding, stride);
    done = 0;
    render();
  }
  ["convKernel", "convSize", "convPad", "convStride"].forEach(function (id) {
    el(id).addEventListener("change", recompute);
  });
  var presets = {
    valid: { kernel: "edge", size: 3, padding: 0, stride: 1 },
    same: { kernel: "edge", size: 3, padding: 1, stride: 1 },
    downsample: { kernel: "edge", size: 3, padding: 1, stride: 2 }
  };
  root.querySelectorAll("[data-conv-preset]").forEach(function (button) {
    button.addEventListener("click", function () {
      var preset = presets[button.getAttribute("data-conv-preset")];
      el("convKernel").value = preset.kernel;
      el("convSize").value = preset.size;
      el("convPad").value = preset.padding;
      el("convStride").value = preset.stride;
      recompute();
    });
  });
  el("convRun").addEventListener("click", function () {
    if (timer !== null) { stop(); return; }
    if (done === result.size * result.size) done = 0;
    el("convRun").textContent = "⏸ 暂停";
    render();
    timer = setInterval(function () {
      done++;
      if (done === result.size * result.size) stop();
      render();
    }, 600);
  });
  el("convStep").addEventListener("click", function () { stop(); done = Math.min(result.size * result.size, done + 1); render(); });
  el("convBack").addEventListener("click", function () { stop(); done = Math.max(0, done - 1); render(); });
  el("convProgress").addEventListener("input", function (event) { stop(); done = +event.target.value; render(); });
  el("convReset").addEventListener("click", reset);
  document.addEventListener("visibilitychange", function () { if (document.hidden) stop(); });
  window.addEventListener("pagehide", stop);
  recompute();
})();
