// Menus use the same controls and handlers as touch and keyboard. The atlas
// canvas is also a focus target so the controller can select any point on it.
const screens = {
  home: '#home', cutting:'#cuttingRoom', scene: '#scene', atlas: '#atlas', radio: '#fieldRadio',
  photo: '#viewfinder', journal: '#watchJournal', directory: '#cityDirectory',
  floorplan: '.publicVenue:not([hidden]) .floorSheet', arcade: '.mall-arcade'
};
const defaults = {
  home: '#story', cutting:'[data-default]', scene: '#next', atlas: '#bigmap', radio: '#radioSend',
  photo: '#shutter', journal: '#watchContent button', directory: 'select',
  floorplan: '.wingSelect', arcade: '.cabtap'
};
const controlSelector = 'button, select, a[href], #bigmap';
const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
const enabled = el => el && !el.disabled && !el.closest('[hidden]');

export function createGamepadUI({back,pickMap,panMap,lookPhoto}) {
  let screen = '', root = null, focused = null, lastIndex = -1, pageTitle = '';
  let places = false, cursor = null, cursorX = .5, cursorY = .5;

  function reset() {
    focused?.classList.remove('pad-focused');
    if (cursor) cursor.hidden = true;
    screen = ''; root = null; focused = null; lastIndex = -1; pageTitle = '';
  }
  function focus(el,scroll = false) {
    if (focused !== el) focused?.classList.remove('pad-focused');
    focused = el || null;
    if (!el) return;
    if (el.id === 'bigmap') el.tabIndex = -1;
    el.classList.add('pad-focused');
    el.focus({preventScroll:true});
    if (scroll) el.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function targets() {
    const scope = places && screen === 'atlas' ? root.querySelector('#mapPlaces') : root;
    const controls = Array.from(scope.querySelectorAll(controlSelector)).filter(enabled);
    if (screen === 'scene') {
      const replies=controls.filter(el=>el.dataset?.reply);
      if(replies.length)return replies;
    }
    if (screen !== 'atlas' || places) return controls;
    // The first D-pad step from the map reaches Places, followed by the toolbar.
    const canvas = root.querySelector('#bigmap');
    return [canvas,...controls.filter(el => el !== canvas)];
  }
  function setContext(next) {
    const changed = next !== screen;
    if (changed) {
      reset(); screen = next;
      if (screen === 'atlas') { cursorX = .5; cursorY = .5; }
    }
    if (!root || !root.isConnected) root = document.querySelector(screens[next] || '#menu');
    if (!root || root.hidden) return false;
    const drawer = screen === 'atlas' && !root.querySelector('#mapPlaces').hidden;
    const title = root.querySelector('#menuTitle,#watchTitle,.cutHead h2')?.textContent || '';
    if (!changed && drawer === places && focused?.isConnected && enabled(focused) && root.contains(focused)) return true;
    const previousIndex = screen!=='scene' && title === pageTitle && !changed && drawer === places ? lastIndex : -1;
    places = drawer; pageTitle = title;
    const controls = targets();
    const preferred = drawer ? '#venueMapFilter' : defaults[screen] || '#menuItems button';
    const initial = controls.includes(document.activeElement) ? document.activeElement :
      controls[previousIndex] || Array.from(root.querySelectorAll(preferred)).find(el => controls.includes(el)) || controls[0];
    focus(initial);
    lastIndex = controls.indexOf(initial);
    return true;
  }
  function cycleSelect(select,step) {
    if (!select.options.length) return;
    select.selectedIndex = (select.selectedIndex + step + select.options.length) % select.options.length;
    select.dispatchEvent(new Event('change',{bubbles:true}));
  }
  function navigate(dir) {
    if (focused?.tagName === 'SELECT' && (dir === 'left' || dir === 'right')) {
      cycleSelect(focused,dir === 'left' ? -1 : 1);
      return;
    }
    const controls = targets();
    if (!controls.length) return;
    const step = dir === 'up' || dir === 'left' ? -1 : 1;
    const index = controls.indexOf(focused);
    lastIndex = (index + step + controls.length) % controls.length;
    focus(controls[lastIndex],true);
  }
  function confirm() {
    if (!enabled(focused)) return;
    if (focused.tagName === 'SELECT') cycleSelect(focused,1);
    else focused.click();
  }
  function press(selector) {
    const el = root.querySelector(selector);
    if (enabled(el)) el.click();
  }
  function showCursor(show,box) {
    if (!cursor && show) {
      cursor = document.createElement('span');
      cursor.className = 'pad-map-cursor';
      cursor.setAttribute('aria-hidden','true');
      root.append(cursor);
    }
    if (!cursor) return;
    cursor.hidden = !show;
    if (!show) return;
    const origin = root.getBoundingClientRect();
    cursor.style.left = (box.left - origin.left + box.width * cursorX) + 'px';
    cursor.style.top = (box.top - origin.top + box.height * cursorY) + 'px';
  }
  function atlas(frame,dt) {
    if (frame.pressed('view') || frame.pressed('menu')) { back(); return; }
    if (frame.pressed('east')) { if (places) press('#mapBrowse'); else back(); return; }
    if (frame.pressed('west')) { press('#mapBrowse'); return; }
    if (frame.pressed('lb')) press('#zoomOut');
    if (frame.pressed('rb')) press('#zoomIn');
    if (frame.pressed('north')) { cursorX = .5; cursorY = .5; press('#locate'); }
    const canvas = root.querySelector('#bigmap');
    const usingCursor = !places && focused === canvas;
    const box = canvas.getBoundingClientRect();
    if (!places && box.width && box.height) {
      const pixels = Math.min(box.width,box.height) * dt;
      let panX = -frame.lookX * pixels, panY = -frame.lookY * pixels;
      if (usingCursor) {
        const x = cursorX + frame.moveX * pixels / box.width;
        const y = cursorY - frame.moveY * pixels / box.height;
        cursorX = clamp(x,.01,.99); cursorY = clamp(y,.01,.99);
        panX -= (x - cursorX) * box.width;
        panY -= (y - cursorY) * box.height;
      }
      if (panX || panY) panMap(panX,panY);
    }
    showCursor(usingCursor,box);
    // While operating the cursor, the left stick has no menu-repeat behavior.
    if (frame.nav && (!usingCursor || frame.held(frame.nav))) {
      navigate(frame.nav); showCursor(!places && focused === canvas,box);
    } else if (frame.pressed('south')) {
      if (usingCursor && box.width && box.height) pickMap(box.width * cursorX,box.height * cursorY);
      else confirm();
    }
  }
  function update(frame,dt,next) {
    if (!next) { if (screen) reset(); return false; }
    if (!setContext(next)) return true;
    dt = Math.max(0,Math.min(.08,dt));
    if (screen === 'atlas') { atlas(frame,dt); return true; }
    if (frame.pressed('east') || frame.pressed('menu')) {
      if (screen !== 'home') back();
      return true;
    }
    if (screen === 'scene') {
      if (frame.pressed('north')) back();
      else if (focused?.dataset?.reply){
        if(frame.nav)navigate(frame.nav);
        else if(frame.pressed('south'))confirm();
      }else if (frame.pressed('south')) press('#next');
      return true;
    }
    if (screen === 'photo') {
      if (frame.lookX || frame.lookY) lookPhoto(frame.lookX * dt * 420,frame.lookY * dt * 420);
      if (frame.pressed('west')) press('#photoZoom');
      else if (frame.pressed('rt') || frame.pressed('south')) press('#shutter');
      return true;
    }
    if (screen === 'radio') {
      if (frame.nav === 'left') press('#tuneDown');
      else if (frame.nav === 'right') press('#tuneUp');
      else if (frame.pressed('south')) press('#radioSend');
      return true;
    }
    if (frame.nav) navigate(frame.nav);
    else if (frame.pressed('south')) confirm();
    if (frame.lookY) {
      const scroll = screen==='cutting'?root:root.querySelector('.sheet, .floorList, .directoryList, .watchSheet');
      if (scroll) scroll.scrollTop += frame.lookY * dt * 560;
    }
    return true;
  }
  return {update,reset};
}
