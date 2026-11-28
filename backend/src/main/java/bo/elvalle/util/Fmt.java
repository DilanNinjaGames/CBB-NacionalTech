package bo.elvalle.util;

import bo.elvalle.domain.UnidadMedicion;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;

/** Formato de cifras para textos explicativos (convención boliviana: 1.500,25). */
public final class Fmt {
    private Fmt() {}

    private static DecimalFormat format(String pattern) {
        DecimalFormatSymbols symbols = new DecimalFormatSymbols();
        symbols.setDecimalSeparator(',');
        symbols.setGroupingSeparator('.');
        DecimalFormat f = new DecimalFormat(pattern, symbols);
        f.setRoundingMode(RoundingMode.HALF_UP);
        return f;
    }

    public static String qty(BigDecimal value, UnidadMedicion unit) {
        return format("#,##0.##").format(value) + " " + unit.json();
    }

    public static String money(BigDecimal value) {
        return "Bs " + format("#,##0.00").format(value);
    }

    public static String pct(BigDecimal value) {
        return format("#,##0.0").format(value) + " %";
    }

    public static String number(BigDecimal value) {
        return format("#,##0.#").format(value);
    }

    /** Precio de compra en unidad comercial: Bs/kg, Bs/L o Bs/unid. */
    public static String purchasePrice(BigDecimal unitCost, UnidadMedicion unit) {
        return switch (unit) {
            case G -> money(unitCost.multiply(BigDecimal.valueOf(1000))) + "/kg";
            case ML -> money(unitCost.multiply(BigDecimal.valueOf(1000))) + "/L";
            case UNID -> money(unitCost) + "/unid";
        };
    }
}
