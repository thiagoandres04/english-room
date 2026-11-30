import type {ExamPart} from './exam-parts';

/** Older imports put solved table cells into visible Example lines. Repair drafts
 * without changing existing question IDs or replacing a teacher's chosen key. */
export function repairCategorySolutions(input:ExamPart[]):ExamPart[]{
 const parts=input.map(p=>({...p}));
 for(let i=0;i<parts.length;i++){
  const heading=parts[i];if(!heading.text||!/correct column/i.test(heading.text))continue;
  const first=parts[i+1];if(first?.groupStyle!=='categories'||!first.groupId||!first.options)continue;
  const pattern=/Example:\s*([^\n→]+?)\s*→\s*([^\n]*?)(?=\s*Example:|\n|$)/g;
  const solutions=[...heading.text.matchAll(pattern)].map(m=>({word:m[1].trim(),category:m[2].trim()}));
  if(solutions.length<2||solutions.some(s=>!s.word||!first.options!.includes(s.category)))continue;
  const groupId=first.groupId;let end=i+1;while(parts[end]?.groupId===groupId)end++;
  const rows=parts.slice(i+1,end);
  for(const [index,s] of solutions.entries()){
   const existing=rows.find(p=>p.prompt?.toLowerCase()===s.word.toLowerCase());
   if(existing){if(!existing.answer)existing.answer=s.category;}
   else rows.push({id:groupId+'-restored-'+index,kind:'choice',groupId,groupStyle:'categories',prompt:s.word,options:[...first.options],answer:s.category});
  }
  heading.text=heading.text.replace(pattern,'').replace(/\n[ \t]*\n(?:[ \t]*\n)+/g,'\n\n');
  parts.splice(i+1,end-i-1,...rows);i+=rows.length;
 }
 return parts;
}
