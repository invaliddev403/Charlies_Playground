package com.playroom.charlie;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // The app's one piece of its own Android code: the bands behind the clock and the
        // gesture pill, which night mode has to repaint and no web API can reach. Registered
        // before the bridge is built, which is when Capacitor reads the plugin list.
        registerPlugin(RoomBarsPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
