---
layout: default
title: 优化算法实验台
description: "在同一损失面上比较 SGD、Momentum 和 Adam，改变学习率和谷地形状，逐步观察收敛、振荡与发散。"
permalink: /viz/optimizers/
redirect_from:
  - /v/optimizers/
---

<style>
.optlab .opt-controls { display:flex; flex-wrap:wrap; gap:14px 22px; }
.optlab .opt-legend { display:flex; flex-wrap:wrap; gap:12px 20px; margin:0 0 12px; font-size:.86rem; }
.optlab .opt-legend span { display:flex; align-items:center; gap:6px; }
.optlab .opt-legend i { width:24px; border-top:3px solid var(--color-accent); }
.optlab .opt-legend .momentum i { border-color:var(--color-forest); border-top-style:dashed; }
.optlab .opt-legend .adam i { border-color:var(--color-gold); border-top-style:dotted; }
.optlab .plot { width:100%; height:auto; display:block; }
.optlab .contour { fill:none; stroke:var(--color-border-strong); stroke-width:1; }
.optlab .axis { stroke:var(--color-text-muted); stroke-width:1; }
.optlab .gridline { stroke:var(--color-border); stroke-width:1; opacity:.4; }
.optlab .axis-label { font:12px var(--font-sans); fill:var(--color-text-muted); }
.optlab .path { fill:none; stroke-width:2.5; stroke-linejoin:round; }
.optlab .path.sgd { stroke:var(--color-accent); }
.optlab .path.momentum { stroke:var(--color-forest); stroke-dasharray:7 3; }
.optlab .path.adam { stroke:var(--color-gold); stroke-dasharray:2 3; }
.optlab .dot { stroke:var(--color-bg-pure); stroke-width:1.5; }
.optlab .dot.sgd { fill:var(--color-accent); }
.optlab .dot.momentum { fill:var(--color-forest); }
.optlab .dot.adam { fill:var(--color-gold); }
.optlab .start { fill:var(--color-text-muted); }
.optlab .goal { fill:var(--color-bg-pure); stroke:var(--color-text); stroke-width:1.5; }
.optlab .opt-progress { display:flex; align-items:center; gap:12px; width:100%; }
.optlab .opt-progress input { flex:1; min-width:0; }
.optlab .opt-note { color:var(--color-text-muted); font-size:.86rem; }
.optlab .opt-results { width:100%; margin:16px 0 0; border-collapse:collapse; font-size:.9rem; }
.optlab .opt-results th,.optlab .opt-results td { padding:8px 10px; text-align:left; border-bottom:1px solid var(--color-border); }
.optlab button:disabled { opacity:.45; cursor:default; }
</style>

<a class="viz-back" href="{{ '/viz/' | relative_url }}">可视化资源</a>

# 优化算法实验台

同一个起点、同一个损失函数，不同更新规则会走出怎样的轨迹？改变谷地形状、学习率和动量，在同一步比较三种算法的实际损失。

