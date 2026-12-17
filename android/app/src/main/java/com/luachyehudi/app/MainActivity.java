package com.luachyehudi.app;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // app-local plugin that hands the precomputed data to the home-screen widget
        registerPlugin(WidgetBridgePlugin.class);
        super.onCreate(savedInstanceState);
    }

    /**
     * Every intent the app is started or brought back with (BridgeActivity also passes the launch intent here):
     * a tap on a home-screen widget carries a marker that the usage statistics read once.
     */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        WidgetBridgePlugin.noteLaunch(intent);
    }
}
