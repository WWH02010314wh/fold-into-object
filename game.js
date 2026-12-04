(function () {
  const V=FoldView;
  const order=['rangefinder','arcade','chair','terrace','walker','van','instant','cashier',
    'sofa','chimney','service','truck','slr','jukebox','armchair','watchtower','antenna','bus',
    'camcorder','vending','chaise','gate','crawler','pickup'];
  const byId=new Map(FoldModels.items.map(model=>[model.id,model]));
  const questions=['color','mono'].flatMap((type,difficulty)=>order.map((id,i)=>({
    model:byId.get(id),type,number:i+1+difficulty*order.length,net:FoldBank[id][difficulty],
  })));
  const sample={model:byId.get('toolbox'),type:'sample',net:FoldBank.toolbox[0]};
  const els=Object.fromEntries([...document.querySelectorAll('[id]')].map(el=>[el.id,el]));
  const viewer=els.viewer;
  const netCanvas=els['net-canvas'];
  const allSheets=[...questions,sample];
  const filters=[...document.querySelectorAll('[data-filter]')];
  const stepDuration=390;
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const foldCanvas=els['fold-canvas'];
  const scrub=els['fold-range'];
  let displayed=allSheets,viewerList=allSheets,index=0,current=questions[0],mode='net';
  let zoom=1,netYaw=0,netPitch=0,pan=[0,0];
  const pointers=new Map();
  const typeText={color:'彩色',mono:'单色',sample:'样题'};
  function questionTitle(q){return q===sample?'教学样题':'第 '+String(q.number).padStart(2,'0')+' 题';}
  function selectTile(question){
    for(const tile of tiles) tile.button.classList.toggle('is-selected',tile.question===question);
  }
  const tiles=allSheets.map(question=>{
    const button=document.createElement('button');
    button.className='board-tile';
    button.type='button';
    button.dataset.type=question.type;
    const name=questionTitle(question)+' '+(question===sample?'':'· '+typeText[question.type]+' ')+'展开图';
    button.setAttribute('aria-label',name);
    button.title=name;
    const canvas=document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    const label=document.createElement('span');
    label.className='board-number';
    label.textContent=question===sample?'样':String(question.number).padStart(2,'0');
    label.setAttribute('aria-hidden','true');
    button.append(canvas,label);
    button.addEventListener('click',event=>{
      selectTile(question);
      if(event.detail===0||event.pointerType==='touch'||matchMedia('(pointer: coarse)').matches) openViewer(question);
    });
    button.addEventListener('dblclick',()=>openViewer(question));
    els['board-grid'].append(button);
    return {question,button,canvas};
  });
  function renderBoard(){
    for(const {question,button,canvas} of tiles){
      if(button.hidden) continue;
      V.drawNet(canvas,V.surface(question.model,question.net.mode),question.net,0,1,question.type==='mono');
    }
  }
  function filterBoard(filter){
    displayed=filter==='all'?allSheets:allSheets.filter(q=>q.type===filter);
    for(const button of filters) button.setAttribute('aria-pressed',String(button.dataset.filter===filter));
    for(const tile of tiles) tile.button.hidden=!displayed.includes(tile.question);
    els['board-count'].textContent=displayed.length+' 张';
    renderBoard();
  }
  let rotation=0,foldRotation=0,progress=0,yaw=0,pitch=0,drag=null,frame=0;

  function surface(){return V.surface(current.model,current.net.mode);}
  function renderNet(){
    if(!viewer.open||mode!=='net') return;
    const mono=current.type==='mono';
    if(netYaw===0&&netPitch===0) V.drawNet(netCanvas,surface(),current.net,rotation,zoom,mono,pan);
    else V.drawModel(netCanvas,surface(),{yaw:netYaw,pitch:netPitch,net:current.net,progress:0,rotation,mono,flat:true,zoom,pan});
  }
  function renderFold(){
    if(!viewer.open||mode!=='fold') return;
    const mono=current.type==='mono';
    if(progress===0) V.drawNet(foldCanvas,surface(),current.net,foldRotation,1,mono);
    else V.drawModel(foldCanvas,surface(),{
      yaw,pitch,net:current.net,progress,rotation:foldRotation,mono,
    });
  }
  function syncPlayback(){
    const percent=progress===1?100:Math.min(99,Math.floor(progress*100));
    const resultVisible=progress===1;
    const result=els['model-result'];
    const steps=current.net.order.length;
    const step=Math.max(0,Math.ceil(progress*steps-1e-8));
    scrub.value=String(progress===1?1000:Math.min(999,Math.round(progress*1000)));
    scrub.setAttribute('aria-valuetext',percent+'%');
    els['fold-percent'].textContent=percent+'%';
    els['fold-step'].textContent=step+' / '+steps+' 折';
    els['prev-step'].disabled=progress===0;
    els['next-step'].disabled=resultVisible;
    els['play-fold'].textContent=frame?'暂停':progress===1?'重播折叠':progress>0?'继续播放':'播放折叠';
    els['back-to-flat'].disabled=progress===0&&!frame;
    els['reset-view'].disabled=yaw===0&&pitch===0;
    foldCanvas.classList.toggle('can-orbit',progress>0);
    if(resultVisible&&result.hidden){
      els['model-name'].textContent=current.model.name;
      els['model-clue'].textContent=current.model.clue;
      foldCanvas.setAttribute('aria-label',current.model.name+'，折叠完成的立体模型');
    }else if(!resultVisible&&!result.hidden){
      foldCanvas.setAttribute('aria-label','从展开图折成立体模型的动画');
    }
    result.hidden=!resultVisible;
  }
  function showProgress(next){
    progress=next;
    syncPlayback();
    renderFold();
  }
  function stop(){
    if(frame) cancelAnimationFrame(frame);
    frame=0;
  }
  function resetPose(){
    progress=0;
    foldRotation=rotation;
    yaw=0;
    pitch=0;
    drag=null;
  }
  function resetInspection(){
    zoom=1;
    netYaw=netPitch=0;
    pan=[0,0];
    pointers.clear();
    rotation=0;
    syncZoom();
  }
  function syncZoom(){
    els['zoom-level'].textContent=Math.round(zoom*100)+'%';
    els['zoom-out'].disabled=zoom<=.6;
    els['zoom-in'].disabled=zoom>=3;
  }
  function adjustZoom(next){
    zoom=Math.min(3,Math.max(.6,next));
    syncZoom();
    renderNet();
  }
  function showQuestion(question){
    stop();
    current=question;
    resetInspection();
    resetPose();
    selectTile(question);
    els.prev.disabled=index===0;
    els.next.disabled=index===viewerList.length-1;
    const label=questionTitle(question);
    els['viewer-title'].textContent=question===sample?label:label+' · '+typeText[question.type];
    netCanvas.setAttribute('aria-label',label+'可旋转的展开图');
    els['model-result'].hidden=true;
    foldCanvas.setAttribute('aria-label','从展开图折成立体模型的动画');
    syncPlayback();
    renderNet();
    renderFold();
  }
  function openViewer(question){
    if(viewer.open) return;
    viewerList=displayed.includes(question)?displayed:[question];
    index=viewerList.indexOf(question);
    viewer.showModal();
    setMode('net');
    showQuestion(question);
  }
  function go(next){
    if(next<0||next>=viewerList.length) return;
    index=next;
    showQuestion(viewerList[index]);
  }
  function setMode(next){
    stop();
    mode=next;
    els['net-panel'].hidden=mode!=='net';
    els['fold-panel'].hidden=mode!=='fold';
    els['show-net'].setAttribute('aria-pressed',String(mode==='net'));
    els['show-fold'].setAttribute('aria-pressed',String(mode==='fold'));
    syncPlayback();
    renderNet();
    renderFold();
  }
  function playTo(target){
    stop();
    const startProgress=progress;
    const start=performance.now();
    const distance=target-startProgress;
    const time=Math.max(130,Math.abs(distance)*current.net.order.length*(reducedMotion.matches?160:stepDuration));
    function tick(now){
      const fraction=Math.min(1,(now-start)/time);
      const next=fraction===1?target:startProgress+distance*fraction;
      frame=fraction===1?0:requestAnimationFrame(tick);
      showProgress(next);
    }
    frame=requestAnimationFrame(tick);
    syncPlayback();
  }
  function play(){
    if(frame){
      stop();
      syncPlayback();
      return;
    }
    if(progress===1) resetPose();
    playTo(1);
  }
  function stepBy(direction){
    const count=current.net.order.length;
    const live=progress*count;
    const step=direction>0?Math.floor(live+1e-8)+1:Math.ceil(live-1e-8)-1;
    playTo(Math.max(0,Math.min(count,step))/count);
  }
  for(const button of filters) button.addEventListener('click',()=>filterBoard(button.dataset.filter));
  els.prev.addEventListener('click',()=>go(index-1));
  els.next.addEventListener('click',()=>go(index+1));
  els['show-net'].addEventListener('click',()=>setMode('net'));
  els['show-fold'].addEventListener('click',()=>setMode('fold'));
  els['open-help'].addEventListener('click',()=>els['help-dialog'].showModal());
  els['open-sample'].addEventListener('click',()=>{
    els['help-dialog'].close();
    openViewer(sample);
  });
  viewer.addEventListener('close',stop);
  for(const dialog of [viewer,els['help-dialog']]){
    dialog.addEventListener('click',event=>{if(event.target===dialog) dialog.close();});
  }
  els['rotate-net'].addEventListener('click',()=>{
    rotation=(rotation+1)%4;
    renderNet();
    if(progress===0) foldRotation=rotation;
  });
  els['reset-net'].addEventListener('click',()=>{
    resetInspection();
    if(progress===0) foldRotation=0;
    renderNet();
  });
  els['zoom-in'].addEventListener('click',()=>adjustZoom(zoom+.2));
  els['zoom-out'].addEventListener('click',()=>adjustZoom(zoom-.2));
  netCanvas.addEventListener('wheel',event=>{
    event.preventDefault();
    adjustZoom(zoom*Math.exp(-event.deltaY*.002));
  },{passive:false});
  netCanvas.addEventListener('pointerdown',event=>{
    if(event.button!==0) return;
    pointers.set(event.pointerId,[event.clientX,event.clientY]);
    netCanvas.setPointerCapture(event.pointerId);
  });
  netCanvas.addEventListener('pointermove',event=>{
    const previous=pointers.get(event.pointerId);
    if(!previous) return;
    const point=[event.clientX,event.clientY];
    pointers.set(event.pointerId,point);
    if(pointers.size===2){
      const other=[...pointers].find(([id])=>id!==event.pointerId)[1];
      const before=Math.hypot(...FoldGeometry.sub(previous,other));
      if(before>0) adjustZoom(zoom*Math.hypot(...FoldGeometry.sub(point,other))/before);
      return;
    }
    if(pointers.size!==1) return;
    const [dx,dy]=FoldGeometry.sub(point,previous);
    if(event.shiftKey){
      pan=[Math.max(-netCanvas.clientWidth*.7,Math.min(netCanvas.clientWidth*.7,pan[0]+dx)),
        Math.max(-netCanvas.clientHeight*.7,Math.min(netCanvas.clientHeight*.7,pan[1]+dy))];
    }else{
      netYaw+=dx*.012;
      netPitch=Math.max(-1.43,Math.min(1.43,netPitch+dy*.012));
    }
    renderNet();
  });
  for(const event of ['lostpointercapture','pointercancel'])
    netCanvas.addEventListener(event,e=>pointers.delete(e.pointerId));

  els['play-fold'].addEventListener('click',play);
  els['prev-step'].addEventListener('click',()=>stepBy(-1));
  els['next-step'].addEventListener('click',()=>stepBy(1));
  els['back-to-flat'].addEventListener('click',()=>{
    stop();
    resetPose();
    showProgress(0);
  });
  els['reset-view'].addEventListener('click',()=>{
    yaw=pitch=0;
    syncPlayback();
    renderFold();
  });
  scrub.addEventListener('input',()=>{
    stop();
    showProgress(Number(scrub.value)/1000);
  });
  foldCanvas.addEventListener('pointerdown',event=>{
    if(!progress||drag||event.button!==0) return;
    stop();
    syncPlayback();
    drag={id:event.pointerId,x:event.clientX,y:event.clientY};
    foldCanvas.setPointerCapture(event.pointerId);
  });
  foldCanvas.addEventListener('pointermove',event=>{
    if(!drag||drag.id!==event.pointerId) return;
    yaw+=(event.clientX-drag.x)*.011;
    pitch=Math.max(-1.3,Math.min(1.18,pitch+(event.clientY-drag.y)*.009));
    drag={id:drag.id,x:event.clientX,y:event.clientY};
    syncPlayback();
    renderFold();
  });
  function releasePointer(){drag=null;}
  foldCanvas.addEventListener('lostpointercapture',releasePointer);
  foldCanvas.addEventListener('pointercancel',releasePointer);

  document.addEventListener('keydown',event=>{
    if(!viewer.open||event.repeat||event.target.matches('input,button')) return;
    if(event.code==='Space'&&mode==='fold'){event.preventDefault();play();}
    if(event.key==='ArrowLeft') go(index-1);
    if(event.key==='ArrowRight') go(index+1);
  });
  const viewObserver=new ResizeObserver(()=>{
    renderNet();
    renderFold();
  });
  viewObserver.observe(netCanvas);
  viewObserver.observe(foldCanvas);
  const boardObserver=new ResizeObserver(renderBoard);
  boardObserver.observe(els['board-grid']);
  filterBoard('all');
})();
