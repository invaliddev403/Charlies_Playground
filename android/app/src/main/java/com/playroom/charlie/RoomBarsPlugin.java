package com.playroom.charlie;

import android.graphics.Color;
import android.view.View;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

/**
 * The band behind the clock and the gesture pill, which is the one part of the playroom that
 * Android paints rather than the page.
 *
 * <p>Neither of the obvious APIs can do this on a current device:
 *
 * <ul>
 *   <li>{@code StatusBar.setBackgroundColor} (and {@code Window.setStatusBarColor}) are ignored
 *       from Android 15 on, and are dropped outright for an app targeting 16.
 *   <li>The page itself cannot reach that band either, because on a WebView older than 140
 *       Capacitor keeps the content <em>below</em> the bars - the band is the window's decor view
 *       showing through the padding it adds.
 * </ul>
 *
 * <p>So the colour is set here, on the decor view, once for both bars. The icon colours go with it:
 * {@code lightIcons} means "dark icons", which is what a light band needs, and night mode flips it.
 */
@CapacitorPlugin(name = "RoomBars")
public class RoomBarsPlugin extends Plugin {

    /** The colour the last call asked for, so a rotation can put it back. */
    private Integer lastColor;
    private Boolean lastLightIcons;

    @PluginMethod
    public void setStyle(final PluginCall call) {
        String color = call.getString("color");
        boolean lightIcons = call.getBoolean("lightIcons", true);

        if (color == null) {
            call.reject("a color is required, e.g. #1a1f21");
            return;
        }

        final int parsed;
        try {
            parsed = Color.parseColor(color);
        } catch (IllegalArgumentException error) {
            call.reject("'" + color + "' is not a color Android understands");
            return;
        }

        lastColor = parsed;
        lastLightIcons = lightIcons;

        apply();
        call.resolve();
    }

    /**
     * Capacitor's own system-bars handling resets the decor view to the theme's window background
     * whenever the configuration changes, and this app has no orientation lock, so a turn of the
     * tablet would bring the cream back into a dimmed room. Posted to the end of the main thread's
     * queue, this runs after that reset however the plugins happen to be ordered.
     */
    @Override
    protected void handleOnConfigurationChanged(android.content.res.Configuration newConfig) {
        super.handleOnConfigurationChanged(newConfig);
        apply();
    }

    private void apply() {
        if (lastColor == null) {
            return;
        }

        getBridge().executeOnMainThread(() -> {
            View decorView = getActivity().getWindow().getDecorView();
            decorView.setBackgroundColor(lastColor);

            // The WebView's own background, too: it is what shows through when a long page is
            // pulled past its end, and a cream flash at the bottom of a dimmed coloring page is
            // exactly the harsh moment night mode exists to avoid.
            if (getBridge().getWebView() != null) {
                getBridge().getWebView().setBackgroundColor(lastColor);
            }

            WindowInsetsControllerCompat controller =
                    WindowCompat.getInsetsController(getActivity().getWindow(), decorView);
            controller.setAppearanceLightStatusBars(lastLightIcons);
            controller.setAppearanceLightNavigationBars(lastLightIcons);
        });
    }
}
