(function(root){
  'use strict';
  const types=['人','鬼','狐','妖','神'];
  const reviewedExclusions=new Map([
    ['室',new Set(['董生','黄九郎','江城'])],
    ['穴',new Set(['三生','陆判','跳神','青娥','象','青蛙神','邵女','纫针'])]
  ]);
  const groups=[
    {label:'途中、逆旅、门外、地下',words:['途中','逆旅','门外','地下']},
    {label:'山中、穴',words:['山中','穴']}
  ];

  function fisher(a,b,c,d){
    const group=a+b, rest=c+d, hits=a+c;
    if(!group||!rest) return null;
    const factorial=[0];
    for(let i=1;i<=group+rest;i++) factorial.push(factorial[i-1]+Math.log(i));
    const choose=(n,k)=>factorial[n]-factorial[k]-factorial[n-k];
    const weight=k=>choose(group,k)+choose(rest,hits-k);
    const observed=weight(a);
    const logDenominator=choose(group+rest,hits);
    let selected=0,total=0;
    for(let k=Math.max(0,hits-rest);k<=Math.min(group,hits);k++){
      const w=weight(k), probability=Math.exp(w-logDenominator);
      total+=probability;
      if(w<=observed+1e-10) selected+=probability;
    }
    return Math.min(1,selected/total);
  }

  const chapterCache=new WeakMap();
  function tokenCounts(chapter,routes){
    if(!chapterCache.has(chapter)){
      const marked=new Set([...chapter.places.map(p=>p.word),...(chapter.space_words||[])]);
      const counts=new Map();
      for(const unit of routes.tokenUnits(chapter)){
        for(const word of unit||[]){
          if(marked.has(word)&&!reviewedExclusions.get(word)?.has(chapter.chapter)){
            counts.set(word,(counts.get(word)||0)+1);
          }
        }
      }
      chapterCache.set(chapter,counts);
    }
    return chapterCache.get(chapter);
  }

  function collect(model,routes){
    const totals=new Map();
    const chapters=model.ids.map(id=>{
      const chapter=model.view(id), counts=tokenCounts(chapter,routes);
      for(const [word,n] of counts) totals.set(word,(totals.get(word)||0)+n);
      return {id,counts,types:types.filter(type=>chapter.event_types?.[type]>0)};
    });
    const terms=[...totals].sort(([a,x],[b,y])=>y-x||a.localeCompare(b,'zh'));
    const otherworld=new Set(model.activeEvidence().filter(e=>['天界','地界'].includes(e.realm)).map(e=>e.chapter_id));
    return {chapters,terms,otherworld};
  }

  function compare(data,selection='50',scope='all',typeFilter=''){
    const chapters=scope==='single'?data.chapters.filter(c=>c.types.length===1):data.chapters;
    const items=selection==='research'?
      [...['室','途中','逆旅','门外','地下','舟','山中','穴'].map(word=>({label:word,words:[word]})),
        ...groups,{label:'异境（天界／地界）',otherworld:true}]:
      data.terms.slice(0,Number(selection)).map(([word])=>({label:word,words:[word]}));
    const rows=items.flatMap(item=>{
      const observations=chapters.map(c=>{
        const tokens=item.words?.reduce((n,word)=>n+(c.counts.get(word)||0),0)??null;
        return {types:c.types,tokens,hit:item.otherworld?data.otherworld.has(c.id):tokens>0};
      });
      const hits=observations.filter(c=>c.hit).length;
      const occurrences=item.otherworld?null:observations.reduce((n,c)=>n+c.tokens,0);
      return types.filter(type=>!typeFilter||type===typeFilter).map(type=>{
        const group=observations.filter(c=>c.types.includes(type));
        const withinHits=group.filter(c=>c.hit).length, withinTotal=group.length;
        const outsideHits=hits-withinHits, outsideTotal=chapters.length-withinTotal;
        const withinRate=withinTotal?withinHits/withinTotal:null;
        const outsideRate=outsideTotal?outsideHits/outsideTotal:null;
        return {label:item.label,type,occurrences,hits,total:chapters.length,
          withinOccurrences:item.otherworld?null:group.reduce((n,c)=>n+c.tokens,0),
          withinHits,withinTotal,withinRate,outsideHits,outsideTotal,outsideRate,
          difference:withinRate===null||outsideRate===null?null:100*(withinRate-outsideRate),
          p:fisher(withinHits,withinTotal-withinHits,outsideHits,outsideTotal-outsideHits)};
      });
    });
    return {rows,total:chapters.length,corpusTotal:data.chapters.length};
  }

  const headers=['空间词／项目','篇目类型','分析篇数','范围内词次','命中总篇数','类内词次','类内命中篇数','类内篇数',
    '类内命中率（%）','其余命中篇数','其余篇数','其余命中率（%）','命中率差（百分点）','原始 p 值'];
  const csvRow=r=>[r.label,r.type,r.total,r.occurrences,r.hits,r.withinOccurrences,r.withinHits,r.withinTotal,
    r.withinRate===null?null:100*r.withinRate,r.outsideHits,r.outsideTotal,r.outsideRate===null?null:100*r.outsideRate,r.difference,r.p];
  const api={collect,compare,fisher,headers,csvRow};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  else root.GhostSpatialHitReport=api;
})(globalThis);
