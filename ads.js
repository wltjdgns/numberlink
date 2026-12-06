// 광고 자리. 메인 화면과 결과 화면에만 두고, 놀이 중인 화면에는 두지 않는다. 자동 광고는 쓰지 않는다.
// SLOTS 에 애드센스 광고 단위 번호를 넣으면 모든 게임에서 켜진다. 비어 있으면 아무것도 그리지 않는다.
(function () {
  var CLIENT = 'ca-pub-7531779285959632';
  var SLOTS = { main: '7034492145', result: '6878579472' };
  var loaded = false;

  function slotFor(place) { return SLOTS[place] || ''; }

  function load() {
    if (loaded) return;
    loaded = true;
    var s = document.createElement('script');
    s.async = true;
    s.crossOrigin = 'anonymous';
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + CLIENT;
    document.head.appendChild(s);
  }

  // el 안에 광고 하나를 넣는다. 번호가 없으면 false 를 돌려주고 el 은 건드리지 않는다.
  function mount(el, place) {
    if (window.__adsPreview) {
      el.textContent = '광고 자리';
      el.style.cssText += ';display:flex;align-items:center;justify-content:center;min-height:100px;border:1px dashed currentColor;opacity:.6;';
      return true;
    }
    var slot = slotFor(place);
    if (!slot) return false;
    load();
    var ins = document.createElement('ins');
    ins.className = 'adsbygoogle';
    ins.style.display = 'block';
    ins.setAttribute('data-ad-client', CLIENT);
    ins.setAttribute('data-ad-slot', slot);
    ins.setAttribute('data-ad-format', 'auto');
    ins.setAttribute('data-full-width-responsive', 'true');
    el.appendChild(ins);
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
    return true;
  }

  var api = { CLIENT: CLIENT, SLOTS: SLOTS, slotFor: slotFor, mount: mount };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  window.JikehoAds = api;

  // <AdSlot place="main" /> 또는 "result". 광고가 없으면 자리도 차지하지 않는다.
  var R = window.React;
  if (!R) return;
  window.AdSlot = function AdSlot(props) {
    var ref = R.useRef(null);
    var on = !!(window.__adsPreview || slotFor(props.place));
    R.useEffect(function () { if (on && ref.current && !ref.current.firstChild) mount(ref.current, props.place); }, [on]);
    if (!on) return null;
    return R.createElement('div', { ref: ref, 'data-ad': props.place, style: Object.assign({ width: '100%', minHeight: 50, overflow: 'hidden' }, props.style || {}) });
  };
})();
