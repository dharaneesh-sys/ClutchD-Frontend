package com.clutchd.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;

import androidx.core.splashscreen.SplashScreen;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final String REQUEST_CHANNEL_ID = "clutchd_requests";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Must run before super.onCreate so the launch theme hands off to
        // postSplashScreenTheme without a white frame.
        SplashScreen.installSplashScreen(this);
        createNotificationChannels();
        normalizeNotificationIntent(getIntent());
        super.onCreate(savedInstanceState);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        normalizeNotificationIntent(intent);
        super.onNewIntent(intent);
    }

    /**
     * Android 8+ plays the sound, vibration and heads-up behaviour from the
     * notification channel. FCM uses default_notification_channel_id from the
     * manifest, so this channel must exist before the first push arrives.
     */
    private void createNotificationChannels() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager == null) return;

        Uri sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        AudioAttributes attrs = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();

        createRequestChannel(manager, REQUEST_CHANNEL_ID, sound, attrs);
        // Firebase's fallback channel. Pre-creating it keeps the sound loud
        // even if a backend build omits channel_id.
        createRequestChannel(manager, "fcm_fallback_notification_channel", sound, attrs);
    }

    private void createRequestChannel(
        NotificationManager manager,
        String id,
        Uri sound,
        AudioAttributes attrs
    ) {
        NotificationChannel existing = manager.getNotificationChannel(id);
        if (existing != null) return;

        NotificationChannel channel = new NotificationChannel(
            id,
            "Service requests",
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("New customer service requests for mechanics and garages");
        channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        channel.enableVibration(true);
        channel.setVibrationPattern(new long[] { 0, 250, 150, 250 });
        channel.enableLights(true);
        channel.setSound(sound, attrs);
        manager.createNotificationChannel(channel);
    }

    /**
     * A notification tap launches this activity with the FCM data payload as
     * extras. Rewrite that intent to a clutchd:// VIEW link so Capacitor's App
     * plugin delivers it to JS on both cold start (getLaunchUrl) and warm taps
     * (appUrlOpen).
     */
    private void normalizeNotificationIntent(Intent intent) {
        if (intent == null) return;
        Bundle extras = intent.getExtras();
        if (extras == null) return;

        String deepLink = extras.getString("deepLink");
        String offerId = extras.getString("offerId");
        String jobId = extras.getString("jobId");
        if (deepLink == null && offerId == null && jobId == null) return;

        Uri.Builder builder = new Uri.Builder().scheme("clutchd").authority("open");
        String type = extras.getString("type");
        if (deepLink != null) builder.appendQueryParameter("path", deepLink);
        if (offerId != null) builder.appendQueryParameter("offerId", offerId);
        if (jobId != null) builder.appendQueryParameter("jobId", jobId);
        if (type != null) builder.appendQueryParameter("type", type);

        intent.setAction(Intent.ACTION_VIEW);
        intent.setData(builder.build());
    }
}
