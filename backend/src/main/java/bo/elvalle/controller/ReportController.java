package bo.elvalle.controller;

import bo.elvalle.config.AppClock;
import bo.elvalle.dto.AnalysisDtos.ReviewDto;
import bo.elvalle.dto.AnalysisDtos.ReviewRequest;
import bo.elvalle.dto.AnalysisDtos.RiskReportDto;
import bo.elvalle.dto.ReportDtos.ReportSummaryDto;
import bo.elvalle.security.AuthUser;
import bo.elvalle.service.ReportService;
import bo.elvalle.service.RiskAnalysisService;
import jakarta.validation.Valid;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@PreAuthorize("hasRole('ADMIN')")
public class ReportController {
    private final ReportService reports;
    private final RiskAnalysisService risks;
    private final AppClock clock;

    public ReportController(ReportService reports, RiskAnalysisService risks, AppClock clock) {
        this.reports = reports;
        this.risks = risks;
        this.clock = clock;
    }

    @GetMapping("/api/reports/summary")
    public ReportSummaryDto summary(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
                                    LocalDate date) {
        return reports.summary(date == null ? clock.today() : date);
    }

    /** Indicadores de riesgo calculados con reglas explicables (módulo IA). */
    @GetMapping("/api/analysis/risks")
    public RiskReportDto risks() {
        return risks.report();
    }

    @PutMapping("/api/analysis/risks/{key}/review")
    public ReviewDto review(@PathVariable String key, @Valid @RequestBody ReviewRequest req,
                            @AuthenticationPrincipal AuthUser actor) {
        return risks.review(key, req.status(), actor);
    }
}
