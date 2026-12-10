package run.treadmill.watch

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.text.InputType
import android.view.Gravity
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.launch

/**
 * 워치 화면: 처음엔 게임 설정의 워치 코드(6자리)를 한 번 입력 → 그다음부턴 큰 [시작] / [끝] 버튼 하나.
 * 작은 원형 화면이라 글자·버튼을 크게.
 */
class MainActivity : Activity() {
    private val prefs by lazy { getSharedPreferences("watch", MODE_PRIVATE) }
    private var job: Job? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val code = prefs.getString("code", null)
        if (code == null || !Sender.isValidCode(code)) showCodeEntry() else showMain(code)
    }

    override fun onDestroy() { job?.cancel(); super.onDestroy() }

    private fun column(): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER
        setBackgroundColor(Color.BLACK)
        setPadding(24, 24, 24, 24)
    }

    private fun text(s: String, size: Float, color: Int = Color.WHITE) = TextView(this).apply {
        text = s; textSize = size; setTextColor(color); gravity = Gravity.CENTER
    }

    private fun showCodeEntry() {
        val input = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_NUMBER
            hint = "000000"; textSize = 26f; gravity = Gravity.CENTER; setTextColor(Color.WHITE)
        }
        val save = Button(this).apply { text = "저장"; textSize = 18f }
        val root = column().apply {
            addView(text("게임 설정의\n워치 코드 6자리", 15f))
            addView(input, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
            addView(save)
        }
        save.setOnClickListener {
            val c = input.text.toString().trim()
            if (Sender.isValidCode(c)) { prefs.edit().putString("code", c).apply(); showMain(c) }
            else input.error = "숫자 6자리"
        }
        setContentView(root)
    }

    private fun showMain(code: String) {
        val bpmText = text("--", 40f)
        val info = text("시작을 누르면\n게임에 심박이 가요", 13f, Color.LTGRAY)
        val button = Button(this).apply { textSize = 22f; setBackgroundColor(Color.rgb(255, 138, 61)); setTextColor(Color.WHITE) }
        val change = TextView(this).apply { text = "코드 $code · 바꾸기"; textSize = 11f; setTextColor(Color.GRAY); gravity = Gravity.CENTER }
        val root = column().apply {
            addView(bpmText); addView(info)
            addView(button, LinearLayout.LayoutParams(MATCH_PARENT, 120).apply { topMargin = 12 })
            addView(change, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = 8 })
        }
        change.setOnClickListener {
            if (!HeartService.status.value.running) { prefs.edit().remove("code").apply(); showCodeEntry() }
        }
        button.setOnClickListener {
            if (HeartService.status.value.running) stopService(Intent(this, HeartService::class.java))
            else if (ensurePermissions()) start(code)
        }
        job?.cancel()
        job = CoroutineScope(Dispatchers.Main).launch {
            HeartService.status.collectLatest { s ->
                button.text = if (s.running) "끝" else "시작"
                bpmText.text = s.bpm?.toString() ?: "--"
                info.text = when {
                    s.error != null -> s.error
                    !s.running -> "시작을 누르면\n게임에 심박이 가요"
                    s.bpm == null -> "심박 재는 중…"
                    s.sentOk -> "게임으로 보내는 중"
                    else -> "인터넷 확인 중…"
                }
            }
        }
        setContentView(root)
    }

    private fun start(code: String) {
        startForegroundService(Intent(this, HeartService::class.java).putExtra(HeartService.EXTRA_CODE, code))
    }

    private fun neededPermissions(): Array<String> {
        val list = mutableListOf(Manifest.permission.ACTIVITY_RECOGNITION)
        if (Build.VERSION.SDK_INT >= 36) list += "android.permission.health.READ_HEART_RATE" else list += Manifest.permission.BODY_SENSORS
        if (Build.VERSION.SDK_INT >= 33) list += Manifest.permission.POST_NOTIFICATIONS
        return list.toTypedArray()
    }

    /** 처음 한 번 권한을 묻는다. 이미 있으면 true */
    private fun ensurePermissions(): Boolean {
        val missing = neededPermissions().filter { checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }
        if (missing.isEmpty()) return true
        requestPermissions(missing.toTypedArray(), 1)
        return false
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        val code = prefs.getString("code", null) ?: return
        val heartGranted = permissions.indices.any { i ->
            (permissions[i] == Manifest.permission.BODY_SENSORS || permissions[i] == "android.permission.health.READ_HEART_RATE") &&
                grantResults[i] == PackageManager.PERMISSION_GRANTED
        }
        if (heartGranted) start(code)
    }
}
