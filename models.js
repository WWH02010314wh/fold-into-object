(function () {
  const families = {
    optics: { label: '照相器材', palette: ['#8d9b87','#d6b98d','#324a47','#d27451','#627975','#e4d4b1'] },
    transit: { label: '城市车辆', palette: ['#d89a58','#e7c9aa','#4a4944','#b56746','#697b81','#efe4c6'] },
    furniture: { label: '家居座椅', palette: ['#a57f62','#cba583','#5b5145','#ad654e','#7c8274','#e7ceaa'] },
    architecture: { label: '街区建筑', palette: ['#c49a77','#e8cca1','#925e4c','#b7774d','#567477','#eee3c9'] },
    arcade: { label: '街头机台', palette: ['#758b86','#b6c0a3','#364f54','#d08760','#577078','#fbdeb2'] },
    robots: { label: '工作机器人', palette: ['#849a9b','#cad1b9','#465758','#c6805a','#536d76','#e5d8b0'] },
    sample: { label: '教学样题', palette: ['#9da58e','#d1bc9b','#556659','#cc7b56','#7b8e84','#e8dbbd'] },
  };
  const body = 0, trim = 1, dark = 2, accent = 3, glass = 4, light = 5;
  const B = (x, y, z, w, h, d, tone = body) => ({ min: [x,y,z], max: [x+w,y+h,z+d], tone });
  const art = (normal, center, width, height, style) => ({ normal, center, width, height, style });
  const items = [];
  function add(family, id, name, clue, boxes, marks = []) {
    items.push({ family, id, name, clue, boxes, marks });
  }

  add('optics','rangefinder','旁轴相机','两级镜头位于机身正面偏左，机顶只有右侧一块窄凸台。',[
    B(0,0,0,12,7,4), B(0,6,0,12,1,4,trim), B(8,7,1,3,1,2,trim),
    B(2,1,4,5,5,2,dark), B(3,2,6,3,3,1,glass),
  ],[art('z+',[4.5,3.5,7],2.6,2.6,'lens'),art('z+',[9.5,5,4],2.5,1.3,'window')]);
  add('optics','slr','单反相机','机顶有居中的取景器凸台，镜头居中，右侧握柄向前凸出。',[
    B(0,0,0,12,7,4), B(0,6,0,12,1,4,trim), B(4,7,0,4,2,4,trim), B(5,9,1,2,1,2,light),
    B(3,1,4,6,6,2,dark), B(4,2,6,4,4,2,glass), B(10,0,4,2,5,2,dark),
  ],[art('z+',[6,4,8],3.6,3.6,'lens')]);
  add('optics','instant','即影相机','宽底座比机身更深，正面下方突出的是长条出片口。',[
    B(0,0,0,12,3,8,trim), B(1,3,0,10,6,5), B(2,9,0,8,1,4,trim),
    B(4,4,5,4,4,1,dark), B(2,1,8,8,1,1,dark),
  ],[art('z+',[6,6,6],3.1,3.1,'lens'),art('z+',[9.25,7.5,5],1.4,1,'window')]);
  add('optics','camcorder','手持摄像机','机身沿镜头方向更长，顶上有架起的提手，侧面伸出一块屏幕。',[
    B(1,0,0,7,6,10), B(2,1,10,5,4,2,dark), B(3,2,12,3,2,1,glass),
    B(2,6,1,2,2,2,trim), B(2,6,7,2,2,2,trim), B(2,8,1,2,1,8,trim),
    B(8,2,3,3,3,4,dark),
  ],[art('z+',[4.5,3,13],2,1.75,'lens'),art('x+',[11,3.5,5],3.2,2.15,'window')]);

  function chassis(length, wheelPositions) {
    const parts = [B(0,2,0,7,2,length,dark)];
    const marks = [];
    for (const z of wheelPositions) {
      parts.push(B(0,0,z,2,2,3,dark), B(5,0,z,2,2,3,dark));
      marks.push(art('x+',[7,1,z+1.5],2.4,1.75,'wheel'), art('x-',[0,1,z+1.5],2.4,1.75,'wheel'));
    }
    return { parts, marks };
  }
  {
    const { parts, marks } = chassis(17,[2,13]);
    add('transit','truck','厢式货车','尾部货厢高于车头，车厢与驾驶室之间有一截低台。',[
      ...parts, B(0,4,0,7,7,10,trim), B(0,4,11,7,2,6),
      B(0,6,11,7,3,4), B(0,7,12,7,1,3,glass),
    ],[...marks,art('z+',[3.5,7.7,15],5.6,1.9,'window')]);
  }
  {
    const { parts, marks } = chassis(18,[3,13]);
    add('transit','bus','城市巴士','车头与车尾同高，侧面窗带贯穿长车身，车顶后方有窄条凸台。',[
      ...parts, B(0,4,0,7,6,18), B(0,8,0,7,2,18,trim), B(2,10,2,3,1,6,trim),
      B(0,6,0,7,2,18,glass),
    ],[...marks,art('z+',[3.5,7,18],5.6,1.5,'window'),art('x+',[7,7,8.5],14.5,1.4,'bus')]);
  }
  {
    const { parts, marks } = chassis(16,[2,12]);
    add('transit','pickup','双排皮卡','车头有短发动机舱，中段驾驶室最高，尾部货斗有两条低侧边。',[
      ...parts, B(0,4,0,7,1,16), B(0,5,6,7,5,7), B(0,9,6,7,1,7,trim),
      B(0,5,13,7,2,3), B(0,5,0,1,2,6), B(6,5,0,1,2,6), B(1,5,0,5,2,1),
    ],[...marks,art('z+',[3.5,8,13],5.5,1.5,'window'),art('x+',[7,8,9.5],5.3,1.5,'bus')]);
  }
  {
    const { parts, marks } = chassis(15,[2,11]);
    add('transit','van','高顶面包车','高顶覆盖从尾部到前排的连续车体，车头前方只有一阶短鼻。',[
      ...parts, B(0,4,0,7,2,15), B(0,6,0,7,4,13),
      B(1,10,0,5,2,10,trim),
    ],[...marks,art('z+',[3.5,8.1,13],5.4,2.2,'window'),art('x+',[7,8,7],9.5,1.6,'bus')]);
  }

  function legs(width, depth, height) {
    return [[0,0],[width-2,0],[0,depth-2],[width-2,depth-2]].map(([x,z]) => B(x,0,z,2,height,2,dark));
  }
  add('furniture','chair','高背椅','四条细腿，上方只有一块坐面和高靠背，两侧没有扶手。',[
    ...legs(8,8,5), B(0,5,0,8,2,8,trim), B(0,7,0,8,8,2), B(0,14,0,8,1,2,trim),
  ]);
  add('furniture','armchair','单人扶手椅','高靠背下是较低的座面，两侧扶手齐高，底下保留四条短腿。',[
    ...legs(9,8,2), B(0,2,0,9,3,8), B(2,5,1,5,1,7,trim),
    B(0,5,0,9,7,2), B(0,5,2,2,3,6,trim), B(7,5,2,2,3,6,trim),
  ]);
  add('furniture','sofa','双人沙发','靠背长于座深，左右扶手下方是一整条低矮底座。',[
    B(0,0,0,15,2,7,dark), B(0,2,0,15,2,8),
    B(2,4,2,11,2,6,trim), B(0,4,0,15,6,2), B(0,4,2,2,4,6), B(13,4,2,2,4,6),
  ],[art('z+',[7.5,5,8],0.2,1.7,'window')]);
  add('furniture','chaise','贵妃躺椅','座面沿前后方向拉长，只有一侧带扶手，靠背位于短端。',[
    B(0,0,1,8,2,12,dark), B(0,2,0,8,3,14),
    B(0,5,0,8,5,2), B(2,5,2,6,1,12,trim), B(0,5,2,2,3,8,trim),
  ]);

  add('architecture','chimney','烟囱小屋','屋顶有连续的两级退台，烟囱立在最高层靠左处。',[
    B(0,0,0,11,7,8), B(1,7,0,9,2,8,dark), B(2,9,0,7,2,8,dark), B(3,11,1,2,3,2,trim),
    B(7,0,8,3,4,1,trim),
  ],[art('z+',[3.5,4,8],3,3,'window')]);
  add('architecture','gate','双塔拱门','左右各有一座高塔，中间横梁架空，底下可以穿过。',[
    B(0,0,0,4,11,6), B(10,0,0,4,11,6), B(4,6,1,6,3,4,trim),
    B(0,11,0,4,2,6,dark), B(10,11,0,4,2,6,dark), B(1,13,1,2,1,4,trim), B(11,13,1,2,1,4,trim),
  ],[art('z+',[2,8,6],1.6,2.3,'window'),art('z+',[12,8,6],1.6,2.3,'window')]);
  add('architecture','terrace','退台楼','三层体量逐层朝同一侧收缩，另外一侧墙面从底部直达顶层。',[
    B(0,0,0,14,4,8), B(0,4,0,10,4,7,trim), B(0,8,0,6,4,6),
    B(0,12,0,6,1,6,dark),
  ],[art('z+',[7,2,8],11,1.75,'bus'),art('z+',[4.8,6,7],7.6,1.65,'bus'),art('z+',[3,10,6],4.6,1.7,'bus')]);
  add('architecture','watchtower','瞭望塔','低处是窄塔身，上方观察室向四面外伸，顶部另有短柱。',[
    B(0,0,0,9,2,9,trim), B(2,2,2,5,8,5),
    B(0,10,0,9,4,9), B(0,14,0,9,1,9,dark), B(4,15,3,1,3,1,trim),
  ],[art('z+',[4.5,12,9],7.4,1.9,'bus'),art('x+',[9,12,4.5],7.4,1.9,'bus')]);

  add('arcade','arcade','街机','操作台向前伸，屏幕段较薄，顶端灯箱再次向前突出。',[
    B(0,0,0,8,6,6), B(0,6,0,8,2,9,trim),
    B(0,8,0,8,6,5), B(0,14,0,8,2,7,accent),
  ],[art('z+',[4,11,5],5.9,4.2,'window'),art('y+',[4,8,7.2],5.9,2.1,'controls')]);
  add('arcade','vending','售货机','整机像高柜，接近底部有宽托台，顶部仅有一条薄檐。',[
    B(0,0,0,10,15,6), B(0,15,0,10,1,7,accent),
    B(1,2,6,8,2,2,dark), B(8,7,6,1,4,1,trim),
  ],[art('z+',[4.2,9.9,6],6.8,6.8,'vending')]);
  add('arcade','cashier','收银机','低底座向前延伸，显示台只在底座后半段，右侧有竖起的小屏。',[
    B(0,0,0,11,3,9,dark), B(0,3,0,11,2,9,trim),
    B(1,5,0,9,3,5), B(7,8,1,3,2,2,dark), B(6,10,1,5,2,2,accent),
  ],[art('y+',[4.6,5,7],6.4,2.4,'controls'),art('z+',[8.5,11,3],3.7,1.2,'window')]);
  add('arcade','jukebox','点唱机','上半段向两侧逐级收窄，前面只有中段的短操作台伸出。',[
    B(0,0,0,10,5,6,dark), B(0,5,0,10,7,6),
    B(1,12,0,8,2,6,trim), B(2,14,0,6,2,6,accent), B(2,5,6,6,1,2,trim),
  ],[art('z+',[5,9.1,6],6,4.5,'vending'),art('z+',[5,2.4,6],4.8,2.9,'speaker')]);

  add('robots','walker','双足巡检机','两个脚掌各自独立，两臂齐高，头部正面突出一条横向视窗。',[
    B(2,0,1,3,3,4,dark), B(7,0,1,3,3,4,dark), B(2,3,0,8,6,5),
    B(0,5,1,2,4,3,trim), B(10,5,1,2,4,3,trim), B(3,9,0,6,4,5,trim), B(4,10,5,4,2,1,glass),
  ],[art('z+',[6,11,6],3.4,1.2,'robot')]);
  add('robots','crawler','履带搬运机','两条长底座托住低车身，机械臂集中在前方上部。',[
    B(0,0,0,3,3,10,dark), B(7,0,0,3,3,10,dark), B(1,3,1,8,4,8),
    B(3,7,5,4,3,3,trim), B(4,10,6,2,2,5,trim), B(4,8,10,2,2,2,accent),
  ],[art('z+',[5,5.4,9],4.7,1.8,'robot')]);
  add('robots','service','迎宾服务机','底部为整块底盘，肩下一边伸出托盘，另一边只有短臂。',[
    B(1,0,0,10,3,7,dark), B(3,3,1,6,7,5), B(2,10,1,8,4,5,trim),
    B(0,6,1,3,2,4,trim), B(9,6,1,2,3,4,trim), B(0,7,5,3,1,3,accent),
  ],[art('z+',[6,12,6],5.6,2.1,'robot')]);
  add('robots','antenna','双天线侦察机','头顶有左右两根不同高度的天线，机身后侧有一块背包。',[
    B(1,0,0,10,2,6,dark), B(3,2,1,6,7,5), B(4,3,-1,4,5,2,dark),
    B(2,9,0,8,4,6,trim), B(3,13,2,1,3,1,accent), B(8,13,2,1,2,1,accent),
  ],[art('z+',[6,11,6],5.7,2.2,'robot')]);
  add('sample','toolbox','手提工具箱','长方体是箱身。两个短立面托起横梁，横梁与箱顶之间留下长孔。',[
    B(0,0,0,11,5,6), B(0,4,0,11,1,6,trim), B(2,5,2,2,2,2,dark),
    B(7,5,2,2,2,2,dark), B(2,7,2,7,1,2,dark),
  ],[art('z+',[5.5,3.5,6],2.5,0.8,'window')]);

  const data = { families, items, paperColor:'#f1e7d1' };
  if (typeof module === 'undefined') globalThis.FoldModels = data;
  else module.exports = data;
})();
