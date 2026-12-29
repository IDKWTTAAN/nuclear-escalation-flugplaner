/* Setzt um deutsche Texte im Quelltext _t('de','en'). Einmal gelaufen, werden neue Texte direkt so geschrieben.
   Aufruf: node build.mjs en.txt datei.js ...   Fehlende Texte stehen danach in der Ausgabe. Braucht acorn. */
import {parse} from 'acorn';import fs from 'fs';
const [mapf,...files]=process.argv.slice(2),M=new Map(fs.readFileSync(mapf,'utf8').split('\n').filter(l=>l.includes(' => ')).map(l=>{const i=l.indexOf(' => ');return[l.slice(0,i),l.slice(i+4)]}));
const WORD=/[A-Za-zÄÖÜäöüß]{3}/,used=new Set(),miss=new Set();
const TECH=/^[\w#.\-:/?=&[\]() ,>+*%'"{}|;<!]*$/;
for(const f of files){const s=fs.readFileSync(f,'utf8'),ast=parse(s,{ecmaVersion:'latest'});
  const kids=n=>Object.entries(n).flatMap(([k,v])=>k==='type'?[]:Array.isArray(v)?v.filter(x=>x?.type).map(x=>[k,x]):v?.type?[[k,v]]:[]);
  /* gibt den Quelltext eines Knotens mit ersetzten Texten zurueck. en: Sprache schon festgelegt */
  const gen=(n,lang,par,key)=>{
    if(par&&(par.type==='Property'||par.type==='MemberExpression')&&key==='key')return s.slice(n.start,n.end);
    if(n.type==='CallExpression'&&n.callee.name==='_t')return s.slice(n.start,n.end);
    if(par?.type==='BinaryExpression'&&/^[!=]=/.test(par.operator)||par?.type==='SwitchCase'&&key==='test')if(n.type==='Literal')return s.slice(n.start,n.end);
    if(par?.type==='MemberExpression'&&key==='property'&&n.type==='Literal')return s.slice(n.start,n.end);
    if(n.type==='Literal'&&typeof n.value==='string'){const e=M.get(n.value),raw=s.slice(n.start,n.end);if(e==null){if(/[äöüßÄÖÜ„]/.test(n.value)||!TECH.test(n.value)&&WORD.test(n.value))miss.add(f+': '+n.value);return raw}used.add(n.value);if(e===n.value)return raw;return lang?(lang==='en'?JSON.stringify(e):raw):`_t(${raw},${JSON.stringify(e)})`}
    if(n.type==='TemplateLiteral'){const t=n.quasis.map((q,i)=>q.value.cooked+(i<n.expressions.length?`{${i}}`:'')).join(''),e=M.get(t);
      const inner=l=>'`'+n.quasis.map((q,i)=>q.value.raw+(i<n.expressions.length?'${'+gen(n.expressions[i],l,n)+'}':'')).join('')+'`';
      if(e==null){if(/[äöüßÄÖÜ„]/.test(t))miss.add(f+': '+t);return inner(lang)}used.add(t);
      const en='`'+e.replace(/[`\\]/g,'\\$&').replace(/\{(\d+)(?::(\w+))?\}/g,(_,i,o)=>{let x=gen(n.expressions[+i],'en',n);if(o)x=x.replace(/'(en|e)'/g,`'${o}'`);return'${'+x+'}'})+'`';
      return lang==='en'?en:lang==='de'?inner('de'):`_t(${inner('de')},${en})`}
    let out='',p=n.start;/* Achtung: return'x' braucht nach dem Umbau ein Leerzeichen */const K=kids(n).sort((a,b)=>a[1].start-b[1].start);let last=-1;for(const[k,c]of K){if(c.start<p||c.start===last)continue;last=c.start;out+=s.slice(p,c.start)+gen(c,lang,n,k);p=c.end}
    return out+s.slice(p,n.end)};
  let r=gen(ast,null,null);r=s.slice(0,ast.start)+r+s.slice(ast.end);parse(r,{ecmaVersion:'latest'});fs.writeFileSync(f,r)}
console.log('fehlt:\n'+[...miss].join('\n'));console.log('unbenutzt:\n'+[...M.keys()].filter(k=>!used.has(k)).join('\n'));
