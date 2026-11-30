import assert from 'node:assert/strict';
import {preparePDFFormItems} from '../lib/pdf-form-layout.ts';
import {extractPageText} from '../lib/pdf-text.ts';
import {structuredSections} from '../lib/pdf-structured-exercises.ts';
import {makeParts,toStudentParts,gradeObjectiveAnswers} from '../lib/exam-parts.ts';
import {repairCategorySolutions} from '../lib/category-solutions.ts';
const words=['bag','bike','bottle','door','furniture','jacket','knife','light bulb','pencil','shoes','skis','window'];
const categories=['glass','leather','metal','wood'];
const rows=[['light bulb','shoes','knife','pencil'],['bottle','bag','bike','furniture'],['window','jacket','skis','door']];
const item=(str,x,y)=>({str,width:30,height:8,transform:[8,0,0,8,x,y]});
const base=[item('10 What are they made of? Write the words in the correct column.',30,700),...words.map((w,i)=>item(w,30+i*42,670)),...categories.map((w,i)=>item(w,30+i*130,640)),item('Score: / 11',30,500)];
for(const solved of [false,true]){
 const cells=solved?rows.flatMap((r,j)=>r.map((w,i)=>item(w,30+i*130,610-j*25))):[item('shoes',160,610)];
 const form=preparePDFFormItems([...base,...cells],{fnArray:[],argsArray:[]},{});
 const text=extractPageText(form.items),marks=structuredSections(text),parts=makeParts(text,marks);
 const fields=parts.filter(p=>p.groupStyle==='categories');assert.equal(fields.length,solved?12:11);
 assert.equal(new Set(fields.map(p=>p.prompt)).size,fields.length);
 const student=toStudentParts(parts);assert.ok(student.every(p=>p.answer===undefined));
 if(solved){assert.deepEqual(fields.map(p=>p.prompt).sort(),[...words].sort());assert.ok(fields.every(p=>categories.includes(p.answer)));assert.ok(!student.some(p=>/Example:|Teacher classification:|→/.test(p.text||'')));const answers=Object.fromEntries(fields.map(p=>[p.id,p.answer]));assert.equal(gradeObjectiveAnswers(parts,answers).filter(p=>p.correct).length,12)}else{assert.ok(parts.some(p=>p.text?.includes('Example: shoes → leather')));assert.ok(!fields.some(p=>p.prompt==='shoes'));}
}
const legacyText='10) What are they made of? Write the words in the correct column.\n'+rows.map(r=>r.map((w,i)=>'Example: '+w+' → '+categories[i]).join(' ')).join('\n')+'\n\n';
const legacy=[{text:legacyText},...words.filter(w=>!['light bulb','bottle','window'].includes(w)).map((w,i)=>({id:'original-'+i,kind:'choice',prompt:w,groupId:'saved-group',groupStyle:'categories',options:categories,answer:w==='bag'?'wood':''})),{text:'\nScore: / 11'}];
const repaired=repairCategorySolutions(legacy),fields=repaired.filter(p=>p.groupId);assert.equal(fields.length,12);assert.equal(fields.find(p=>p.prompt==='bag').answer,'wood');assert.equal(fields.find(p=>p.prompt==='light bulb').answer,'glass');assert.ok(fields.filter(p=>!['light bulb','bottle','window'].includes(p.prompt)).every(p=>p.id.startsWith('original-')));assert.ok(!repaired.some(p=>/Example:|→/.test(p.text||'')));assert.deepEqual(repairCategorySolutions(repaired),repaired);assert.ok(legacy[0].text.includes('Example:'));assert.ok(toStudentParts(repaired).every(p=>p.answer===undefined));
// Re-recognition repairs cached text too, including several entries on one line.
const recognizedText=legacyText.replace('\n','\nbag | bike | bottle | door | furniture | jacket | knife | light bulb | pencil | shoes | skis | window\nglass | leather | metal | wood\n');
const detected=makeParts(recognizedText,structuredSections(recognizedText));
assert.equal(detected.filter(p=>p.groupStyle==='categories').length,12);
console.log('PASS: solved tables keep all 12 words and private keys; the single printed example stays visible; old 9-word drafts recover all words without losing IDs or teacher edits; repairs are idempotent.');
