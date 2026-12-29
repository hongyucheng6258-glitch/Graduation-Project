package com.campus.platform.module.ai.agent;

import com.campus.platform.module.agenda.AgendaService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import java.util.*;

@Component
@RequiredArgsConstructor
public class AgendaTools implements AgentToolSource {
    private final AgendaService agenda;
    private final ObjectMapper json;

    static boolean isBriefRequest(String question) {
        return switch (question.strip()) {
            case "根据我的日程生成今日简报", "今日简报", "结合我的日程，规划未来七天可以报名的活动", "推荐本周活动" -> true;
            default -> false;
        };
    }

    // Render explicit shortcuts locally. Never persist the personal calendar in a chat transcript.
    static String summary(JsonNode week) {
        var day = week.path("from").asText();
        int scheduled = 0;
        int pending = 0;
        for (var entry : week.path("entries")) {
            if (entry.path("signupStatus").asInt() == 1 && onDay(entry, day)) scheduled++;
        }
        for (var task : week.path("tasks")) {
            String state = task.path("state").asText();
            if ("invite".equals(state) || "offered".equals(state)) pending++;
            if ("confirmed".equals(state) && onDay(task, day)) scheduled++;
        }
        int count = week.path("suggestions").size();
        return day + " 的日程中有 " + scheduled + " 项已确认安排，待复习错题 " + week.path("reviewCount").asInt() + " 道。"
                + (pending > 0 ? "请先处理 " + pending + " 项邀请或递补通知。" : "")
                + (count > 0 ? "未来七天筛出了 " + count + " 场与已有安排错开的活动，报名需要你确认。"
                        : "未来七天暂时没有找到合适的活动。");
    }

    private static boolean onDay(JsonNode row, String day) {
        String start = row.path("startTime").asText("");
        return start.length() >= 10 && start.substring(0, 10).compareTo(day) <= 0;
    }

    @Override public List<AgentTool> tools() {
        return List.of(new AgentTool("get_my_agenda",
            "查询本人未来七天安排和不重叠的活动建议，含报名、课程考试、自习、交接、候补截止及今日复习数。交接预留15分钟。无参数。",
            Map.of(),List.of(),(uid,args) -> {
                var week = agenda.week(uid);
                var view = json.valueToTree(week);
                // Only send availability, not private course titles, handoff locations or partner identities.
                for (var row : view.path("tasks")) {
                    ((com.fasterxml.jackson.databind.node.ObjectNode)row)
                        .remove(List.of("title","location","id","role","checked","partnerChecked"));
                }
                return view;
            }));
    }
}
