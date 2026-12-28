package fr.cassar.pocket

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.Calendar
import java.util.concurrent.TimeUnit

private const val JOB = "pocket-watch"
private const val CHANNEL = "creature"
/** Pas de notification la nuit. */
private val AWAKE = 9..20

/**
 * De temps en temps, demande au serveur où en est la créature (voir
 * server/src/summary.ts). Le code de synchro reste dans les préférences privées.
 */
class PocketWatch(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result {
        val saved = PocketWidget.store(applicationContext)
        val url = saved.getString("url", "")!!
        val key = saved.getString("key", "")!!
        val now = fetch(url, key) ?: return Result.success()
        val need = if (now.isNull("need")) null else now.getString("need")

        // Le widget suit, tant qu'il montre la même créature.
        if (now.getInt("id") == saved.getInt("seen.id", -1)) {
            saved.edit().putString("status", if (need == null) "Joyeux" else "Réclame").apply()
            PocketWidget.refresh(applicationContext)
        }

        val news = when {
            !saved.contains("seen.id") -> null
            now.getInt("count") > saved.getInt("seen.count", 0) -> "Un nouvel œuf est arrivé !"
            now.getInt("id") != saved.getInt("seen.id", -1) -> null
            now.getInt("stage") > saved.getInt("seen.stage", 0) ->
                if (now.getInt("stage") == 1) "L'œuf a éclos !" else "Ta créature a grandi !"
            need != null && !saved.getBoolean("seen.need", false) ->
                if (need == "hunger") "Ta créature a faim." else "Ta créature veut jouer."
            else -> null
        }
        // La nuit ou le quota atteint, on garde l'ancien état : la nouvelle attendra.
        if (news != null && !send(news)) return Result.success()
        saved.edit()
            .putInt("seen.id", now.getInt("id"))
            .putInt("seen.count", now.getInt("count"))
            .putInt("seen.stage", now.getInt("stage"))
            .putBoolean("seen.need", need != null)
            .apply()
        return Result.success()
    }

    private fun fetch(url: String, key: String): JSONObject? {
        if (!url.startsWith("https://") || key.isEmpty()) return null
        return try {
            val connection = URL(url.trimEnd('/') + "/etat").openConnection() as HttpURLConnection
            connection.connectTimeout = 15_000
            connection.readTimeout = 15_000
            connection.instanceFollowRedirects = false
            connection.setRequestProperty("Authorization", "Bearer $key")
            try {
                if (connection.responseCode != 200) null
                else JSONObject(connection.inputStream.bufferedReader().readText())
            } finally {
                connection.disconnect()
            }
        } catch (error: Exception) {
            null
        }
    }

    /** Faux si ce n'est pas le moment. */
    private fun send(text: String): Boolean {
        val context = applicationContext
        val saved = PocketWidget.store(context)
        val time = Calendar.getInstance()
        val day = "${time.get(Calendar.YEAR)}-${time.get(Calendar.DAY_OF_YEAR)}"
        val sent = if (saved.getString("sent.day", "") == day) saved.getInt("sent.count", 0) else 0
        if (time.get(Calendar.HOUR_OF_DAY) !in AWAKE || sent >= saved.getInt("max", 0)) return false
        val manager = NotificationManagerCompat.from(context)
        if (!manager.areNotificationsEnabled()) return false
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            manager.createNotificationChannel(
                NotificationChannel(CHANNEL, "Ma créature", NotificationManager.IMPORTANCE_DEFAULT),
            )
        }
        val open = PendingIntent.getActivity(
            context, 3,
            context.packageManager.getLaunchIntentForPackage(context.packageName)!!,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val notification = NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.pocket_egg)
            .setContentTitle(saved.getString("title", "Créature"))
            .setContentText(text)
            .setContentIntent(open)
            .setAutoCancel(true)
            .build()
        try {
            manager.notify(1, notification)
        } catch (error: SecurityException) {
            return false
        }
        saved.edit().putString("sent.day", day).putInt("sent.count", sent + 1).apply()
        return true
    }

    companion object {
        /** La prochaine vérification repart de ce qu'elle trouvera, sans rien annoncer. */
        fun seen(context: Context) {
            PocketWidget.store(context).edit()
                .remove("seen.id").remove("seen.count").remove("seen.stage").remove("seen.need")
                .apply()
        }

        /** Sans serveur, rien ne change application fermée : pas de surveillance. */
        fun configure(context: Context, max: Int, url: String, key: String) {
            val saved = PocketWidget.store(context)
            val edit = saved.edit()
            // Un autre espace : ne pas comparer avec l'ancien.
            if (saved.getString("key", "") != key) seen(context)
            edit.putInt("max", max).putString("url", url).putString("key", key).apply()
            val work = WorkManager.getInstance(context)
            if (url.isEmpty() || key.isEmpty()) {
                work.cancelUniqueWork(JOB)
                return
            }
            val request = PeriodicWorkRequestBuilder<PocketWatch>(30, TimeUnit.MINUTES)
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .build()
            work.enqueueUniquePeriodicWork(JOB, ExistingPeriodicWorkPolicy.KEEP, request)
        }
    }
}
