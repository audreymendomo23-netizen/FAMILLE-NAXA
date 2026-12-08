package cm.naxa.zipple

/** Typed route keys, not grants. Only the current authorized destination list can admit a key. */
internal enum class ZippleRoute(val id: String) {
    HOME("home"), ORDERS("orders"), STOCK("stock"), BILLING("billing"),
    TABLES("tables"), CASH("cash"), ERP_WRITE("erp_write"), CRM("crm"),
    FLOOR("floor"), TABLE_BILL("table_bill"), STATIONS("stations"), SPLIT("split"),
    BULK3("bulk3"), CREDIT("credit"), SUPPORT("support"), PILOTAGE("pilotage"),
    DOCUMENTS("documents"), OFFLINE_REVIEW("offline_review"), ATTENDANCE("attendance"),
    HR("hr"), PROFILE("profile"), TICKETS("tickets"), NOTIFICATIONS("notifications"),
    TEAM("team"), PLANNING("planning"), OBJECTIVES("objectives"), TRAINING("training"),
    INCIDENTS("incidents"), INTELLIGENCE("intelligence"), MISSIONS("missions"),
    LOYALTY("loyalty"), DELIVERY("delivery"), CONNECTIONS("connections");
    companion object {
        fun parse(id: String): ZippleRoute? = entries.firstOrNull { it.id == id }
    }
}
internal data class ZippleNavigationProjection(
    val allowed: Set<ZippleRoute>, val primary: List<ZippleRoute>, val secondary: List<ZippleRoute>
)
internal fun zippleNavigationProjection(authorized: List<String>, priority: List<String>): ZippleNavigationProjection {
    val allowed=authorized.mapNotNull(ZippleRoute::parse).toSet()
    val primary=priority.mapNotNull(ZippleRoute::parse).distinct().filter { it in allowed && it != ZippleRoute.PROFILE }.take(4)
    return ZippleNavigationProjection(allowed,primary,allowed.filter { it != ZippleRoute.PROFILE && it !in primary })
}
internal fun zippleSafeRoute(requested: ZippleRoute, allowed: Set<ZippleRoute>): ZippleRoute =
    requested.takeIf { it in allowed } ?: ZippleRoute.HOME
internal fun zippleBackProgress(progress: Float, animationsEnabled: Boolean): Float =
    if (animationsEnabled && progress.isFinite()) progress.coerceIn(0f,1f) else 0f
internal fun zippleShouldHandleBack(route: ZippleRoute, drawerOpen: Boolean): Boolean =
    !drawerOpen && route != ZippleRoute.HOME
