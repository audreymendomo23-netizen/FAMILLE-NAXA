package cm.naxa.grillad

import java.text.Normalizer
import java.util.Locale

/** Staged client validation, aligned with common Identity V2. No networking or persistence.
 * The existing production first-use remains unchanged until the durable native gateway is qualified.
 */
internal object GrilladIdentityV2Candidate {
    fun identifier(value: String): String? {
        val canonical = Normalizer.normalize(value.trim(), Normalizer.Form.NFKC).uppercase(Locale.ROOT)
        if (!canonical.startsWith("GR-")) return null
        val suffix = canonical.substring(3)
        return canonical.takeIf { suffix.length in 2..46 &&
            Regex("[A-Z0-9]+(?:-[A-Z0-9]+)*").matches(suffix) &&
            !Regex("GR-[0-9A-F]{20}").matches(canonical) }
    }
    fun code(value: String): Boolean = Regex("[0-9]{6}").matches(value)
    fun password(value: String): Boolean = value.codePointCount(0, value.length) in 8..64 &&
        value.toByteArray(Charsets.UTF_8).size <= 72 && value.any { !it.isWhitespace() }
    fun activationFields(identifier: String, code: String): Map<String, String>? {
        val canonical = this.identifier(identifier) ?: return null
        return if (this.code(code)) mapOf("identifier" to canonical, "code" to code) else null
    }
    fun setupFields(fields: Map<String, String>): Map<String, String>? {
        if (fields.keys != setOf("identifier", "password", "confirmation")) return null
        val canonical = identifier(fields.getValue("identifier")) ?: return null
        val password = fields.getValue("password")
        if (!this.password(password) || password != fields.getValue("confirmation")) return null
        return mapOf("identifier" to canonical, "password" to password, "confirmation" to password)
    }
}
