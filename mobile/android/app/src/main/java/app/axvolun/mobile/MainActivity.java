package app.axvolun.mobile;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static MainActivity instance;
    private static volatile boolean bgEnabled = true;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        instance = this;
        try {
            WebView wv = getBridge().getWebView();
            if (wv != null) {
                wv.addJavascriptInterface(new NativeBridge(), "AxvolunAndroid");
                wv.getSettings().setMediaPlaybackRequiresUserGesture(false);
            }
        } catch (Exception ignored) {}
        requestNotifPermIfNeeded();
    }

    @Override
    public void onPause() {
        super.onPause();
        // Keep WebView media & JS timers active when background playback is enabled and audio is playing
        if (bgEnabled && PlaybackService.currentPlaying) {
            try {
                WebView wv = getBridge().getWebView();
                if (wv != null) {
                    wv.onResume();
                    wv.resumeTimers();
                }
            } catch (Exception ignored) {}
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        instance = this;
        AxvolunWidgetProvider.updateAll(this);
    }

    @Override
    public void onDestroy() {
        if (instance == this) instance = null;
        super.onDestroy();
    }

    private void requestNotifPermIfNeeded() {
        if (Build.VERSION.SDK_INT >= 33) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(this,
                    new String[]{Manifest.permission.POST_NOTIFICATIONS}, 417);
            }
        }
    }

    public static boolean dispatchMediaAction(String action, long seekMs) {
        MainActivity act = instance;
        if (act == null) return false;
        act.runOnUiThread(() -> {
            try {
                WebView wv = act.getBridge().getWebView();
                if (wv != null) {
                    String js = "window.axvolunNativeAction&&window.axvolunNativeAction('" + action + "'," + seekMs + ")";
                    wv.evaluateJavascript(js, null);
                }
            } catch (Exception ignored) {}
        });
        return true;
    }

    private class NativeBridge {
        @JavascriptInterface
        public boolean isNative() {
            return true;
        }

        @JavascriptInterface
        public void setBackgroundEnabled(boolean enabled) {
            bgEnabled = enabled;
            if (!enabled) {
                Intent stop = new Intent(MainActivity.this, PlaybackService.class);
                stop.setAction(PlaybackService.CMD_STOP);
                try { startService(stop); } catch (Exception ignored) {}
            }
        }

        @JavascriptInterface
        public void requestNotificationPermission() {
            runOnUiThread(MainActivity.this::requestNotifPermIfNeeded);
        }

        @JavascriptInterface
        public void updatePlayback(String title, String artist, String artUrl, boolean playing, long posMs, long durMs) {
            if (!bgEnabled && !playing) return;
            Intent intent = new Intent(MainActivity.this, PlaybackService.class);
            intent.setAction(PlaybackService.CMD_UPDATE);
            intent.putExtra("title", title != null ? title : "Nothing playing");
            intent.putExtra("artist", artist != null ? artist : "axvolun");
            intent.putExtra("artUrl", artUrl != null ? artUrl : "");
            intent.putExtra("playing", playing);
            intent.putExtra("posMs", posMs);
            intent.putExtra("durMs", durMs);
            try {
                if (playing && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    ContextCompat.startForegroundService(MainActivity.this, intent);
                } else {
                    startService(intent);
                }
            } catch (Exception e) {
                try { startService(intent); } catch (Exception ignored) {}
            }
        }

        @JavascriptInterface
        public void stopNotification() {
            Intent stop = new Intent(MainActivity.this, PlaybackService.class);
            stop.setAction(PlaybackService.CMD_STOP);
            try { startService(stop); } catch (Exception ignored) {}
        }
    }
}
