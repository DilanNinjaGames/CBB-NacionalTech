package bo.elvalle.service;

import bo.elvalle.config.AppClock;
import bo.elvalle.domain.AlertaStock;
import bo.elvalle.domain.EstadoAlerta;
import bo.elvalle.domain.Insumo;
import bo.elvalle.repository.AlertaStockRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Mantiene alertas_stock con una regla fija: stock_actual &lt; stock_minimo abre una
 * alerta ACTIVA (una sola por insumo); volver al mínimo la marca RESUELTA.
 */
@Service
public class StockAlertService {
    private final AlertaStockRepository alerts;
    private final AppClock clock;

    public StockAlertService(AlertaStockRepository alerts, AppClock clock) {
        this.alerts = alerts;
        this.clock = clock;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void evaluate(Insumo insumo) {
        boolean low = insumo.getStockActual().compareTo(insumo.getStockMinimo()) < 0;
        List<AlertaStock> active = alerts.findByInsumoIdAndEstado(insumo.getId(), EstadoAlerta.ACTIVA);
        if (low && active.isEmpty()) {
            alerts.save(new AlertaStock(clock.now(), insumo.getStockActual(), insumo.getId()));
        } else if (!low) {
            active.forEach(a -> a.setEstado(EstadoAlerta.RESUELTA));
        }
    }
}
