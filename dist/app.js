const app = document.getElementById('app');
const progressKey = 'wanwen-progress-v2';
const workshopKey = 'wanwen-workshop-v2';
let patterns = [];
let chapters = [];
let styles = {};
let catalog = null;
let geometry = null;
let geometryTools = null;
let levels = [];
let challenge = null;
let activeRepairId = null;
let progress = load(progressKey, {completedChallenges:[], unlockedPatterns:[], patternFragments:[], achievements:[]});
let workshopLayers = load(workshopKey, []);
let repairPieces = null;
let repairRun = null;
let selectedPiece = null;
let draggingPiece = null;
let draggingRepairView = null;
let repairZoom = 1;
let selectedLayer = null;
let draggingLayer = null;
let draggingAsset = null;
let activeObservation = 0;
let storyZoom = null;
let collectionFilter = 'all';
let collectionChapter = 'all';
let collectionCulture = 'all';
let collectionColor = 'all';
let collectionMeaning = 'all';
let activeExhibitId = null;
let renderedView = 'home';
let navigationTransition = null;
let homeAmbientCleanup = null;
const maxWorkshopLayers = 48;
const workshopLayerWidth = 42;

function load(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; } }
function save(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }
function esc(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function item(id) { return patterns.find(p => p.id === id) || patterns[0]; }
function styleFor(p) { return styles[p.styleKey] || null; }
function levelFor(id) { return levels.find(l => l.patternId === id || l.id === id) || levels[0]; }
function route() { return (location.hash.replace(/^#\/?/, '') || 'home').split('/'); }
function go(path) { if (route().join('/') !== path) location.hash = path; }
function renderRoute() {
  const view=route()[0];
  const update=()=>{render();window.scrollTo(0,0);document.querySelector('.main')?.focus({preventScroll:true});};
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || reduced) { update(); if (!reduced) document.querySelector('.main')?.classList.add('route-arrival'); return; }
  navigationTransition?.skipTransition();
  document.documentElement.dataset.routeTransition=renderedView==='home' && ['museum','exhibition'].includes(view)?'enter-gallery':'browse';
  const transition=document.startViewTransition(update);
  navigationTransition=transition;
  transition.finished.catch(()=>{}).finally(()=>{
    if (navigationTransition===transition) { navigationTransition=null; delete document.documentElement.dataset.routeTransition; }
  });
}
function complete(id) { return progress.completedChallenges.includes(id || challenge?.id); }
function hasPattern(id) { return progress.unlockedPatterns.includes(id); }
function countComplete() { return levels.filter(l => complete(l.id)).length; }
function sourceLink(url,label='查看资料来源 ↗') { return url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>` : ''; }
function meaningNotes(p) {
  return p.meaningTags?.length ? `<section class="meaning-notes"><h2>文化寓意</h2>${p.meaningTags.map(tag=>`<article><h3>${esc(tag.label)}</h3><p>${esc(tag.text)}</p><p class="style-reference">数据来源：${sourceLink(tag.sourceUrl,tag.sourceName)}</p></article>`).join('')}</section>` : '';
}
function selectChallenge(id) {
  const level=levelFor(id);
  if (activeRepairId !== level.id) { repairPieces=null; repairRun=null; selectedPiece=null; draggingPiece=null; draggingRepairView=null; repairZoom=1; activeObservation=0; storyZoom=null; activeRepairId=level.id; }
  challenge=geometryTools.buildChallenge(geometry,level);
}

function header(current) {
  const selected=['museum','exhibition','detail','repair','story','design'].includes(current) ? 'museum' : current;
  const links=[['home','首页'],['museum','探索'],['collection','图鉴'],['workshop','创作'],['about','来源']];
  return `<header class="topbar"><button class="brand" data-go="home" aria-label="返回万纹有灵首页"><span class="brand-mark">纹</span><span><span class="brand-name">万纹有灵</span><small>民族纹样数字探索馆</small></span></button><nav class="nav" aria-label="主导航">${links.map(([id,label])=>`<button class="${selected===id?'active':''}" data-go="${id}">${label}</button>`).join('')}</nav><div class="progress-chip">纹饰 ${String(patterns.length).padStart(2,'0')} · 已拼合 ${String(countComplete()).padStart(2,'0')}</div></header>`;
}
function footer() { return `<footer class="footer"><span>万纹有灵 · 民族纹样数字探索馆</span><a href="#about">数据来源</a></footer>`; }

function renderHome() {
  const p=item('original-huangping-embroidery');
  const dust=Array.from({length:9},(_,i)=>`<i style="--dust-x:${18+(i*23)%73}%;--dust-y:${12+(i*19)%73}%;--dust-size:${i%3===0?3:2}px;--dust-duration:${22+i*2}s;--dust-delay:${-i*3}s"></i>`).join('');
  return `<section class="hero page"><div class="hero-atmosphere" aria-hidden="true"><div class="hero-depth"></div><div class="hero-light"></div><div class="hero-dust">${dust}</div></div><div class="hero-inner"><div class="hero-copy"><div class="eyebrow">民族纹样数字探索馆 · 第一章</div><h1>万纹有灵</h1><h2>民族纹样数字探索馆</h2><p>走进数字展厅，观察织绣、蜡染与织锦的视觉语言。选择一幅纹饰，拼合图像，再阅读对应地区的工艺线索。</p><div class="hero-actions"><button class="btn primary" data-go="exhibition">开始探索 <span aria-hidden="true">→</span></button><button class="btn" data-go="collection">我的图鉴</button></div></div><div class="artifact-frame"><img src="${p.thumbnail}" alt="黄平织绣构图"><div class="plate"><span>黄平织绣构图</span><span>点击展厅探索</span></div></div></div><div class="floor-line"><span>01 / 观察 · 拼合 · 了解 · 创作</span><span>在纹样中，遇见中华民族的美</span></div></section>`;
}
function setupHomeAtmosphere() {
  const hero=document.querySelector('.hero');
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)'),fine=window.matchMedia('(hover: hover) and (pointer: fine)');
  let frame=0;
  const center=()=>{cancelAnimationFrame(frame);frame=0;hero.style.setProperty('--hall-x','0px');hero.style.setProperty('--hall-y','0px');};
  const move=event=>{
    if (event.pointerType!=='mouse' || reduced.matches || !fine.matches || document.hidden) return;
    const x=event.clientX,y=event.clientY;
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{
      frame=0;
      const rect=hero.getBoundingClientRect(),clamp=v=>Math.max(-1,Math.min(1,v));
      hero.style.setProperty('--hall-x',`${(clamp((x-rect.left)/rect.width*2-1)*6).toFixed(2)}px`);
      hero.style.setProperty('--hall-y',`${(clamp((y-rect.top)/rect.height*2-1)*4).toFixed(2)}px`);
    });
  };
  const visibility=()=>{hero.classList.toggle('ambient-paused',document.hidden);if(document.hidden)center();};
  hero.addEventListener('pointermove',move);hero.addEventListener('pointerleave',center);
  reduced.addEventListener('change',center);fine.addEventListener('change',center);document.addEventListener('visibilitychange',visibility);
  visibility();
  homeAmbientCleanup=()=>{cancelAnimationFrame(frame);hero.removeEventListener('pointermove',move);hero.removeEventListener('pointerleave',center);reduced.removeEventListener('change',center);fine.removeEventListener('change',center);document.removeEventListener('visibilitychange',visibility);};
}
function renderMuseum() {
  return `<div class="container page"><div class="section-head"><div><div class="eyebrow">EXPLORE THE MUSEUM</div><h1 class="section-title">选择展厅</h1></div><p>选择一间展厅，观察纹饰的色彩与构图，完成对应的拼合关卡。</p></div><div class="museum-grid">${chapters.map((r,i)=>{const cover=patterns.find(p=>p.id===r.coverPatternId && p.chapter===r.id);return `<article class="room-card"><img class="room-cover" src="${esc(cover?.thumbnail||'./assets/museum-gallery.webp')}" alt="" loading="lazy"><span class="room-no">${String(i+1).padStart(2,'0')} · ${esc(r.tag)}</span><h3>${esc(r.name)}</h3><p>${esc(r.description)}</p><button class="btn primary" data-go="exhibition/${esc(r.id)}">进入展厅 →</button></article>`}).join('')}</div><div class="notice" style="margin-top:20px"><button class="btn small" data-go="exhibition">查看全部 ${patterns.length} 幅纹饰与关卡 →</button></div></div>`;
}
function renderExhibition(chapter) {
  const current=chapter ? patterns.filter(p=>p.chapter===chapter) : patterns;
  const title=chapters.find(c=>c.id===chapter)?.name||'纹饰探索展厅';
  if (!current.length) return `<div class="container page"><button class="back" data-go="museum">← 返回展厅选择</button><h1>${esc(title)}</h1><p>展厅内容正在整理。</p></div>`;
  if (!current.some(p=>p.id===activeExhibitId)) activeExhibitId=current[0].id;
  const active=current.find(p=>p.id===activeExhibitId);
  const position=current.findIndex(p=>p.id===active.id);
  const room=chapters.find(c=>c.id===active.chapter);
  const roomLabel=room?.name.replace(/观察室$/,'')||'';
  const localComplete=current.filter(p=>complete(p.challengeId)).length;
  const assetLabel=[active.ethnicGroup,roomLabel].filter(Boolean).join(' · ');
  return `<section class="exhibition page"><div class="exhibit-scene">
    <div class="exhibit-scene-shade" aria-hidden="true"></div>
    <div class="exhibit-head"><button class="back" data-go="museum">← 返回展厅选择</button><div class="exhibit-tasks">展厅进度 <span>${localComplete} / ${current.length} 已拼合</span></div></div>
    <div class="exhibit-intro"><div class="eyebrow">纹饰展厅 · ${String(position+1).padStart(2,'0')} / ${String(current.length).padStart(2,'0')}</div><h1>${esc(title)}</h1><p>选择展品，观察纹饰的线条与构图。</p></div>
    <button class="exhibit-feature" data-go="detail/${esc(active.id)}" aria-label="查看${esc(active.name)}的纹饰线索"><span class="exhibit-feature-halo" aria-hidden="true"></span><span class="exhibit-frame"><img src="${esc(active.thumbnail)}" alt="${esc(active.name)}"></span><span class="exhibit-feature-caption"><strong>${esc(active.name)}</strong><small>${esc(assetLabel||active.shortName)} · ${complete(active.challengeId)?'已拼合':'待探索'}</small></span><span class="exhibit-feature-action">查看纹饰 <span aria-hidden="true">↗</span></span></button>
    <div class="exhibit-side-note"><span>当前展品</span><strong>${esc(active.shortName)}</strong><p>点击中央展品查看图像线索，再进入拼图。</p>${current.length>1?'<div class="exhibit-steppers"><button data-exhibit-step="-1" aria-label="上一件展品">←</button><button data-exhibit-step="1" aria-label="下一件展品">→</button></div>':''}</div>
    ${current.length>1?`<div class="exhibit-rail" role="group" aria-label="展厅展品">${current.map((p,i)=>`<button class="exhibit-rail-item ${p.id===active.id?'active':''}" data-exhibit-id="${esc(p.id)}" aria-pressed="${p.id===active.id}" aria-label="展示${esc(p.name)}"><img src="${esc(p.thumbnail)}" alt="" loading="lazy"><span><small>${String(i+1).padStart(2,'0')} · ${esc(chapters.find(c=>c.id===p.chapter)?.name.replace(/观察室$/,'')||'')}</small><strong>${esc(p.name)}</strong></span></button>`).join('')}</div>`:''}
  </div></section>`;
}
function selectExhibit(id,focusSelector) {
  activeExhibitId=id; render();
  document.querySelector(focusSelector)?.focus({preventScroll:true});
  const rail=document.querySelector('.exhibit-rail'),active=rail?.querySelector('.active');
  if (rail && active) rail.scrollLeft=active.offsetLeft-(rail.clientWidth-active.offsetWidth)/2;
}
function stylePanel(p) {
  const s=styleFor(p);
  if (!s) return '';
  return `<div class="style-panel"><div class="eyebrow">STYLE NOTES</div><h2>${esc(s.title)}</h2><p>${esc(s.intro)}</p><div class="style-points">${s.notes.map((n,i)=>`<div><small>0${i+1}</small><strong>${esc(n.title)}</strong><span>${esc(n.text)}</span></div>`).join('')}</div><p class="style-reference">数据来源：${sourceLink(s.sourceUrl,s.sourceName)}</p></div>`;
}
function renderDetail(id) {
  const p=item(id);
  const created=p.visualType==='original';
  const facts=created
    ? [['风格参考地区',p.region],['工艺语言',p.technique],['画面主题',p.shortName]]
    : [['民族（来源标注）',p.ethnicGroup],['地区（来源标注）',p.region],['年代（来源标注）',p.period],['材料与工艺（来源标注）',p.materials+' · '+p.technique]];
  const source=created ? '' : `<div class="source-box"><strong>影像来源</strong><br>${esc(p.sourceName)}<br>${p.accessionNumber&&p.accessionNumber!=='来源未载'?`馆藏编号：${esc(p.accessionNumber)}<br>`:''}${esc(p.imageCredit)}<br>${sourceLink(p.sourceUrl,'查看来源 ↗')}</div>`;
  return `<div class="container page"><button class="back" data-go="exhibition/${p.chapter}">← 返回展厅</button><div class="detail" style="margin-top:26px"><div class="detail-image ${created?'original-image':''}"><img src="${p.sourceImage}" alt="${esc(p.name)}"></div><div class="detail-copy"><div class="eyebrow">纹饰线索 · 第 ${String(levels.findIndex(l=>l.patternId===p.id)+1).padStart(2,'0')} 关</div><h1>${esc(p.name)}</h1><p>${esc(p.observation)}</p><div class="facts">${facts.map(([label,value])=>`<div class="fact"><small>${esc(label)}</small><span>${esc(value)}</span></div>`).join('')}</div>${source}<div class="detail-actions"><button class="btn primary" data-go="repair/${p.id}">${complete(p.challengeId)?'再次拼图':'开始拼图'} →</button>${hasPattern(p.id)?`<button class="btn" data-go="story/${p.id}">阅读观察札记</button>`:''}</div></div></div>${meaningNotes(p)}${stylePanel(p)}</div>`;
}

function ensureRepair() {
  if (!repairPieces) repairPieces=challenge.pieces.map(p=>({...p,offset:[...p.initialPosition],rotation:p.initialRotation,locked:false}));
  if (!repairRun) repairRun={challengeId:challenge.id,hintedPieces:[],result:null};
}
function pieceTransform(p) { return `translate(${p.offset[0]} ${p.offset[1]}) rotate(${p.rotation} ${p.center[0]} ${p.center[1]})`; }
function repairScore() {
  const placed=repairPieces.filter(p=>p.locked),assisted=placed.filter(p=>repairRun.hintedPieces.includes(p.id)).length;
  return Math.round((placed.length*100-assisted*20)/repairPieces.length);
}
function finishRepairRun() {
  const score=repairScore(),newUnlock=!hasPattern(challenge.reward.unlockPatternId);
  progress.challengeResults ||= {};
  const previous=progress.challengeResults[challenge.id];
  const bestScore=Math.max(previous?.bestScore||0,score);
  repairRun.result={score,bestScore,hintedCount:repairRun.hintedPieces.length,totalPieces:repairPieces.length,newUnlock};
  progress.challengeResults[challenge.id]={bestScore,attempts:(previous?.attempts||0)+1,lastResult:{score,hintedCount:repairRun.hintedPieces.length,totalPieces:repairPieces.length,completedAt:new Date().toISOString()}};
  if (!complete()) progress.completedChallenges.push(challenge.id);
  if (newUnlock) progress.unlockedPatterns.push(challenge.reward.unlockPatternId);
  if (!progress.patternFragments.includes(challenge.reward.fragmentId)) progress.patternFragments.push(challenge.reward.fragmentId);
  save(progressKey,progress);
  const chip=document.querySelector('.progress-chip');
  if (chip) chip.textContent=`纹饰 ${String(patterns.length).padStart(2,'0')} · 已拼合 ${String(countComplete()).padStart(2,'0')}`;
}
function completionBox() {
  const p=item(challenge.patternId),result=repairRun.result;
  if (!result) return '';
  const check='<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.2" fill="none" stroke="currentColor"/><path d="m6 10 2.5 2.5 5-5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
  return `<div class="completion" role="status" aria-live="polite" aria-atomic="true"><strong>图像已拼合</strong><div class="completion-score"><b>${result.score}</b><span>/ 100 分<br>最佳 ${result.bestScore} 分</span></div><p>${result.hintedCount?`借助 ${result.hintedCount} 片提示，完成本幅纹饰。`:'独立拼合，细节尽收眼底。'}</p><ul class="unlock-rewards ${result.newUnlock?'newly-unlocked':''}"><li>${check}<span>${result.newUnlock?'已收入我的图鉴':'图鉴收藏已保留'}</span></li><li>${check}<span>风格札记已解锁</span></li><li>${check}<span>创作素材已获得</span></li></ul><button class="btn primary small" data-go="story/${p.id}">阅读风格札记 →</button><button class="btn small" data-go="workshop">使用素材创作 ↗</button></div>`;
}
function renderRepair() {
  ensureRepair();
  const p=item(challenge.patternId), box=challenge.imageBox, image=p.puzzleImage||p.sourceImage;
  const placed=repairPieces.filter(x=>x.locked).length, clipPrefix='clip-'+challenge.id+'-';
  return `<div class="repair-layout page">
    <aside class="side-panel"><button class="back" data-go="detail/${p.id}">← 返回资料卡</button><div class="eyebrow" style="margin-top:24px">第 ${String(levels.findIndex(l=>l.id===challenge.id)+1).padStart(2,'0')} 关 · ${esc(challenge.difficulty)} · ${repairPieces.length} 片</div><h2>${esc(p.name)}</h2><img src="${image}" alt="${esc(p.name)}拼图参照"><p>${esc(challenge.observationPrompt)}</p><div class="small-source">完成后可解锁风格札记与创作素材</div></aside>
    <section class="repair-stage" aria-label="纹饰拼合工作台"><div class="stage-head"><div><small>纹饰拼合 · ${esc(challenge.title)}</small><h1>将图像放回原位</h1></div><div class="stage-head-tools"><small id="repair-count">${placed} / ${repairPieces.length}</small><div class="repair-zoom-tools" role="group" aria-label="工作台缩放"><button class="btn small" data-action="zoom-out" aria-label="缩小工作台">−</button><output id="repair-zoom" aria-label="工作台缩放比例">${Math.round(repairZoom*100)}%</output><button class="btn small" data-action="zoom-in" aria-label="放大工作台">＋</button></div></div></div>
      <div id="puzzle-viewport" class="puzzle-viewport"><svg id="puzzle" class="puzzle-svg" style="width:${repairZoom*100}%" viewBox="${challenge.viewBox.join(' ')}" role="group" aria-label="${esc(p.name)}图像拼接区域">
        <defs>${challenge.pieces.map(x=>`<clipPath id="${clipPrefix+x.id}" clipPathUnits="userSpaceOnUse"><polygon points="${x.points}"></polygon></clipPath>`).join('')}</defs>
        <rect x="${box.x-16}" y="${box.y-16}" width="${box.width+32}" height="${box.height+32}" rx="3" fill="#e8ded0" stroke="#e0b97a" stroke-width="5"></rect>
        <image href="${image}" x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" preserveAspectRatio="xMidYMid meet" opacity=".17"></image>
        ${challenge.pieces.map(x=>`<polygon class="target" data-target="${x.id}" points="${x.points}"></polygon>`).join('')}
        ${repairPieces.map(x=>`<g class="piece ${x.locked?'locked':''} ${selectedPiece===x.id?'selected':''}" data-piece="${x.id}" transform="${pieceTransform(x)}" role="button" tabindex="${x.locked?-1:0}" aria-label="${x.label}，使用鼠标或触控拖动；按 R 旋转，方向键移动"><image href="${image}" x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" preserveAspectRatio="xMidYMid meet" clip-path="url(#${clipPrefix+x.id})"></image><polygon points="${x.points}" fill="transparent" stroke="#f6ddb2" stroke-width="2" pointer-events="all"></polygon></g>`).join('')}
      </svg></div>
      <div class="stage-foot"><span id="repair-instructions">拖动拼块靠近虚线目标；选中后可按 R 旋转。</span><span id="repair-view-note">${repairZoom>1?'拖动空白处平移视图':'可使用工具放大细节'}</span></div>
    </section>
    <aside class="side-panel repair-tools"><div class="eyebrow">拼图工具</div><h2>拼合进度</h2><div class="progress-track"><div id="repair-progress" class="progress-fill" style="width:${placed/repairPieces.length*100}%"></div></div><p id="repair-progress-text">已放回 ${placed} / ${repairPieces.length} 片</p><div class="repair-scoreboard"><div><span>拼合得分</span><output id="repair-score">${repairScore()}</output><small>/ 100</small></div><span id="repair-hints">提示 ${repairRun.hintedPieces.length} / ${repairPieces.length} 片</span></div><details class="repair-score-rules"><summary>计分方式</summary><p>全部拼合可得 100 分。按使用提示的拼块比例，最多扣除 20 分；同一拼块的重复提示不额外扣分。用时、移动与旋转不扣分，提示不影响解锁。</p></details><p id="repair-selection">选择一个拼块开始移动或旋转。</p><div class="tool-list"><button class="btn" data-action="reset-view">还原视图</button><button class="btn" data-action="rotate-left">↶ 逆时针旋转</button><button class="btn" data-action="rotate-right">↷ 顺时针旋转</button><button class="btn" data-action="hint">显示拼块位置</button><button class="btn" data-action="reset-repair">重置拼图</button></div><div id="repair-complete">${placed===repairPieces.length?completionBox():''}</div></aside>
  </div>`;
}
function renderStory() {
  const p=item(challenge.patternId), s=styleFor(p);
  if (!s) return renderDetail(p.id);
  if (!hasPattern(p.id)) return renderDetail(p.id);
  const current=p.details[activeObservation]||{title:'画面观察',text:p.observation};
  const next=levels[(levels.findIndex(l=>l.id===challenge.id)+1)%levels.length];
  const zoomed=storyZoom?.patternId===p.id;
  return `<div class="container page"><button class="back" data-go="collection">← 返回图鉴</button><div class="story-hero" style="margin-top:25px"><div class="story-visual ${zoomed?'zoomed':''}"><div class="story-image-viewport"><div class="story-image-sheet" style="--image-ratio:${p.sourceDimensions[0]/p.sourceDimensions[1]}"><button class="story-zoom-target" data-action="toggle-story-zoom" aria-label="${zoomed?'还原完整图像':'放大观察图像细节'}"><img src="${p.sourceImage}" alt="${esc(p.name)}完整图像" width="${p.sourceDimensions[0]}" height="${p.sourceDimensions[1]}" draggable="false"></button><div class="story-hotspots" ${zoomed?'hidden':''}>${p.details.map((v,i)=>`<button class="story-hotspot ${i===activeObservation?'active':''}" style="left:${v.focus[0]}%;top:${v.focus[1]}%" data-observation="${i}" aria-label="放大观察${esc(v.title)}" title="${esc(v.title)}" aria-controls="story-detail" aria-pressed="${i===activeObservation}">${String(i+1).padStart(2,'0')}</button>`).join('')}</div></div><span class="zoom-tip">${zoomed?'点击图片还原全图':'点击标注，放大观察细节'}</span><button class="story-zoom-reset" data-action="reset-story-zoom" ${zoomed?'':'hidden'}>还原全图</button></div></div><div class="story-copy"><div class="eyebrow">观察札记</div><h1 class="section-title">${esc(p.name)}</h1><p class="story-overview">${esc(p.observation)}</p><div class="observations" role="group" aria-label="纹饰局部细节">${p.details.map((v,i)=>`<button class="observation ${i===activeObservation?'active':''}" data-observation="${i}" aria-controls="story-detail" aria-pressed="${i===activeObservation}"><span class="gold">0${i+1}</span><strong>${esc(v.title)}</strong><small>放大观察 ↗</small></button>`).join('')}</div><article id="story-detail" class="source-box story-local-detail" aria-live="polite" aria-atomic="true"><strong>${esc(current.title)}</strong><p>${esc(current.text)}</p></article><section class="story-craft"><h2>${esc(s.title)}</h2><p>${esc(s.intro)}</p><p class="style-reference">数据来源：${sourceLink(s.sourceUrl,s.sourceName)}</p></section><div class="detail-actions"><button class="btn primary" data-go="repair/${next.patternId}">挑战下一幅 →</button><button class="btn" data-go="workshop">进入创作工坊</button></div></div></div></div>`;
}
function applyStoryZoom() {
  const visual=document.querySelector('.story-visual'); if (!visual) return;
  const zoomed=storyZoom?.patternId===challenge?.patternId;
  visual.classList.toggle('zoomed',zoomed);
  const sheet=visual.querySelector('.story-image-sheet');
  const scale=zoomed?storyZoom.scale:1,limit=(scale-1)*50;
  const shift=value=>Math.max(-limit,Math.min(limit,(50-value)*scale));
  sheet.style.transform=`translate(${zoomed?shift(storyZoom.x):0}%,${zoomed?shift(storyZoom.y):0}%) scale(${scale})`;
  visual.querySelector('.story-hotspots').hidden=zoomed;
  visual.querySelector('.story-zoom-target').setAttribute('aria-label',zoomed?'还原完整图像':'放大观察图像细节');
  visual.querySelector('.zoom-tip').textContent=zoomed?'点击图片还原全图':'点击标注，放大观察细节';
  visual.querySelector('.story-zoom-reset').hidden=!zoomed;
}
function updateStoryObservation() {
  const p=item(challenge.patternId),current=p.details[activeObservation]||{title:'画面观察',text:p.observation};
  document.querySelectorAll('[data-observation]').forEach(button=>{
    const selected=Number(button.dataset.observation)===activeObservation;
    button.classList.toggle('active',selected);button.setAttribute('aria-pressed',String(selected));
  });
  const detail=document.getElementById('story-detail');
  detail.querySelector('strong').textContent=current.title;detail.querySelector('p').textContent=current.text;
}
function selectStoryObservation(index,button) {
  const p=item(challenge.patternId),detail=p.details[index];if (!detail) return;
  activeObservation=index;
  storyZoom={patternId:p.id,x:detail.focus[0],y:detail.focus[1],scale:detail.zoom};
  updateStoryObservation();applyStoryZoom();
  if (button.classList.contains('story-hotspot')) document.querySelector(`.observation[data-observation="${index}"]`)?.focus({preventScroll:true});
}
function renderCollection() {
  const meanings=[...new Map(patterns.flatMap(p=>p.meaningTags||[]).map(tag=>[tag.id,tag])).values()];
  const scoped=patterns.filter(p=>(collectionChapter==='all'||p.chapter===collectionChapter) && (collectionCulture==='all'||styleFor(p)?.cultureGroup===collectionCulture) && (collectionColor==='all'||p.colors.includes(collectionColor)) && (collectionMeaning==='all'||p.meaningTags?.some(tag=>tag.id===collectionMeaning)));
  const visible=collectionFilter==='unlocked'?scoped.filter(p=>hasPattern(p.id)):scoped;
  const unlocked=scoped.filter(p=>hasPattern(p.id)).length;
  const regions=[{id:'all',label:'全部地区'},...chapters.map(c=>({id:c.id,label:c.name.replace(/观察室$/,'')}))];
  const cultures=[{id:'all',label:'全部风格'},...catalog.cultures.filter(c=>patterns.some(p=>styleFor(p)?.cultureGroup===c.id))];
  const colors=[{id:'all',label:'全部配色'},...catalog.colors.filter(c=>patterns.some(p=>p.colors.includes(c.id)))];
  const filtered=[collectionFilter,collectionChapter,collectionCulture,collectionColor,collectionMeaning].some(value=>value!=='all');
  const buttons=(options,attribute,current)=>options.map(option=>`<button class="btn small ${current===option.id?'primary':''}" ${attribute}="${esc(option.id)}" aria-pressed="${current===option.id}">${option.hex?`<span class="color-swatch" style="background:${esc(option.hex)}" aria-hidden="true"></span>`:''}${esc(option.label)}</button>`).join('');
  return `<div class="container page"><div class="section-head"><div><div class="eyebrow">MY COLLECTION</div><h1 class="section-title">我的纹样图鉴</h1></div><p>按地区、民族风格与配色浏览纹饰。完成拼图后，作品会收入图鉴并解锁观察札记。</p></div><div class="collection-controls"><div class="collection-filter-group" role="group" aria-label="收藏状态"><button class="btn small ${collectionFilter==='all'?'primary':''}" data-filter="all" aria-pressed="${collectionFilter==='all'}">全部 ${scoped.length}</button><button class="btn small ${collectionFilter==='unlocked'?'primary':''}" data-filter="unlocked" aria-pressed="${collectionFilter==='unlocked'}">已收藏 ${unlocked}</button></div><div class="collection-filter-group" role="group" aria-label="按地区筛选"><span class="filter-label">地区</span>${buttons(regions,'data-chapter-filter',collectionChapter)}</div><div class="collection-filter-group" role="group" aria-label="按民族风格筛选"><span class="filter-label">民族风格</span>${buttons(cultures,'data-culture-filter',collectionCulture)}</div><div class="collection-filter-group" role="group" aria-label="按配色筛选"><span class="filter-label">配色</span>${buttons(colors,'data-color-filter',collectionColor)}</div>${meanings.length?`<div class="collection-filter-group" role="group" aria-label="按文化寓意筛选"><span class="filter-label">寓意</span>${buttons([{id:'all',label:'全部寓意'},...meanings],'data-meaning-filter',collectionMeaning)}</div>`:''}</div><div class="collection-result-row"><p aria-live="polite">共 ${visible.length} 幅纹饰</p>${filtered?'<button class="text-link" data-action="clear-collection-filters">清除筛选</button>':''}</div>${visible.length?`<div class="collection-grid">${visible.map(p=>`<article class="collection-item ${hasPattern(p.id)?'':'locked'}" data-pattern-id="${esc(p.id)}">${collectionCover(p)}<div class="pad"><span class="collection-region">${esc(p.region)}</span><h3>${esc(p.name)}</h3><p>${hasPattern(p.id)?'观察札记已解锁':'第 '+String(levels.findIndex(l=>l.patternId===p.id)+1).padStart(2,'0')+' 关 · 拼合图像以收藏'}</p><button class="btn small" data-go="${hasPattern(p.id)?'story/'+p.id:'detail/'+p.id}">${hasPattern(p.id)?'阅读札记':'查看线索'} →</button></div></article>`).join('')}</div>`:`<div class="notice">没有符合筛选条件的纹饰。调整筛选，或完成拼图后再来收藏。</div>`}</div>`;
}
function refreshCollectionFocus(attribute,value) {
  render();
  [...document.querySelectorAll(`[${attribute}]`)].find(button=>button.getAttribute(attribute)===value)?.focus({preventScroll:true});
}
function collectionCover(p) {
  const locked=!hasPattern(p.id);
  return `<div class="collection-cover"><img src="${esc(p.thumbnail)}" alt="${esc(p.name)}" loading="lazy">${locked?'<span class="collection-lock"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4M12 15v3"/></svg><small>待探索</small></span>':''}</div>`;
}
function layerHtml(layer) {
  const p=item(layer.assetId), image=p.puzzleImage||p.thumbnail;
  return `<div class="art-layer ${selectedLayer===layer.id?'selected':''}" data-layer="${layer.id}" style="width:${workshopLayerWidth}%;left:${layer.x}%;top:${layer.y}%;transform:translate(-50%,-50%) rotate(${layer.rot}deg) scale(${layer.scale})"><img src="${image}" draggable="false" alt="${esc(p.name)}拼贴图层"></div>`;
}
function workshopLayerList() {
  return workshopLayers.length ? [...workshopLayers].reverse().map((layer,i)=>{
    const p=item(layer.assetId),active=layer.id===selectedLayer;
    return `<button class="layer-choice ${active?'selected':''}" data-action="select-layer" data-layer-id="${layer.id}" aria-pressed="${active}"><img src="${p.puzzleImage||p.thumbnail}" alt=""><span><strong>${esc(p.name)}</strong><small>${i===0?'最上层':'第 '+(workshopLayers.length-i)+' 层'}</small></span></button>`;
  }).join('') : '<p class="empty-layers">添加一幅纹饰，开始创作。</p>';
}
function renderWorkshop() {
  const unlocked=patterns.filter(p=>hasPattern(p.id));
  const selected=workshopLayers.some(x=>x.id===selectedLayer);
  const selectedIndex=workshopLayers.findIndex(x=>x.id===selectedLayer);
  const full=workshopLayers.length>=maxWorkshopLayers;
  return `<div class="container page"><div class="section-head"><div><div class="eyebrow">DIGITAL STUDIO</div><h1 class="section-title">创作工坊</h1></div><p>将已解锁的纹饰拖入画布，移动、缩放、旋转和叠放，做出自己的数字纹饰拼贴。</p></div><div class="workshop"><aside class="workshop-panel"><h2>我的素材</h2><div class="asset-list">${unlocked.map(p=>`<div class="asset-entry"><button class="asset-choice" data-action="add-layer" data-asset-id="${p.id}" ${full?'disabled':''}><img src="${p.puzzleImage||p.thumbnail}" alt="${esc(p.name)}" draggable="false"><span>${esc(p.name)}</span></button><button class="asset-drag-handle" data-action="add-layer" data-asset-id="${p.id}" data-asset-drag aria-label="拖动${esc(p.name)}到画布，或点击添加" ${full?'disabled':''}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2v16M2 10h16M7 5l3-3 3 3M7 15l3 3 3-3M5 7l-3 3 3 3M15 7l3 3-3 3"/></svg>拖入画布</button></div>`).join('')}</div>${unlocked.length?'':`<p>先完成一幅拼图，获得首张创作素材。</p><button class="btn primary small" data-go="exhibition">去挑战 →</button>`}<p>${unlocked.length} / ${patterns.length} 份素材已解锁</p></aside><div class="workshop-canvas-wrap"><div id="workshop-canvas" class="workshop-canvas" aria-label="数字拼贴画布">${workshopLayers.map(layerHtml).join('')}</div></div><aside class="workshop-panel workshop-tools"><h2>作品工具</h2><p id="workshop-selection">${selected?'已选择：'+esc(item(workshopLayers[selectedIndex].assetId).name):'点击画布或图层列表选择纹饰'}</p><label>大小 <input class="range" id="scale-range" type="range" min="0.35" max="2" step="0.01" value="${workshopLayers[selectedIndex]?.scale||1}" ${selected?'':'disabled'}></label><div class="workshop-actions"><button class="btn" data-action="layer-left" aria-label="逆时针旋转15度" ${selected?'':'disabled'}>↶ 15°</button><button class="btn" data-action="layer-right" aria-label="顺时针旋转15度" ${selected?'':'disabled'}>↷ 15°</button><button class="btn" data-action="duplicate-layer" ${selected&&!full?'':'disabled'}>复制图层</button><button class="btn" data-action="delete-layer" ${selected?'':'disabled'}>删除图层</button><button class="btn wide" data-action="radial-copy" ${selected&&workshopLayers.length+6<=maxWorkshopLayers?'':'disabled'}>六向环形复制</button><button class="btn primary wide" data-action="download-work" ${workshopLayers.length?'':'disabled'}>保存 PNG 作品</button></div><div class="layer-list-head"><h3>图层</h3><span>${workshopLayers.length} / ${maxWorkshopLayers}</span></div><div class="layer-order-tools"><button class="btn small" data-action="layer-up" aria-label="将选中图层上移一层" ${selected&&selectedIndex<workshopLayers.length-1?'':'disabled'}>↑ 上移</button><button class="btn small" data-action="layer-down" aria-label="将选中图层下移一层" ${selected&&selectedIndex>0?'':'disabled'}>↓ 下移</button></div><div class="workshop-layer-list" aria-label="图层列表，最上层在前">${workshopLayerList()}</div></aside></div></div>`;
}
function renderAbout() {
  const craft=[...new Map(Object.values(styles).filter(s=>s.sourceCategory==='craft' && s.sourceUrl).map(s=>[s.sourceUrl,s])).values()];
  const photos=patterns.filter(p=>p.visualType==='artifact' && p.sourceUrl);
  return `<div class="container page"><div class="eyebrow">SOURCES</div><h1 class="section-title">数据来源</h1><div class="about-grid source-grid"><section class="about-box"><h2>工艺资料</h2><ul class="source-links">${craft.map(s=>`<li>${sourceLink(s.sourceUrl,s.sourceName+' ↗')}</li>`).join('')}</ul></section><section class="about-box"><h2>实物影像</h2><ul class="source-links">${photos.map(p=>`<li>${sourceLink(p.sourceUrl,(p.sourceListingName||p.name)+' ↗')}</li>`).join('')}</ul></section></div></div>`;
}
function render() {
  if (!patterns.length || !chapters.length || !catalog || !geometry || !geometryTools || !levels.length || !Object.keys(styles).length) return;
  homeAmbientCleanup?.();homeAmbientCleanup=null;
  const [view,arg]=route();
  if (view!=='workshop') cancelAssetDrag();
  renderedView=view;
  if (view!=='story') storyZoom=null;
  if (view==='repair' || view==='story') selectChallenge(arg);
  const content=({home:renderHome,museum:renderMuseum,exhibition:()=>renderExhibition(arg),design:()=>renderExhibition(),detail:()=>renderDetail(arg),repair:renderRepair,story:renderStory,collection:renderCollection,workshop:renderWorkshop,about:renderAbout}[view]||renderHome)();
  app.innerHTML=`<div class="app-shell">${header(view)}<main class="main" tabindex="-1">${content}</main>${footer()}</div>`;
  if (view==='home') setupHomeAtmosphere();
  if (view==='repair') { setupRepair(); updateRepair(); }
  if (view==='story' && hasPattern(challenge.patternId)) applyStoryZoom();
  if (view==='workshop') setupWorkshop();
}

function svgPoint(svg,event) { const p=svg.createSVGPoint(); p.x=event.clientX; p.y=event.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); }
function normAngle(v) { const n=((v%360)+360)%360; return Math.min(n,360-n); }
function updateRepair() {
  const svg=document.getElementById('puzzle'); if (!svg) return;
  for (const p of repairPieces) {
    const el=svg.querySelector(`[data-piece="${p.id}"]`);
    el.setAttribute('transform',pieceTransform(p));
    el.classList.toggle('locked',p.locked);
    el.classList.toggle('selected',selectedPiece===p.id);
    el.setAttribute('tabindex',p.locked?-1:0);
    el.setAttribute('aria-disabled',String(p.locked));
    el.setAttribute('aria-pressed',String(selectedPiece===p.id));
  }
  const selected=repairPieces.find(p=>p.id===selectedPiece && !p.locked);
  document.getElementById('repair-selection').textContent=selected?`已选中：${selected.label}`:repairPieces.every(p=>p.locked)?'拼合完成，可放大欣赏纹饰。':'选择一个拼块开始移动或旋转。';
  document.querySelectorAll('[data-action="rotate-left"],[data-action="rotate-right"]').forEach(button=>button.disabled=!selected);
  const placed=repairPieces.filter(p=>p.locked).length;
  const finished=placed===repairPieces.length,justFinished=finished && !repairRun.result;
  if (justFinished) finishRepairRun();
  document.querySelector('.repair-tools')?.classList.toggle('is-complete',finished);
  document.getElementById('repair-score').textContent=repairScore();
  document.getElementById('repair-hints').textContent=`提示 ${repairRun.hintedPieces.length} / ${repairPieces.length} 片`;
  document.querySelector('[data-action="hint"]').disabled=placed===repairPieces.length;
  document.getElementById('repair-instructions').textContent=placed===repairPieces.length?'完整画面已呈现，可放大查看细节。':'拖动拼块靠近虚线目标；选中后可按 R 旋转。';
  document.querySelector('.repair-stage')?.classList.toggle('is-complete',placed===repairPieces.length);
  document.getElementById('repair-count').textContent=`${placed} / ${repairPieces.length}`;
  document.getElementById('repair-progress').style.width=`${placed/repairPieces.length*100}%`;
  document.getElementById('repair-progress-text').textContent=`已放回 ${placed} / ${repairPieces.length} 片`;
  if (finished) {
    if (!document.querySelector('#repair-complete .completion')) document.getElementById('repair-complete').innerHTML=completionBox();
    if (justFinished) {
      const run=repairRun;
      requestAnimationFrame(()=>{
        if (route()[0]!=='repair' || repairRun!==run) return;
        const button=document.querySelector('#repair-complete [data-go]');
        button?.focus({preventScroll:true});
        button?.scrollIntoView({block:'nearest',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
      });
    }
  }
}
function trySnap(p) {
  const distance=Math.hypot(p.offset[0]-p.targetPosition[0],p.offset[1]-p.targetPosition[1]);
  if (distance<=challenge.snapTolerance && normAngle(p.rotation-p.targetRotation)<=challenge.rotationTolerance) {
    p.offset=[...p.targetPosition]; p.rotation=p.targetRotation; p.locked=true; selectedPiece=null; updateRepair();
    const node=document.querySelector(`#puzzle [data-piece="${p.id}"]`);
    node?.classList.add('just-locked');
    setTimeout(()=>node?.classList.remove('just-locked'),650);
  }
}
function rotateSelected(delta) {
  const p=repairPieces?.find(x=>x.id===selectedPiece);
  if (!p || p.locked) return;
  p.rotation=((p.rotation+delta)%360+360)%360; updateRepair(); trySnap(p);
}
function setupRepair() {
  const svg=document.getElementById('puzzle');
  const p=item(challenge.patternId),box=challenge.imageBox;
  const full=document.createElementNS('http://www.w3.org/2000/svg','image');
  full.classList.add('puzzle-complete-image');
  full.setAttribute('href',p.puzzleImage||p.sourceImage);
  for (const [key,value] of Object.entries({x:box.x,y:box.y,width:box.width,height:box.height,preserveAspectRatio:'xMidYMid meet'})) full.setAttribute(key,value);
  svg.append(full);
  applyRepairZoom();
  svg.addEventListener('focusin',event=>{
    const node=event.target.closest('[data-piece]');
    if (node && !repairPieces.find(p=>p.id===node.dataset.piece)?.locked) { selectedPiece=node.dataset.piece; updateRepair(); }
  });
  svg.addEventListener('pointerdown',event=>{
    const node=event.target.closest('[data-piece]');
    if (!node) {
      if (repairZoom>1) { const viewport=document.getElementById('puzzle-viewport'); draggingRepairView={pointer:event.pointerId,x:event.clientX,y:event.clientY,left:viewport.scrollLeft,top:viewport.scrollTop}; svg.setPointerCapture(event.pointerId); viewport.classList.add('panning'); event.preventDefault(); }
      return;
    }
    const p=repairPieces.find(x=>x.id===node.dataset.piece); if (!p || p.locked) return;
    node.focus({preventScroll:true}); event.preventDefault();
    selectedPiece=p.id; const pt=svgPoint(svg,event);
    draggingPiece={id:p.id,pointer:event.pointerId,start:pt,offset:[...p.offset]};
    svg.setPointerCapture(event.pointerId); node.classList.add('dragging'); updateRepair();
  });
  svg.addEventListener('pointermove',event=>{
    if (draggingRepairView?.pointer===event.pointerId) { const viewport=document.getElementById('puzzle-viewport'); viewport.scrollLeft=draggingRepairView.left+draggingRepairView.x-event.clientX; viewport.scrollTop=draggingRepairView.top+draggingRepairView.y-event.clientY; return; }
    if (!draggingPiece || draggingPiece.pointer!==event.pointerId) return;
    const p=repairPieces.find(x=>x.id===draggingPiece.id),pt=svgPoint(svg,event);
    p.offset=[draggingPiece.offset[0]+pt.x-draggingPiece.start.x,draggingPiece.offset[1]+pt.y-draggingPiece.start.y];
    updateRepair();
  });
  const end=event=>{
    if (draggingRepairView?.pointer===event.pointerId) { draggingRepairView=null; document.getElementById('puzzle-viewport').classList.remove('panning'); }
    if (!draggingPiece || draggingPiece.pointer!==event.pointerId) return;
    const p=repairPieces.find(x=>x.id===draggingPiece.id);
    draggingPiece=null; svg.querySelector(`[data-piece="${p.id}"]`)?.classList.remove('dragging'); trySnap(p);
  };
  svg.addEventListener('pointerup',end); svg.addEventListener('pointercancel',end);
  svg.addEventListener('click',event=>{
    const node=event.target.closest('[data-piece]');
    if (node && !draggingPiece && !repairPieces.find(p=>p.id===node.dataset.piece)?.locked) { selectedPiece=node.dataset.piece; updateRepair(); }
  });
}
function applyRepairZoom() {
  const svg=document.getElementById('puzzle'),viewport=document.getElementById('puzzle-viewport'); if (!svg || !viewport) return;
  svg.style.width=`${repairZoom*100}%`;
  viewport.classList.toggle('zoomed',repairZoom>1);
  document.getElementById('repair-zoom').textContent=`${Math.round(repairZoom*100)}%`;
  document.getElementById('repair-view-note').textContent=repairZoom>1?'拖动空白处平移视图':'可使用工具放大细节';
  document.querySelector('[data-action="zoom-out"]').disabled=repairZoom<=1;
  document.querySelector('[data-action="zoom-in"]').disabled=repairZoom>=2.2;
  const selected=repairPieces.find(p=>p.id===selectedPiece && !p.locked);
  const anchor=selected?selected.center.map((v,i)=>v+selected.offset[i]):challenge.imageCenter;
  if (repairZoom===1) { viewport.scrollTo(0,0); return; }
  const scale=svg.getBoundingClientRect().width/challenge.viewBox[2];
  viewport.scrollTo((anchor[0]-challenge.viewBox[0])*scale-viewport.clientWidth/2,(anchor[1]-challenge.viewBox[1])*scale-viewport.clientHeight/2);
}

function updateWorkshop() {
  save(workshopKey,workshopLayers);
  if (route()[0]!=='workshop') return;
  const focused=document.activeElement?.closest('[data-action]');
  const action=focused?.dataset.action,assetId=focused?.dataset.assetId,layerId=focused?.dataset.layerId;
  const scrolls=[...document.querySelectorAll('.asset-list,.workshop-layer-list')].map(el=>[el.scrollLeft,el.scrollTop]);
  render();
  document.querySelectorAll('.asset-list,.workshop-layer-list').forEach((el,i)=>{if(scrolls[i])el.scrollTo(...scrolls[i]);});
  const candidate=action && [...document.querySelectorAll('[data-action]')].find(el=>el.dataset.action===action && el.dataset.assetId===assetId && el.dataset.layerId===layerId && !el.disabled);
  const fallback=document.querySelector('.layer-choice.selected')||document.querySelector('.asset-choice:not(:disabled)');
  (candidate||fallback)?.focus({preventScroll:true});
}
function addWorkshopLayer(assetId,x=50,y=50) {
  if (!patterns.some(p=>p.id===assetId) || !hasPattern(assetId) || workshopLayers.length>=maxWorkshopLayers) return;
  const layer={id:'layer-'+Date.now()+'-'+Math.random().toString(36).slice(2,5),assetId,x:Math.max(0,Math.min(100,x)),y:Math.max(0,Math.min(100,y)),scale:1,rot:0};
  workshopLayers.push(layer);selectedLayer=layer.id;updateWorkshop();
}
function cancelAssetDrag() {
  draggingAsset?.ghost?.remove();draggingAsset=null;
  document.getElementById('workshop-canvas')?.classList.remove('drop-ready');
}
function setupAssetDrag(canvas) {
  const library=document.querySelector('.asset-list');
  library.addEventListener('pointerdown',event=>{
    const button=event.target.closest('[data-asset-id]');
    if (!button || button.disabled || event.button!==0 || (event.pointerType!=='mouse' && !button.hasAttribute('data-asset-drag'))) return;
    if (!hasPattern(button.dataset.assetId) || workshopLayers.length>=maxWorkshopLayers) return;
    draggingAsset={assetId:button.dataset.assetId,pointer:event.pointerId,startX:event.clientX,startY:event.clientY,button,moved:false,ghost:null};
    button.setPointerCapture(event.pointerId);
  });
  library.addEventListener('pointermove',event=>{
    const drag=draggingAsset;if (!drag || drag.pointer!==event.pointerId) return;
    if (!drag.moved && Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY)<6) return;
    drag.moved=true;event.preventDefault();
    if (!drag.ghost) {
      const p=item(drag.assetId),ghost=document.createElement('div');ghost.className='asset-drag-preview';ghost.setAttribute('aria-hidden','true');
      ghost.innerHTML=`<img src="${p.puzzleImage||p.thumbnail}" alt="">`;document.body.appendChild(ghost);drag.ghost=ghost;
    }
    drag.ghost.style.left=event.clientX+'px';drag.ghost.style.top=event.clientY+'px';
    const r=canvas.getBoundingClientRect();
    canvas.classList.toggle('drop-ready',event.clientX>=r.left && event.clientX<=r.right && event.clientY>=r.top && event.clientY<=r.bottom);
  });
  const end=event=>{
    const drag=draggingAsset;if (!drag || drag.pointer!==event.pointerId) return;
    const r=canvas.getBoundingClientRect(),valid=event.type==='pointerup' && drag.moved && event.clientX>=r.left && event.clientX<=r.right && event.clientY>=r.top && event.clientY<=r.bottom;
    if (drag.moved) {
      const stopClick=click=>{click.preventDefault();click.stopPropagation();};
      drag.button.addEventListener('click',stopClick,{capture:true,once:true});setTimeout(()=>drag.button.removeEventListener('click',stopClick,true),0);
    }
    cancelAssetDrag();
    if (valid) addWorkshopLayer(drag.assetId,(event.clientX-r.left)/r.width*100,(event.clientY-r.top)/r.height*100);
  };
  library.addEventListener('pointerup',end);library.addEventListener('pointercancel',end);library.addEventListener('lostpointercapture',end);
}
function setupWorkshop() {
  const canvas=document.getElementById('workshop-canvas');
  setupAssetDrag(canvas);
  canvas.addEventListener('pointerdown',event=>{
    const node=event.target.closest('[data-layer]'); if (!node) return;
    const layer=workshopLayers.find(x=>x.id===node.dataset.layer); if (!layer) return;
    selectedLayer=layer.id;
    draggingLayer={id:layer.id,pointer:event.pointerId,startX:event.clientX,startY:event.clientY,x:layer.x,y:layer.y};
    canvas.setPointerCapture(event.pointerId); event.preventDefault(); renderWorkshopSelection();
  });
  canvas.addEventListener('pointermove',event=>{
    if (!draggingLayer || draggingLayer.pointer!==event.pointerId) return;
    const layer=workshopLayers.find(x=>x.id===draggingLayer.id),r=canvas.getBoundingClientRect();
    layer.x=Math.max(0,Math.min(100,draggingLayer.x+(event.clientX-draggingLayer.startX)/r.width*100));
    layer.y=Math.max(0,Math.min(100,draggingLayer.y+(event.clientY-draggingLayer.startY)/r.height*100));
    const node=canvas.querySelector(`[data-layer="${layer.id}"]`); node.style.left=layer.x+'%'; node.style.top=layer.y+'%';
  });
  const end=event=>{ if (draggingLayer?.pointer===event.pointerId) { draggingLayer=null; save(workshopKey,workshopLayers); } };
  canvas.addEventListener('pointerup',end); canvas.addEventListener('pointercancel',end);canvas.addEventListener('lostpointercapture',end);
}
function renderWorkshopSelection() {
  document.querySelectorAll('.art-layer').forEach(x=>x.classList.toggle('selected',x.dataset.layer===selectedLayer));
  const layer=workshopLayers.find(x=>x.id===selectedLayer),slider=document.getElementById('scale-range');
  if (slider) { slider.disabled=!layer; slider.value=layer?.scale||1; }
  document.querySelectorAll('[data-action="layer-left"],[data-action="layer-right"],[data-action="delete-layer"]').forEach(x=>x.disabled=!layer);
  const duplicate=document.querySelector('[data-action="duplicate-layer"]');
  if (duplicate) duplicate.disabled=!layer||workshopLayers.length>=maxWorkshopLayers;
  const radial=document.querySelector('[data-action="radial-copy"]');
  if (radial) radial.disabled=!layer||workshopLayers.length+6>maxWorkshopLayers;
  const label=document.getElementById('workshop-selection');
  if (label) label.textContent=layer?'已选择：'+item(layer.assetId).name:'点击画布或图层列表选择纹饰';
  document.querySelectorAll('.layer-choice').forEach(button=>{const active=button.dataset.layerId===selectedLayer;button.classList.toggle('selected',active);button.setAttribute('aria-pressed',String(active));});
  const index=workshopLayers.findIndex(x=>x.id===selectedLayer),up=document.querySelector('[data-action="layer-up"]'),down=document.querySelector('[data-action="layer-down"]');
  if (up) up.disabled=index<0||index===workshopLayers.length-1;
  if (down) down.disabled=index<=0;
}
function radialCopies(layer) {
  const batch='ring-'+Date.now()+'-'+Math.random().toString(36).slice(2,6);
  const scale=Math.max(.35,Math.min(layer.scale*.68,.8));
  return Array.from({length:6},(_,i)=>{
    const angle=i*Math.PI/3-Math.PI/2;
    return {id:`${batch}-${i}`,assetId:layer.assetId,x:50+27*Math.cos(angle),y:50+27*Math.sin(angle),scale,rot:layer.rot+i*60};
  });
}
async function downloadWork() {
  if (!workshopLayers.length) return;
  const exportLayers=workshopLayers.map(layer=>({...layer}));
  const out=document.createElement('canvas'); out.width=1200; out.height=1320;
  const ctx=out.getContext('2d'); ctx.fillStyle='#eee4d4'; ctx.fillRect(0,0,out.width,out.height);
  const sources=new Map();
  for (const layer of exportLayers) {
    if (sources.has(layer.assetId)) continue;
    const p=item(layer.assetId),source=new Image(); source.src=p.puzzleImage||p.thumbnail; await source.decode();
    sources.set(layer.assetId,source);
  }
  ctx.save();ctx.beginPath();ctx.rect(0,0,1200,1200);ctx.clip();
  for (const layer of exportLayers) {
    const source=sources.get(layer.assetId),width=out.width*workshopLayerWidth/100*layer.scale,height=width*source.naturalHeight/source.naturalWidth;
    ctx.save(); ctx.translate(layer.x*12,layer.y*12); ctx.rotate(layer.rot*Math.PI/180);
    ctx.drawImage(source,-width/2,-height/2,width,height); ctx.restore();
  }
  ctx.restore();
  ctx.strokeStyle='#cdbba2'; ctx.beginPath(); ctx.moveTo(0,1200); ctx.lineTo(1200,1200); ctx.stroke();
  ctx.fillStyle='#372518'; ctx.font='20px sans-serif'; ctx.fillText('万纹有灵 · 数字纹饰拼贴',34,1238);
  const used=[...new Set(exportLayers.map(x=>x.assetId))];
  ctx.font='16px sans-serif'; ctx.fillText('素材：'+used.map(id=>item(id).name).join('、'),34,1269,1130);
  const credits=used.filter(id=>item(id).visualType==='artifact').map(id=>item(id).sourceListingName||item(id).imageCredit);
  if (credits.length) ctx.fillText('影像：'+credits.join('；'),34,1299,1130);
  const a=document.createElement('a'); a.download='万纹有灵-数字拼贴.png'; a.href=out.toDataURL('image/png'); a.click();
  save(workshopKey,workshopLayers);
}

document.addEventListener('click',event=>{
  const goButton=event.target.closest('[data-go]');
  if (goButton) { go(goButton.dataset.go); return; }
  const filter=event.target.closest('[data-filter]');
  if (filter) { collectionFilter=filter.dataset.filter; refreshCollectionFocus('data-filter',collectionFilter); return; }
  const chapterFilter=event.target.closest('[data-chapter-filter]');
  if (chapterFilter) { collectionChapter=chapterFilter.dataset.chapterFilter; refreshCollectionFocus('data-chapter-filter',collectionChapter); return; }
  const cultureFilter=event.target.closest('[data-culture-filter]');
  if (cultureFilter) { collectionCulture=cultureFilter.dataset.cultureFilter; refreshCollectionFocus('data-culture-filter',collectionCulture); return; }
  const colorFilter=event.target.closest('[data-color-filter]');
  if (colorFilter) { collectionColor=colorFilter.dataset.colorFilter; refreshCollectionFocus('data-color-filter',collectionColor); return; }
  const meaningFilter=event.target.closest('[data-meaning-filter]');
  if (meaningFilter) { collectionMeaning=meaningFilter.dataset.meaningFilter; refreshCollectionFocus('data-meaning-filter',collectionMeaning); return; }
  const exhibit=event.target.closest('[data-exhibit-id]');
  if (exhibit) { selectExhibit(exhibit.dataset.exhibitId,`[data-exhibit-id="${exhibit.dataset.exhibitId}"]`); return; }
  const exhibitStep=event.target.closest('[data-exhibit-step]');
  if (exhibitStep) {
    const current=route()[1]?patterns.filter(p=>p.chapter===route()[1]):patterns;
    if (!current.length) return;
    const index=current.findIndex(p=>p.id===activeExhibitId);
    selectExhibit(current[(index+Number(exhibitStep.dataset.exhibitStep)+current.length)%current.length].id,`[data-exhibit-step="${exhibitStep.dataset.exhibitStep}"]`);
    return;
  }
  const observation=event.target.closest('[data-observation]');
  if (observation) { selectStoryObservation(Number(observation.dataset.observation),observation); return; }
  const action=event.target.closest('[data-action]');
  if (!action) return;
  const name=action.dataset.action;
  if (name==='clear-collection-filters') { collectionFilter=collectionChapter=collectionCulture=collectionColor=collectionMeaning='all';refreshCollectionFocus('data-filter','all');return; }
  if (name==='toggle-story-zoom') {
    if (storyZoom?.patternId===challenge?.patternId) storyZoom=null;
    else {
      const rect=action.querySelector('img').getBoundingClientRect();
      const clamp=v=>Math.max(5,Math.min(95,Math.round(v)));
      activeObservation=-1;
      storyZoom={patternId:challenge.patternId,x:event.detail?clamp((event.clientX-rect.left)/rect.width*100):50,y:event.detail?clamp((event.clientY-rect.top)/rect.height*100):50,scale:1.9};
      updateStoryObservation();
    }
    applyStoryZoom(); return;
  }
  if (name==='reset-story-zoom') { storyZoom=null; applyStoryZoom(); document.querySelector('.story-zoom-target')?.focus({preventScroll:true}); return; }
  if (name==='zoom-in' || name==='zoom-out' || name==='reset-view') {
    repairZoom=name==='reset-view'?1:Math.max(1,Math.min(2.2,Math.round((repairZoom+(name==='zoom-in' ? 0.4 : -0.4))*10)/10));
    applyRepairZoom(); return;
  }
  if (name==='rotate-left') rotateSelected(-90);
  if (name==='rotate-right') rotateSelected(90);
  if (name==='hint') {
    if (!repairPieces.some(p=>p.id===selectedPiece && !p.locked)) selectedPiece=repairPieces.find(p=>!p.locked)?.id||null;
    if (!selectedPiece) return;
    if (!repairRun.hintedPieces.includes(selectedPiece)) repairRun.hintedPieces.push(selectedPiece);
    updateRepair();
    const targets=[...document.querySelectorAll('.target')];
    targets.forEach(x=>x.classList.toggle('hint',x.dataset.target===selectedPiece));
    setTimeout(()=>targets.forEach(x=>x.classList.remove('hint')),1800);
  }
  if (name==='reset-repair') { repairPieces=null; repairRun=null; selectedPiece=null; draggingPiece=null; draggingRepairView=null; repairZoom=1; render(); document.querySelector('[data-action="reset-repair"]')?.focus({preventScroll:true}); }
  if (name==='add-layer') {
    addWorkshopLayer(action.dataset.assetId);return;
  }
  if (name==='select-layer') { if(workshopLayers.some(layer=>layer.id===action.dataset.layerId)){selectedLayer=action.dataset.layerId;renderWorkshopSelection();}return; }
  const layer=workshopLayers.find(x=>x.id===selectedLayer);
  if (layer && (name==='layer-up' || name==='layer-down')) {
    const index=workshopLayers.indexOf(layer),target=index+(name==='layer-up'?1:-1);
    if (target>=0 && target<workshopLayers.length) {workshopLayers.splice(index,1);workshopLayers.splice(target,0,layer);updateWorkshop();}return;
  }
  if (layer && name==='layer-left') { layer.rot-=15; updateWorkshop(); }
  if (layer && name==='layer-right') { layer.rot+=15; updateWorkshop(); }
  if (layer && name==='duplicate-layer') {
    if (workshopLayers.length>=maxWorkshopLayers) return;
    const copy={...layer,id:'layer-'+Date.now()+'-'+Math.random().toString(36).slice(2,5),x:Math.min(90,layer.x+9),y:Math.min(90,layer.y+9)};
    workshopLayers.push(copy); selectedLayer=copy.id; updateWorkshop();
  }
  if (layer && name==='radial-copy') {
    if (workshopLayers.length+6>maxWorkshopLayers) return;
    const copies=radialCopies(layer);
    workshopLayers.push(...copies); selectedLayer=copies[0].id; updateWorkshop();
  }
  if (layer && name==='delete-layer') { const index=workshopLayers.indexOf(layer);workshopLayers=workshopLayers.filter(x=>x.id!==layer.id);selectedLayer=workshopLayers[Math.min(index,workshopLayers.length-1)]?.id||null;updateWorkshop(); }
  if (name==='download-work') downloadWork();
});
document.addEventListener('input',event=>{
  if (event.target.id!=='scale-range') return;
  const layer=workshopLayers.find(x=>x.id===selectedLayer); if (!layer) return;
  layer.scale=Number(event.target.value);
  const node=document.querySelector(`[data-layer="${layer.id}"]`);
  if (node) node.style.transform=`translate(-50%,-50%) rotate(${layer.rot}deg) scale(${layer.scale})`;
  save(workshopKey,workshopLayers);
});
document.addEventListener('keydown',event=>{
  if (route()[0]!=='repair' || !selectedPiece) return;
  const p=repairPieces?.find(x=>x.id===selectedPiece); if (!p || p.locked) return;
  if (event.key.toLowerCase()==='r') { rotateSelected(90); event.preventDefault(); }
  const steps={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]};
  if (steps[event.key]) { p.offset=[p.offset[0]+steps[event.key][0],p.offset[1]+steps[event.key][1]]; updateRepair(); trySnap(p); event.preventDefault(); }
  if (event.key==='Enter') { trySnap(p); event.preventDefault(); }
});
window.addEventListener('hashchange',renderRoute);
Promise.all([
  fetch('./data/patterns.json').then(r=>{if(!r.ok)throw Error('patterns');return r.json();}),
  fetch('./data/chapters.json').then(r=>{if(!r.ok)throw Error('chapters');return r.json();}),
  fetch('./data/styles.json').then(r=>{if(!r.ok)throw Error('styles');return r.json();}),
  fetch('./data/challenge.json').then(r=>{if(!r.ok)throw Error('geometry');return r.json();}),
  fetch('./data/levels.json').then(r=>{if(!r.ok)throw Error('levels');return r.json();}),
  fetch('./data/catalog.json').then(r=>{if(!r.ok)throw Error('catalog');return r.json();}),
  import('./puzzle-geometry.mjs')
]).then(([p,c,s,g,l,cat,builder])=>{patterns=p;chapters=c;styles=s;geometry=g;levels=l;catalog=cat;geometryTools=builder;render();})
.catch(()=>{app.innerHTML='<main style="padding:5vw;color:#fff;background:#15110f;min-height:100vh"><h1>展馆资料暂时无法载入</h1><p>请通过本地网页服务打开项目，并检查数据文件。</p></main>';});
