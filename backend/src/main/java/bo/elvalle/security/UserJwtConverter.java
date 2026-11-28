package bo.elvalle.security;

import bo.elvalle.domain.Usuario;
import bo.elvalle.repository.UsuarioRepository;
import java.util.List;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

/**
 * Convierte un JWT válido en el usuario autenticado consultando la base:
 * si la cuenta fue desactivada o perdió su rol, el acceso se corta de inmediato,
 * aunque el token aún no haya vencido.
 */
@Component
public class UserJwtConverter implements Converter<Jwt, AbstractAuthenticationToken> {
    private final UsuarioRepository users;

    public UserJwtConverter(UsuarioRepository users) {
        this.users = users;
    }

    @Override
    public AbstractAuthenticationToken convert(Jwt jwt) {
        Integer id;
        try {
            id = Integer.valueOf(jwt.getSubject());
        } catch (NumberFormatException e) {
            throw new BadCredentialsException("Token sin usuario válido");
        }
        Usuario user = users.findById(id).orElseThrow(() -> new BadCredentialsException("Usuario inexistente"));
        if (!user.isActivo()) {
            throw new DisabledException("Usuario desactivado");
        }
        if (user.getRol() == null || !user.getRol().hasAppAccess()) {
            throw new DisabledException("Rol sin acceso a la aplicación");
        }
        AuthUser principal = new AuthUser(user.getId(), user.getUsername(), user.getNombre(), user.getRol());
        return UsernamePasswordAuthenticationToken.authenticated(
                principal, null, List.of(new SimpleGrantedAuthority("ROLE_" + user.getRol().name())));
    }
}
