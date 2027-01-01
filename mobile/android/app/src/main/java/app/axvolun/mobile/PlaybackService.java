package app.axvolun.mobile;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class PlaybackService extends Service {
    public static final String CHANNEL_ID = "axvolun_playback";
    public static final int NOTIF_ID = 4173;

    public static final String CMD_UPDATE = "app.axvolun.mobile.CMD_UPDATE";
    public static final String CMD_STOP = "app.axvolun.mobile.CMD_STOP";

    public static volatile String currentTitle = "Nothing playing";
    public static volatile String currentArtist = "axvolun · Tap to play";
    public static volatile String currentArtUrl = "";
    public static volatile boolean currentPlaying = false;
    public static volatile long currentPosMs = 0L;
    public static volatile long currentDurMs = 0L;
    public static volatile Bitmap currentArtBitmap = null;

    private MediaSession mediaSession;
    private PowerManager.WakeLock wakeLock;
    private final ExecutorService artExecutor = Executors.newSingleThreadExecutor();
    private String lastArtFetched = "";

    @Override
    public void onCreate() {
        super.onCreate();
        createChannel();
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null) {
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "axvolun:playback");
            wakeLock.setReferenceCounted(false);
        }
        mediaSession = new MediaSession(this, "axvolun-media");
        mediaSession.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { MainActivity.dispatchMediaAction("play", 0); }
            @Override public void onPause() { MainActivity.dispatchMediaAction("pause", 0); }
            @Override public void onSkipToNext() { MainActivity.dispatchMediaAction("next", 0); }
            @Override public void onSkipToPrevious() { MainActivity.dispatchMediaAction("prev", 0); }
            @Override public void onSeekTo(long pos) { MainActivity.dispatchMediaAction("seek", pos); }
            @Override public void onStop() {
                MainActivity.dispatchMediaAction("stop", 0);
                stopSelfSafe();
            }
        });
        mediaSession.setActive(true);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) return START_NOT_STICKY;
        String action = intent.getAction();
        if (CMD_STOP.equals(action)) {
            currentPlaying = false;
            updateWakeLock(false);
            AxvolunWidgetProvider.updateAll(this);
            stopSelfSafe();
            return START_NOT_STICKY;
        }
        if (CMD_UPDATE.equals(action)) {
            currentTitle = nonEmpty(intent.getStringExtra("title"), "Nothing playing");
            currentArtist = nonEmpty(intent.getStringExtra("artist"), "axvolun");
            currentArtUrl = intent.getStringExtra("artUrl") != null ? intent.getStringExtra("artUrl") : "";
            currentPlaying = intent.getBooleanExtra("playing", false);
            currentPosMs = Math.max(0L, intent.getLongExtra("posMs", 0L));
            currentDurMs = Math.max(0L, intent.getLongExtra("durMs", 0L));

            updateWakeLock(currentPlaying);
            syncMediaSession();
            showNotification();
            AxvolunWidgetProvider.updateAll(this);

            if (!currentArtUrl.isEmpty() && !currentArtUrl.equals(lastArtFetched) && currentArtUrl.startsWith("http")) {
                final String targetUrl = currentArtUrl;
                lastArtFetched = targetUrl;
                artExecutor.execute(() -> {
                    Bitmap bmp = downloadBitmap(targetUrl);
                    if (bmp != null && targetUrl.equals(currentArtUrl)) {
                        currentArtBitmap = bmp;
                        syncMediaSession();
                        showNotification();
                        AxvolunWidgetProvider.updateAll(PlaybackService.this);
                    }
                });
            } else if (currentArtUrl.isEmpty()) {
                lastArtFetched = "";
                currentArtBitmap = null;
            }
        }
        return START_NOT_STICKY;
    }

    private void syncMediaSession() {
        if (mediaSession == null) return;
        MediaMetadata.Builder mb = new MediaMetadata.Builder()
            .putString(MediaMetadata.METADATA_KEY_TITLE, currentTitle)
            .putString(MediaMetadata.METADATA_KEY_ARTIST, currentArtist)
            .putString(MediaMetadata.METADATA_KEY_ALBUM, "axvolun");
        if (currentDurMs > 0) mb.putLong(MediaMetadata.METADATA_KEY_DURATION, currentDurMs);
        if (currentArtBitmap != null) mb.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, currentArtBitmap);
        mediaSession.setMetadata(mb.build());

        long actions = PlaybackState.ACTION_PLAY
            | PlaybackState.ACTION_PAUSE
            | PlaybackState.ACTION_PLAY_PAUSE
            | PlaybackState.ACTION_SKIP_TO_NEXT
            | PlaybackState.ACTION_SKIP_TO_PREVIOUS
            | PlaybackState.ACTION_STOP
            | PlaybackState.ACTION_SEEK_TO;
        int state = currentPlaying ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED;
        PlaybackState.Builder sb = new PlaybackState.Builder()
            .setActions(actions)
            .setState(state, currentPosMs, currentPlaying ? 1.0f : 0.0f);
        mediaSession.setPlaybackState(sb.build());
    }

    private void showNotification() {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentPi = PendingIntent.getActivity(this, 0, openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification.Builder nb = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Notification.Builder(this, CHANNEL_ID)
            : new Notification.Builder(this);

        nb.setSmallIcon(R.drawable.ic_notif_music)
            .setContentTitle(currentTitle)
            .setContentText(currentArtist)
            .setContentIntent(contentPi)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setOngoing(currentPlaying)
            .setShowWhen(false)
            .setOnlyAlertOnce(true)
            .setColor(0xFF101C32);

        if (currentArtBitmap != null) nb.setLargeIcon(currentArtBitmap);

        nb.addAction(new Notification.Action.Builder(
            R.drawable.ic_ctrl_prev, "Previous", actionPi(MediaActionReceiver.ACTION_PREV, 1)).build());
        nb.addAction(new Notification.Action.Builder(
            currentPlaying ? R.drawable.ic_ctrl_pause : R.drawable.ic_ctrl_play,
            currentPlaying ? "Pause" : "Play",
            actionPi(MediaActionReceiver.ACTION_PLAY_PAUSE, 2)).build());
        nb.addAction(new Notification.Action.Builder(
            R.drawable.ic_ctrl_next, "Next", actionPi(MediaActionReceiver.ACTION_NEXT, 3)).build());
        nb.addAction(new Notification.Action.Builder(
            R.drawable.ic_ctrl_close, "Close", actionPi(MediaActionReceiver.ACTION_STOP, 4)).build());

        Notification.MediaStyle style = new Notification.MediaStyle()
            .setMediaSession(mediaSession.getSessionToken())
            .setShowActionsInCompactView(0, 1, 2);
        nb.setStyle(style);

        Notification notif = nb.build();
        try {
            if (currentPlaying) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
                } else {
                    startForeground(NOTIF_ID, notif);
                }
            } else {
                stopForeground(false);
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null) nm.notify(NOTIF_ID, notif);
            }
        } catch (Exception e) {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(NOTIF_ID, notif);
        }
    }

    private PendingIntent actionPi(String action, int reqCode) {
        Intent i = new Intent(this, MediaActionReceiver.class);
        i.setAction(action);
        return PendingIntent.getBroadcast(this, reqCode, i,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private void updateWakeLock(boolean hold) {
        try {
            if (wakeLock == null) return;
            if (hold && !wakeLock.isHeld()) wakeLock.acquire(4 * 60 * 60 * 1000L);
            else if (!hold && wakeLock.isHeld()) wakeLock.release();
        } catch (Exception ignored) {}
    }

    private void stopSelfSafe() {
        try { stopForeground(true); } catch (Exception ignored) {}
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(NOTIF_ID);
        stopSelf();
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID, "axvolun Music Playback", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Playback controls in notification shade and lock screen");
            ch.setShowBadge(false);
            ch.setSound(null, null);
            ch.enableVibration(false);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    private static Bitmap downloadBitmap(String src) {
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) new URL(src).openConnection();
            conn.setConnectTimeout(6000);
            conn.setReadTimeout(6000);
            conn.setInstanceFollowRedirects(true);
            conn.connect();
            if (conn.getResponseCode() != 200) return null;
            try (InputStream is = conn.getInputStream()) {
                return BitmapFactory.decodeStream(is);
            }
        } catch (Exception e) {
            return null;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private static String nonEmpty(String s, String fallback) {
        return (s != null && !s.trim().isEmpty()) ? s.trim() : fallback;
    }

    @Override
    public void onDestroy() {
        updateWakeLock(false);
        artExecutor.shutdownNow();
        if (mediaSession != null) {
            mediaSession.setActive(false);
            mediaSession.release();
            mediaSession = null;
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
