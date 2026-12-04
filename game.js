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
  const filters=[...document.querySelectorAll('[data-filter]')];
  const stepDuration=390;
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const foldCanvas=els['fold-canvas'];
  const scrub=els['fold-range'];
  let filter='all',list=questions,index=0,current=questions[0];
  let rotation=0,foldRotation=0,progress=0,yaw=0,pitch=0,drag=null,frame=0;

  function surface(){return V.surface(current.model,current.net.mode);}
  function renderNet(){
    V.drawNet(els['net-canvas'],surface(),current.net,rotation,1,current.type==='mono');
  }
  function renderFold(){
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
  function showQuestion(question){
    stop();
    current=question;
    rotation=0;
    resetPose();
    const isSample=question===sample;
    els.prev.disabled=isSample?false:index===0;
    els.next.disabled=isSample||index===list.length-1;
    els.prev.setAttribute('aria-label',isSample?'返回刚才的题目':'上一题');
    if(isSample) els.position.textContent='教学样题';
    else els.position.replaceChildren(document.createTextNode(String(question.number).padStart(2,'0')+' '),
      Object.assign(document.createElement('span'),{textContent:'/ '+questions.length}));
    const label=isSample?'教学样题':('题库第 '+question.number+' 题');
    els.position.title=label;
    els['net-canvas'].setAttribute('aria-label',label+'展开图');
    els['model-result'].hidden=true;
    foldCanvas.setAttribute('aria-label','从展开图折成立体模型的动画');
    syncPlayback();
    renderNet();
    renderFold();
  }
  function go(next){
    if(next<0||next>=list.length) return;
    index=next;
    showQuestion(list[index]);
  }
  function changeFilter(next,question){
    filter=next;
    list=questions.filter(q=>filter==='all'||filter===q.type);
    for(const button of filters) button.setAttribute('aria-pressed',String(button.dataset.filter===filter));
    go(Math.max(0,list.indexOf(question)));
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
  function openLibrary(){
    const body=els['library-content'];
    body.replaceChildren();
    for(const [type,title,description] of [
      ['color','彩色题','有色块和表面图案'],
      ['mono','单色题','同一批模型的另一套展开图'],
    ]){
      const section=document.createElement('section');
      section.className='library-group';
      const h=document.createElement('h3');
      h.textContent=title;
      h.append(Object.assign(document.createElement('span'),{textContent:description}));
      const grid=document.createElement('div');
      grid.className='library-grid';
      for(const q of questions.filter(item=>item.type===type)){
        const button=document.createElement('button');
        button.type='button';
        button.textContent=String(q.number).padStart(2,'0');
        button.setAttribute('aria-label','第 '+q.number+' 题');
        if(q===current) button.setAttribute('aria-current','true');
        button.addEventListener('click',()=>{
          els['library-dialog'].close();
          changeFilter(filter==='all'||filter===q.type?filter:q.type,q);
        });
        grid.append(button);
      }
      section.append(h,grid);
      body.append(section);
    }
    els['library-dialog'].showModal();
  }

  for(const button of filters) button.addEventListener('click',()=>changeFilter(button.dataset.filter,current));
  els.prev.addEventListener('click',()=>go(current===sample?index:index-1));
  els.next.addEventListener('click',()=>go(index+1));
  els['open-library'].addEventListener('click',openLibrary);
  els['open-help'].addEventListener('click',()=>els['help-dialog'].showModal());
  els['open-sample'].addEventListener('click',()=>{
    els['help-dialog'].close();
    showQuestion(sample);
    els['play-fold'].focus();
  });
  els['rotate-net'].addEventListener('click',()=>{
    rotation=(rotation+1)%4;
    renderNet();
    if(progress===0&&!frame){
      foldRotation=rotation;
      renderFold();
    }
  });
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
    if(event.target!==document.body||event.repeat||els['library-dialog'].open||els['help-dialog'].open) return;
    if(event.code==='Space'){event.preventDefault();play();}
    if(event.key==='ArrowLeft') els.prev.click();
    if(event.key==='ArrowRight') els.next.click();
  });
  const observer=new ResizeObserver(()=>{
    renderNet();
    renderFold();
  });
  observer.observe(els['net-canvas']);
  observer.observe(foldCanvas);
  els['bank-size'].textContent=questions.length;
  go(0);
})();
