package com.notflix.blood;

import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.util.TypedValue;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.Locale;

/**
 * Proof that the Notflix core runs on the phone as a Blood-compiled library:
 * the same mixer filter is produced by the Blood .so (via JNI) and by a Java
 * port, then both are benchmarked on the device.
 */
public class MainActivity extends Activity {

    static {
        System.loadLibrary("notflix_jni");
    }

    private static native String stemFilter4(double vocal, double music, double effect);

    private static final double[][] CASES = {
        {1.0, 1.0, 1.0}, {1.0, 0.0, 1.0}, {0.4, 0.8, 0.2}, {0.0, 0.0, 0.0}, {1.0, 0.35, 1.0},
    };

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        StringBuilder sb = new StringBuilder();
        sb.append("Notflix core — Blood 0.0.30 (android-arm64 cdylib)\n\n");

        boolean parity = true;
        for (double[] c : CASES) {
            String blood = stemFilter4(c[0], c[1], c[2]);
            String java = stemFilter4Java(c[0], c[1], c[2]);
            if (!blood.equals(java)) parity = false;
            sb.append(String.format(Locale.US, "v=%.2f m=%.2f e=%.2f\n  blood: %s\n  java : %s\n\n",
                    c[0], c[1], c[2], blood, java));
        }
        sb.append(parity ? "parity: IDENTICAL\n\n" : "parity: MISMATCH\n\n");

        final int n = 200_000;
        long t0 = System.nanoTime();
        long sink = 0;
        for (int i = 0; i < n; i++) {
            sink += stemFilter4(0.7, 0.4, 0.9).length();
        }
        double bloodMs = (System.nanoTime() - t0) / 1e6;

        t0 = System.nanoTime();
        for (int i = 0; i < n; i++) {
            sink += stemFilter4Java(0.7, 0.4, 0.9).length();
        }
        double javaMs = (System.nanoTime() - t0) / 1e6;

        sb.append(String.format(Locale.US, "%,d calls (JNI included)\n  blood: %.0f ms\n  java : %.0f ms\n  blood is %.1fx faster\n  (sink %d)\n",
                n, bloodMs, javaMs, javaMs / bloodMs, sink));

        TextView tv = new TextView(this);
        tv.setText(sb.toString());
        tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f);
        tv.setTextColor(Color.WHITE);
        tv.setBackgroundColor(Color.BLACK);
        tv.setPadding(32, 32, 32, 32);
        tv.setTextIsSelectable(true);
        ScrollView sv = new ScrollView(this);
        sv.addView(tv);
        setContentView(sv);
    }

    private static String fixed4(double x) {
        long scaled = Math.round(x * 10000.0);
        boolean neg = scaled < 0;
        long mag = Math.abs(scaled);
        return (neg ? "-" : "") + (mag / 10000) + "." + String.format(Locale.US, "%04d", mag % 10000);
    }

    private static String stemFilter4Java(double v, double m, double e) {
        double vv = Math.max(0.0, Math.min(1.0, v));
        double mm = Math.max(0.0, Math.min(1.0, m));
        double ee = Math.max(0.0, Math.min(1.0, e));
        String blend = fixed4(vv) + "*c0+" + fixed4(mm) + "*c1+" + fixed4(ee) + "*c2+0.0000*c3";
        return "lavfi=[pan=stereo|c0=" + blend + "|c1=" + blend + "]";
    }
}
