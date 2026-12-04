(function () {
  const axes = [
    { id:'x+', n:[1,0,0], u:[0,0,-1], v:[0,1,0], axis:0, sign:1 },
    { id:'x-', n:[-1,0,0], u:[0,0,1], v:[0,1,0], axis:0, sign:-1 },
    { id:'y+', n:[0,1,0], u:[1,0,0], v:[0,0,-1], axis:1, sign:1 },
    { id:'y-', n:[0,-1,0], u:[1,0,0], v:[0,0,1], axis:1, sign:-1 },
    { id:'z+', n:[0,0,1], u:[1,0,0], v:[0,1,0], axis:2, sign:1 },
    { id:'z-', n:[0,0,-1], u:[-1,0,0], v:[0,1,0], axis:2, sign:-1 },
  ];
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,k) => a.map(v=>v*k);
  const dot = (a,b) => a.reduce((sum,v,i)=>sum+v*b[i],0);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = v => mul(v,1/Math.hypot(...v));
  const turn = ([x,y],r) => [[x,y],[-y,x],[-x,-y],[y,-x]][r];
  const approx = (a,b) => a.every((v,i)=>Math.abs(v-b[i])<1e-6);
  const edgeKey = (a,b) => [a.join(','),b.join(',')].sort().join('|');

  function surface(model, mode=0) {
    const cuts = [0,1,2].map(axis =>
      [...new Set(model.boxes.flatMap(b=>[b.min[axis],b.max[axis]]))].sort((a,b)=>a-b));
    const occupied = new Map();
    for(let x=0;x<cuts[0].length-1;x++) for(let y=0;y<cuts[1].length-1;y++) for(let z=0;z<cuts[2].length-1;z++){
      const index = [x,y,z];
      const point = index.map((v,axis)=>cuts[axis][v]);
      const box = model.boxes.findLast(b=>point.every((v,i)=>v>=b.min[i] && v<b.max[i]));
      if(box) occupied.set(index.join(','),{index,tone:box.tone});
    }
    const faces=[], edges=new Map();
    for(const {index,tone} of occupied.values()){
      const lo=index.map((v,i)=>cuts[i][v]);
      const hi=index.map((v,i)=>cuts[i][v+1]);
      for(const axis of axes){
        if(occupied.has(add(index,axis.n).join(','))) continue;
        const { n,u,v }=axis;
        const p=lo.map((a,i)=>n[i]+u[i]+v[i]<0?hi[i]:a);
        if(axis.sign===1) p[axis.axis]=hi[axis.axis];
        else p[axis.axis]=lo[axis.axis];
        const size=sub(hi,lo);
        const du=mul(u,Math.abs(dot(size,u))), dv=mul(v,Math.abs(dot(size,v)));
        const corners=[p,add(p,du),add(add(p,du),dv),add(p,dv)];
        const face={id:faces.length,axis,p,corners,tone,edges:[],group:-1};
        faces.push(face);
        corners.forEach((a,i)=>{
          const b=corners[(i+1)%4], key=edgeKey(a,b);
          if(!edges.has(key)) edges.set(key,{a,b,faces:[]});
          const edge=edges.get(key);
          edge.faces.push(face);
          face.edges.push(edge);
        });
      }
    }
    for(const edge of edges.values()) if(edge.faces.length!==2)
      throw Error(model.id+' 的表面存在非流形棱边 '+edgeKey(edge.a,edge.b));
    const groups=[];
    for(const seed of faces){
      if(seed.group>=0) continue;
      const group={id:groups.length,p:seed.p,axis:seed.axis,faces:[seed],links:[]};
      groups.push(group);
      seed.group=group.id;
      for(const face of group.faces){
        for(const edge of face.edges){
          const other=edge.faces[0]===face?edge.faces[1]:edge.faces[0];
          if(other.group>=0 || other.axis!==face.axis || mode===2) continue;
          if(mode===1 && Math.floor(dot(other.p,other.axis.u)/4)!==Math.floor(dot(face.p,face.axis.u)/4)) continue;
          if(mode===3 && other.tone!==face.tone) continue;
          if(mode===4 && Math.floor(dot(other.p,other.axis.v)/4)!==Math.floor(dot(face.p,face.axis.v)/4)) continue;
          if(mode===5 && (dot(other.p,other.axis.v)!==dot(face.p,face.axis.v) || other.tone!==face.tone)) continue;
          if(mode===6 && dot(other.p,other.axis.u)!==dot(face.p,face.axis.u)) continue;
          other.group=group.id;
          group.faces.push(other);
        }
      }
      group.rects=[0,1,2,3].map(r=>group.faces.map(face=>box2(face.corners.map(p=>turn(local(group,p),r)))));
      group.bounds=group.rects.map(rects=>[Math.min(...rects.map(v=>v[0])),Math.min(...rects.map(v=>v[1])),
        Math.max(...rects.map(v=>v[2])),Math.max(...rects.map(v=>v[3]))]);
      group.area=group.rects[0].reduce((sum,[x,y,w,h])=>sum+(w-x)*(h-y),0);
    }
    const links=[];
    const byPair=new Map();
    for(const edge of edges.values()){
      const [a,b]=edge.faces.map(face=>face.group);
      if(a===b) continue;
      const key=[a,b].sort((x,y)=>x-y).join(',');
      if(byPair.has(key)){
        byPair.get(key).edges.push(edge);
        continue;
      }
      const link={id:links.length,a,b,p:edge.a,q:edge.b,edges:[edge]};
      byPair.set(key,link);
      links.push(link);
      groups[a].links.push(link);
      groups[b].links.push(link);
    }
    return { model, groups, faces, edges:[...edges.values()], links };
  }

  function local(group,p){
    const delta=sub(p,group.p);
    return [dot(delta,group.axis.u),dot(delta,group.axis.v)];
  }
  function point2(group,placement,p){
    const [x,y]=turn(local(group,p),placement[2]);
    return [x+placement[0],y+placement[1]];
  }
  function box2(points){
    const xs=points.map(p=>p[0]), ys=points.map(p=>p[1]);
    return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
  }
  function fit(surface,parent,place,child,link){
    const a=point2(surface.groups[parent],place,link.p);
    const b=point2(surface.groups[parent],place,link.q);
    const group=surface.groups[child];
    const p=local(group,link.p), q=local(group,link.q);
    const delta=sub(b,a);
    for(let r=0;r<4;r++){
      if(!approx(turn(sub(q,p),r),delta)) continue;
      const [x,y]=sub(a,turn(p,r));
      return [x,y,r,parent,link.id];
    }
    throw Error('共边长度不一致');
  }
  function placedBox(group,placement){
    const [x,y,r]=placement;
    const [a,b,c,d]=group.bounds[r];
    return [a+x,b+y,c+x,d+y];
  }
  function bounds(surface,net){
    const rects=surface.groups.map((group,i)=>placedBox(group,net.p[i]));
    return [Math.min(...rects.map(v=>v[0])),Math.min(...rects.map(v=>v[1])),
      Math.max(...rects.map(v=>v[2])),Math.max(...rects.map(v=>v[3]))];
  }
  function visitCells(group,placement,fn){
    const [dx,dy,r]=placement;
    for(const [x0,y0,x1,y1] of group.rects[r])
      for(let x=x0;x<x1;x++) for(let y=y0;y<y1;y++)
        if(fn(x+dx,y+dy)) return true;
    return false;
  }
  const flatComponents=new WeakMap();
  function flatComponent(surface,net,id){
    if(!flatComponents.has(net)) flatComponents.set(net,[]);
    const component=flatComponents.get(net);
    if(component[id]!==undefined) return component[id];
    const parent=net.p[id][3];
    component[id]=parent>=0&&surface.groups[parent].axis===surface.groups[id].axis?
      flatComponent(surface,net,parent):id;
    return component[id];
  }
  function seamType(surface,net,edge){
    const [a,b]=edge.faces.map(f=>f.group);
    if(flatComponent(surface,net,a)===flatComponent(surface,net,b)) return 'flat';
    const groupA=surface.groups[a],groupB=surface.groups[b];
    const placeA=net.p[a],placeB=net.p[b];
    if(placeA[3]!==b && placeB[3]!==a) return 'cut';
    const link=surface.links[placeA[3]===b?placeA[4]:placeB[4]];
    const delta=sub(link.q,link.p);
    if(!approx(cross(delta,sub(edge.a,link.p)),[0,0,0]) ||
       !approx(cross(delta,sub(edge.b,link.p)),[0,0,0])) return 'cut';
    return groupA.axis===groupB.axis?'flat':'fold';
  }

  function fold(surface,net,fraction){
    const groups=surface.groups, placements=net.p;
    const transforms=new Array(groups.length);
    const root=placements.findIndex(p=>p[3]<0);
    const rootGroup=groups[root], rootPlace=placements[root];
    const r0=point2(rootGroup,rootPlace,rootGroup.p);
    const [ux,uy]=turn([1,0],rootPlace[2]), [vx,vy]=turn([0,1],rootPlace[2]);
    transforms[root]={o:[0,0,0],x:[1,0,0],y:[0,1,0],z:[0,0,1]};
    function vector(t,p){return add(add(mul(t.x,p[0]),mul(t.y,p[1])),mul(t.z,p[2]));}
    function apply(t,p){return add(t.o,vector(t,p));}
    function transform(id){
      if(transforms[id]) return transforms[id];
      const [, , ,parent,linkId]=placements[id];
      const previous=transform(parent);
      const link=surface.links[linkId];
      const p=[...point2(groups[parent],placements[parent],link.p),0];
      const q=[...point2(groups[parent],placements[parent],link.q),0];
      const d=unit(sub(q,p));
      const worldAxis=unit(sub(link.q,link.p));
      const n=groups[parent].axis.n, m=groups[id].axis.n;
      const progress=Array.isArray(fraction)?fraction[id]:fraction;
      const angle=Math.atan2(dot(worldAxis,cross(n,m)),dot(n,m))*progress;
      const c=Math.cos(angle),s=Math.sin(angle);
      const rotate=v=>add(add(mul(v,c),mul(cross(d,v),s)),mul(d,dot(d,v)*(1-c)));
      const t={o:apply(previous,sub(p,rotate(p))),
        x:vector(previous,rotate([1,0,0])),y:vector(previous,rotate([0,1,0])),z:vector(previous,rotate([0,0,1]))};
      transforms[id]=t;
      return t;
    }
    const toWorld=([x,y,z])=>{
      const a=x-r0[0], b=y-r0[1];
      return add(rootGroup.p,add(add(mul(rootGroup.axis.u,a*ux+b*uy),
        mul(rootGroup.axis.v,a*vx+b*vy)),mul(rootGroup.axis.n,z)));
    };
    const toWorldVector=v=>sub(toWorld(v),toWorld([0,0,0]));
    groups.forEach(group=>transform(group.id));
    return {
      point(group,p){return apply(transforms[group.id],[...point2(group,placements[group.id],p),0]);},
      normal(group){return transforms[group.id].z;},
      toWorld,toWorldVector,
    };
  }

  function foldTimeline(surface,net,progress){
    const steps=net.order;
    const turn=Math.min(steps.length,Math.max(0,progress*steps.length));
    const complete=Math.min(steps.length,Math.floor(turn+1e-9));
    const fraction=Math.max(0,turn-complete);
    const fractions=surface.groups.map(()=>0);
    for(let i=0;i<complete;i++) fractions[steps[i]]=1;
    const active=steps[complete];
    if(active!==undefined) fractions[active]=fraction*fraction*(3-2*fraction);
    return {pose:fold(surface,net,fractions),active,complete};
  }

  function netKey(surface,net){
    const visible=surface.edges.filter(edge=>seamType(surface,net,edge)!=='flat');
    const segments=visible.flatMap(edge=>{
      const type=seamType(surface,net,edge);
      const faces=type==='cut'?edge.faces:edge.faces.slice(0,1);
      return faces.map(face=>{
        const group=surface.groups[face.group], p=net.p[face.group];
        return [point2(group,p,edge.a),point2(group,p,edge.b),type];
      });
    });
    return [0,1,2,3,4,5,6,7].map(sym=>{
      const points=segments.map(([a,b,t])=>[turn([a[0]*(sym<4?1:-1),a[1]],sym%4),
        turn([b[0]*(sym<4?1:-1),b[1]],sym%4),t]);
      const [minX,minY]=box2(points.flatMap(v=>v.slice(0,2)));
      return points.map(([a,b,t])=>edgeKey(sub(a,[minX,minY]),sub(b,[minX,minY]))+t).sort().join(';');
    }).sort()[0];
  }

  function shapeKey(model){
    const points=new Set();
    for(const box of model.boxes) for(let x=box.min[0];x<box.max[0];x++)
      for(let y=box.min[1];y<box.max[1];y++) for(let z=box.min[2];z<box.max[2];z++) points.add([x,y,z].join(','));
    const cells=[...points].map(s=>s.split(',').map(Number));
    const orders=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]], keys=[];
    for(const order of orders) for(let bits=0;bits<8;bits++){
      const oriented=cells.map(p=>order.map((j,i)=>p[j]*(bits&(1<<i)?-1:1)));
      const origin=order.map((j,i)=>Math.min(...oriented.map(p=>p[i])));
      keys.push(oriented.map(p=>sub(p,origin).join(',')).sort().join(';'));
    }
    return keys.sort()[0];
  }
  function verifyNet(surface,net){
    const {groups,links}=surface, placements=net.p;
    const name=surface.model.id;
    const check=(condition,why)=>{if(!condition) throw Error(name+' '+why);};
    check(groups.length===placements.length && placements.every(p=>Array.isArray(p)&&p.length===5&&p.every(Number.isInteger)),
      '面片数量或位置无效');
    check(placements.filter(p=>p[3]===-1).length===1,'根面数量无效');
    const cells=new Set();
    for(const group of groups){
      const place=placements[group.id], parent=place[3];
      if(parent!==-1){
        const link=links[place[4]];
        check(link && [link.a,link.b].includes(parent) && [link.a,link.b].includes(group.id) && group.id!==parent,
          '连接棱无效');
        for(const p of [link.p,link.q])
          check(approx(point2(group,place,p),point2(groups[parent],placements[parent],p)),'铰链不重合');
      }
      const ancestry=new Set();
      for(let i=group.id;i!==-1;i=placements[i][3]){
        check(!ancestry.has(i),'连接有环');
        ancestry.add(i);
      }
      visitCells(group,place,(x,y)=>{
        const key=x+','+y;
        check(!cells.has(key),'展开图面片重叠');
        cells.add(key);
      });
    }
    for(const fraction of [0,.25,.5,.75,1]){
      const {pose}=foldTimeline(surface,net,fraction);
      for(const group of groups){
        const [,,,parent,linkId]=placements[group.id];
        if(parent<0) continue;
        const {p,q}=links[linkId];
        for(const endpoint of [p,q])
          check(approx(pose.point(group,endpoint),pose.point(groups[parent],endpoint)),'动画中铰链分离');
      }
    }
    const {pose:folded}=foldTimeline(surface,net,1);
    for(const group of groups) for(const face of group.faces){
      for(const p of face.corners) check(approx(folded.toWorld(folded.point(group,p)),p),'折回时角点不重合');
      check(approx(folded.toWorldVector(folded.normal(group)),face.axis.n),'折回时法线不一致');
    }
  }

  const data={ axes, add, sub, mul, dot, cross, unit, surface, local, point2, box2, fit,
    placedBox, bounds, visitCells, seamType, fold, foldTimeline, netKey, shapeKey, verifyNet };
  if(typeof module==='undefined') globalThis.FoldGeometry=data;
  else module.exports=data;
})();
