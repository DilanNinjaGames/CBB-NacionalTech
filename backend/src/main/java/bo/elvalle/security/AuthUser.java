package bo.elvalle.security;

import bo.elvalle.domain.Rol;

/** Usuario autenticado de la solicitud en curso (cargado de la base en cada solicitud). */
public record AuthUser(Integer id, String username, String nombre, Rol rol) {
    public boolean isAdmin() {
        return rol == Rol.ADMIN;
    }
}
