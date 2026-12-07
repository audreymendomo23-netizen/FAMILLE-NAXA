package cm.naxa.loyable

/** Presentation-only classification. Every module retains its existing role and server checks. */
internal object LivingSections {
 val homeTransverse=setOf("notifications")
 val propertyTransverse=setOf("archive")
 val serviceTransverse=setOf("support","security")
 val profileTransverse=setOf("backup","faq")
 val propertyPages=setOf("listings")
 val servicePages=setOf("market","geo","maintenance","missions","messages","cameras")
 val propertyWorkspace=setOf(0,1,4)
 val financeWorkspace=setOf(2,3)
 val propertyAdvanced=setOf(0,7,8)
 val financeAdvanced=setOf(1,2,3,4,5,6)
}
