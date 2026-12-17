package com.luachyehudi.app;

import android.content.Context;
import android.content.Intent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Receives the widget data (JSON, computed by the app) and refreshes every placed widget. */
@CapacitorPlugin(name = "LuachWidget")
public class WidgetBridgePlugin extends Plugin {

    /** An extra on the widgets' tap intent: which widget opened the app ("luach" or "omer") */
    public static final String EXTRA_SOURCE = "luachi_widget";
    /** the widget behind the last launch or return to the app, until the app reads it */
    private static volatile String launchWidget = null;

    /** MainActivity hands over every intent it is started or resumed with */
    public static void noteLaunch(Intent intent) {
        String w = intent == null ? null : intent.getStringExtra(EXTRA_SOURCE);
        launchWidget = w;
        if (w != null) intent.removeExtra(EXTRA_SOURCE);
    }

    /** Where the last launch came from, read once: { source: "widget", widget } or { source: "" } */
    @PluginMethod
    public void takeLaunchSource(PluginCall call) {
        String w = launchWidget;
        launchWidget = null;
        JSObject r = new JSObject();
        r.put("source", w != null ? "widget" : "");
        if (w != null) r.put("widget", w);
        call.resolve(r);
    }

    @PluginMethod
    public void setData(PluginCall call) {
        String json = call.getString("json");
        if (json == null) {
            call.reject("json is missing");
            return;
        }
        Context ctx = getContext();
        ctx.getSharedPreferences(LuachWidgetProvider.PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(LuachWidgetProvider.KEY, json)
            .apply();
        LuachWidgetProvider.refreshAll(ctx);
        OmerWidgetProvider.refreshAll(ctx);
        call.resolve();
    }

    /** The launcher can add a widget for the app (Android 8+, and a launcher that supports it) */
    @PluginMethod
    public void canPin(PluginCall call) {
        JSObject r = new JSObject();
        r.put("value", OmerWidgetProvider.canPin(getContext()));
        call.resolve(r);
    }

    /** Ask the launcher to add the Omer widget; it shows its own confirmation */
    @PluginMethod
    public void pinOmer(PluginCall call) {
        JSObject r = new JSObject();
        boolean ok = false;
        try {
            ok = OmerWidgetProvider.requestPin(getContext());
        } catch (RuntimeException ignored) {
            // a launcher that refuses: the app shows how to add it by hand
        }
        r.put("value", ok);
        call.resolve(r);
    }
}
