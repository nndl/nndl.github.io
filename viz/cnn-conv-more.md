---
layout: default
title: 转置卷积与空洞卷积实验台
description: "逐步观察转置卷积如何把输入贡献散射到大图，以及空洞卷积如何扩大感受野。"
permalink: /viz/cnn-conv-more/
redirect_from:
  - /v/cnn-conv-more/
---

<style>
.convmore .cm-controls { display:flex; flex-wrap:wrap; gap:12px 20px; align-items:center; }
.convmore .cm-field { display:flex; align-items:center; gap:8px; font-size:.9rem; }
.convmore .cm-presets { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-top:14px; font-size:.86rem; color:var(--color-text-muted); }
.convmore .cm-presets button { padding:5px 10px; border:1px solid var(--color-border-strong); border-radius:999px; background:var(--color-bg-pure); color:var(--color-text-soft); cursor:pointer; }
.convmore .cm-presets button:hover, .convmore .cm-presets button:focus-visible { border-color:var(--color-accent); color:var(--color-accent); }
.convmore .cm-grids { display:grid; grid-template-columns:1fr .65fr 1fr; align-items:start; gap:20px; }
.convmore figure { margin:0; min-width:0; text-align:center; }
.convmore figcaption { font-weight:600; margin-bottom:12px; }
.convmore .cm-plot { display:block; width:100%; height:auto; margin:0 auto; }
.convmore .cm-size { margin:10px 0 0; font-size:.82rem; color:var(--color-text-muted); }
/* Match 神经网络与深度学习2/mytikz-networks.sty: amber is the base/data role and blue is the active role. */
.convmore .cm-cell { fill:#fdf7ec; stroke:#c89a52; stroke-width:1; }
.convmore .cm-pad { fill:#f7f5f1; stroke:#c9c5bc; }
.convmore .cm-active { fill:#edf2f9; stroke:#4977a6; stroke-width:2; }
.convmore .cm-kernel-cell { fill:#edf2f9; stroke:#4977a6; stroke-width:1.5; }
.convmore .cm-hole { fill:#f7f5f1; stroke:#c9c5bc; stroke-dasharray:2 2; }
.convmore .cm-output-cell { fill:#fdf7ec; stroke:#c89a52; }
.convmore .cm-output-ready { fill:#fdf7ec; stroke:#c89a52; }
.convmore .cm-output-active { fill:#edf2f9; stroke:#4977a6; stroke-width:1.5; }
.convmore .cm-current { fill:#fdf7ec; stroke:#4977a6; stroke-width:2.5; }
.convmore .cm-value { font:11px var(--font-mono); fill:var(--color-text); text-anchor:middle; dominant-baseline:central; }
.convmore .cm-window { fill:none; stroke:#4977a6; stroke-width:2.5; stroke-dasharray:5 3; }
.convmore .cm-formula { margin:16px 0 0; color:var(--color-text-soft); font-size:.9rem; }
.convmore .cm-equation { overflow-wrap:anywhere; font-family:var(--font-mono); font-size:.82rem; line-height:1.9; }
.convmore .cm-progress { display:flex; align-items:center; gap:12px; width:100%; }
.convmore .cm-progress input { flex:1; min-width:0; }
.convmore button:disabled { opacity:.45; cursor:default; }
@media(max-width:660px) {
  .convmore .cm-grids { grid-template-columns:1fr; gap:24px; }
  .convmore .cm-field { flex:1 1 40%; flex-wrap:wrap; }
}
</style>

<a class="viz-back" href="{{ '/viz/' | relative_url }}">可视化资源</a>

# 转置卷积与空洞卷积实验台

这两个操作都可以看成“改变卷积窗口怎样取数”。转置卷积把低分辨率输入的贡献散射回更大的输出网格；空洞卷积保持参数数量不变，却让 3 × 3 核看到更大的范围。

<section class="convmore vizui" id="convmore">
  <h2>一、转置卷积：逐个输入单元散射</h2>
  <p class="vizui__lead">转置卷积不是普通卷积的逆运算。每次选中一个输入单元，把它乘以整张卷积核，再按步长放到输出网格上；不同输入单元的贡献会在输出处相加。</p>
  <div class="vizui-panel" id="transposedPanel">
    <div class="cm-controls">
      <span class="cm-field"><label for="tcKernel">卷积核</label><select id="tcKernel" class="vizui-pill"><option value="edge">边缘核</option><option value="smooth">平滑核</option><option value="sharp">锐化核</option></select></span>
      <span class="cm-field"><label for="tcStride">步长 s</label><select id="tcStride" class="vizui-pill"><option value="1">1</option><option value="2">2</option></select></span>
      <span class="cm-field"><label for="tcPad">填充 p</label><select id="tcPad" class="vizui-pill"><option value="0">0</option><option value="1">1</option><option value="2">2</option></select></span>
    </div>
    <p class="cm-formula" id="tcFormula"></p>
    <div class="cm-presets" aria-label="转置卷积参数预设">
      <span>快速开始：</span>
      <button type="button" data-tc-preset="stride1">s = 1：5 × 5</button>
      <button type="button" data-tc-preset="stride2">s = 2：7 × 7</button>
      <button type="button" data-tc-preset="same">保持输入大小</button>
    </div>
  </div>
  <div class="vizui-panel">
    <div class="vizui-bar">
      <button class="vizui-btn vizui-btn--go" id="tcRun" type="button">▶ 自动散射</button>
      <button class="vizui-btn" id="tcBack" type="button">上一步</button>
      <button class="vizui-btn" id="tcStep" type="button">单步</button>
      <button class="vizui-btn" id="tcReset" type="button">重置</button>
      <span class="vizui-pill" id="tcStat">已散射 0 / 9</span>
      <span class="cm-progress"><label for="tcProgress">回看进度</label><input id="tcProgress" type="range" min="0" max="9" step="1" value="0"><output id="tcProgressValue" for="tcProgress">0 / 9</output></span>
    </div>
  </div>
  <div class="vizui-panel">
    <div class="cm-grids">
      <figure><figcaption>① 低分辨率输入 Z</figcaption><svg class="cm-plot" id="tcInput" role="img" aria-label="转置卷积输入单元"></svg><p class="cm-size">3 × 3 输入；蓝框是本步处理的单元</p></figure>
      <figure><figcaption>② 核权重 K</figcaption><svg class="cm-plot" id="tcKernelPlot" role="img" aria-label="转置卷积核权重"></svg><p class="cm-size">每个输入单元都使用同一组权重</p></figure>
      <figure><figcaption>③ 累加后的输出 Y</figcaption><svg class="cm-plot" id="tcOutput" role="img" aria-label="转置卷积输出"></svg><p class="cm-size" id="tcOutputSize"></p><p class="cm-size"><span style="color:#c89a52">米色格</span> 输出　<span style="color:#4977a6">蓝格</span> 当前贡献　<span style="color:#4977a6">蓝框</span> 当前输入 / 输出</p></figure>
    </div>
  </div>
  <div class="vizui-caption" id="tcCaption" aria-live="polite"></div>
  <details class="vizui-panel" open><summary>当前散射的乘加过程</summary><p class="cm-equation" id="tcCalculation"></p></details>

  <h2>二、空洞卷积：扩大感受野，不增加参数</h2>
  <p class="vizui__lead">卷积核仍然只有 3 × 3 的 9 个参数，但在相邻权重之间跳过一些输入位置。膨胀率 d 越大，有效感受野越宽；灰色格是窗口中的空洞，不参与乘加。</p>
  <div class="vizui-panel" id="dilatedPanel">
    <div class="cm-controls">
      <span class="cm-field"><label for="dcKernel">卷积核</label><select id="dcKernel" class="vizui-pill"><option value="edge">边缘核</option><option value="smooth">平滑核</option><option value="vertical">竖直边缘</option></select></span>
      <span class="cm-field"><label for="dcDilation">膨胀率 d</label><select id="dcDilation" class="vizui-pill"><option value="1">1</option><option value="2">2</option><option value="3">3</option></select></span>
      <span class="cm-field"><label for="dcStride">步长 s</label><select id="dcStride" class="vizui-pill"><option value="1">1</option><option value="2">2</option></select></span>
      <span class="cm-field"><label for="dcPad">填充 p</label><select id="dcPad" class="vizui-pill"><option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="3">3</option></select></span>
    </div>
    <p class="cm-formula" id="dcFormula"></p>
    <div class="cm-presets" aria-label="空洞卷积参数预设">
      <span>快速开始：</span>
      <button type="button" data-dc-preset="valid">Valid：d = 1</button>
      <button type="button" data-dc-preset="dilate2">d = 2：扩大感受野</button>
      <button type="button" data-dc-preset="same">Same：d = 2</button>
    </div>
  </div>
  <div class="vizui-panel">
    <div class="vizui-bar">
      <button class="vizui-btn vizui-btn--go" id="dcRun" type="button">▶ 自动滑动</button>
      <button class="vizui-btn" id="dcBack" type="button">上一步</button>
      <button class="vizui-btn" id="dcStep" type="button">单步</button>
      <button class="vizui-btn" id="dcReset" type="button">重置</button>
      <span class="vizui-pill" id="dcStat">已计算 0 / 25</span>
      <span class="cm-progress"><label for="dcProgress">回看进度</label><input id="dcProgress" type="range" min="0" max="25" step="1" value="0"><output id="dcProgressValue" for="dcProgress">0 / 25</output></span>
    </div>
  </div>
  <div class="vizui-panel">
    <div class="cm-grids">
      <figure><figcaption>① 输入图 X</figcaption><svg class="cm-plot" id="dcInput" role="img" aria-label="空洞卷积输入与有效感受野"></svg><p class="cm-size" id="dcInputSize"></p></figure>
      <figure><figcaption>② 核权重 K</figcaption><svg class="cm-plot" id="dcKernelPlot" role="img" aria-label="空洞卷积核权重"></svg><p class="cm-size">始终只有 3 × 3 = 9 个参数</p></figure>
      <figure><figcaption>③ 输出特征图 Y</figcaption><svg class="cm-plot" id="dcOutput" role="img" aria-label="空洞卷积输出特征图"></svg><p class="cm-size" id="dcOutputSize"></p><p class="cm-size"><span style="color:#c89a52">米色格</span> 输出　<span style="color:#4977a6">蓝格</span> 参与乘加　<span style="color:#4977a6">蓝框</span> 当前输出</p></figure>
    </div>
  </div>
  <div class="vizui-caption" id="dcCaption" aria-live="polite"></div>
  <details class="vizui-panel" open><summary>当前输出格的乘加过程</summary><p class="cm-equation" id="dcCalculation"></p></details>

  <div class="vizui-why">
    <div class="card" style="--wc:var(--color-accent)"><b>转置卷积不是“撤销”卷积</b><p>它是线性映射的转置：把每个低分辨率输入单元的贡献写回大网格，重叠位置相加。</p></div>
    <div class="card" style="--wc:var(--color-gold)"><b>空洞卷积只改变取样间隔</b><p>d = 2 的 3 × 3 核覆盖 5 × 5 的范围，参数仍是 9 个；这是扩大感受野的低成本方法。</p></div>
    <div class="card" style="--wc:var(--color-forest)"><b>先看公式，再看图</b><p>有效核大小为 k + (k − 1)(d − 1)，输出尺寸还要同时考虑填充和步长。</p></div>
  </div>
  <p class="cm-size">页面中的数值示例与书中图例采用同一套浅米色 / 浅蓝色语义。下方保留原始动画，便于对照来源。</p>
</section>

<details class="viz-attr">
  <summary>原始动画与来源</summary>
  <p>原始 GIF：<a href="{{ '/viz/cnn-no_padding_no_strides.gif' | relative_url }}">标准卷积 s=1</a> · <a href="{{ '/viz/cnn-no_padding_strides.gif' | relative_url }}">标准卷积 s=2</a> · <a href="{{ '/viz/cnn-no_padding_no_strides_transposed.gif' | relative_url }}">转置卷积 s=1</a> · <a href="{{ '/viz/cnn-no_padding_strides_transposed.gif' | relative_url }}">转置卷积 s=2</a> · <a href="{{ '/viz/cnn-dilation-in_7_out_3.gif' | relative_url }}">空洞卷积 d=1</a> · <a href="{{ '/viz/cnn-dilation.gif' | relative_url }}">空洞卷积 d=2</a>。</p>
  <p>动画修改自 Vincent Dumoulin、Francesco Visin 的 <a href="https://arxiv.org/abs/1603.07285">A guide to convolution arithmetic for deep learning</a>，素材来自 <a href="https://github.com/vdumoulin/conv_arithmetic">vdumoulin/conv_arithmetic</a>（MIT）。</p>
</details>

<script src="{{ '/assets/js/conv-more-lab.js' | relative_url }}" defer></script>
