package com.shawfamily.baileysisland;

import android.app.Activity;
import android.os.Bundle;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;

// Bailey's Island for Fire tablets: the whole game runs offline from the app's own files.
public class MainActivity extends Activity {
    private WebView web;

    public class Bridge {
        @JavascriptInterface public void quit() { runOnUiThread(new Runnable() { public void run() { finish(); } }); }
    }

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true);
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new Bridge(), "BIAndroid");
        web.setBackgroundColor(0xff0e2a3f);
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        setContentView(web);
        web.requestFocus();
        hideBars();
        web.loadUrl("file:///android_asset/index.html");
    }

    private void hideBars() {
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) { hideBars(); web.requestFocus(); }
    }

    @Override protected void onPause() { web.evaluateJavascript("try{if(typeof save==='function')save()}catch(e){}", null); web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); hideBars(); }
    @Override protected void onDestroy() { if (web != null) { web.destroy(); web = null; } super.onDestroy(); }

    // Game controller buttons go to the game only. Without this, the B button would act like Back and close the app.
    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        int src = e.getSource();
        boolean pad = KeyEvent.isGamepadButton(e.getKeyCode())
            || (src & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD
            || (src & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK;
        if (pad && e.getKeyCode() != KeyEvent.KEYCODE_BACK) { web.dispatchKeyEvent(e); return true; }
        return super.dispatchKeyEvent(e);
    }

    // Tablet Back button: pauses the game (or closes a menu). On the title screen it leaves the app.
    @Override public void onBackPressed() {
        web.evaluateJavascript("(function(){try{if(typeof state==='undefined'||state==='title')return 'exit';"
            + "if(state==='play'){pause();return 'ok'}if(state==='pause'){resume();return 'ok'}"
            + "if((state==='modal'||state==='panel')&&typeof closeTop==='function'){closeTop();return 'ok'}}catch(e){}return 'ok'})()",
            new android.webkit.ValueCallback<String>() {
                public void onReceiveValue(String v) { if (v != null && v.contains("exit")) finish(); }
            });
    }
}
