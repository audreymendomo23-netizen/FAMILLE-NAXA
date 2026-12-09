// Shared Form Studio/Collect validation. No eval or arbitrary expression execution.
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype;
const exact=(v,k)=>obj(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const pos=v=>Number.isSafeInteger(v)&&v>0;
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
const need=v=>{if(!v)throw Error('INVALID_FORM')};
function validValue(f,v){
 switch(f.type){
 case 'text':return typeof v==='string'&&v.trim()!==''&&v.length<=f.maxLength;
 case 'integer':return Number.isSafeInteger(v)&&v>=f.min&&v<=f.max;
 case 'choice':return f.choices.includes(v);
 case 'boolean':return typeof v==='boolean';
 case 'date':return date(v);
 case 'gps':return exact(v,['latitude','longitude','accuracyMeters'])&&Number.isFinite(v.latitude)&&Math.abs(v.latitude)<=90&&Number.isFinite(v.longitude)&&Math.abs(v.longitude)<=180&&Number.isFinite(v.accuracyMeters)&&v.accuracyMeters>=0&&v.accuracyMeters<=f.maxAccuracyMeters;
 default:return false;
 }
}
export function validateFormSchema(fields){
 need(Array.isArray(fields)&&fields.length>0&&fields.length<=200);
 const seen=new Map();
 for(const f of fields){
  need(obj(f)&&id(f.id)&&!seen.has(f.id)&&typeof f.required==='boolean');
  const extras={text:['maxLength'],integer:['min','max'],choice:['choices'],boolean:[],date:[],gps:['maxAccuracyMeters']};
  need(Object.hasOwn(extras,f.type));
  const keys=['id','type','required',...extras[f.type],...(Object.hasOwn(f,'when')?['when']:[])];need(exact(f,keys));
  if(f.type==='text')need(pos(f.maxLength)&&f.maxLength<=16000);
  if(f.type==='integer')need(Number.isSafeInteger(f.min)&&Number.isSafeInteger(f.max)&&f.min<=f.max);
  if(f.type==='choice')need(Array.isArray(f.choices)&&f.choices.length>0&&f.choices.length<=500&&f.choices.every(id)&&new Set(f.choices).size===f.choices.length);
  if(f.type==='gps')need(Number.isFinite(f.maxAccuracyMeters)&&f.maxAccuracyMeters>0&&f.maxAccuracyMeters<=100000);
  if(f.when){const parent=seen.get(f.when.fieldId);need(exact(f.when,['fieldId','equals'])&&parent&&['choice','boolean','integer','text','date'].includes(parent.type)&&validValue(parent,f.when.equals));}
  else need(!Object.hasOwn(f,'when'));
  seen.set(f.id,f);
 }
 return fields;
}
export function validateFields(fields,payload){
 validateFormSchema(fields);if(!obj(payload))return false;
 const active=new Set(),known=new Set(fields.map(f=>f.id));
 for(const f of fields){
  const visible=!f.when||active.has(f.when.fieldId)&&Object.hasOwn(payload,f.when.fieldId)&&payload[f.when.fieldId]===f.when.equals;
  if(!visible){if(Object.hasOwn(payload,f.id))return false;continue}
  active.add(f.id);if(!Object.hasOwn(payload,f.id)){if(f.required)return false;continue}
  if(!validValue(f,payload[f.id]))return false;
 }
 return Object.keys(payload).every(k=>known.has(k));
}
// Supported subset of XLSForm sheet rows, already decoded by an upstream spreadsheet reader.
// Reject unsupported columns/types/expressions, rather than silently dropping them.
export function importXlsFormRows({survey,choices}){
 need(Array.isArray(survey)&&Array.isArray(choices)&&choices.length<=1000);
 const lists=new Map(),used=new Set(),labels={};
 for(const r of choices){need(exact(r,['list_name','name','label'])&&id(r.list_name)&&id(r.name)&&typeof r.label==='string'&&r.label.trim()&&r.label.length<=200);const list=lists.get(r.list_name)??[];need(!list.includes(r.name));list.push(r.name);lists.set(r.list_name,list)}
 const fields=[];
 for(const r of survey){
  need(obj(r)&&Object.keys(r).every(k=>['type','name','label','required','relevant','min','max','max_length','max_accuracy_meters'].includes(k))&&id(r.name)&&typeof r.label==='string'&&r.label.trim()&&r.label.length<=200&&['yes','no',''].includes(r.required??''));
  const f={id:r.name,type:r.type,required:r.required==='yes'};
  const select=/^select_one ([A-Za-z0-9][A-Za-z0-9_.:-]{0,127})$/.exec(r.type);
  if(select){f.type='choice';need(lists.has(select[1]));f.choices=lists.get(select[1]);used.add(select[1])}
  else if(r.type==='text')f.maxLength=r.max_length;
  else if(r.type==='integer'){f.min=r.min;f.max=r.max}
  else if(r.type==='geopoint'){f.type='gps';f.maxAccuracyMeters=r.max_accuracy_meters}
  else need(['date','boolean'].includes(r.type));
  for(const k of ['min','max','max_length','max_accuracy_meters'])if(Object.hasOwn(r,k))need((f.type==='integer'&&['min','max'].includes(k))||(f.type==='text'&&k==='max_length')||(f.type==='gps'&&k==='max_accuracy_meters'));
  if(r.relevant){need(typeof r.relevant==='string');const m=/^\$\{([A-Za-z0-9][A-Za-z0-9_.:-]{0,127})\}\s*=\s*'([^']*)'$/.exec(r.relevant);need(m);const p=fields.find(x=>x.id===m[1]);need(p);let value=m[2];if(p.type==='integer'){need(/^-?\d+$/.test(value));value=Number(value)}if(p.type==='boolean'){need(['true','false'].includes(value));value=value==='true'}f.when={fieldId:p.id,equals:value}}
  fields.push(f);Object.defineProperty(labels,r.name,{value:r.label,enumerable:true});
 }
 need([...lists.keys()].every(x=>used.has(x)));validateFormSchema(fields);return {fields,labels};
}
