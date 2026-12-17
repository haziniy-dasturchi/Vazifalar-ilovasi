package uz.samaralikun.samara;

import android.content.Intent;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

import uz.samaralikun.samara.vidjet.BugunVidjeti;
import uz.samaralikun.samara.vidjet.VidjetPlugin;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Ilova ichidagi (npm'siz) plagin — super.onCreate'dan OLDIN
        registerPlugin(VidjetPlugin.class);
        super.onCreate(savedInstanceState);
        vidjetYoli(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        vidjetYoli(intent);
    }

    /** Vidjet bosilgan bo'lsa — qaysi sahifa ochilishi kerakligini JS'ga uzatamiz */
    private void vidjetYoli(Intent intent) {
        if (intent == null) return;
        String yol = intent.getStringExtra(BugunVidjeti.YOL);
        if (yol != null) {
            VidjetPlugin.yolKeldi(yol);
            intent.removeExtra(BugunVidjeti.YOL);
        }
    }
}
