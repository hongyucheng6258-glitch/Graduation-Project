package com.campus.platform.module.chat.websocket;

import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;

import java.io.IOException;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * WebSocket 会话注册表（R8 复查修复：用户维度原子化）。
 *
 * <p>单实例能力：每个用户最多 {@link #MAX_CONNECTIONS_PER_USER} 条在线连接；
 * register / unregister 全部在 {@link ConcurrentHashMap#compute} 的 per-bin 锁内完成，
 * 容量判断+添加、空集合删除+注册交错都不再有竞态。
 *
 * <p>并发发送：业务线程（推送）与 IO 线程（入站应答）可能同时向同一会话写消息。
 * 通过 Spring 提供的 {@link ConcurrentWebSocketSessionDecorator} 串行化发送，
 * 替代手写 {@code synchronized (session)}（在虚拟线程下会 pin 载体线程）。
 *
 * <p>多实例能力说明：本注册表为<b>单机内存态</b>。多实例部署时需要配合
 * ① 网关粘性会话（同一用户路由到同一实例）或
 * ② 集中式 Pub/Sub（如 Redis Pub/Sub）广播投递，本类仅负责单实例内的会话管理。
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ChatSessionRegistry {
    private static final int MAX_CONNECTIONS_PER_USER = 5;
    /** 单条消息发送超时上限（毫秒）与待发送缓冲上限（字节） */
    private static final int SEND_TIME_LIMIT_MS = 10_000;
    private static final int BUFFER_SIZE_LIMIT = 512 * 1024;

    private final ObjectMapper objectMapper;
    private final ConcurrentHashMap<Long, Set<WebSocketSession>> sessions = new ConcurrentHashMap<>();
    /** sessionId -> 并发安全装饰器；按需创建，避免为注册但从未推送的会话分配缓冲 */
    private final ConcurrentHashMap<String, WebSocketSession> concurrentSessions = new ConcurrentHashMap<>();

    /** 获取（或创建）会话的并发安全发送视图，入站应答与推送共用同一个装饰器 */
    public WebSocketSession concurrent(WebSocketSession session) {
        return concurrentSessions.computeIfAbsent(session.getId(),
                id -> new ConcurrentWebSocketSessionDecorator(session, SEND_TIME_LIMIT_MS, BUFFER_SIZE_LIMIT));
    }

    /**
     * 注册会话：容量检查 + 清理已关闭连接 + 添加在同一个 compute 临界区内完成，
     * 并发注册不会突破上限；返回 false 表示已达上限。
     */
    public boolean register(Long userId, WebSocketSession session) {
        boolean[] accepted = {false};
        sessions.compute(userId, (k, set) -> {
            if (set == null) {
                set = ConcurrentHashMap.newKeySet();
            }
            set.removeIf(s -> !s.isOpen());
            if (set.size() >= MAX_CONNECTIONS_PER_USER) {
                accepted[0] = false;
                return set;
            }
            session.getAttributes().put("chatUserId", userId);
            set.add(session);
            accepted[0] = true;
            return set;
        });
        return accepted[0];
    }

    /** 注销会话：移除 + 空集合删除与注册互斥（同一 computeIfPresent 临界区）。 */
    public void unregister(WebSocketSession session) {
        concurrentSessions.remove(session.getId());
        Object value = session.getAttributes().get("chatUserId");
        if (!(value instanceof Long userId)) {
            return;
        }
        sessions.computeIfPresent(userId, (k, set) -> {
            set.remove(session);
            // 空集合移除；若在临界区内新注册了连接，computeIfPresent 仍返回原 set，
            // 只有真的为空才置 null 删除
            return set.isEmpty() ? null : set;
        });
    }

    public void closeUserSessions(Long userId) {
        Set<WebSocketSession> removed = sessions.remove(userId);
        if (removed == null) return;
        for (WebSocketSession session : removed) {
            try {
                if (session.isOpen()) concurrent(session).close(CloseStatus.POLICY_VIOLATION);
            } catch (IOException error) {
                log.debug("关闭私信连接失败, sessionId={}", session.getId(), error);
            } finally {
                concurrentSessions.remove(session.getId());
            }
        }
    }

    public void send(Long userId, Object payload) {
        Set<WebSocketSession> userSessions = sessions.get(userId);
        if (userSessions == null || userSessions.isEmpty()) return;
        try {
            String json = objectMapper.writeValueAsString(payload);
            for (WebSocketSession session : userSessions) {
                if (!session.isOpen()) continue;
                try {
                    concurrent(session).sendMessage(new TextMessage(json));
                } catch (IOException error) {
                    log.warn("私信 WebSocket 推送失败, userId={}, sessionId={}", userId, session.getId(), error);
                }
            }
        } catch (Exception error) {
            log.warn("私信 WebSocket 序列化失败, userId={}", userId, error);
        }
    }
}