package sportevent083.DANTsportevent083.sport;

import java.text.Normalizer;
import java.util.Locale;

/** Maps a Vietnamese sport name to the stable key shared by sports, venues and the frontend. */
public final class SportKeys {

    private SportKeys() {
    }

    public static String normalize(String value) {
        return Normalizer.normalize(value == null ? "" : value, Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .replace('đ', 'd')
                .replace('Đ', 'D')
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9\\s]", " ")
                .replaceAll("\\s+", " ")
                .trim();
    }

    public static String of(String sportName) {
        String n = normalize(sportName);
        if (n.equals("da mon")) return "multi-sport";
        if (n.contains("cau long")) return "badminton";
        if (n.contains("pickleball")) return "pickleball";
        if (n.contains("tennis") || n.contains("quan vot")) return "tennis";
        if (n.contains("bong ro")) return "basketball";
        if (n.contains("bong chuyen")) return "volleyball";
        if (n.contains("bong ban")) return "table-tennis";
        if (n.contains("boi")) return "swimming";
        if (n.contains("bi a") || n.contains("billiard")) return "billiards";
        if (n.contains("bong da") || n.contains("futsal")) return "football";
        if (n.contains("golf")) return "golf";
        if (n.contains("chay")) return "running";
        return n.replace(' ', '-');
    }
}
