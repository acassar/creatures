package fr.cassar.pocket

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import android.os.Build
import android.webkit.WebView
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

@InvokeArg
class WidgetArgs {
    var title: String = ""
    var status: String = ""
    /** PNG en base64. */
    var image: String = ""
    /** Faux pour un œuf : rien à soigner. */
    var care: Boolean = false
}

@TauriPlugin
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

    /** Ce qui a fait ouvrir l'application, une seule fois. */
    @Command
    fun launch(invoke: Invoke) {
        val result = JSObject()
        care?.let { result.put("care", it) }
        care = null
        invoke.resolve(result)
    }
}
