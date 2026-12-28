package fr.cassar.pocket

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.util.Base64
import android.view.View
import android.widget.RemoteViews

/** Extra de l'intention qui ouvre l'application depuis le widget. */
const val CARE = "care"

/** Le widget montre ce que l'application a enregistré la dernière fois. */
class PocketWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        ids.forEach { manager.updateAppWidget(it, views(context)) }
    }

    companion object {
        fun store(context: Context) = context.getSharedPreferences("pocket", Context.MODE_PRIVATE)

        fun refresh(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(ComponentName(context, PocketWidget::class.java))
            if (ids.isNotEmpty()) manager.updateAppWidget(ids, views(context))
        }

        /** Ouvre l'application, avec le soin demandé s'il y en a un. */
        private fun open(context: Context, request: Int, care: String?): PendingIntent {
            val intent = context.packageManager.getLaunchIntentForPackage(context.packageName)!!
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            if (care != null) intent.putExtra(CARE, care)
            return PendingIntent.getActivity(
                context, request, intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
        }

        private fun views(context: Context): RemoteViews {
            val views = RemoteViews(context.packageName, R.layout.pocket_widget)
            val saved = store(context)
            saved.getString("title", null)?.let { views.setTextViewText(R.id.pocket_title, it) }
            saved.getString("status", null)?.let { views.setTextViewText(R.id.pocket_status, it) }
            saved.getString("image", null)?.let {
                val bytes = Base64.decode(it, Base64.DEFAULT)
                views.setImageViewBitmap(R.id.pocket_image, BitmapFactory.decodeByteArray(bytes, 0, bytes.size))
            }
            views.setViewVisibility(
                R.id.pocket_care,
                if (saved.getBoolean("care", false)) View.VISIBLE else View.GONE,
            )
            views.setOnClickPendingIntent(R.id.pocket_root, open(context, 0, null))
            views.setOnClickPendingIntent(R.id.pocket_feed, open(context, 1, "hunger"))
            views.setOnClickPendingIntent(R.id.pocket_play, open(context, 2, "play"))
            return views
        }
    }
}
