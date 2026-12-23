package com.campus.platform.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

/**
 * AI 索引后台任务线程池：FAQ 与知识库各用一个单线程执行器，替代业务代码里手动
 * {@code Executors.newSingleThreadExecutor()} + {@code @PreDestroy shutdownNow()}。
 *
 * <p>由 Spring 托管初始化与销毁（容器关闭时 {@code ThreadPoolTaskExecutor} 会停止接收新任务
 * 并等待/清理在途任务），线程命名可读，便于排查问题。
 */
@Configuration(proxyBeanMethods = false)
public class IndexExecutorConfig {

    @Bean
    public ThreadPoolTaskExecutor pdfParseExecutor() {
        return singleThreadExecutor("pdf-parse-");
    }

    @Bean
    public ThreadPoolTaskExecutor faqIndexExecutor() {
        return singleThreadExecutor("faq-index-");
    }

    @Bean
    public ThreadPoolTaskExecutor knowledgeIndexExecutor() {
        return singleThreadExecutor("rag-index-");
    }

    private ThreadPoolTaskExecutor singleThreadExecutor(String threadNamePrefix) {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(1);
        executor.setMaxPoolSize(1);
        executor.setQueueCapacity(4);
        executor.setThreadNamePrefix(threadNamePrefix);
        // 索引任务可中断：关闭时直接取消在途任务，避免拖慢应用停机
        executor.setWaitForTasksToCompleteOnShutdown(false);
        return executor;
    }
}