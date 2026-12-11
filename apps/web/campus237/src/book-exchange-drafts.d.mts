export type BookDraftCondition = 'new'|'very_good'|'good'|'acceptable'|'damaged';
export type BookDraft = {yearId:string;mode:'barter'|'compensation'|'sale'|'donation';price:string;network:boolean;allowPartial?:boolean;items:{catalogueId:string;condition:BookDraftCondition;annotated:boolean;missingPages:boolean}[];wanted:string[]};
export function normalizeDraft(input:unknown):BookDraft|null;
export function saveBookDraft(scope:string,input:BookDraft):Promise<void>;
export function loadBookDraft(scope:string):Promise<BookDraft|null>;
export function deleteBookDraft(scope:string):Promise<void>;
