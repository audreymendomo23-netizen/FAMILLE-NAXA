type PendingAction={key:string;id:string};
/** An uncertain server mutation keeps its event identity. Never replace it with a different action. */
export function meetingActionEvent(previous:PendingAction|null,key:string,generate:()=>string):PendingAction|null{
 if(previous)return previous.key===key?previous:null;
 return {key,id:generate()};
}
