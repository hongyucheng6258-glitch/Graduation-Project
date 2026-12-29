package com.campus.platform.module.agenda;

import com.campus.platform.common.*;
import jakarta.validation.Valid;
import com.campus.platform.module.agenda.AgendaService.Plan;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import com.campus.platform.module.agenda.mapper.AgendaMapper.PrivatePlan;

@RestController
@RequestMapping("/api/agenda")
@RequiredArgsConstructor
public class AgendaController {
    private final AgendaService service;
    public record Batch(@NotEmpty @Size(max=200) List<@NotNull @Valid Plan> items) {}

    @GetMapping("/week")
    public Result<AgendaService.Week> week() {
        return Result.ok(service.week(UserContext.getUid()));
    }

    @GetMapping("/plans")
    public Result<List<PrivatePlan>> personal(@RequestParam(defaultValue="1") int page) {
        return Result.ok(service.personal(UserContext.getUid(),page));
    }

    @PostMapping("/plans")
    public Result<Integer> add(@Valid @RequestBody Batch batch) {
        return Result.ok(service.create(UserContext.getUid(),batch.items()));
    }

    @PostMapping("/plans/{id}/{action}")
    public Result<Void> change(@PathVariable long id, @PathVariable String action) {
        service.change(UserContext.getUid(),id,action);
        return Result.ok();
    }
}
