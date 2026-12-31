package com.campus.platform.module.ai.service;

import com.campus.platform.module.ai.service.IAiAssistService;
import jakarta.annotation.Resource;
import cn.hutool.core.util.StrUtil;
import com.campus.platform.common.BizException;
import com.campus.platform.common.Constants;
import com.campus.platform.common.ResultCode;
import com.campus.platform.module.ai.dto.AssistComposeDTO;
import com.campus.platform.module.ai.dto.AssistPolishDTO;
import com.campus.platform.module.ai.gateway.IAiGatewayService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.Locale;

/**
 * AI 辅助发布服务：发布活动 / 闲置 / 失物招领 / 动态时，
 * 辅助生成草稿（标题+正文+标签）与润色（润色/扩写/精简）。
 * 走后台 internalChat：不占用学生每日限额，不保存会话。
 */
@Slf4j
@Service
public class AiAssistServiceImpl implements IAiAssistService {

    @Resource
    private IAiGatewayService aiGatewayService;
    @Resource
    private ObjectMapper objectMapper;

    // A draft must not turn guesses into promises about the event, price or required materials.
    private static final Pattern FACT = Pattern.compile(
            "[0-9]+(?:[.:][0-9]+)?|[零一二三四五六七八九十百两]+(?:分钟|小时|天|名|人|元|点|号|月|日|楼)"
            + "|(?:周|星期)[一二三四五六日天]|(?:今天|明天|今晚|免费|收费|限额|不限|签到|无需|不用|免带|自备|提供|备有|赠送|可获|发放|证书|学分|奖品|饮用水|热水|茶点|讲稿|ppt)");

    private static boolean hasUnverifiedDetail(String original, String generated) {
        String facts = original.toLowerCase(Locale.ROOT).replaceAll("\\s+", "");
        var matcher = FACT.matcher(generated.toLowerCase(Locale.ROOT).replaceAll("\\s+", ""));
        while (matcher.find()) {
            if (!facts.contains(matcher.group())) return true;
        }
        return false;
    }

    /** 内容类型 → 中文名 */
    private String typeName(String type) {
        return switch (type == null ? "" : type) {
            case "activity" -> "校园活动";
            case "idle" -> "闲置交易";
            case "lostfound" -> "失物招领";
            case "post" -> "校园动态";
            default -> throw new BizException(ResultCode.BAD_REQUEST, "不支持的内容类型: " + type);
        };
    }

    /** 生成发布草稿：返回 {title, content, tags[]} */
    @Override
    public Map<String, Object> compose(Long userId, AssistComposeDTO dto) {
        if (!aiGatewayService.isAiConfigured()) {
            throw new BizException(ResultCode.AI_NOT_CONFIGURED,
                    "AI 服务暂不可用（未配置 API Key），可稍后重试");
        }
        String name = typeName(dto.getType());
        String extra = StrUtil.isBlank(dto.getExtra()) ? "" : "\n补充信息：" + dto.getExtra();
        String question = "只改写下方主题和补充信息中明确给出的事实。不得推断活动流程、时长、地点、人数、费用、"
                + "物资、报名条件或准备要求，包括声称无需准备。缺少的信息直接省略，不为凑字数补充事实。\n"
                + "请为「" + name + "」撰写一条发布文案。\n主题/需求：" + dto.getTopic() + extra
                + "\n\n要求：只返回一个 JSON 对象，不要包含任何其他文字或代码块标记，格式："
                + "{\"title\":\"吸引人的标题（不超过20字）\",\"content\":\"正文（忠实原信息，自然简洁，无最低字数）\",\"tags\":[\"#标签1\",\"#标签2\",\"#标签3\"]}";

        String raw = aiGatewayService.internalChat(userId, Constants.SCENE_ASSIST_COMPOSE, question, null);
        Map<String, Object> draft = parseCompose(raw);
        String source = dto.getTopic().strip() + (StrUtil.isBlank(dto.getExtra()) ? "" : "\n" + dto.getExtra().strip());
        if (hasUnverifiedDetail(source, draft.get("title") + " " + draft.get("content") + " " + draft.get("tags"))) {
            draft.put("title", StrUtil.subPre(dto.getTopic().strip(), 20));
            draft.put("content", source);
            draft.put("tags", List.of());
            draft.put("needsReview", true);
        }
        return draft;
    }

    /** 润色 / 扩写 / 精简：返回优化后文本 */
    @Override
    public String polish(Long userId, AssistPolishDTO dto) {
        if (!aiGatewayService.isAiConfigured()) {
            throw new BizException(ResultCode.AI_NOT_CONFIGURED,
                    "AI 服务暂不可用（未配置 API Key），可稍后重试");
        }
        String name = typeName(dto.getType());
        String actionDesc = switch (dto.getAction() == null ? "polish" : dto.getAction()) {
            case "expand" -> "扩写表达，不增加新事实、活动安排或承诺";
            case "shorten" -> "精简，保留核心信息，更简洁有力";
            default -> "润色，使表达更清晰、更吸引人，保持原意与事实不变";
        };
        String question = "请" + actionDesc + "以下「" + name + "」文案。\n只返回润色后的文本，不要解释：\n" + dto.getContent();
        String polished = aiGatewayService.internalChat(userId, Constants.SCENE_ASSIST_POLISH, question, null).trim();
        if (hasUnverifiedDetail(dto.getContent(), polished)) {
            throw new BizException(ResultCode.AI_INVOKE_FAIL, "润色内容包含未提供的安排，请补充信息后重试");
        }
        return polished;
    }

    /** 容错解析生成结果（模型可能带 ```json 围栏或多余文字） */
    private Map<String, Object> parseCompose(String raw) {
        Map<String, Object> result = new LinkedHashMap<>();
        if (StrUtil.isBlank(raw)) {
            throw new BizException(ResultCode.AI_INVOKE_FAIL, "AI 没有生成内容，请重试");
        }
        String text = raw.trim();
        // 去掉 ```json ... ``` 围栏
        int fenceStart = text.indexOf("```");
        if (fenceStart >= 0) {
            int brace = text.indexOf('{', fenceStart);
            int fenceEnd = text.lastIndexOf("```");
            int braceEnd = text.lastIndexOf('}');
            if (brace >= 0 && braceEnd > brace) {
                text = text.substring(brace, braceEnd + 1);
            }
        }
        try {
            JsonNode node = objectMapper.readTree(text);
            result.put("title", node.path("title").asText("").trim());
            result.put("content", node.path("content").asText("").trim());
            List<String> tags = new ArrayList<>();
            JsonNode tagArr = node.path("tags");
            if (tagArr.isArray()) {
                for (JsonNode t : tagArr) {
                    String s = t.asText("").trim();
                    if (StrUtil.isNotBlank(s)) {
                        tags.add(s.startsWith("#") ? s : "#" + s);
                    }
                }
            }
            result.put("tags", tags);
            if (StrUtil.isBlank((String) result.get("title")) && StrUtil.isBlank((String) result.get("content"))) {
                throw new BizException(ResultCode.AI_INVOKE_FAIL, "AI 生成内容解析失败，请重试");
            }
            return result;
        } catch (BizException e) {
            throw e;
        } catch (Exception e) {
            log.warn("AI 辅助生成 JSON 解析失败，原文: {}", raw);
            throw new BizException(ResultCode.AI_INVOKE_FAIL, "AI 返回格式异常，请重试");
        }
    }
}
