package fr.cassar.pocket

import android.Manifest
import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import android.os.Build
import android.webkit.WebView
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.Permission
import app.tauri.annotation.PermissionCallback
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import app.tauri.PermissionState
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.android.gms.fitness.FitnessLocal
import com.google.android.gms.fitness.LocalRecordingClient
import com.google.android.gms.fitness.data.LocalDataType
import com.google.android.gms.fitness.request.LocalDataReadRequest
import java.util.concurrent.TimeUnit

@InvokeArg
class WidgetArgs {
    var title: String = ""
    var status: String = ""
    /** PNG en base64. */
    var image: String = ""
    /** Faux pour un œuf : rien à soigner. */
    var care: Boolean = false
}

@InvokeArg
class StepsArgs {
    /** Millisecondes depuis 1970. */
    var since: Long = 0
}

@InvokeArg
class AlertsArgs {
    /** Au plus par jour ; 0 les arrête. */
    var max: Int = 0
    var url: String = ""
    var key: String = ""
}

@TauriPlugin(
    permissions = [
        Permission(strings = [Manifest.permission.ACTIVITY_RECOGNITION], alias = "steps"),
        Permission(strings = [Manifest.permission.POST_NOTIFICATIONS], alias = "alerts"),
    ],
)
class PocketPlugin(private val activity: Activity) : Plugin(activity) {
    private var care: String? = null

    override fun load(webView: WebView) {
        keep(activity.intent)
    }

    override fun onNewIntent(intent: Intent) {
        keep(intent)
    }

    private fun keep(intent: Intent?) {
        val asked = intent?.getStringExtra(CARE) ?: return
        care = asked
        // Une recréation de l'écran ne doit pas rejouer le soin.
        intent.removeExtra(CARE)
    }

    @Command
    fun widget(invoke: Invoke) {
        val args = invoke.parseArgs(WidgetArgs::class.java)
        PocketWidget.store(activity).edit()
            .putString("title", args.title)
            .putString("status", args.status)
            .putString("image", args.image)
            .putBoolean("care", args.care)
            .apply()
        // Ce qui est vu à l'écran n'est plus une nouvelle à annoncer.
        if (activity.hasWindowFocus()) PocketWatch.seen(activity)
        PocketWidget.refresh(activity)
        invoke.resolve()
    }

    /** Propose de poser le widget sur l'accueil, si le lanceur le permet. */
    @Command
    fun pin(invoke: Invoke) {
        val manager = AppWidgetManager.getInstance(activity)
        val asked = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
            manager.isRequestPinAppWidgetSupported &&
            manager.requestPinAppWidget(ComponentName(activity, PocketWidget::class.java), null, null)
        invoke.resolve(JSObject().put("asked", asked))
    }

    /** Demande l'autorisation de compter les pas, puis commence à compter. */
    @Command
    fun permit(invoke: Invoke) {
        // Avant Android 10, l'autorisation est acquise à l'installation.
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q || getPermissionState("steps") == PermissionState.GRANTED) {
            subscribe(invoke)
        } else {
            requestPermissionForAlias("steps", invoke, "answered")
        }
    }

    @PermissionCallback
    fun answered(invoke: Invoke) {
        if (getPermissionState("steps") == PermissionState.GRANTED) {
            subscribe(invoke)
        } else {
            invoke.resolve(JSObject().put("granted", false))
        }
    }

    private fun recorder(invoke: Invoke): LocalRecordingClient? {
        val available = GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(
            activity, LocalRecordingClient.LOCAL_RECORDING_CLIENT_MIN_VERSION_CODE,
        )
        if (available != ConnectionResult.SUCCESS) {
            invoke.reject("Les services Google Play sont absents ou trop anciens.")
            return null
        }
        return FitnessLocal.getLocalRecordingClient(activity)
    }

    private fun subscribe(invoke: Invoke) {
        val client = recorder(invoke) ?: return
        client.subscribe(LocalDataType.TYPE_STEP_COUNT_DELTA)
            .addOnSuccessListener { invoke.resolve(JSObject().put("granted", true)) }
            .addOnFailureListener { invoke.reject(it.message ?: "Podomètre indisponible") }
    }

    @Command
    fun steps(invoke: Invoke) {
        val since = invoke.parseArgs(StepsArgs::class.java).since / 1000
        val now = System.currentTimeMillis() / 1000
        if (now <= since) return invoke.resolve(JSObject().put("steps", 0))
        val client = recorder(invoke) ?: return
        val request = LocalDataReadRequest.Builder()
            .aggregate(LocalDataType.TYPE_STEP_COUNT_DELTA)
            .bucketByTime(1, TimeUnit.DAYS)
            // Au-delà de dix jours, rien n'est gardé.
            .setTimeRange(maxOf(since, now - 10 * 24 * 3600), now, TimeUnit.SECONDS)
            .build()
        client.readData(request)
            .addOnSuccessListener { response ->
                val total = response.buckets.flatMap { it.dataSets }.flatMap { it.dataPoints }
                    .sumOf { point -> point.dataType.fields.sumOf { point.getValue(it).asInt() } }
                invoke.resolve(JSObject().put("steps", total))
            }
            .addOnFailureListener { invoke.reject(it.message ?: "Podomètre indisponible") }
    }

    /**
     * Surveille les créatures application fermée : le widget suit, et une
     * notification part quand il se passe quelque chose, si `max` le permet.
     */
    @Command
    fun alerts(invoke: Invoke) {
        val args = invoke.parseArgs(AlertsArgs::class.java)
        PocketWatch.configure(activity, args.max, args.url, args.key)
        if (args.max > 0 && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            getPermissionState("alerts") != PermissionState.GRANTED
        ) {
            requestPermissionForAlias("alerts", invoke, "allowed")
        } else {
            invoke.resolve(JSObject().put("granted", true))
        }
    }

    @PermissionCallback
    fun allowed(invoke: Invoke) {
        invoke.resolve(JSObject().put("granted", getPermissionState("alerts") == PermissionState.GRANTED))
    }

    /** Ce qui a fait ouvrir l'application, une seule fois. */
    @Command
    fun launch(invoke: Invoke) {
        val result = JSObject()
        care?.let { result.put("care", it) }
        care = null
        invoke.resolve(result)
    }
}
