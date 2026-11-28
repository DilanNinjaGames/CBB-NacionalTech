package bo.elvalle.domain;

/**
 * Roles de usuario (columna usuarios.rol). En JSON viajan en mayúsculas.
 * PROVEEDOR existe en el esquema original pero no tiene acceso a la aplicación.
 */
public enum Rol {
    ADMIN, CAJERO, COCINA, BARRA, PROVEEDOR;

    public boolean hasAppAccess() {
        return this != PROVEEDOR;
    }
}
