package cm.naxa.kultiva

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

data class DemoTask(val id: String, val title: String, val completed: Boolean = false, val createdAt: String)
class DemoTasks(context: Context) {
    private val prefs = context.getSharedPreferences("kultiva_demo_tasks", Context.MODE_PRIVATE)
    fun load(): List<DemoTask> = runCatching {
        val a = JSONArray(prefs.getString("tasks", "[]") ?: "[]")
        List(a.length()) { i -> a.getJSONObject(i).let { DemoTask(it.getString("id"), it.getString("title"), it.getBoolean("completed"), it.optString("createdAt", "1970-01-01T00:00:00Z")) } }
    }.getOrDefault(emptyList())
    fun save(tasks: List<DemoTask>) {
        val a = JSONArray()
        tasks.forEach { a.put(JSONObject().put("id", it.id).put("title", it.title).put("completed", it.completed).put("createdAt", it.createdAt)) }
        prefs.edit().putString("tasks", a.toString()).apply()
    }
}

