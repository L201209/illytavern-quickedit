(() => {
  'use strict';
  const w = window.parent, d = w.document, key = 'st.quickedit.v1';
  if (d.getElementById('qe-root')) return;
  const ctx = () => w.SillyTavern?.getContext?.();
  const root = d.createElement('div');
  root.id = 'qe-root';
  d.body.append(root);
  const ui = root.attachShadow({mode:'open'});
  const modes = ['原地局部','整篇原文','浮窗编辑'];
  let prefs = {mode:0, size:44};
  try { Object.assign(prefs, JSON.parse(w.localStorage.getItem(key))); } catch {}
  function persist() {
    try { w.localStorage.setItem(key, JSON.stringify(prefs)); }
    catch { notify('此环境无法记住设置'); }
  }
  ui.innerHTML = `
  <style>
    :host{--ink:#faf7ff;--muted:#c5bed6;--accent:#e2ccff;--glass:linear-gradient(135deg,#322c45f7,#191925fa);font:15px/1.5 system-ui,sans-serif;color:var(--ink);text-align:left}
    *{box-sizing:border-box}
    [hidden]{display:none!important}
    button{font:inherit;color:inherit;background:#ffffff0d;border:1px solid #ffffff18;border-radius:13px;min-height:42px;cursor:pointer;padding:8px 12px;touch-action:manipulation}
    button:hover,button:focus-visible{background:#ffffff20}
    button:active{transform:scale(.96)}
    .glass{position:fixed;z-index:2147483600;background:var(--glass);border:1px solid #f2e4ff38;border-radius:21px;padding:18px;box-shadow:0 14px 50px #09051e55,inset 0 1px #ffffff12;backdrop-filter:blur(22px);-webkit-backdrop-filter:blur(22px)}
    #pen{z-index:2147483602;display:grid;place-items:center;border-radius:50%;padding:0;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;color:#332149;background:linear-gradient(145deg,#fff6e5,#dbc1ff 60%,#aeafff);border:1px solid #fff9;box-shadow:0 4px 18px #2a105652,inset 0 1px #fff9}
    #pen.active{box-shadow:0 0 0 4px #be97ff55,0 5px 22px #18023666}
    #menu{z-index:2147483603;display:flex;padding:6px;gap:5px;border-radius:18px}
    .yes,button.chosen{color:#281c40;background:linear-gradient(110deg,#f5dcff,#c4c2ff);font-weight:650}
    .yes:hover,button.chosen:hover{background:#f4e8ff}
    #settings,#float{width:min(386px,calc(100vw - 24px));max-height:85vh;overflow:auto}
    header,.row{display:flex;align-items:center;justify-content:space-between;gap:8px}
    strong{font-size:19px;letter-spacing:1px}
    small{display:block;color:var(--muted);font-size:12px;margin:6px 0 14px}
    #choices{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}
    #choices button{font-size:14px;padding:9px 2px}
    .row{padding:14px 0;border-top:1px solid #ffffff17}
    input{accent-color:#ccb3fc;width:42%}
    #reset{width:100%}
    #toast{z-index:2147483605;left:50%;top:12%;transform:translateX(-50%);width:max-content;max-width:88vw;padding:10px 17px;pointer-events:none}
    #float{width:min(490px,calc(100vw - 24px));padding:14px}
    #float small{margin:3px 0 9px}
    #float textarea{background:#0e0b1866;color:var(--ink)}
    svg{pointer-events:none}
  </style>
  <button class="glass" id="pen" hidden aria-label="随手改，拖动可固定位置" title="随手改 · 拖动固定位置">
    <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="m4 16 12-12q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4M4 16l4 4M14 20h7"/></svg>
  </button>
  <div class="glass" id="menu" hidden><button class="yes" id="save">✓ 保存</button><button id="cancel">取消</button><button id="gear" aria-label="设置">⚙</button></div>
  <section class="glass" id="settings" hidden role="dialog" aria-label="随手改设置">
    <header><strong>✧ 随手改</strong><button id="close" aria-label="关闭">✕</button></header>
    <small>QUICK EDIT　 /　选中正文，轻触铅笔</small>
    <div id="choices"></div><small id="hint"></small>
    <label class="row">铅笔大小<input id="size" type="range" min="42" max="64"><output></output></label>
    <button id="reset">恢复跟随选区</button>
    <small>拖动铅笔即可固定。编辑模式在下次编辑时生效。</small>
  </section>
  <section id="float" class="glass" hidden><header><strong>编辑选段</strong><button id="more">完成</button></header><small>仅替换选中的文字</small></section>
  <div class="glass" id="toast" hidden role="status"></div>`;
  const $ = id => ui.getElementById(id);
  const pen = $('pen'), menu = $('menu'), panel = $('settings'), box = $('float');
  let pending, edit, drag, busy = false, timer, frame;
  const controller = new w.AbortController();
  const on = (el, type, fn, opts={}) => el?.addEventListener(type, fn, {...opts,signal:controller.signal});
  function notify(s) {
    $('toast').textContent = s;
    $('toast').hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => $('toast').hidden = true, 3200);
  }
  function view() {
    const v = w.visualViewport;
    return {x:v?.offsetLeft || 0,y:v?.offsetTop || 0,W:v?.width || w.innerWidth,H:v?.height || w.innerHeight};
  }
  function place(el,x,y) {
    const v = view();
    el.style.left = Math.max(v.x+7,Math.min(x,v.x+v.W-el.offsetWidth-7))+'px';
    el.style.top = Math.max(v.y+7,Math.min(y,v.y+v.H-el.offsetHeight-7))+'px';
  }
  function layout() {
    const {x,y,W,H} = view();
    for (const el of [panel,box]) if (!el.hidden) {
      el.style.maxHeight = Math.max(90,H-24)+'px';
      place(el,x+(W-el.offsetWidth)/2,y+(H-el.offsetHeight)/2);
    }
    if (pen.hidden || drag) return;
    const a = prefs.pin;
    if (edit && !edit.field.isConnected && !busy) {
      box.hidden = false;
      box.append(edit.field);
      edit.restore = () => { box.hidden=true; edit.field.remove(); };
      notify('消息已刷新，请复制草稿后取消');
      return layout();
    }
    const r = edit ? (box.hidden ? edit.field : box).getBoundingClientRect() : pending?.range.getBoundingClientRect();
    if (!r) return;
    if (a) place(pen,x+a[0]*(W-prefs.size),y+a[1]*(H-prefs.size));
    else place(pen,r.right-18,r.top-y>prefs.size+16 ? r.top-prefs.size-10 : r.bottom+10);
    const p = pen.getBoundingClientRect();
    if (!menu.hidden) place(menu,p.right-menu.offsetWidth,p.top-y>menu.offsetHeight+14?p.top-menu.offsetHeight-6:p.bottom+6);
  }
  function refresh() {
    pen.style.width = pen.style.height = prefs.size+'px';
    $('size').value = prefs.size;
    ui.querySelector('output').textContent = prefs.size+' px';
    [...$('choices').children].forEach((b,i)=>b.classList.toggle('chosen',i===prefs.mode));
    $('hint').textContent = ['就地修改选段，其余文字保持原样。','展开整条原文，自动选中刚才划过的文字。','在独立小窗里修改，适合手机和复杂排版。'][prefs.mode];
    layout();
  }
  modes.forEach((name,i)=>{
    const b = d.createElement('button');
    b.textContent = name;
    b.onclick = () => { prefs.mode=i; persist(); refresh(); };
    $('choices').append(b);
  });
  $('size').oninput = e => { prefs.size=+e.target.value; persist(); refresh(); };
  $('reset').onclick = () => { delete prefs.pin; persist(); layout(); notify('已恢复跟随选区'); };
  function settings() {
    menu.hidden = pen.hidden = true;
    panel.hidden = false;
    refresh();
  }
  $('close').onclick = () => { panel.hidden=true; pen.hidden=!edit && !pending; layout(); };
  $('gear').onclick = settings;
  refresh();

  function locate(body,range,raw) {
    const prefix = d.createRange();
    prefix.selectNodeContents(body);
    prefix.setEnd(range.startContainer,range.startOffset);
    const visible = body.textContent, at = prefix.toString().length, s = range.toString();
    if (visible === raw) return at;
    if (!s || visible.slice(at,at+s.length)!==s) return -1;
    // Require a unique match in both directions, using surrounding text as needed.
    for (let n=0;n<=64;n++) {
      const left = Math.max(0,at-n), token = visible.slice(left,at+s.length+n);
      const i = raw.indexOf(token);
      if (i>=0 && i===raw.lastIndexOf(token) && left===visible.lastIndexOf(token) && left===visible.indexOf(token))
        return i+at-left;
    }
    return -1;
  }
  function select() {
    if (edit || drag || !panel.hidden) return;
    pending = null;
    pen.hidden = true;
    const sel = w.getSelection();
    if (!sel?.rangeCount || sel.isCollapsed) return;
    const range = sel.getRangeAt(0).cloneRange();
    const node = range.startContainer;
    const body = (node.parentElement && node.nodeType===3 ? node.parentElement : node).closest?.('#chat .mes_text');
    const row = body?.closest('.mes[mesid]');
    if (!row || !body.contains(range.endContainer) || !range.toString().trim()) return;
    const id = Number(row.getAttribute('mesid'));
    if (!Number.isSafeInteger(id) || id<0) return;
    const c=ctx(), msg=c?.chat?.[id];
    pending = {body,row,id,range,source:msg?.mes,page:msg?.swipe_id,chatId:c?.chatId};
    pen.hidden = false;
    layout();
  }
  function generating(c) {
    return (typeof c?.isGenerating==='function' ? c.isGenerating() : c?.isGenerating) ||
      !!d.querySelector('#mes_stop')?.getClientRects().length;
  }
  function begin() {
    const p = pending, c = ctx();
    if (!p?.body.isConnected || !p.range.toString()) return select();
    if (generating(c)) return notify('请等生成结束再编辑');
    const {body,id,range} = p, msg = c?.chat?.[id];
    if (p.source!==msg?.mes || p.page!==msg?.swipe_id || p.chatId!==c?.chatId)
      return notify('消息已变化，请重新选取');
    const helper = typeof getChatMessages==='function' && typeof setChatMessages==='function'
      ? {getChatMessages,setChatMessages} : w.TavernHelper;
    const native = msg && c.saveChat && c.updateMessageBlock;
    const data = native ? msg : helper?.getChatMessages?.(id)?.[0];
    const raw = native ? msg.mes : data?.message;
    if (typeof raw!=='string' || (!native && !helper?.setChatMessages)) return notify('无法访问消息接口，请检查酒馆助手');
    const start = locate(body,range,raw), text = range.toString();
    const full = prefs.mode===1;
    if (!full && start<0) {
      settings();
      return notify('选段无法唯一匹配，请选择整篇原文后重新划选');
    }
    const field = d.createElement('textarea');
    field.setAttribute('aria-label',full?'整篇原文':'编辑选段');
    field.value = full ? raw : text;
    field.style.cssText = 'display:block;width:100%;box-sizing:border-box;font:inherit;font-size: max(16px,1em);line-height:1.65;color:inherit;background:rgba(142,116,210,.12);border:1px solid #b79aec;border-radius:12px;box-shadow:0 0 0 3px #b499ff26;outline:none;resize:vertical;padding:8px;margin:3px 0;white-space:pre-wrap;overflow:auto';
    const inline = !full && prefs.mode===0 && range.startContainer===range.endContainer && range.startContainer.nodeType===3;
    let restore;
    w.getSelection().removeAllRanges();
    if (full) {
      const old = [...body.childNodes];
      body.replaceChildren(field);
      restore = () => { if (field.parentNode===body) body.replaceChildren(...old); };
    } else if (inline) {
      const node = range.startContainer, before = node.data.slice(0,range.startOffset), after = node.data.slice(range.endOffset);
      const l = d.createTextNode(before), r = d.createTextNode(after);
      node.replaceWith(l,field,r);
      field.style.display = 'inline-block';
      field.style.verticalAlign = 'middle';
      field.style.maxWidth = '100%';
      restore = () => { if (field.isConnected) { l.replaceWith(node); r.remove(); field.remove(); } };
    } else {
      box.append(field);
      box.hidden = false;
      restore = () => { box.hidden=true; field.remove(); };
    }
    edit = {...p,field,restore,raw,start,text,full,msg,helper,native,chat:c?.chatId,swipe:data.swipe_id};
    pending = null;
    pen.classList.add('active');
    function resize() {
      if (inline) field.style.width = Math.min(Math.max(5,Array.from(field.value).length+2),32)+'em';
      field.style.height='auto';
      field.style.height=Math.min(Math.max(46,field.scrollHeight+4),Math.max(80,view().H*(full ? .65 : .42)))+'px';
      layout();
    }
    field.oninput = resize;
    field.onkeydown = e => {
      e.stopPropagation();
      if (e.isComposing) return;
      if (e.key==='Escape') finish();
      if (e.key==='Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); }
    };
    resize();
    field.focus({preventScroll:true});
    if (full && start>=0) {
      field.setSelectionRange(start,start+text.length);
      const copy = field.cloneNode();
      copy.style.cssText += ';position:absolute;visibility:hidden;height:0;width:'+field.offsetWidth+'px';
      copy.value=raw.slice(0,start);
      body.append(copy);
      field.scrollTop = Math.max(0,copy.scrollHeight-field.clientHeight/2);
      copy.remove();
    } else if (!full) field.select();
    else { field.setSelectionRange(0,0); notify('未定位到原文，请核对后修改'); }
    if (box.hidden) field.scrollIntoView({block:'nearest'});
    layout();
  }
  function finish() {
    if (busy) return;
    edit?.restore();
    pending = edit = null;
    pen.hidden = menu.hidden = panel.hidden = true;
    pen.classList.remove('active');
  }
  async function save() {
    if (!edit || busy) return;
    const e = edit, c = ctx(), {id,raw,field,start,msg} = e;
    const value = e.full ? field.value : raw.slice(0,start)+field.value+raw.slice(start+e.text.length);
    if (value===raw) return finish();
    if (generating(c)) return notify('请等生成结束再保存');
    let changed = false;
    try {
      const live = e.native ? c?.chat?.[id] : e.helper.getChatMessages(id)[0];
      if (!e.body.isConnected || Number(e.row.getAttribute('mesid'))!==id || c?.chatId!==e.chat ||
          !live || live.swipe_id!==e.swipe || (e.native ? live!==msg || live.mes!==raw : live.message!==raw))
        { layout(); return notify('原消息已变化，请复制草稿后取消'); }
      busy = field.readOnly = true;
      if (e.native) {
        const swipes = msg.swipes, old = swipes?.[e.swipe];
        msg.mes = value;
        if (Array.isArray(swipes) && e.swipe!=null) swipes[e.swipe] = value;
        try {
          if (await c.saveChat()===false) throw Error('save');
        } catch (err) {
          if (msg.mes===value) msg.mes=raw;
          if (swipes?.[e.swipe]===value) swipes[e.swipe]=old;
          throw err;
        }
        changed = true;
        if (ctx()?.chat?.[id]===msg && msg.swipe_id===e.swipe) await c.updateMessageBlock(id,msg);
      } else {
        await e.helper.setChatMessages([{message_id:id,message:value}],{refresh:'affected'});
      }
      busy=false;
      finish();
      notify('✓ 已保存');
    } catch {
      busy = field.readOnly = false;
      if (changed) finish();
      notify(changed?'已提交，请刷新查看':'保存失败，请保留草稿并检查聊天');
    }
  }
  $('save').onclick = save;
  $('cancel').onclick = finish;
  function activate() {
    if (edit) { menu.hidden=!menu.hidden; layout(); }
    else { try { begin(); } catch { notify('无法打开编辑器，请检查消息接口'); } }
  }
  $('more').onclick = activate;
  pen.onpointerdown = e => {
    e.preventDefault();
    const r=pen.getBoundingClientRect();
    drag = {x:e.clientX,y:e.clientY,l:r.left,t:r.top};
    pen.setPointerCapture(e.pointerId);
  };
  pen.onpointermove = e => {
    if (!drag) return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if (!drag.moved && Math.hypot(dx,dy)<6) return;
    drag.moved=true;
    menu.hidden=true;
    place(pen,drag.l+dx,drag.t+dy);
  };
  pen.onpointerup = e => {
    if (!drag) return;
    const moved=drag.moved;
    drag=null;
    if (!moved) return activate();
    const r=pen.getBoundingClientRect(),v=view();
    prefs.pin=[(r.left-v.x)/(v.W-r.width),(r.top-v.y)/(v.H-r.height)];
    persist();
  };
  pen.onpointercancel = () => {drag=null;layout();};
  pen.onclick = e => { if (!e.detail && e.pointerType!=='touch' && !e.pointerType) activate(); };
  on(d,'selectionchange',select);
  on(d,'keydown',e=>{
    if (e.key==='Escape' && !e.isComposing && !busy) {
      if (!panel.hidden) $('close').click();
      else if (edit) finish();
    }
  });
  function schedule() {
    if (frame || (pen.hidden && panel.hidden)) return;
    frame=w.requestAnimationFrame(()=>{frame=0;layout();});
  }
  on(w,'resize',schedule);
  on(d,'scroll',schedule,{capture:true,passive:true});
  on(w.visualViewport,'resize',schedule);
  on(w.visualViewport,'scroll',schedule);
  const entry=d.createElement('button');
  entry.className='menu_button menu_button_icon';
  entry.textContent='✎ 随手改';
  entry.style.cssText='width:100%;min-height:42px;display:flex;align-items:center;justify-content:center;border-radius:13px;background:linear-gradient(115deg,#3c324f,#26233c);color:#f4ebff;border:1px solid #b9a0ec66;font-weight:600;letter-spacing:1px;cursor:pointer';
  entry.onclick=settings;
  function mount() {
    const dest=d.querySelector('#extensions_settings2, #extensions_settings, #extensionsMenu');
    if (dest) dest.append(entry);
    return !!dest;
  }
  const poll=mount()?0:setInterval(()=>{if(mount())clearInterval(poll);},1500);
  on(window,'pagehide',event=>{
    if (event.persisted) return;
    controller.abort();
    clearInterval(poll);
    clearTimeout(timer);
    edit?.restore();
    entry.remove();
    root.remove();
  });
})();
