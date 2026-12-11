const columns=['question','option_a','option_b','option_c','option_d','answer'];

function csvRows(source){
  const rows=[];
  let row=[],cell='',quoted=false,closed=false;
  const endCell=()=>{row.push(cell.trim());cell='';closed=false;};
  const endRow=()=>{endCell();if(row.some(Boolean))rows.push(row);row=[];};
  for(let i=0;i<source.length;i++){
    const ch=source[i];
    if(quoted){
      if(ch==='"'&&source[i+1]==='"'){cell+='"';i++;}
      else if(ch==='"'){quoted=false;closed=true;}
      else cell+=ch;
    }else if(ch===',')endCell();
    else if(ch==='\n'||ch==='\r'){
      endRow();
      if(ch==='\r'&&source[i+1]==='\n')i++;
    }else if(ch==='"'&&!cell&&!closed)quoted=true;
    else if(ch!=='"'&&(!closed||ch===' '||ch==='\t'))cell+=ch;
    else throw Error('Check the quotation marks in your CSV.');
  }
  if(quoted)throw Error('A quoted CSV field was left open.');
  endRow();
  const [header,...values]=rows;
  if(!header||header.length!==columns.length||!header.every((name,i)=>name.toLowerCase()===columns[i])||
    values.some(row=>row.length!==columns.length))throw Error('Use the CSV template with question, option_a to option_d, and answer.');
  return {questions:values.map(([question,a,b,c,d,answer])=>({question,options:[a,b,c,d],answer}))};
}

export function parseFastFiveFile(name,content) {
  const text=content.replace(/^\uFEFF/,'');
  let data;
  if (/\.csv$/i.test(name)) data=csvRows(text);
  else if (/\.json$/i.test(name)){
    try {data=JSON.parse(text);}catch{throw Error('This file is not valid JSON.');}
    if(Array.isArray(data))data={questions:data};
  }else throw Error('Choose a CSV or JSON file.');
  if(!Array.isArray(data?.questions)||data.questions.length!==5)throw Error('Include exactly five questions.');
  const field=(value,max)=>typeof value==='string'&&value.trim().length>0&&value.trim().length<=max;
  const normalize=text=>text.trim().normalize('NFKC').toLowerCase().replace(/\s+/gu,' ');
  const seen=new Set();
  const questions=data.questions.map((q,i)=>{
    const answer=typeof q?.answer==='string'&&/^[A-D]$/i.test(q.answer.trim()) ?
      'ABCD'.indexOf(q.answer.trim().toUpperCase()):q?.answer;
    if(!field(q?.question,500)||!Array.isArray(q.options)||q.options.length!==4||
       !q.options.every(value=>field(value,200))||!Number.isInteger(answer)||answer<0||answer>3){
      throw Error('Question '+(i+1)+' needs a question, four options and a correct answer from A to D.');
    }
    const key=normalize(q.question);
    if(seen.has(key)||new Set(q.options.map(normalize)).size!==4)throw Error('Question '+(i+1)+' has a repeated question or option.');
    seen.add(key);
    return {question:q.question.trim(),options:q.options.map(option=>option.trim()),answer};
  });
  return {title:field(data.title,100)?data.title.trim():'',questions};
}

export const fastFiveTemplate=[
  columns.join(','),
  'Which key opens Help in many Windows apps?,F1,F2,F5,F12,A',
  'Which shortcut copies a selection?,Ctrl+V,Ctrl+C,Ctrl+X,Ctrl+Z,B',
  'Where do you find deleted files before permanent removal?,Taskbar,Control Panel,Recycle Bin,Clipboard,C',
  'Which sign starts an Excel formula?,Hash,Dollar sign,Asterisk,Equals sign,D',
  'Which shortcut saves a document?,Ctrl+S,Ctrl+P,Ctrl+A,Ctrl+N,A',
].join('\r\n')+'\r\n';
