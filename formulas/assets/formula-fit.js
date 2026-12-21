/* 公式按容器宽度自适应缩放：手机 390px 下不再裁切长公式。
   通过在公式容器上设置 --fml-fit（配合 main.css 的 .katex { zoom: var(--fml-fit, 1) }），
   比横向滚动更直观；极端超长公式最低缩到 0.5 倍，仍可横向滚动查看。 */
(function () {
  var boxes = null;
  /* 量公式真实内容宽度：KaTeX 的 .katex / .katex-html 都是占满容器的块，
   scrollWidth 量不到居中溢出的内容；逐个读取行内 .katex-base 的包围盒取并集。 */
  function contentWidth(k) {
    var bases = k.querySelectorAll('.katex-base');
    if (!bases.length) return k.getBoundingClientRect().width;
    var minL = Infinity, maxR = -Infinity;
    for (var i = 0; i < bases.length; i++) {
      var r = bases[i].getBoundingClientRect();
      if (r.width <= 0) continue;
      if (r.left < minL) minL = r.left;
      if (r.right > maxR) maxR = r.right;
    }
    return maxR > minL ? maxR - minL : 0;
  }
  function fitBox(box) {
    var k = box.querySelector('.katex-display > .katex') || box.querySelector('.katex');
    if (!k) return;
    box.style.setProperty('--fml-fit', '1');
    var cs = window.getComputedStyle(box);
    var pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0;
    var avail = box.clientWidth - pl - pr;
    if (avail <= 0) return;
    var w = contentWidth(k);
    if (w > avail + 1) {
      var z = Math.max(0.45, Math.min(1, (avail / w) * 0.98));
      box.style.setProperty('--fml-fit', z.toFixed(3));
    }
  }
  function fitAll() {
    if (!boxes) boxes = document.querySelectorAll('.fml-list-formula,.fml-formula');
    for (var i = 0; i < boxes.length; i++) fitBox(boxes[i]);
  }
  var timer = null;
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(fitAll, 80);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fitAll);
  else fitAll();
  window.addEventListener('load', fitAll);
  window.addEventListener('resize', schedule);
  if (window.ResizeObserver) {
    try {
      var ro = new ResizeObserver(schedule);
      if (!boxes) boxes = document.querySelectorAll('.fml-list-formula,.fml-formula');
      for (var j = 0; j < boxes.length; j++) ro.observe(boxes[j]);
    } catch (e) {}
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);
})();