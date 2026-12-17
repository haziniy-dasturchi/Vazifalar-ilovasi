package uz.samaralikun.samara.vidjet;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;

import uz.samaralikun.samara.MainActivity;
import uz.samaralikun.samara.R;

/**
 * "Bugungi ishlar" vidjeti.
 *
 * Ma'lumotni ilova (JS) {@link VidjetPlugin#yangila} orqali yozib
 * qo'yadi: ochiq vazifalar (muddati ertagacha) va tarjima qilingan
 * matnlar. Vidjet internetga chiqmaydi — shuning uchun tez va
 * ishonchli. Bugungi ro'yxat SHU YERDA, telefon sanasiga qarab
 * tanlanadi: yarim tundan keyin ilova ochilmasa ham ertangi
 * vazifalar "bugun"ga o'tadi, kechagilari esa kechikkan bo'lib qoladi.
 */
public class BugunVidjeti extends AppWidgetProvider {

    static final String SAQLASH = "samara_vidjet";
    static final String KALIT = "malumot";
    /** MainActivity shu qo'shimcha bo'yicha ilovani kerakli sahifada ochadi */
    public static final String YOL = "samara_yol";

    private static final int[] QATOR = {R.id.qator1, R.id.qator2, R.id.qator3, R.id.qator4, R.id.qator5, R.id.qator6};
    private static final int[] NOM = {R.id.nom1, R.id.nom2, R.id.nom3, R.id.nom4, R.id.nom5, R.id.nom6};
    private static final int[] VAQT = {R.id.vaqt1, R.id.vaqt2, R.id.vaqt3, R.id.vaqt4, R.id.vaqt5, R.id.vaqt6};

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] idlar) {
        for (int id : idlar) {
            manager.updateAppWidget(id, chiz(context));
        }
    }

    /** Barcha o'rnatilgan vidjetlarni qayta chizish (ilova ma'lumot yozgach) */
    public static void hammasiniYangila(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] idlar = manager.getAppWidgetIds(new ComponentName(context, BugunVidjeti.class));
        if (idlar.length == 0) return;
        RemoteViews v = chiz(context);
        for (int id : idlar) manager.updateAppWidget(id, v);
    }

    private static PendingIntent ochish(Context context, String yol, int kod) {
        Intent i = new Intent(context, MainActivity.class);
        i.setAction(Intent.ACTION_VIEW);
        i.putExtra(YOL, yol);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(
            context, kod, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static RemoteViews chiz(Context context) {
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.vidjet_bugun);
        v.setOnClickPendingIntent(R.id.vidjet_ildiz, ochish(context, "/bugun", 1));
        v.setOnClickPendingIntent(R.id.plyus, ochish(context, "/bugun?yangi=1", 2));

        JSONObject m;
        try {
            SharedPreferences sp = context.getSharedPreferences(SAQLASH, Context.MODE_PRIVATE);
            m = new JSONObject(sp.getString(KALIT, "{}"));
        } catch (Exception e) {
            m = new JSONObject();
        }
        JSONObject matn = m.optJSONObject("matnlar");
        if (matn == null) matn = new JSONObject();

        v.setTextViewText(R.id.sarlavha, matn.optString("sarlavha", "Bugun"));

        Calendar k = Calendar.getInstance();
        String bugun = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(k.getTime());
        v.setTextViewText(R.id.sana, sanaMatni(k, matn));

        // Kirilmagan (yoki chiqib ketilgan) — ro'yxat o'rniga taklif
        if (!m.optBoolean("kirilgan", false)) {
            royxatniYashir(v);
            v.setViewVisibility(R.id.bosh, View.VISIBLE);
            v.setTextViewText(R.id.bosh, matn.optString("kirish", "Samara'ni oching"));
            return v;
        }

        // Bugungi (va kechikkan) ochiq vazifalar
        List<JSONObject> bugungi = new ArrayList<>();
        JSONArray hammasi = m.optJSONArray("vazifalar");
        if (hammasi != null) {
            for (int i = 0; i < hammasi.length(); i++) {
                JSONObject t = hammasi.optJSONObject(i);
                if (t == null) continue;
                String sana = t.optString("sana", "");
                if (!sana.isEmpty() && sana.compareTo(bugun) <= 0) bugungi.add(t);
            }
        }

        royxatniYashir(v);
        if (bugungi.isEmpty()) {
            v.setViewVisibility(R.id.bosh, View.VISIBLE);
            v.setTextViewText(R.id.bosh, matn.optString("bosh", "Bugun uchun ish yo‘q"));
            return v;
        }
        v.setViewVisibility(R.id.bosh, View.GONE);

        int korinadi = Math.min(bugungi.size(), QATOR.length);
        for (int i = 0; i < korinadi; i++) {
            JSONObject t = bugungi.get(i);
            boolean kechikkan = t.optString("sana", "").compareTo(bugun) < 0;
            v.setViewVisibility(QATOR[i], View.VISIBLE);
            v.setTextViewText(NOM[i], t.optString("nom", ""));
            v.setTextColor(NOM[i], context.getColor(kechikkan ? R.color.vidjet_kechikkan : R.color.vidjet_matn));
            String vaqt = t.optString("vaqt", "");
            if (!vaqt.isEmpty() && !kechikkan) {
                v.setViewVisibility(VAQT[i], View.VISIBLE);
                v.setTextViewText(VAQT[i], vaqt);
            } else {
                v.setViewVisibility(VAQT[i], View.GONE);
            }
        }
        int qolgan = bugungi.size() - korinadi;
        if (qolgan > 0) {
            v.setViewVisibility(R.id.yana, View.VISIBLE);
            v.setTextViewText(R.id.yana, matn.optString("yana", "+{n}").replace("{n}", String.valueOf(qolgan)));
        }
        return v;
    }

    private static void royxatniYashir(RemoteViews v) {
        for (int q : QATOR) v.setViewVisibility(q, View.GONE);
        v.setViewVisibility(R.id.yana, View.GONE);
    }

    /** "16-dekabr, seshanba" — oy va hafta kuni nomlari ilova tilidan */
    private static String sanaMatni(Calendar k, JSONObject matn) {
        JSONArray oylar = matn.optJSONArray("oylar");
        JSONArray kunlar = matn.optJSONArray("kunlar");
        int kun = k.get(Calendar.DAY_OF_MONTH);
        int oy = k.get(Calendar.MONTH);
        int haftaKuni = k.get(Calendar.DAY_OF_WEEK) - 1; // 0 — yakshanba
        if (oylar == null || kunlar == null || oylar.length() < 12 || kunlar.length() < 7) {
            return new SimpleDateFormat("d MMMM, EEEE", Locale.getDefault()).format(k.getTime());
        }
        return matn.optString("sanaQolip", "{kun} {oy}, {haftaKuni}")
            .replace("{kun}", String.valueOf(kun))
            .replace("{oy}", oylar.optString(oy))
            .replace("{haftaKuni}", kunlar.optString(haftaKuni));
    }
}
