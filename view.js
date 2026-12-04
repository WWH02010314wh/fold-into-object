(function () {
  const G=FoldGeometry;
  const surfaceCache=new Map();
  const warm='#f9f3e5';
  const gray='#b4bdad';
  const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const css=c=>'rgb('+c.map(v=>Math.round(v*255)).join(',')+')';
  const color=(s,tone,mono)=>rgb(mono?gray:FoldModels.families[s.model.family].palette[tone]);

  function surface(model,mode=0){
    const id=model.id+'/'+mode;
    if(!surfaceCache.has(id)) surfaceCache.set(id,G.surface(model,mode));
    return surfaceCache.get(id);
  }
  function canvasFrame(canvas){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h) return null;
    const ratio=Math.min(devicePixelRatio||1,2);
    if(canvas.width!==Math.round(w*ratio) || canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);
      canvas.height=Math.round(h*ratio);
    }
    const ctx=canvas.getContext('2d');
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    ctx.clearRect(0,0,w,h);
    return {ctx,w,h};
  }
  function trace(ctx,points){
    ctx.moveTo(...points[0]);
    for(const p of points.slice(1)) ctx.lineTo(...p);
    ctx.closePath();
  }

  function detailShapes(mark){
    const rect=(x,y,w,h,c)=>({c,pts:[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]});
    const ellipse=(x,y,w,h,c)=>({c,pts:Array.from({length:30},(_,i)=>{
      const angle=2*Math.PI*i/30;
      return [x+Math.cos(angle)*w,y+Math.sin(angle)*h];
    })});
    switch(mark.style){
      case 'lens':
        return [ellipse(0,0,.5,.5,'#a3a292'),ellipse(0,0,.43,.43,'#273d44'),
          ellipse(0,0,.34,.34,'#172a31'),ellipse(-.12,.13,.095,.06,'#819e96')];
      case 'wheel':
        return [ellipse(0,0,.5,.5,'#333e40'),ellipse(0,0,.31,.31,'#b5a895'),ellipse(0,0,.14,.14,'#727a72')];
      case 'robot':
        return [rect(-.5,-.5,1,1,'#293e42'),rect(-.31,-.16,.17,.32,'#d8d3a5'),rect(.14,-.16,.17,.32,'#d8d3a5')];
      case 'controls':
        return [rect(-.5,-.5,1,1,'#4e5d59'),ellipse(-.26,.03,.13,.24,'#d67c56'),
          ellipse(.08,.07,.071,.14,'#efc78c'),ellipse(.29,-.14,.067,.13,'#e8d7a7')];
      case 'bus':
        return [rect(-.5,-.5,1,1,'#40575a'),...[-.45,-.12,.21].map(x=>rect(x,-.29,.24,.58,'#80918a'))];
      case 'vending':
        return [rect(-.5,-.5,1,1,'#3c5255'),...[-.29,0,.29].flatMap((y,i)=>
          [-.31,-.045,.22].map((x,j)=>rect(x,y-.084,.145,.168,['#d1a377','#a6a97f','#d5c39c'][(i+j)%3])))];
      default:
        return [rect(-.5,-.5,1,1,'#344a50'),rect(-.37,.14,.63,.17,'#819895')];
    }
  }
  function clip(points,axis,limit,sign){
    const kept=[];
    for(let i=0;i<points.length;i++){
      const a=points[(i+points.length-1)%points.length],b=points[i];
      const va=(a[axis]-limit)*sign,vb=(b[axis]-limit)*sign;
      if((va<0)!==(vb<0)) kept.push(G.add(a,G.mul(G.sub(b,a),va/(va-vb))));
      if(vb>=0) kept.push(b);
    }
    return kept;
  }
  function decals(s){
    if(s.decals) return s.decals;
    const result=[];
    for(const mark of s.model.marks){
      const direction=G.axes.find(axis=>axis.id===mark.normal);
      const {u,v,n,axis}=direction;
      for(const face of s.faces){
        if(face.axis!==direction||face.p[axis]!==mark.center[axis]) continue;
        const corners=face.corners.map(p=>[G.dot(G.sub(p,mark.center),u),G.dot(G.sub(p,mark.center),v)]);
        const [x0,y0,x1,y1]=G.box2(corners);
        for(const [layer,{c,pts}] of detailShapes(mark).entries()){
          let polygon=pts.map(([x,y])=>[x*mark.width,y*mark.height]);
          for(const [a,limit,sign] of [[0,x0,1],[0,x1,-1],[1,y0,1],[1,y1,-1]]) polygon=clip(polygon,a,limit,sign);
          if(polygon.length<3) continue;
          const points=polygon.map(([x,y])=>G.add(mark.center,G.add(G.mul(u,x),G.mul(v,y))));
          result.push({group:face.group,points,n,c,layer});
        }
      }
    }
    s.decals=result;
    return result;
  }

  function flatLayout(s,net,w,h,rotation){
    const [l,b,r,t]=G.bounds(s,net);
    const pad=Math.min(36,w*.065);
    const fit=(ww,hh)=>Math.min((w-pad*2)/ww,(h-pad*2)/hh);
    if(fit(t-b,r-l)>fit(r-l,t-b)) rotation=(rotation+1)%4;
    const size=rotation%2?[t-b,r-l]:[r-l,t-b];
    return {cx:(l+r)/2,cy:(b+t)/2,pad,rotation,scale:fit(...size)};
  }
  function drawNet(canvas,s,net,rotation=0,zoom=1,mono=false,pan=[0,0]){
    const frame=canvasFrame(canvas);
    if(!frame) return;
    const {ctx,w,h}=frame, layout=flatLayout(s,net,w,h,rotation);
    const {cx,cy}=layout;
    const scale=layout.scale*zoom;
    const transform=([x,y])=>{
      const [u,v]=[[x-cx,y-cy],[cy-y,x-cx],[cx-x,cy-y],[y-cy,cx-x]][layout.rotation];
      return [w/2+u*scale+pan[0],h/2-v*scale+pan[1]];
    };
    const facePoint=(id,p)=>transform(G.point2(s.groups[id],net.p[id],p));
    for(const tone of [0,1,2,3,4,5]){
      const faces=mono?s.faces:s.faces.filter(face=>face.tone===tone);
      ctx.beginPath();
      for(const face of faces) trace(ctx,face.corners.map(p=>facePoint(face.group,p)));
      ctx.fillStyle=css(mix(color(s,tone,mono),rgb(warm),mono?.66:.26));
      ctx.fill();
      if(mono) break;
    }
    if(!mono){
      for(const mark of decals(s)){
        ctx.fillStyle=css(mix(rgb(mark.c),rgb(warm),.15));
        ctx.beginPath();
        trace(ctx,mark.points.map(p=>facePoint(mark.group,p)));
        ctx.fill();
      }
    }
    const paths={cut:[],ridge:[],valley:[]};
    for(const edge of s.edges){
      const type=G.seamType(s,net,edge);
      if(type==='flat') continue;
      if(type==='cut'){
        for(const face of edge.faces) paths.cut.push([facePoint(face.group,edge.a),facePoint(face.group,edge.b)]);
      }else{
        const [a,b]=edge.faces;
        const ridge=G.dot(G.sub(edge.b,edge.a),G.cross(a.axis.n,b.axis.n))>0;
        paths[ridge?'ridge':'valley'].push([facePoint(a.group,edge.a),facePoint(a.group,edge.b)]);
      }
    }
    function joinLines(lines){
      const runs=new Map();
      for(const [[x1,y1],[x2,y2]] of lines){
        const vertical=Math.abs(x1-x2)<.01;
        const coord=vertical?x1:y1;
        const key=(vertical?'v':'h')+coord.toFixed(4);
        if(!runs.has(key)) runs.set(key,{vertical,coord,segments:[]});
        const a=vertical?y1:x1,b=vertical?y2:x2;
        runs.get(key).segments.push([Math.min(a,b),Math.max(a,b)]);
      }
      const merged=[];
      for(const {vertical,coord,segments} of runs.values()){
        const sorted=segments.sort((a,b)=>a[0]-b[0]),combined=[];
        for(const range of sorted){
          const last=combined.at(-1);
          if(last && range[0]<=last[1]+.01) last[1]=Math.max(last[1],range[1]);
          else combined.push(range);
        }
        for(const [a,b] of combined) merged.push(vertical?[[coord,a],[coord,b]]:[[a,coord],[b,coord]]);
      }
      return merged;
    }
    ctx.lineJoin='round';
    const rules=[['cut','#35423b',[],1.12],['ridge','#a84e2f',[5,3],1.3],['valley','#2c6274',[2,3],1.4]];
    for(const [type,ink,dash,width] of rules){
      ctx.strokeStyle=ink;
      ctx.setLineDash(dash);
      ctx.lineWidth=width;
      ctx.beginPath();
      for(const [a,b] of joinLines(paths[type])){
        ctx.moveTo(...a);
        ctx.lineTo(...b);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  function createRaster(){
    const canvas=document.createElement('canvas');
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true,preserveDrawingBuffer:true,premultipliedAlpha:false});
    if(!gl) return null;
    const program=gl.createProgram();
    for(const [kind,code] of [
      [gl.VERTEX_SHADER,'attribute vec3 p; attribute vec3 c; varying vec3 col; void main(){gl_Position=vec4(p,1.0);col=c;}'],
      [gl.FRAGMENT_SHADER,'precision mediump float; varying vec3 col; void main(){gl_FragColor=vec4(col,1.0);}'],
    ]){
      const shader=gl.createShader(kind);
      gl.shaderSource(shader,code);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) return null;
      gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) return null;
    const vertex=gl.createBuffer();
    const p=gl.getAttribLocation(program,'p'),c=gl.getAttribLocation(program,'c');
    return {canvas,gl,program,vertex,p,c};
  }
  let raster;
  function paintRaster(frame,polys,lines){
    if(raster===undefined) raster=createRaster();
    const {ctx,w,h}=frame;
    if(!raster||raster.gl.isContextLost()){
      polys.sort((a,b)=>b.depth-a.depth);
      for(const {points,c} of polys){
        ctx.fillStyle=css(c);
        ctx.beginPath();
        trace(ctx,points.map(p=>p.slice(0,2)));
        ctx.fill();
      }
      for(const {a,b,c} of lines){
        ctx.strokeStyle=css(c);
        ctx.lineWidth=1;
        ctx.beginPath();
        ctx.moveTo(a[0],a[1]);
        ctx.lineTo(b[0],b[1]);
        ctx.stroke();
      }
      return;
    }
    const {gl,canvas,program,vertex,p,c}=raster;
    const {width,height}=ctx.canvas;
    if(canvas.width!==width||canvas.height!==height){
      canvas.width=width;
      canvas.height=height;
    }
    const data=[];
    for(const {points,c:ink} of polys) for(let i=1;i<points.length-1;i++)
      for(const [x,y,z] of [points[0],points[i],points[i+1]]) data.push(x/w*2-1,1-y/h*2,z,...ink);
    gl.viewport(0,0,width,height);
    gl.clearColor(0,0,0,0);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,vertex);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STREAM_DRAW);
    gl.enableVertexAttribArray(p);
    gl.enableVertexAttribArray(c);
    gl.vertexAttribPointer(p,3,gl.FLOAT,false,24,0);
    gl.vertexAttribPointer(c,3,gl.FLOAT,false,24,12);
    gl.drawArrays(gl.TRIANGLES,0,data.length/6);
    if(lines.length){
      const vertices=lines.flatMap(({a,b,c:ink})=>[a,b].flatMap(([x,y,z])=>[x/w*2-1,1-y/h*2,z,...ink]));
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STREAM_DRAW);
      gl.drawArrays(gl.LINES,0,vertices.length/6);
    }
    ctx.drawImage(canvas,0,0,w,h);
  }

  function camera(yaw,pitch){
    const direction=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
    const right=[Math.cos(yaw),0,-Math.sin(yaw)];
    return [right,G.cross(direction,right),direction];
  }
  function quaternion(basis){
    const [[m00,m10,m20],[m01,m11,m21],[m02,m12,m22]]=basis;
    const trace=m00+m11+m22;
    if(trace>0){
      const n=Math.sqrt(trace+1)*2;
      return [(m21-m12)/n,(m02-m20)/n,(m10-m01)/n,n/4];
    }
    if(m00>m11 && m00>m22){
      const n=Math.sqrt(1+m00-m11-m22)*2;
      return [n/4,(m01+m10)/n,(m02+m20)/n,(m21-m12)/n];
    }
    if(m11>m22){
      const n=Math.sqrt(1+m11-m00-m22)*2;
      return [(m01+m10)/n,n/4,(m12+m21)/n,(m02-m20)/n];
    }
    const n=Math.sqrt(1+m22-m00-m11)*2;
    return [(m02+m20)/n,(m12+m21)/n,n/4,(m10-m01)/n];
  }
  function turnCamera(from,to,t){
    const a=quaternion(from);
    let b=quaternion(to), d=G.dot(a,b);
    if(d<0){b=G.mul(b,-1);d=-d;}
    const angle=Math.acos(Math.min(1,d));
    const q=angle<.001?G.unit(mix(a,b,t)):G.add(G.mul(a,Math.sin((1-t)*angle)/Math.sin(angle)),
      G.mul(b,Math.sin(t*angle)/Math.sin(angle)));
    const v=q.slice(0,3);
    return [[1,0,0],[0,1,0],[0,0,1]].map(axis=>{
      const cross=G.cross(v,axis);
      return G.add(axis,G.mul(G.add(G.mul(cross,q[3]),G.cross(v,cross)),2));
    });
  }

  function drawModel(canvas,s,settings={}){
    const {mono=false,yaw=0,pitch=0,net,progress=1,rotation=0,flat=false,zoom=1,pan=[0,0]}=settings;
    const frame=canvasFrame(canvas);
    if(!frame) return;
    const {w,h,ctx}=frame;
    const layout=flatLayout(s,net,w,h,rotation);
    const {pose:f,active}=G.foldTimeline(s,net,progress);
    const foldAxes=[[1,0,0],[0,1,0],[0,0,1]].map(f.toWorldVector);
    const toFoldFrame=p=>foldAxes.map(axis=>G.dot(axis,p));
    const [r,u,n]=camera(yaw,pitch);
    const roll=layout.rotation*Math.PI/2;
    const normalView=[G.add(G.mul(r,Math.cos(roll)),G.mul(u,-Math.sin(roll))),
      G.add(G.mul(r,Math.sin(roll)),G.mul(u,Math.cos(roll))),n];
    const eased=progress*progress*(3-2*progress);
    const [right,up,direction]=turnCamera(normalView,camera(yaw+.47,pitch+.34).map(toFoldFrame),eased);
    const light=G.unit(toFoldFrame([-.42,.81,.5]));
    const toView=p=>[G.dot(p,right),G.dot(p,up),G.dot(p,direction)];
    const project=(id,p)=>f.point(s.groups[id],p);
    const shape=s.faces.map(face=>({
      n:f.normal(s.groups[face.group]),
      points:face.corners.map(p=>toView(project(face.group,p))),
      base:color(s,face.tone,mono),
    }));
    const extents=shape.flatMap(face=>face.points);
    const [x0,y0,x1,y1]=G.box2(extents);
    const z0=Math.min(...extents.map(p=>p[2])),z1=Math.max(...extents.map(p=>p[2]));
    const mixNumber=(a,b,t)=>a+(b-a)*t;
    const scale=flat?layout.scale*zoom:
      Math.min(mixNumber(w-layout.pad*2,w*.8,eased)/(x1-x0),mixNumber(h-layout.pad*2,h*.81,eased)/(y1-y0));
    const toPixel=([x,y,z])=>[w/2+(x-(x0+x1)/2)*scale+pan[0],h*(.5-.01*eased)-(y-(y0+y1)/2)*scale+pan[1],
      -(z-(z1+z0)/2)/Math.max((z1-z0)*.66+0.2,1)];
    if(progress>.75){
      const shadowY=h*.49+(y1-y0)*scale*.47;
      ctx.save();
      ctx.translate(w/2,shadowY);
      ctx.scale((x1-x0)*scale*.54,Math.max(4,h*.105));
      const gradient=ctx.createRadialGradient(0,0,0,0,0,1);
      gradient.addColorStop(0,'rgba(46,45,34,'+(.20*(progress-.75)*4)+')');
      gradient.addColorStop(1,'rgba(46,45,34,0)');
      ctx.fillStyle=gradient;
      ctx.fillRect(-1,-1,2,2);
      ctx.restore();
    }
    if(!mono) for(const mark of decals(s)){
      const n=f.normal(s.groups[mark.group]);
      const points=mark.points.map(p=>toView(G.add(project(mark.group,p),G.mul(n,.012*(mark.layer+1)))));
      shape.push({n,points,base:rgb(mark.c),decal:true});
    }
    const polys=[];
    for(const face of shape){
      const facing=G.dot(direction,face.n);
      if(facing<=.0001&&face.decal) continue;
      const illumination=G.dot(facing>=0?face.n:G.mul(face.n,-1),light);
      const brightness=mono?.035+illumination*.41:.12+illumination*.21;
      const base=facing>=0?face.base:mix(face.base,rgb('#dad6c3'),.72);
      const shaded=brightness>0?mix(base,[1,1,1],brightness):mix(base,rgb('#273934'),-brightness);
      const c=mix(mix(base,rgb(warm),face.decal?.15:mono?.66:.26),shaded,Math.min(1,progress*2));
      const points=face.points.map(toPixel);
      polys.push({points,c,depth:points.reduce((sum,p)=>sum+p[2],0)/points.length});
    }
    const lines=[];
    if(progress<.78||active!==undefined){
      const ink={cut:rgb('#35423b'),ridge:rgb('#a84e2f'),valley:rgb('#2c6274')};
      for(const edge of s.edges){
        const seam=G.seamType(s,net,edge);
        if(seam==='flat') continue;
        const [first,second]=edge.faces;
        const highlighted=!flat&&seam==='fold'&&active!==undefined&&
          ((first.group===active&&net.p[active][3]===second.group)||
           (second.group===active&&net.p[active][3]===first.group));
        if(progress>=.78&&!highlighted) continue;
        const type=seam==='cut'?'cut':
          G.dot(G.sub(edge.b,edge.a),G.cross(first.axis.n,second.axis.n))>0?'ridge':'valley';
        const faces=seam==='cut'?edge.faces:
          [G.dot(f.normal(s.groups[first.group]),direction)>0?first:second];
        for(const face of faces){
          const normal=f.normal(s.groups[face.group]);
          const facing=G.dot(normal,direction);
          if(facing<=0&&!highlighted&&!flat) continue;
          const offset=G.mul(normal,facing<0?-.018:.018);
          const [a,b]=[edge.a,edge.b].map(p=>toPixel(toView(G.add(project(face.group,p),offset))));
          const paper=mix(color(s,face.tone,mono),rgb(warm),mono?.66:.26);
          const c=highlighted?rgb('#a2371a'):mix(paper,ink[type],Math.min(1,(.78-progress)/.42));
          if(type==='cut') lines.push({a,b,c});
          else if(highlighted){
            const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)||1;
            for(const distance of [-.8,0,.8]){
              const offset=[-dy/length*distance,dx/length*distance,-.0002];
              lines.push({a:G.add(a,offset),b:G.add(b,offset),c});
            }
          }
          else{
            const d=G.sub(b,a);
            const length=Math.hypot(d[0],d[1]);
            const stroke=type==='ridge'?5:2;
            for(let start=0;start<length;start+=stroke+3){
              lines.push({a:G.add(a,G.mul(d,start/length)),b:G.add(a,G.mul(d,Math.min(start+stroke,length)/length)),c});
            }
          }
        }
      }
    }
    paintRaster(frame,polys,lines);
  }

  globalThis.FoldView={surface,drawNet,drawModel};
})();
