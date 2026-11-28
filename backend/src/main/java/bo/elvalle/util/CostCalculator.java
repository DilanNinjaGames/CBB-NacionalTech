package bo.elvalle.util;

import bo.elvalle.domain.Receta;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Collection;
import java.util.function.Function;

/**
 * Reglas de costo y margen (deterministas, sin IA). Son las mismas que aplica
 * el frontend para sus vistas previas.
 */
public final class CostCalculator {
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    private CostCalculator() {}

    /** Costo de receta por unidad: suma de cantidad × costo unitario, redondeado a centavos. */
    public static BigDecimal recipeCost(Collection<Receta> recipe, Function<String, BigDecimal> unitCost) {
        BigDecimal total = BigDecimal.ZERO;
        for (Receta r : recipe) {
            BigDecimal cost = unitCost.apply(r.getInsumoId());
            if (cost != null) {
                total = total.add(r.getCantidad().multiply(cost));
            }
        }
        return money(total);
    }

    /** Margen bruto en %: (precio − costo) / precio × 100. */
    public static BigDecimal margin(BigDecimal price, BigDecimal cost) {
        if (price == null || price.signum() <= 0) {
            return BigDecimal.ZERO.setScale(2);
        }
        return price.subtract(cost).multiply(HUNDRED).divide(price, 2, RoundingMode.HALF_UP);
    }

    public static BigDecimal money(BigDecimal value) {
        return value.setScale(2, RoundingMode.HALF_UP);
    }

    public static BigDecimal percentChange(BigDecimal before, BigDecimal after) {
        if (before == null || before.signum() == 0) {
            return null;
        }
        return after.subtract(before).multiply(HUNDRED).divide(before, 1, RoundingMode.HALF_UP);
    }
}
