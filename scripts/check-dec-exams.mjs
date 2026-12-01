// Optional original PDFs are read locally; never include school PDFs in Git.
import assert from 'node:assert/strict';import fs from 'node:fs';
import {preparePDFFormItems} from '../lib/pdf-form-layout.ts';
import {extractWordBankPage} from '../lib/pdf-word-banks.ts';
import {extractAnswerHints,detectExercises,mergeDetectedExercises} from '../lib/pdf-exercises.ts';
import {repairSyntheticSpaces,combinePages} from '../lib/pdf-text.ts';
import {exerciseHeader} from '../lib/pdf-structured-exercises.ts';
import {makeParts,toStudentParts,choiceGroupsAreValid,wordBanksAreValid,choiceIsValid,gradeObjectiveAnswers} from '../lib/exam-parts.ts';
const item=(str,x,y,width=50)=>({str,width,height:8,transform:[8,0,0,8,x,y]});
const ops={save:1,restore:2,transform:3,constructPath:4,rectangle:19,moveTo:13,lineTo:14};
const synthetic=preparePDFFormItems([item('1 Complete the sentence.',30,700),item('She',30,670,20),item('(go) to school.',120,670,75)],{fnArray:[4],argsArray:[[[19],[55,669,60,.4]]] },ops);
assert.ok(synthetic.items.some(i=>/^_+$/.test(i.str)));
const supplied=process.argv.slice(2);
for(let fileIndex=0;fileIndex<supplied.length;fileIndex++){
 const file=supplied[fileIndex],{getDocument,OPS}=await import('pdfjs-dist/legacy/build/pdf.mjs');const doc=await getDocument({data:new Uint8Array(fs.readFileSync(file))}).promise;
 const texts=[],hints=[],banks=[];
 for(let n=1;n<=doc.numPages;n++){
  const page=await doc.getPage(n),data=await page.getTextContent(),operators=await page.getOperatorList();let glyphs='';
  for(let j=0;j<operators.fnArray.length;j++)if(operators.fnArray[j]===OPS.showText)for(const g of operators.argsArray[j]?.[0]||[])if(g&&typeof g.unicode==='string')glyphs+=g.unicode;
  const fonts={};for(const k of Object.keys(data.styles)){try{fonts[k]=page.commonObjs.get(k).name||''}catch{}}
  const form=preparePDFFormItems(repairSyntheticSpaces(data.items.filter(i=>'str'in i),glyphs),operators,OPS),ah=extractAnswerHints(form.items,operators,OPS,fonts),ex=extractWordBankPage(form.items,fonts,ah),offset=texts.reduce((n,t)=>n+t.length+2,0);
  texts.push(ex.text);hints.push(...ah,...ex.writtenAnswers.map(m=>({...m,source:'written',kind:m.kind==='choice'?'choice':undefined,line:'',answer:m.answer||'',start:m.start+offset,end:m.end+offset})));
  banks.push(...ex.wordBanks.map(b=>({...b,start:b.start+offset,end:b.end+offset,gaps:b.gaps.map(g=>({...g,start:g.start+offset,end:g.end+offset}))})));
 }
 await doc.destroy();const c=combinePages(texts),marks=detectExercises(c.text,hints,banks),parts=makeParts(c.text,marks),student=toStudentParts(parts);

 const fields=parts.filter(p=>p.answer!==undefined),visible=toStudentParts(parts).map(p=>p.text||p.prompt||'').join('\n');
 assert.equal(fields.length,fileIndex===0?52:30);assert.ok(fields.every(p=>p.answer.trim()));assert.ok(parts.every(p=>choiceIsValid(p,false)));assert.ok(wordBanksAreValid(parts,false));assert.ok(toStudentParts(parts).every(p=>p.answer===undefined));assert.ok(!/NAME:|Student's Full Name|Class \/ Group/.test(c.text));
 assert.ok(marks.every((m,i)=>!i||m.start>=marks[i-1].end));
 const regenerated=makeParts(c.text,mergeDetectedExercises(marks,detectExercises(c.text,hints,banks),c.text));assert.deepEqual(regenerated.filter(p=>p.answer!==undefined).map(p=>p.id),fields.map(p=>p.id));
 if(fileIndex===0){assert.equal(fields.filter(p=>p.kind==='choice').length,17);for(const phrase of ['have been helping','have been digging','has been planting','haven’t been helping','have been cleaning','haven’t been using']){assert.ok(fields.some(p=>p.answer===phrase));assert.ok(!visible.includes(phrase));}assert.ok(fields.some(p=>p.answer==='stand out'&&p.options.join('|')==='depend on|stand out|review'));assert.equal(parts.find(p=>p.kind==='wordbank').options.length,8);assert.deepEqual(fields.filter(p=>/^\d$/.test(p.answer)).map(p=>p.answer),['4','6','2','1','3','5']);}
 else{assert.equal(fields.filter(p=>p.kind==='choice').length,10);assert.equal(fields.filter(p=>p.kind==='word-gap').length,5);assert.deepEqual(parts.find(p=>p.kind==='wordbank').options,['boost','mind maps','headlines','reliable','cyberbullying','skip','blogger']);assert.ok(fields.some(p=>p.answer==='B have been produced'));assert.ok(!visible.includes('he was watching a fascinating documentary'));assert.ok(visible.includes('(you / do)'));assert.ok(fields.some(p=>p.answer==='were you doing'));}
 const keys=Object.fromEntries(fields.map(p=>[p.id,p.answer]));assert.equal(gradeObjectiveAnswers(parts,keys).filter(a=>a.correct).length,fields.length);console.log('PASS '+file.split('/').at(-1)+': '+fields.length+' fields, private references, full choices, word bank, preserved cues, deterministic grading and stable IDs.');

 fs.writeFileSync('.sites-runtime/'+file.split('/').at(-1).replace(/\.pdf$/i,'').replaceAll(' ','-')+'-prepared.json',JSON.stringify({text:c.text,pdfPages:c.pages,marks,parts,pdfAnswerHints:hints,wordBankHints:banks}));
 
}
console.log('PASS: thin filled PDF rectangles become response fields. No AI calls.');
