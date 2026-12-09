/* 图标库：Lucide 子集（ISC 许可），自托管内联 SVG。
   不挂 CDN，file:// 直开也能渲染；图标名与 lucide-react 一致，
   迁移到 Next.js 时同名的 React 组件可直接替换。 */
(function (global) {
  var PATHS = {
    'arrow-up': ['m5 12 7-7 7 7', 'M12 19V5'],
    'arrow-left': ['m12 19-7-7 7-7', 'M19 12H5'],
    'plus': ['M5 12h14', 'M12 5v14'],
    'link': ['M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71', 'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71'],
    'download': ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'M7 10l5 5 5-5', 'M12 15V3'],
    'check': ['M20 6 9 17l-5-5']
  };

  var NS = 'http://www.w3.org/2000/svg';

  function svg(name, opts) {
    var paths = PATHS[name];
    if (!paths) return null;
    opts = opts || {};

    var node = document.createElementNS(NS, 'svg');
    node.setAttribute('viewBox', '0 0 24 24');
    node.setAttribute('width', opts.size || 16);
    node.setAttribute('height', opts.size || 16);
    node.setAttribute('fill', 'none');
    node.setAttribute('stroke', 'currentColor');
    node.setAttribute('stroke-width', opts.stroke || 2);
    node.setAttribute('stroke-linecap', 'round');
    node.setAttribute('stroke-linejoin', 'round');
    node.setAttribute('aria-hidden', 'true');
    node.setAttribute('focusable', 'false');
    node.setAttribute('class', 'icon' + (opts.className ? ' ' + opts.className : ''));

    paths.forEach(function (d) {
      var p = document.createElementNS(NS, 'path');
      p.setAttribute('d', d);
      node.appendChild(p);
    });
    return node;
  }

  global.Icons = { names: Object.keys(PATHS), svg: svg };
})(window);
