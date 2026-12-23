package com.campus.platform.module.admin.service.impl;

import com.campus.platform.module.notice.service.impl.NoticeServiceImpl;
import com.campus.platform.utils.RedisCache;
import lombok.RequiredArgsConstructor;
import org.aspectj.lang.annotation.AfterReturning;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Aspect
@Component
@RequiredArgsConstructor
public class ModerationCacheInvalidator {
    private final RedisCache cache;

    @AfterReturning("""
            execution(* com.campus.platform.module.admin.service.IAuditService.pass(..)) ||
            execution(* com.campus.platform.module.admin.service.IAuditService.reject(..)) ||
            execution(* com.campus.platform.module.admin.service.IAuditService.reviewPending*(..)) ||
            execution(* com.campus.platform.module.admin.service.IAdminContentService.offline(..)) ||
            execution(* com.campus.platform.module.admin.service.IAdminContentService.online(..)) ||
            execution(* com.campus.platform.module.ai.service.IContentAiAuditService.*(..)) ||
            execution(* com.campus.platform.module.report.service.IReportAdminService.handle(..)) ||
            execution(* com.campus.platform.module.report.service.IReportService.submit(..)) ||
            execution(* com.campus.platform.module.chat.service.IChatService.reportMessage(..))
            """)
    public void refreshAfterCommit() {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            invalidate();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override public void afterCommit() { invalidate(); }
        });
    }

    private void invalidate() {
        cache.invalidate(StatsServiceImpl.PENDING_KEY);
        cache.invalidate(NoticeServiceImpl.HOME_AGGREGATE_CACHE_KEY);
        cache.invalidate(NoticeServiceImpl.HOME_CARDS_KEY);
    }
}
