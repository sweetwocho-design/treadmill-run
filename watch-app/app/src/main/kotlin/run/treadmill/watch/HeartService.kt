package run.treadmill.watch

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.ServiceCompat
import androidx.health.services.client.ExerciseUpdateCallback
import androidx.health.services.client.HealthServices
import androidx.health.services.client.data.Availability
import androidx.health.services.client.data.BatchingMode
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
 * 화면이 꺼져도 계속: 포그라운드 서비스 + 운동 모드 + CPU 붙잡기(부분 wake lock) +
 * 심박 5초 모아 보내기(BatchingMode.HEART_RATE_5_SECONDS). 기본값이면 화면이 꺼질 때 심박을 오래 모아 뒀다 줘서
 * 게임에 심박이 안 들어왔다(2026-12-11 사용자 확인: 워치 화면 꺼지면 끊기고, 켜면 돌아옴).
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
    private var wakeLock: PowerManager.WakeLock? = null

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
        // 화면이 꺼져도 1초마다 보내는 반복이 멈추지 않게 (끝내면 onDestroy에서 놓음)
        wakeLock = getSystemService(PowerManager::class.java)
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "treadmill:heart")
            .apply { setReferenceCounted(false); acquire(4 * 60 * 60 * 1000L) } // 혹시 못 놓아도 4시간 뒤 풀림
        val client = HealthServices.getClient(this).exerciseClient
        scope.launch {
            try {
                val caps = client.getCapabilities()
                val type = if (ExerciseType.RUNNING_TREADMILL in caps.supportedExerciseTypes) ExerciseType.RUNNING_TREADMILL else ExerciseType.RUNNING
                client.setUpdateCallback(callback)
                // 화면 꺼짐에도 심박을 5초마다 받기 (지원하는 워치만)
                val batching = if (BatchingMode.HEART_RATE_5_SECONDS in caps.supportedBatchingModeOverrides) setOf(BatchingMode.HEART_RATE_5_SECONDS) else emptySet()
                client.startExercise(ExerciseConfig(type, setOf(DataType.HEART_RATE_BPM), isAutoPauseAndResumeEnabled = false, isGpsEnabled = false, batchingModeOverrides = batching))
            } catch (e: Exception) {
                _status.value = _status.value.copy(error = "운동 시작 실패: ${e.message ?: e.javaClass.simpleName}")
            }
        }
        // 1초마다 최근(12초 안) 심박을 보냄 — 화면이 꺼지면 심박이 5초 묶음으로 와서 넉넉히
        scope.launch(Dispatchers.IO) {
            while (isActive) {
                val bpm = latestBpm
                val fresh = bpm != null && System.currentTimeMillis() - latestAtMs < 12000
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
        wakeLock?.let { if (it.isHeld) it.release() }
        wakeLock = null
        _status.value = Status()
        super.onDestroy()
    }
}
