package run.treadmill.watch

import java.net.HttpURLConnection
import java.net.URL

/** 게임으로 심박 보내기: Supabase Realtime REST broadcast. 게임은 채널 watch-hr-<코드>, 이벤트 hr 을 듣는다. */
object Sender {
    /** 워치 코드: 게임 설정에 보이는 숫자 6자리 */
    fun isValidCode(code: String): Boolean = code.length == 6 && code.all { it.isDigit() }

    fun broadcastUrl(baseUrl: String, code: String): String =
        "${baseUrl.trimEnd('/')}/realtime/v1/api/broadcast/watch-hr-$code/events/hr"

    fun payload(bpm: Int): String = """{"bpm":$bpm}"""

    /** 보낼 만한 심박인가 (센서가 아직 못 잰 0, 이상한 값 제외) */
    fun isValidBpm(bpm: Double?): Boolean = bpm != null && bpm >= 30 && bpm <= 240

    /** 한 번 보내기. 성공하면 true (실패해도 다음 초에 또 보냄) */
    fun post(baseUrl: String, key: String, code: String, bpm: Int): Boolean {
        val conn = URL(broadcastUrl(baseUrl, code)).openConnection() as HttpURLConnection
        return try {
            conn.requestMethod = "POST"
            conn.connectTimeout = 3000
            conn.readTimeout = 3000
            conn.doOutput = true
            conn.setRequestProperty("apikey", key)
            conn.setRequestProperty("Content-Type", "application/json")
            conn.outputStream.use { it.write(payload(bpm).toByteArray()) }
            conn.responseCode in 200..299
        } catch (e: Exception) {
            false
        } finally {
            conn.disconnect()
        }
    }
}
