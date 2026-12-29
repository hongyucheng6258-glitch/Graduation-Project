package com.campus.platform.module.agenda;

import com.campus.platform.common.*;
import com.campus.platform.module.agenda.mapper.DiscoveryMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/discovery")
@RequiredArgsConstructor
public class DiscoveryController {
    private final DiscoveryMapper discovery;

    @GetMapping("/map")
    public Result<List<DiscoveryMapper.Marker>> map() {
        return Result.ok(discovery.markers());
    }

    @GetMapping("/swaps")
    public Result<List<DiscoveryMapper.Swap>> swaps() {
        return Result.ok(discovery.swaps(UserContext.getUid()));
    }
}
