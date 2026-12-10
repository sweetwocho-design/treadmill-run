package run.treadmill.watch

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.IBinder
import androidx.core.app.ServiceCompat
import androidx.health.services.client.ExerciseUpdateCallback
import androidx.health.services.client.HealthServices
import androidx.health.services.client.data.Availability
import androidx.health.services.client.data.DataType
import androidx.health.services.client.data.ExerciseConfig
import androidx.health.services.client.data.ExerciseLapSummary
import androidx.health.services.client.data.ExerciseType
import androidx.health.services.client.data.ExerciseUpdate
import androidx.health.services.client.endExercise
import androidx.health.services.client.getCapabilities
import androidx.health.services.client.startExercise
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

/**
 * 달리는 동안 켜져 있는 서비스: Health Services 운동 모드(러닝머신)로 심박을 받고 1초마다 게임으로 보낸다.
 * 화면이 꺼져도 계속(포그라운드 서비스 + 운동 모드).
 */
class HeartService : Service() {
    data class Status(val running: Boolean = false, val bpm: Int? = null, val sentOk: Boolean = false, val error: String? = null)

    companion object {
        private val _status = MutableStateFlow(Status())
        val status: StateFlow<Status> = _status
        const val EXTRA_CODE = "code"
        private const val CHANNEL = "run"
        private const val NOTIFY_ID = 1
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    @Volatile private var latestBpm: Int? = null
    @Volatile private var latestAtMs = 0L
    private var code = ""

    private val callback = object : ExerciseUpdateCallback {
        override fun onExerciseUpdateReceived(update: ExerciseUpdate) {
            val v = update.latestMetrics.getData(DataType.HEART_RATE_BPM).lastOrNull()?.value
            if (Sender.isValidBpm(v)) {
                latestBpm = v!!.toInt()
                latestAtMs = System.currentTimeMillis()
            }
        }
        override fun onLapSummaryReceived(lapSummary: ExerciseLapSummary) {}
        override fun onRegistered() {}
        override fun onRegistrationFailed(throwable: Throwable) {
            _status.value = _status.value.copy(error = "심박 연결 실패")
        }
        override fun onAvailabilityChanged(dataType: DataType<*, *>, availability: Availability) {}
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        code = intent?.getStringExtra(EXTRA_CODE) ?: code
        startInForeground()
        if (!_status.value.running) begin()
        return START_STICKY
    }

    private fun startInForeground() {
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "달리기", NotificationManager.IMPORTANCE_LOW))
        val n = Notification.Builder(this, CHANNEL)
            .setContentTitle("같이달리기")
            .setContentText("심박을 게임으로 보내는 중")
            .setSmallIcon(android.R.drawable.ic_media_play)
            .setOngoing(true)
            .build()
        ServiceCompat.startForeground(this, NOTIFY_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH)
    }

    private fun begin() {
        _status.value = Status(running = true)
        val client = HealthServices.getClient(this).exerciseClient
        scope.launch {
            try {
                val caps = client.getCapabilities()
                val type = if (ExerciseType.RUNNING_TREADMILL in caps.supportedExerciseTypes) ExerciseType.RUNNING_TREADMILL else ExerciseType.RUNNING
                client.setUpdateCallback(callback)
                client.startExercise(ExerciseConfig(type, setOf(DataType.HEART_RATE_BPM), isAutoPauseAndResumeEnabled = false, isGpsEnabled = false))
            } catch (e: Exception) {
                _status.value = _status.value.copy(error = "운동 시작 실패: ${e.message ?: e.javaClass.simpleName}")
            }
        }
        // 1초마다 최근(5초 안) 심박을 보냄
        scope.launch(Dispatchers.IO) {
            while (isActive) {
                val bpm = latestBpm
                val fresh = bpm != null && System.currentTimeMillis() - latestAtMs < 5000
                val ok = if (fresh) Sender.post(BuildConfig.SUPABASE_URL, BuildConfig.SUPABASE_KEY, code, bpm!!) else false
                _status.value = _status.value.copy(bpm = if (fresh) bpm else null, sentOk = ok)
                delay(1000)
            }
        }
    }

    override fun onDestroy() {
        val client = HealthServices.getClient(this).exerciseClient
        CoroutineScope(Dispatchers.Default).launch { runCatching { client.endExercise() } }
        scope.cancel()
        _status.value = Status()
        super.onDestroy()
    }
}
