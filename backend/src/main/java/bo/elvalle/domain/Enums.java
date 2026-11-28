package bo.elvalle.domain;

import java.util.Locale;

/** Utilidades para enums que viajan en JSON en minúsculas y se guardan en mayúsculas. */
public final class Enums {
    private Enums() {}

    public static <E extends Enum<E>> E parse(Class<E> type, String value) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("Valor vacío para " + type.getSimpleName());
        }
        return Enum.valueOf(type, value.trim().toUpperCase(Locale.ROOT));
    }

    public static String json(Enum<?> value) {
        return value.name().toLowerCase(Locale.ROOT);
    }
}
