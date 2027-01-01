package app.axvolun.mobile;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class MediaActionReceiver extends BroadcastReceiver {
    public static final String ACTION_PREV = "app.axvolun.mobile.ACTION_PREV";
    public static final String ACTION_PLAY_PAUSE = "app.axvolun.mobile.ACTION_PLAY_PAUSE";
    public static final String ACTION_NEXT = "app.axvolun.mobile.ACTION_NEXT";
    public static final String ACTION_STOP = "app.axvolun.mobile.ACTION_STOP";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();
        if (ACTION_PREV.equals(action)) {
            if (!MainActivity.dispatchMediaAction("prev", 0)) launchApp(context);
        } else if (ACTION_PLAY_PAUSE.equals(action)) {
            if (!MainActivity.dispatchMediaAction("playpause", 0)) launchApp(context);
        } else if (ACTION_NEXT.equals(action)) {
            if (!MainActivity.dispatchMediaAction("next", 0)) launchApp(context);
        } else if (ACTION_STOP.equals(action)) {
            MainActivity.dispatchMediaAction("stop", 0);
            Intent stop = new Intent(context, PlaybackService.class);
            stop.setAction(PlaybackService.CMD_STOP);
            try { context.startService(stop); } catch (Exception ignored) {}
        }
    }

    private void launchApp(Context context) {
        Intent open = new Intent(context, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        try { context.startActivity(open); } catch (Exception ignored) {}
    }
}
