package bo.elvalle.dto;

import bo.elvalle.domain.EstadoRevision;
import jakarta.validation.constraints.NotNull;
import java.time.OffsetDateTime;
import java.util.List;

/**
 * Indicadores de riesgo del módulo IA. Se calculan con reglas deterministas y
 * cada uno incluye los datos, la regla y las tablas que lo justifican.
 */
public final class AnalysisDtos {
    private AnalysisDtos() {}

    public enum RiskCategory { AGOTAMIENTO, PRECIO_COMPRA, ANOMALIA_INVENTARIO, DEMANDA }

    public enum RiskLevel { ALTO, MEDIO, BAJO }

    public record RiskReportDto(OffsetDateTime generatedAt, int windowDays, int salesDays,
                                List<RiskDto> risks) {}

    public record RiskDto(String key, RiskCategory category, String title, TargetDto target, RiskLevel level,
                          List<EvidenceDto> evidence, String explanation, String recommendation, String rule,
                          List<String> sources, ReviewDto review) {}

    /** @param type "insumo" o "producto" */
    public record TargetDto(String type, String id, String name) {}

    public record EvidenceDto(String label, String value) {}

    public record ReviewDto(EstadoRevision status, String reviewedBy, OffsetDateTime reviewedAt) {}

    public record ReviewRequest(@NotNull(message = "Indica el estado de revisión.") EstadoRevision status) {}
}
