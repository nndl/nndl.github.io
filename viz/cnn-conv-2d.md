---
layout: default
title: 二维卷积实验台
description: "改变卷积核、填充和步长，逐格计算输出，核对每次乘加与特征图尺寸。"
permalink: /viz/cnn-conv-2d/
redirect_from:
  - /v/cnn-conv-2d/
---

<style>
.convlab .conv-controls { display:flex; flex-wrap:wrap; gap:12px 20px; align-items:center; }
.convlab .conv-field { display:flex; align-items:center; gap:8px; font-size:.9rem; }
.convlab .conv-grids { display:grid; grid-template-columns:1fr .65fr 1fr; align-items:start; gap:20px; }
.convlab figure { margin:0; min-width:0; text-align:center; }
.convlab figcaption { font-weight:600; margin-bottom:12px; }
.convlab .conv-plot { display:block; width:100%; height:auto; margin:0 auto; }
.convlab .conv-size { margin:10px 0 0; font-size:.82rem; color:var(--color-text-muted); }
/* Match 神经网络与深度学习2/mytikz-networks.sty: nnlinear = amber base, nndata = blue active. */
.convlab .conv-cell { fill:#fdf7ec; stroke:#c89a52; stroke-width:1; }
.convlab .conv-pad { fill:#f7f5f1; stroke:#c9c5bc; }
.convlab .conv-input-active { fill:#edf2f9; stroke:#4977a6; stroke-width:2; }
.convlab .conv-kernel-cell { fill:#edf2f9; stroke:#4977a6; stroke-width:1.5; }
.convlab .conv-output-cell { fill:#fdf7ec; stroke:#c89a52; }
.convlab .conv-done { fill:#fdf7ec; stroke:#c89a52; }
.convlab .conv-current { fill:#fdf7ec; stroke:#4977a6; stroke-width:2.5; }
.convlab .conv-value { font:11px var(--font-mono); fill:var(--color-text); text-anchor:middle; dominant-baseline:central; }
.convlab .conv-window { fill:none; stroke:#4977a6; stroke-width:2.5; stroke-dasharray:5 3; }
.convlab .conv-progress { display:flex; align-items:center; gap:12px; width:100%; }
.convlab .conv-progress input { flex:1; min-width:0; }
.convlab .conv-presets { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-top:14px; font-size:.86rem; color:var(--color-text-muted); }
.convlab .conv-presets button { padding:5px 10px; border:1px solid var(--color-border-strong); border-radius:999px; background:var(--color-bg-pure); color:var(--color-text-soft); cursor:pointer; }
.convlab .conv-presets button:hover, .convlab .conv-presets button:focus-visible { border-color:var(--color-accent); color:var(--color-accent); }
.convlab .conv-equation { overflow-wrap:anywhere; font-family:var(--font-mono); font-size:.85rem; line-height:1.9; }
.convlab .conv-formula { margin:18px 0 0; color:var(--color-text-soft); font-size:.9rem; }
.convlab button:disabled { opacity:.45; cursor:default; }
@media(max-width:660px) {
  .convlab .conv-grids { grid-template-columns:1fr; gap:24px; }
  .convlab .conv-field { flex:1 1 40%; flex-wrap:wrap; }
}
</style>

<a class="viz-back" href="{{ '/viz/' | relative_url }}">可视化资源</a>

# 二维卷积实验台

一个输出格子是怎样算出来的？将窗口里的数与卷积核逐元素相乘，再把乘积相加。改变填充和步长，观察窗口覆盖的位置与输出尺寸怎样一起变化。

<section class="convlab vizui" id="convlab">
  <p class="vizui__lead">输入是固定的 7 × 7 数值图。虚线框标出当前窗口；输出边框与下方乘加式对应同一个位置。修改参数后从第一格重新计算。</p>
  <div class="vizui-panel">
    <div class="conv-controls">
      <span class="conv-field"><label for="convKernel">卷积核</label><select id="convKernel" class="vizui-pill"><option value="edge">边缘检测</option><option value="blur">平均模糊</option><option value="vertical">竖直边缘</option></select></span>
      <span class="conv-field"><label for="convSize">核大小 m</label><select id="convSize" class="vizui-pill"><option value="3">3 × 3</option><option value="5">5 × 5</option></select></span>
      <span class="conv-field"><label for="convPad">填充 p</label><select id="convPad" class="vizui-pill"><option value="0">0</option><option value="1">1</option><option value="2">2</option></select></span>
      <span class="conv-field"><label for="convStride">步长 s</label><select id="convStride" class="vizui-pill"><option value="1">1</option><option value="2">2</option></select></span>
    </div>
    <p class="conv-formula" id="convFormula"></p>
    <div class="conv-presets" aria-label="常用卷积参数预设">
      <span>快速开始：</span>
      <button type="button" data-conv-preset="valid">Valid：不填充</button>
      <button type="button" data-conv-preset="same">Same：保持尺寸</button>
      <button type="button" data-conv-preset="downsample">步长 2：降采样</button>
    </div>
  </div>
  <div class="vizui-panel">
    <div class="vizui-bar">
      <button class="vizui-btn vizui-btn--go" id="convRun" type="button">▶ 自动运行</button>
      <button class="vizui-btn" id="convBack" type="button">上一步</button>
      <button class="vizui-btn" id="convStep" type="button">单步</button>
      <button class="vizui-btn" id="convReset" type="button">重置</button>
      <span class="vizui-pill" id="convStat">已计算 0 / 25</span>
      <span class="conv-progress"><label for="convProgress">回看进度</label><input id="convProgress" type="range" min="0" max="25" step="1" value="0"><output id="convProgressValue" for="convProgress">0 / 25</output></span>
    </div>
  </div>
  <div class="vizui-panel">
    <div class="conv-grids">
      <figure><figcaption>① 输入窗口 X</figcaption><svg class="conv-plot" id="convInput" role="img" aria-label="输入与当前窗口"></svg><p class="conv-size" id="convInputSize"></p><p class="conv-size" id="convWindowPosition"></p></figure>
      <figure><figcaption>② 核权重 K</figcaption><svg class="conv-plot" id="convKernelPlot" role="img" aria-label="卷积核数值"></svg><p class="conv-size">对应相乘后求和</p></figure>
      <figure><figcaption>③ 输出特征图 Y</figcaption><svg class="conv-plot" id="convOutput" role="img" aria-label="已计算的输出特征图"></svg><p class="conv-size" id="convOutputSize"></p><p class="conv-size"><span style="color:#c89a52">米色格</span> 输入 / 输出　<span style="color:#4977a6">蓝格 / 蓝框</span> 当前窗口、卷积核、当前输出</p></figure>
    </div>
  </div>
  <div class="vizui-caption" id="convCaption" aria-live="polite"></div>
  <details class="vizui-panel" open>
    <summary>当前格子的乘加过程</summary>
    <p class="conv-equation" id="convCalculation"></p>
  </details>
  <div class="vizui-why">
    <div class="card" style="--wc:var(--color-accent)"><b>试一试：保持尺寸</b><p>核大小选 3，步长选 1，将填充从 0 改为 1。输出从 5 × 5 变成 7 × 7，与原输入同大。</p></div>
    <div class="card" style="--wc:var(--color-forest)"><b>试一试：跳着取窗口</b><p>把步长改成 2，逐步观察窗口如何跨过一格，以及尺寸公式为什么需要向下取整。</p></div>
    <div class="card" style="--wc:var(--color-gold)"><b>试一试：平均与边缘</b><p>平均核把附近像素混合；边缘核包含负权重，输出也可以为负。这里展示激活函数之前的数值。</p></div>
  </div>
  <p class="conv-size">采用深度学习中的卷积约定：核不翻转（数学上是互相关），偏置为 0。核权重为手工示例，计算使用完整精度，非整数结果显示到两位小数。</p>
  <noscript><p>交互计算需要启用 JavaScript；下方仍可打开原始动画。</p></noscript>
</section>

<details class="viz-attr">
  <summary>原始动画与来源</summary>
  <p>原始 GIF：<a href="{{ '/viz/cnn-in_5_out_3_p_0_s_0.gif' | relative_url }}">无填充、步长 1</a> · <a href="{{ '/viz/cnn-in_5_out_4_p_2_s_2.gif' | relative_url }}">填充 2、步长 2</a> · <a href="{{ '/viz/cnn-in_3_out_5.gif' | relative_url }}">填充扩大输出</a> · <a href="{{ '/viz/cnn-in_9_out_5.gif' | relative_url }}">5 × 5 卷积核</a>。</p>
  <p>动画修改自 Vincent Dumoulin、Francesco Visin 的 <a href="https://arxiv.org/abs/1603.07285">A guide to convolution arithmetic for deep learning</a>，素材来自 <a href="https://github.com/vdumoulin/conv_arithmetic">vdumoulin/conv_arithmetic</a>（MIT）。上方实验用本页数值重新计算。</p>
</details>

<script src="{{ '/assets/js/convolution-lab.js' | relative_url }}" defer></script>
