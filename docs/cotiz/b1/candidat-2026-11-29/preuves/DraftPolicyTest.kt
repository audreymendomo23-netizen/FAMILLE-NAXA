package cm.naxa.cotiz
fun main(){
 val cases=listOf(
  DraftPolicy.accepts("m","d",null,"group_draft",null,null,false),
  DraftPolicy.accepts("m","d","g","group_edit","g",1,true),
  !DraftPolicy.accepts("m","d","g","group_draft",null,null,false),
  !DraftPolicy.accepts("m","d",null,"group_draft","g",null,false),
  !DraftPolicy.accepts("m","d","g","group_edit","other",1,true),
  !DraftPolicy.accepts("m","d","g","group_edit","g",0,true),
  !DraftPolicy.accepts("m","d","g","group_edit","g",null,true),
  !DraftPolicy.accepts("m","d","g","group_edit","g",1,false),
  !DraftPolicy.accepts("m","d","new","group_edit","new",1,true),
  !DraftPolicy.accepts("m","d","g","group_submit","g",1,true),
  !DraftPolicy.accepts("m:other","d",null,"group_draft",null,null,false),
  !DraftPolicy.accepts("m","",null,"group_draft",null,null,false)
 )
 cases.forEachIndexed{i,pass->check(pass){"K${i+1}"};println("K${i+1}: PASS")};println("${cases.size}/${cases.size} pure Kotlin scope assertions passed")
}
