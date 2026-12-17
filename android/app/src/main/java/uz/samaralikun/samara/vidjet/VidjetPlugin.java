package uz.samaralikun.samara.vidjet;

import android.content.Context;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * JS ↔ vidjet ko'prigi.
 *
 *  yangila({ malumot })   — vidjet ma'lumotini (JSON matn) saqlab, qayta chizadi;
 *  ochilishYoli()         — ilova vidjetdan ochilgan bo'lsa, kerakli yo'l (bir marta);
 *  "yol" hodisasi          — ilova ochiq turganda vidjet bosilsa.
 */
@CapacitorPlugin(name = "BugunVidjeti")
public class VidjetPlugin extends Plugin {

    private static String kutilayotganYol = null;
    private static VidjetPlugin joriy = null;

    @Override
    public void load() {
        joriy = this;
    }

    /** MainActivity chaqiradi (onCreate / onNewIntent) */
    public static void yolKeldi(String yol) {
        if (yol == null || yol.isEmpty()) return;
        kutilayotganYol = yol;
        if (joriy != null) {
            JSObject d = new JSObject();
            d.put("yol", yol);
            joriy.notifyListeners("yol", d, true);
        }
    }

    @PluginMethod
    public void yangila(PluginCall call) {
        String malumot = call.getString("malumot", "{}");
        Context c = getContext();
        c.getSharedPreferences(BugunVidjeti.SAQLASH, Context.MODE_PRIVATE)
            .edit()
            .putString(BugunVidjeti.KALIT, malumot)
            .apply();
        BugunVidjeti.hammasiniYangila(c);
        call.resolve();
    }

    @PluginMethod
    public void ochilishYoli(PluginCall call) {
        JSObject r = new JSObject();
        r.put("yol", kutilayotganYol);
        kutilayotganYol = null;
        call.resolve(r);
    }
}
