package app.axvolun.mobile;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.widget.RemoteViews;

public class AxvolunWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager mgr, int[] appWidgetIds) {
        for (int id : appWidgetIds) {
            updateOne(context, mgr, id);
        }
    }

    public static void updateAll(Context context) {
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(context);
            ComponentName cn = new ComponentName(context, AxvolunWidgetProvider.class);
            int[] ids = mgr.getAppWidgetIds(cn);
            if (ids != null) {
                for (int id : ids) updateOne(context, mgr, id);
            }
        } catch (Exception ignored) {}
    }

    private static void updateOne(Context context, AppWidgetManager mgr, int widgetId) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.axvolun_widget);

        String title = PlaybackService.currentTitle;
        String artist = PlaybackService.currentArtist;
        boolean isPlaying = PlaybackService.currentPlaying;
        Bitmap art = PlaybackService.currentArtBitmap;

        views.setTextViewText(R.id.widget_title, title != null && !title.isEmpty() ? title : "Nothing playing");
        views.setTextViewText(R.id.widget_artist, artist != null && !artist.isEmpty() ? artist : "axvolun · Tap to play");
        views.setImageViewResource(R.id.widget_play,
            isPlaying ? R.drawable.ic_ctrl_pause_dark : R.drawable.ic_ctrl_play_dark);

        if (art != null) {
            views.setImageViewBitmap(R.id.widget_art, art);
        } else {
            views.setImageViewResource(R.id.widget_art, R.mipmap.ic_launcher_round);
        }

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent openPi = PendingIntent.getActivity(context, 10, openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        views.setOnClickPendingIntent(R.id.widget_art, openPi);
        views.setOnClickPendingIntent(R.id.widget_meta, openPi);

        views.setOnClickPendingIntent(R.id.widget_prev, actionPi(context, MediaActionReceiver.ACTION_PREV, 11));
        views.setOnClickPendingIntent(R.id.widget_play, actionPi(context, MediaActionReceiver.ACTION_PLAY_PAUSE, 12));
        views.setOnClickPendingIntent(R.id.widget_next, actionPi(context, MediaActionReceiver.ACTION_NEXT, 13));

        mgr.updateAppWidget(widgetId, views);
    }

    private static PendingIntent actionPi(Context context, String action, int code) {
        Intent i = new Intent(context, MediaActionReceiver.class);
        i.setAction(action);
        return PendingIntent.getBroadcast(context, code, i,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
