(function(){
  var td=document.getElementById('toc-details');
  if(td&&window.matchMedia&&window.matchMedia('(min-width: 901px)').matches)td.open=true;
  var links=[].slice.call(document.querySelectorAll('.hub-toc a'));
  var secs=links.map(function(a){var h=a.getAttribute('href');return h?document.querySelector(h):null;});
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){
      es.forEach(function(e){
        if(!e.isIntersecting) return;
        links.forEach(function(a){a.classList.toggle('on',a.getAttribute('href')==='#'+e.target.id);});
      });
    },{rootMargin:'-20% 0px -70% 0px'});
    secs.forEach(function(s){if(s)io.observe(s);});
  }
})();

(function(){
  /* 页面标题 + 图片 alt 随语言切换；正文/图注由 CSS 显隐双语 span 完成。 */
  function apply(){
    var en = (document.documentElement.getAttribute('data-nc-lang') === 'en'
              || document.documentElement.getAttribute('lang') === 'en');
    var t = document.querySelector('title');
    if (t) t.textContent = en ? (t.getAttribute('data-en') || t.textContent)
                              : (t.getAttribute('data-zh') || t.textContent);
    [].slice.call(document.querySelectorAll('img[data-alt-en]')).forEach(function(img){
      var base = img.getAttribute('data-alt-base') || img.getAttribute('alt') || '';
      if (!img.getAttribute('data-alt-base')) img.setAttribute('data-alt-base', base);
      img.setAttribute('alt', en ? (img.getAttribute('data-alt-en') || base) : base);
      var enSrc = img.getAttribute('data-src-en');
      if (enSrc) {
        var zhSrc = img.getAttribute('data-src-zh');
        if (!zhSrc) { zhSrc = img.getAttribute('src') || ''; img.setAttribute('data-src-zh', zhSrc); }
        img.setAttribute('src', en ? enSrc : zhSrc);
        var pic = img.closest ? img.closest('picture') : null;
        if (pic) {
          var s = pic.querySelector('source');
          if (s) {
            var zhSet = s.getAttribute('data-srcset-zh');
            if (!zhSet) { zhSet = s.getAttribute('srcset') || ''; s.setAttribute('data-srcset-zh', zhSet); }
            var enSet = s.getAttribute('data-srcset-en') || enSrc;
            s.setAttribute('srcset', en ? enSet : zhSet);
          }
        }
        var a = img.closest ? img.closest('a.fig-link') : null;
        if (a) {
          var enHref = a.getAttribute('data-href-en');
          if (enHref) {
            var zhHref = a.getAttribute('data-href-zh');
            if (!zhHref) { zhHref = a.getAttribute('href') || ''; a.setAttribute('data-href-zh', zhHref); }
            a.setAttribute('href', en ? enHref : zhHref);
          }
        }
      }
    });
  }
  document.addEventListener('ncn:lang', apply);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply); else apply();
})();
