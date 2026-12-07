package com.campus.platform.module.ai.agent;

import com.campus.platform.common.Result;
import com.campus.platform.common.BizException;
import com.campus.platform.common.ResultCode;
import com.campus.platform.common.UserContext;
import com.campus.platform.module.activity.dto.ActivityPublishDTO;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/ai/agent")
public class AgentController {
    private final IAgentService agent;
    private final ActivitySignupActions actions;
    private final ActivityPublishDrafts activityDrafts;
    private final IdlePublishDrafts idleDrafts;
    private final IdleAppointmentActions idleAppointments;
    private final CampusPublishDrafts campusDrafts;
    private final boolean enabled;
    private final boolean ragEnabled;
    private final boolean faqEnabled;

    public AgentController(IAgentService agent, ActivitySignupActions actions, ActivityPublishDrafts activityDrafts,
                           IdlePublishDrafts idleDrafts,
                           IdleAppointmentActions idleAppointments, CampusPublishDrafts campusDrafts,
                           @Value("${campus.agent.enabled:false}") boolean enabled,
                           @Value("${campus.agent.rag.enabled:false}") boolean ragEnabled,
                           @Value("${campus.faq.enabled:false}") boolean faqEnabled) {
        this.agent = agent;
        this.actions = actions;
        this.activityDrafts = activityDrafts;
        this.idleDrafts = idleDrafts;
        this.idleAppointments = idleAppointments;
        this.campusDrafts = campusDrafts;
        this.enabled = enabled;
        this.ragEnabled = ragEnabled;
        this.faqEnabled = faqEnabled;
    }

    @GetMapping("/capabilities")
    public Result<Capabilities> capabilities() {
        return Result.ok(new Capabilities(enabled, ragEnabled, faqEnabled));
    }

    @PostMapping("/ask")
    public Result<IAgentService.Reply> ask(@Valid @RequestBody Question request) {
        checkEnabled();
        return Result.ok(agent.ask(UserContext.getUid(), request.question().strip(), request.sessionId()));
    }

    @PostMapping("/actions/{id}/confirm")
    public Result<ActivitySignupActions.Confirmation> confirm(@PathVariable String id, @Valid @RequestBody(required = false) ActionInput input) {
        checkEnabled();
        return Result.ok(actions.confirm(UserContext.getUid(), id, input == null ? null : input.remark()));
    }

    @GetMapping("/activity-drafts/{id}")
    public Result<ActivityPublishDrafts.Draft> activityDraft(@PathVariable String id) {
        checkEnabled();
        return Result.ok(activityDrafts.get(UserContext.getUid(), id));
    }

    @PostMapping("/activity-drafts/{id}/confirm")
    public Result<ActivityPublishDrafts.Draft> confirmActivityDraft(@PathVariable String id,
                                                             @Valid @RequestBody ActivityPublishDTO request) {
        checkEnabled();
        return Result.ok(activityDrafts.confirm(UserContext.getUid(), id, request));
    }

    @GetMapping("/idle-drafts/{id}")
    public Result<IdlePublishDrafts.Draft> idleDraft(@PathVariable String id) {
        checkEnabled();
        return Result.ok(idleDrafts.get(UserContext.getUid(), id));
    }

    @PostMapping("/idle-drafts/{id}/confirm")
    public Result<IdlePublishDrafts.Draft> confirmIdleDraft(@PathVariable String id,
                                                     @Valid @RequestBody IdlePublishDrafts.Submission request) {
        checkEnabled();
        return Result.ok(idleDrafts.confirm(UserContext.getUid(), id, request));
    }

    @PostMapping("/idle-appointments/{id}/confirm")
    public Result<IdleAppointmentActions.Card> confirmIdleAppointment(@PathVariable String id, @Valid @RequestBody(required = false) ActionInput input) {
        checkEnabled();
        return Result.ok(idleAppointments.confirm(UserContext.getUid(), id, input == null ? null : input.remark()));
    }

    @PostMapping("/campus-drafts/{id}/confirm")
    public Result<CampusPublishDrafts.Draft> confirmCampusDraft(@PathVariable String id,
                                                         @RequestBody JsonNode request) {
        checkEnabled();
        return Result.ok(campusDrafts.confirm(UserContext.getUid(), id, request));
    }

    private void checkEnabled() {
        if (!enabled) {
            throw new BizException(ResultCode.AI_NOT_CONFIGURED, "新版校园向导未启用");
        }
    }

    public record ActionInput(@Size(max = 255) String remark) {}

    public record Question(@NotBlank @Size(max = 2000) String question, Long sessionId) {}
    public record Capabilities(boolean enabled, boolean ragEnabled, boolean faqEnabled) {}
}
