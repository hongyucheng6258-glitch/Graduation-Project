package com.campus.platform.module.lostfound.service.impl;

import com.campus.platform.module.lostfound.service.ILostMatchService;
import jakarta.annotation.Resource;
import cn.hutool.core.util.StrUtil;
import com.campus.platform.common.Constants;
import com.campus.platform.module.ai.gateway.IAiGatewayService;
import com.campus.platform.module.lostfound.entity.LostFound;
import com.campus.platform.module.lostfound.vo.LostMatchVO;
import com.campus.platform.module.user.entity.User;
import com.campus.platform.module.user.mapper.UserMapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * 失物招领 AI 智能匹配：发布"丢失"信息时，把库中的"拾到"记录交给 AI
 * 综合物品名称/特征/关键词/地点/时间判断相似度，命中即提示"可能找到了！"。
 */
@Service
public class LostMatchServiceImpl implements ILostMatchService {

    private static final Logger log = LoggerFactory.getLogger(LostMatchServiceImpl.class);
    private static final DateTimeFormatter FMT = DateTimeFormatter.ofPattern("M月d日 HH:mm");


    @Resource
    private com.campus.platform.module.lostfound.service.LostFinder finder;
    @Resource
    private UserMapper userMapper;
    @Resource
    private IAiGatewayService aiGatewayService;
    @Resource
    private ObjectMapper objectMapper;

    /** 智能匹配：返回可能的拾到记录（最多 3 条，AI 排序） */
    @Override
    public List<LostMatchVO> match(Long userId, com.campus.platform.module.lostfound.dto.LostMatchDTO dto) {
        var query=new LostFound();
        query.setUserId(userId);
        query.setType(0);
        query.setTitle(dto.getTitle());
        query.setDescription(dto.getDescription());
        query.setLocation(dto.getLocation());
        query.setHappenTime(dto.getHappenTime());
        var hits=finder.find(query,dto.getPhotoId());
        if (hits.isEmpty()) return List.of();
        var candidates=hits.stream().map(h -> h.item()).toList();
        String title=dto.getTitle();
        String description=nullTo(dto.getDescription(),"")+" 地点 "+nullTo(dto.getLocation(),"未填")
                +" 时间 "+Objects.toString(dto.getHappenTime(),"未填");
        // 构造候选文本
        StringBuilder sb = new StringBuilder();
        for (LostFound c : candidates) {
            sb.append("[id=").append(c.getId()).append("] 标题：").append(nullTo(c.getTitle(), "未命名"))
                    .append(" | 描述：").append(nullTo(c.getDescription(), ""))
                    .append(" | 地点：").append(nullTo(c.getLocation(), "未知"))
                    .append(" | 时间：").append(c.getHappenTime() == null ? "未知" : c.getHappenTime().format(FMT))
                    .append("\n");
        }
        // 可选模型重排
        Map<String, String> params = new HashMap<>();
        params.put("candidates", sb.toString());
        params.put("lost_title", nullTo(title, ""));
        params.put("lost_desc", nullTo(description, ""));
        List<Long> matchedIds = new ArrayList<>();
        Map<Long, String> reasons = new LinkedHashMap<>();
        boolean ranked=false;
        if (aiGatewayService.isAiConfigured()) {
            try {
                String raw=aiGatewayService.internalChat(userId, Constants.SCENE_LOST_MATCH, "请进行失物匹配", params);
                ranked=parseMatches(raw,matchedIds,reasons);
            } catch (RuntimeException ignored) {
                log.info("失物智能排序暂不可用，使用本地相似度");
            }
        }
        if (!ranked) for (var hit:hits) {
            matchedIds.add(hit.item().getId());
            reasons.put(hit.item().getId(),hit.reason());
        }
        if (matchedIds.isEmpty()) return List.of();
        matchedIds=matchedIds.stream().distinct().toList();
        Map<Long, LostFound> byId = new HashMap<>();
        for (LostFound c : candidates) {
            byId.put(c.getId(), c);
        }
        var publishers = userMapper.findPublisherProfiles(matchedIds.stream()
                .map(byId::get).filter(java.util.Objects::nonNull).limit(3)
                .map(LostFound::getUserId).distinct().toList());
        List<LostMatchVO> result = new ArrayList<>();
        for (Long id : matchedIds) {
            if (result.size() >= 3) break;
            LostFound lf = byId.get(id);
            if (lf == null) continue;
            LostMatchVO vo = new LostMatchVO();
            vo.setId(lf.getId());
            vo.setTitle(lf.getTitle());
            vo.setLocation(lf.getLocation());
            vo.setHappenTime(lf.getHappenTime());

            vo.setReason(reasons.get(id));
            User publisher = publishers.get(lf.getUserId());
            vo.setPublisherNickname(publisher == null ? "" : publisher.getNickname());
            result.add(vo);
        }
        return result;
    }

    /** 解析 AI 输出中的匹配 id 与理由（容错 ```围栏 与多余文字） */
    private boolean parseMatches(String raw, List<Long> ids, Map<Long, String> reasons) {
        if (StrUtil.isBlank(raw)) return false;
        String text = raw.trim();
        int fenceStart = text.indexOf("```");
        if (fenceStart >= 0) {
            int brace = text.indexOf('{', fenceStart);
            int braceEnd = text.lastIndexOf('}');
            if (brace >= 0 && braceEnd > brace) {
                text = text.substring(brace, braceEnd + 1);
            }
        }
        try {
            JsonNode node = objectMapper.readTree(text);
            JsonNode arr = node.path("matches");
            if (!arr.isArray()) return false;
            for (JsonNode m : arr) {
                long id = m.path("id").asLong(0);
                if (id <= 0) continue;
                ids.add(id);
                reasons.put(id, m.path("reason").asText(""));
            }
            return true;
        } catch (Exception e) {
            log.warn("失物匹配结果解析失败");
            return false;
        }
    }

    private String nullTo(String v, String dft) {
        return v == null || v.isBlank() ? dft : v;
    }
}