<section class="optlab vizui" id="optlab">
  <p class="vizui__lead">先单步比较第一步，再切换谷地形状。所有算法共用学习率；这有助于隔离更新规则的差别，但不代表它们各自调参后的最佳表现。</p>
  <div class="vizui-panel">
    <div class="opt-controls">
      <span class="vizui-field"><label for="optAlgo">显示轨迹</label><select id="optAlgo" class="vizui-pill"><option value="all">三种一起</option><option value="sgd">SGD</option><option value="momentum">Momentum</option><option value="adam">Adam</option></select></span>
      <span class="vizui-field"><label for="optShape">谷地形状</label><select id="optShape" class="vizui-pill"><option value="1">均匀（κ = 1）</option><option value="10" selected>狭长（κ = 10）</option><option value="40">很狭长（κ = 40）</option></select></span>
      <span class="vizui-field"><label for="optLr">学习率</label><input type="range" id="optLr" min="0.01" max="0.3" step="0.01" value="0.12" style="width:130px"><output id="optLrVal" for="optLr">0.12</output></span>
      <span class="vizui-field"><label for="optBeta">Momentum β</label><input type="range" id="optBeta" min="0" max="0.95" step="0.05" value="0.85" style="width:120px"><output id="optBetaVal" for="optBeta">0.85</output></span>
    </div>
    <p class="opt-note" id="optFormula"></p>
  </div>
  <div class="vizui-panel">
    <div class="vizui-bar">
      <button class="vizui-btn vizui-btn--go" id="optRun" type="button">▶ 自动运行</button>
      <button class="vizui-btn" id="optBack" type="button">上一步</button>
      <button class="vizui-btn" id="optStep" type="button">单步</button>
      <button class="vizui-btn" id="optReset" type="button">重置</button>
      <span class="vizui-pill" id="optStat">第 0 / 90 步</span>
      <span class="opt-progress"><label for="optProgress">回看进度</label><input id="optProgress" type="range" min="0" max="90" step="1" value="0"></span>
    </div>
  </div>
  <div class="vizui-panel">
    <div class="opt-legend" aria-label="轨迹图例"><span class="sgd"><i aria-hidden="true"></i>SGD 实线</span><span class="momentum"><i aria-hidden="true"></i>Momentum 虚线</span><span class="adam"><i aria-hidden="true"></i>Adam 点线</span></div>
    <svg class="plot" id="optPlot" viewBox="0 0 560 340" role="img" aria-label="损失等高线与三种优化器轨迹"></svg>
    <table class="opt-results"><caption>当前步的计算结果</caption><thead><tr><th scope="col">算法</th><th scope="col">损失 L</th><th scope="col">状态</th></tr></thead><tbody id="optResults"></tbody></table>
  </div>
  <div class="vizui-caption" id="optCaption" aria-live="polite"></div>
  <div class="vizui-why">
    <div class="card" style="--wc:var(--color-accent)"><b>SGD：沿负梯度前进</b><p>这里使用精确梯度，没有采样噪声。谷地越狭长，陡峭方向对学习率的限制越严格。</p></div>
    <div class="card" style="--wc:var(--color-forest)"><b>Momentum：累积历史方向</b><p>β = 0 时与本页 SGD 完全重合。增大 β 可以加速，也可能带来过冲；观察轨迹再判断。</p></div>
    <div class="card" style="--wc:var(--color-gold)"><b>Adam：按坐标缩放更新</b><p>使用一阶、二阶矩估计及偏差修正。固定 β₁ = 0.9、β₂ = 0.999；上方 β 滑块只控制 Momentum。</p></div>
  </div>
  <p class="opt-note">这是二维确定性函数上的机制演示。轨迹离开画面时仍继续计算，不会被截回边界；参数范数超过 10⁶ 时标为发散并停止该条轨迹。</p>
  <noscript><p>交互计算需要启用 JavaScript；下方仍可打开原始动画。</p></noscript>
</section>

<details class="viz-attr">
  <summary>原始动画</summary>
  <p>原始三维演示：<a href="{{ '/viz/opt-3d.gif' | relative_url }}">GIF 版本</a> · <a href="{{ '/viz/opt-3d.mov' | relative_url }}">视频版本</a>。上方实验使用明确给出的二维损失函数重新计算，便于核对每一步。</p>
</details>

## 延伸阅读

<div class="resource-grid">
  <a class="resource-card" href="https://distill.pub/2017/momentum/" target="_blank" rel="noopener"><h3>Why Momentum Really Works ↗</h3><p>从凸优化的角度解释动量为什么有效。</p></a>
  <a class="resource-card" href="https://www.ruder.io/optimizing-gradient-descent/" target="_blank" rel="noopener"><h3>梯度下降综述 ↗</h3><p>梳理常见梯度优化方法。</p></a>
</div>

<script src="{{ '/assets/js/optimizer-lab.js' | relative_url }}" defer></script>
