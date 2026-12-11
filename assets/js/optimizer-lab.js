(function () {
  "use strict";
  var MAX = 90, START = { x: -2.2, y: 1.8 };
  var ALGOS = ["sgd", "momentum", "adam"];
  var LABELS = { sgd: "SGD", momentum: "Momentum", adam: "Adam" };
  function loss(x, y, curvature) { return 0.5 * (x * x + curvature * y * y); }
  function simulate(kind, lr, beta, curvature, steps) {
    var x = START.x, y = START.y, vx = 0, vy = 0, mx = 0, my = 0, ux = 0, uy = 0;
    var path = [{ x: x, y: y, loss: loss(x, y, curvature), diverged: false }];
    for (var t = 1; t <= steps; t++) {
      if (path[t - 1].diverged) { path.push(path[t - 1]); continue; }
      var gx = x, gy = curvature * y;
      if (kind === "sgd") {
        x -= lr * gx; y -= lr * gy;
      } else if (kind === "momentum") {
        vx = beta * vx + gx; vy = beta * vy + gy;
        x -= lr * vx; y -= lr * vy;
      } else {
        var b1 = 0.9, b2 = 0.999;
        mx = b1 * mx + (1 - b1) * gx; my = b1 * my + (1 - b1) * gy;
        ux = b2 * ux + (1 - b2) * gx * gx; uy = b2 * uy + (1 - b2) * gy * gy;
        var bc1 = 1 - Math.pow(b1, t), bc2 = 1 - Math.pow(b2, t);
        x -= lr * (mx / bc1) / (Math.sqrt(ux / bc2) + 1e-8);
        y -= lr * (my / bc1) / (Math.sqrt(uy / bc2) + 1e-8);
      }
      // Stop recording an exploding run, but never clamp parameters to the viewport.
      var diverged = !Number.isFinite(x + y) || Math.hypot(x, y) > 1e6;
      path.push({ x: x, y: y, loss: loss(x, y, curvature), diverged: diverged });
    }
    return path;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { simulate: simulate, loss: loss, start: START };
  }
  if (typeof document === "undefined") return;
  var root = document.getElementById("optlab");
  if (!root) return;
  var algo = "all", lr = 0.12, beta = 0.85, curvature = 10, step = 0, timer = null, paths;
  var W = 560, H = 340, left = 42, right = 18, top = 24, bottom = 38, range = 2.8;
  var NS = "http://www.w3.org/2000/svg";
  function el(id) { return document.getElementById(id); }
  function px(x) { return left + (x + range) / (2 * range) * (W - left - right); }
  function py(y) { return H - bottom - (y + range) / (2 * range) * (H - top - bottom); }
  function E(parent, type, attrs, text) {
    var node = document.createElementNS(NS, type);
    Object.keys(attrs).forEach(function (key) { node.setAttribute(key, attrs[key]); });
    if (text !== undefined) node.textContent = text;
    parent.appendChild(node);
    return node;
  }
  function format(value) { return value < 0.001 && value > 0 || value >= 1000 ? value.toExponential(2) : value.toFixed(3); }
  function kinds() { return algo === "all" ? ALGOS : [algo]; }
  function status(q) {
    if (q.diverged) return "发散，已停止计算";
    if (Math.abs(q.x) > range || Math.abs(q.y) > range) return "超出图示范围";
    return q.loss < 0.001 ? "接近极小点" : "计算中";
  }
  function render() {
    var svg = el("optPlot");
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    E(svg, "title", {}, "损失 L = (x² + " + curvature + "y²) / 2 的等高线与优化轨迹");
    var clip = E(E(svg, "defs", {}), "clipPath", { id: "optClip" });
    E(clip, "rect", { x: left, y: top, width: W - left - right, height: H - top - bottom });
    var plot = E(svg, "g", { "clip-path": "url(#optClip)" });
    for (var tick = -2; tick <= 2; tick++) {
      E(plot, "line", { x1: px(tick), y1: top, x2: px(tick), y2: H - bottom, "class": "gridline" });
      E(plot, "line", { x1: left, y1: py(tick), x2: W - right, y2: py(tick), "class": "gridline" });
      E(svg, "text", { x: px(tick), y: H - bottom + 18, "text-anchor": "middle", "class": "axis-label" }, tick);
      E(svg, "text", { x: left - 10, y: py(tick) + 4, "text-anchor": "end", "class": "axis-label" }, tick);
    }
    // These ellipses are exact level sets of the same function used for gradients.
    [0.125, 0.5, 1, 2, 4, 8, 16, 32, 64, 128].forEach(function (level) {
      E(plot, "ellipse", {
        cx: px(0), cy: py(0), rx: px(Math.sqrt(2 * level)) - px(0),
        ry: py(0) - py(Math.sqrt(2 * level / curvature)), "class": "contour"
      });
    });
    E(plot, "line", { x1: left, y1: py(0), x2: W - right, y2: py(0), "class": "axis" });
    E(plot, "line", { x1: px(0), y1: top, x2: px(0), y2: H - bottom, "class": "axis" });
    E(svg, "text", { x: W - right, y: H - 4, "text-anchor": "end", "class": "axis-label" }, "参数 x");
    E(svg, "text", { x: left, y: 14, "class": "axis-label" }, "参数 y");
    kinds().forEach(function (kind) {
      var shown = paths[kind].slice(0, step + 1).filter(function (q) { return !q.diverged; });
      E(plot, "polyline", { points: shown.map(function (q) { return px(q.x) + "," + py(q.y); }).join(" "), "class": "path " + kind });
      var q = paths[kind][step];
      if (!q.diverged) E(plot, "circle", { cx: px(q.x), cy: py(q.y), r: 5, "class": "dot " + kind });
    });
    E(plot, "circle", { cx: px(START.x), cy: py(START.y), r: 4, "class": "start" });
    E(plot, "circle", { cx: px(0), cy: py(0), r: 5, "class": "goal" });
    E(svg, "text", { x: px(START.x) + 8, y: py(START.y) - 8, "class": "axis-label" }, "共同起点");
    E(svg, "text", { x: px(0) + 8, y: py(0) - 8, "class": "axis-label" }, "极小点");
    var body = el("optResults");
    while (body.firstChild) body.removeChild(body.firstChild);
    kinds().forEach(function (kind) {
      var q = paths[kind][step], row = document.createElement("tr");
      [LABELS[kind], q.diverged ? "—" : format(q.loss), status(q)].forEach(function (value, index) {
        var cell = document.createElement(index === 0 ? "th" : "td");
        if (index === 0) cell.scope = "row";
        cell.textContent = step === 0 && index === 2 ? "起点" : value;
        row.appendChild(cell);
      });
      body.appendChild(row);
    });
    el("optStat").textContent = "第 " + step + " / " + MAX + " 步";
    el("optProgress").value = step;
    el("optLrVal").textContent = lr.toFixed(2);
    el("optBetaVal").textContent = beta.toFixed(2);
    el("optBeta").disabled = algo !== "all" && algo !== "momentum";
    el("optStep").disabled = step === MAX;
    el("optBack").disabled = step === 0;
    el("optFormula").textContent = "L(x, y) = (x² + " + curvature + "y²) / 2；梯度 = (x, " + curvature + "y)。";
    el("optCaption").textContent = step === 0
      ? "点“单步”比较第一步。再把谷地改成“很狭长”观察 SGD 的振荡；拖动进度可回看任意一步。"
      : kinds().map(function (kind) { var q = paths[kind][step]; return LABELS[kind] + "：" + (q.diverged ? "发散" : "损失 " + format(q.loss)); }).join("；") + "。更改参数会在当前步数重新计算轨迹。";
  }
  function stop() {
    if (timer !== null) clearInterval(timer);
    timer = null;
    el("optRun").textContent = "▶ 自动运行";
  }
  function recompute() {
    stop();
    lr = +el("optLr").value; beta = +el("optBeta").value; curvature = +el("optShape").value;
    paths = {};
    ALGOS.forEach(function (kind) { paths[kind] = simulate(kind, lr, beta, curvature, MAX); });
    render();
  }
  el("optAlgo").addEventListener("change", function (event) { stop(); algo = event.target.value; render(); });
  el("optShape").addEventListener("change", recompute);
  el("optLr").addEventListener("input", recompute);
  el("optBeta").addEventListener("input", recompute);
  el("optProgress").addEventListener("input", function (event) { stop(); step = +event.target.value; render(); });
  el("optRun").addEventListener("click", function () {
    if (timer !== null) { stop(); return; }
    if (step === MAX) step = 0;
    el("optRun").textContent = "⏸ 暂停";
    render();
    timer = setInterval(function () { step++; if (step === MAX) stop(); render(); }, 220);
  });
  el("optStep").addEventListener("click", function () { stop(); step = Math.min(MAX, step + 1); render(); });
  el("optBack").addEventListener("click", function () { stop(); step = Math.max(0, step - 1); render(); });
  el("optReset").addEventListener("click", function () { stop(); step = 0; render(); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) stop(); });
  window.addEventListener("pagehide", stop);
  recompute();
})();
