package bo.elvalle.controller;

import bo.elvalle.dto.AuthDtos.CreateUserRequest;
import bo.elvalle.dto.AuthDtos.PasswordRequest;
import bo.elvalle.dto.AuthDtos.UpdateUserRequest;
import bo.elvalle.dto.AuthDtos.UserDto;
import bo.elvalle.dto.AuthDtos.UserStatusRequest;
import bo.elvalle.security.AuthUser;
import bo.elvalle.service.UserService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
@PreAuthorize("hasRole('ADMIN')")
public class UserController {
    private final UserService users;

    public UserController(UserService users) {
        this.users = users;
    }

    @GetMapping
    public List<UserDto> list() {
        return users.list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UserDto create(@Valid @RequestBody CreateUserRequest req) {
        return users.create(req);
    }

    @PatchMapping("/{id}")
    public UserDto update(@PathVariable Integer id, @Valid @RequestBody UpdateUserRequest req,
                          @AuthenticationPrincipal AuthUser actor) {
        return users.update(id, req, actor);
    }

    @PatchMapping("/{id}/status")
    public UserDto status(@PathVariable Integer id, @Valid @RequestBody UserStatusRequest req,
                          @AuthenticationPrincipal AuthUser actor) {
        return users.setActive(id, req.active(), actor);
    }

    @PutMapping("/{id}/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void password(@PathVariable Integer id, @Valid @RequestBody PasswordRequest req) {
        users.resetPassword(id, req.password());
    }
}
