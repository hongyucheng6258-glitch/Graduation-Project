package com.campus.platform.module.admin.controller;

import com.campus.platform.common.Result;
import com.campus.platform.module.admin.mapper.OutcomeMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.ArrayList;
import java.util.List;

@RestController
@RequiredArgsConstructor
public class OutcomeController {
    private final OutcomeMapper outcomes;
    @GetMapping("/api/admin/stats/outcomes")
    public Result<List<OutcomeMapper.Measure>> stats() {
        var rows = new ArrayList<>(outcomes.results());
        if (outcomes.agentTable() > 0) rows.add(outcomes.agent());
        return Result.ok(rows);
    }
}
